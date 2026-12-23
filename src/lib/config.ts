export const APP_CONFIG = {
  authServerUrl: import.meta.env.VITE_AUTH_SERVER_URL || 'http://localhost:9000',
  coreApiUrl: import.meta.env.VITE_CORE_API_URL || 'http://localhost:8080',
  clientId: import.meta.env.VITE_OAUTH_CLIENT_ID || 'rag-web-client',
  redirectUri: import.meta.env.VITE_OAUTH_REDIRECT_URI || 'http://localhost:5173/auth/callback',
  scopes: 'openid profile rag.read rag.write',
} as const;