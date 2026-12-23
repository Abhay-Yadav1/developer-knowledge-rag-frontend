import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Loader2, AlertCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

// Module-level guard: React StrictMode mein double-mount hone par same OAuth2 code 2 baar exchange na ho
const processedCodes = new Set<string>();

export function CallbackPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { completeLogin } = useAuth();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const code = searchParams.get('code');
    const state = searchParams.get('state');
    const oauthError = searchParams.get('error');

    if (oauthError) {
      setError(`Authorization server error: ${oauthError}`);
      return;
    }

    if (!code) {
      setError('Missing authorization code in callback URL.');
      return;
    }

    if (processedCodes.has(code)) {
      return;
    }
    processedCodes.add(code);

    completeLogin(code, state)
      .then(() => {
        navigate('/', { replace: true });
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'OAuth2 token exchange failed');
      });
  }, [searchParams, completeLogin, navigate]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-950 px-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-8 text-center">
        {error ? (
          <div className="space-y-4">
            <AlertCircle className="h-10 w-10 text-rose-400 mx-auto" />
            <h2 className="text-lg font-semibold text-white">Sign-In Failed</h2>
            <p className="text-sm text-rose-300">{error}</p>
            <button
              type="button"
              onClick={() => navigate('/login', { replace: true })}
              className="rounded-lg bg-indigo-600 hover:bg-indigo-500 px-4 py-2 text-sm font-medium text-white cursor-pointer"
            >
              Back to Login
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            <Loader2 className="h-9 w-9 text-indigo-400 animate-spin mx-auto" />
            <h2 className="text-lg font-semibold text-white">Completing PKCE Sign-In...</h2>
            <p className="text-sm text-slate-400">
              Exchanging authorization code for RS256 access token
            </p>
          </div>
        )}
      </div>
    </div>
  );
}