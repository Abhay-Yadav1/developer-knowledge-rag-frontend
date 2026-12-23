import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { APP_CONFIG } from '../lib/config';
import { generateCodeChallenge, generateRandomString } from '../lib/pkce';
import { coreApiFetch, TOKEN_STORAGE_KEY } from '../lib/api';
import type { UserProfile } from '../lib/api';

const PKCE_VERIFIER_KEY = 'devrag_pkce_verifier';
const OAUTH_STATE_KEY = 'devrag_oauth_state';

interface AuthContextValue {
  user: UserProfile | null;
  token: string | null;
  isLoading: boolean;
  startLogin: () => Promise<void>;
  completeLogin: (code: string, returnedState: string | null) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(() =>
    sessionStorage.getItem(TOKEN_STORAGE_KEY)
  );
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const logout = useCallback(() => {
    sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    sessionStorage.removeItem(PKCE_VERIFIER_KEY);
    sessionStorage.removeItem(OAUTH_STATE_KEY);
    setToken(null);
    setUser(null);
  }, []);

  const fetchCurrentUser = useCallback(async () => {
    try {
      const profile = await coreApiFetch<UserProfile>('/api/me');
      setUser(profile);
    } catch {
      logout();
    }
  }, [logout]);

  // Page refresh par agar token hai toh /api/me se user profile load karo
  useEffect(() => {
    const init = async () => {
      if (token) {
        await fetchCurrentUser();
      }
      setIsLoading(false);
    };
    void init();
  }, [token, fetchCurrentUser]);

  /**
   * Step 1 of PKCE: verifier + SHA-256 challenge banao aur AuthRagServer (:9000) par redirect karo.
   */
  const startLogin = useCallback(async () => {
    const verifier = generateRandomString(64);
    const challenge = await generateCodeChallenge(verifier);
    const state = generateRandomString(32);

    sessionStorage.setItem(PKCE_VERIFIER_KEY, verifier);
    sessionStorage.setItem(OAUTH_STATE_KEY, state);

    const params = new URLSearchParams({
      response_type: 'code',
      client_id: APP_CONFIG.clientId,
      redirect_uri: APP_CONFIG.redirectUri,
      scope: APP_CONFIG.scopes,
      code_challenge: challenge,
      code_challenge_method: 'S256',
      state,
    });

    window.location.href = `${APP_CONFIG.authServerUrl}/oauth2/authorize?${params.toString()}`;
  }, []);

  /**
   * Step 2 of PKCE: AuthRagServer se mile `code` ko `code_verifier` ke saath JWT ke liye exchange karo.
   */
  const completeLogin = useCallback(
    async (code: string, returnedState: string | null) => {
      const expectedState = sessionStorage.getItem(OAUTH_STATE_KEY);
      const verifier = sessionStorage.getItem(PKCE_VERIFIER_KEY);

      if (!verifier) {
        throw new Error('Missing PKCE code_verifier. Please try signing in again.');
      }
      if (expectedState && returnedState !== expectedState) {
        throw new Error('OAuth2 state mismatch (possible CSRF). Please try signing in again.');
      }

      const body = new URLSearchParams({
        grant_type: 'authorization_code',
        client_id: APP_CONFIG.clientId,
        code,
        redirect_uri: APP_CONFIG.redirectUri,
        code_verifier: verifier,
      });

      const response = await fetch(`${APP_CONFIG.authServerUrl}/oauth2/token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: body.toString(),
      });

      const tokenData = await response.json().catch(() => ({}));
      if (!response.ok || !tokenData.access_token) {
        throw new Error(
          tokenData.error_description || tokenData.error || 'Token exchange failed'
        );
      }

      sessionStorage.removeItem(PKCE_VERIFIER_KEY);
      sessionStorage.removeItem(OAUTH_STATE_KEY);
      sessionStorage.setItem(TOKEN_STORAGE_KEY, tokenData.access_token);
      setToken(tokenData.access_token);

      const profile = await coreApiFetch<UserProfile>('/api/me');
      setUser(profile);
    },
    []
  );

  return (
    <AuthContext.Provider
      value={{ user, token, isLoading, startLogin, completeLogin, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}