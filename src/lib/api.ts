import { APP_CONFIG } from './config';

export const TOKEN_STORAGE_KEY = 'devrag_access_token';

export interface UserProfile {
  subject: string;
  userId: number;
  fullName: string;
  roles: string[];
  scopes: string[];
}

export interface QuotaStatus {
  userId: number;
  usedToday: number;
  dailyLimit: number;
  remaining: number;
}

export interface RepositoryItem {
  id: string;
  userId: number;
  name: string;
  repoUrl: string;
  status: 'INDEXING' | 'READY' | 'FAILED' | string;
  filesIndexed: number | null;
  chunksIndexed: number | null;
  errorMessage: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SourceCitation {
  file_path?: string;
  source?: string;
  path?: string;
  start_line?: number;
  end_line?: number;
  score?: number;
  snippet?: string;
  content?: string;
}

export interface ChatMessage {
  messageId: number;
  repoId: string;
  question: string;
  answer: string;
  sources: SourceCitation[];
  cached: boolean;
  remainingQuota: number | null;
  createdAt: string;
}

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function coreApiFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = sessionStorage.getItem(TOKEN_STORAGE_KEY);
  const headers = new Headers(options.headers);

  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(`${APP_CONFIG.coreApiUrl}${path}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    let errorMessage = `Request failed (${response.status})`;
    try {
      const errBody = await response.json();
      errorMessage = errBody.error || errBody.message || errorMessage;
    } catch {
      // Non-JSON error body
    }
    throw new ApiError(response.status, errorMessage);
  }

  return response.json() as Promise<T>;
}

export async function registerUser(payload: {
  email: string;
  fullName: string;
  password: string;
}): Promise<{ userId: number; email: string; fullName: string; role: string }> {
  const response = await fetch(`${APP_CONFIG.authServerUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new ApiError(response.status, data.error || 'Registration failed');
  }
  return data;
}

// ==========================================
// Core Backend Domain APIs (Port 8080)
// ==========================================

export function fetchQuota(): Promise<QuotaStatus> {
  return coreApiFetch<QuotaStatus>('/api/quota');
}

export function fetchRepos(): Promise<RepositoryItem[]> {
  return coreApiFetch<RepositoryItem[]>('/api/repos');
}

export function createRepo(payload: {
  name: string;
  repoUrl: string;
}): Promise<RepositoryItem> {
  return coreApiFetch<RepositoryItem>('/api/repos', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function deleteRepo(repoId: string): Promise<{ status: string; repoId: string }> {
  return coreApiFetch<{ status: string; repoId: string }>(`/api/repos/${repoId}`, {
    method: 'DELETE',
  });
}

export function fetchRepoMessages(repoId: string): Promise<ChatMessage[]> {
  return coreApiFetch<ChatMessage[]>(`/api/repos/${repoId}/messages`);
}

export function askRepoQuestion(repoId: string, question: string): Promise<ChatMessage> {
  return coreApiFetch<ChatMessage>(`/api/repos/${repoId}/ask`, {
    method: 'POST',
    body: JSON.stringify({ question }),
  });
}