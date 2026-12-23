import { useState } from 'react';
import type { FormEvent } from 'react';
import { X, GitBranch, Loader2, AlertCircle } from 'lucide-react';
import { createRepo } from '../lib/api';
import type { RepositoryItem } from '../lib/api';

interface AddRepoModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: (repo: RepositoryItem) => void;
}

const VALID_GIT_URL = /^https:\/\/(github\.com|gitlab\.com|bitbucket\.org)\/.+/;

export function AddRepoModal({ isOpen, onClose, onCreated }: AddRepoModalProps) {
  const [repoUrl, setRepoUrl] = useState('');
  const [name, setName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleUrlChange = (value: string) => {
    setRepoUrl(value);
    // Agar name khali hai toh URL ke last segment se auto-fill kar do
    if (!name.trim()) {
      const cleaned = value.trim().replace(/\/+$/, '').replace(/\.git$/, '');
      const parts = cleaned.split('/');
      const lastSegment = parts[parts.length - 1];
      if (parts.length >= 5 && lastSegment) {
        setName(lastSegment);
      }
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedUrl = repoUrl.trim();
    const trimmedName = name.trim();

    if (!VALID_GIT_URL.test(trimmedUrl)) {
      setError('Enter a valid public HTTPS GitHub, GitLab, or Bitbucket URL.');
      return;
    }

    setSubmitting(true);
    try {
      const created = await createRepo({ name: trimmedName, repoUrl: trimmedUrl });
      setRepoUrl('');
      setName('');
      onCreated(created);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to queue repository');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs px-4">
      <div className="w-full max-w-lg rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-lg bg-indigo-600/20 border border-indigo-500/40 flex items-center justify-center text-indigo-400">
              <GitBranch className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-white">Index Git Repository</h2>
              <p className="text-xs text-slate-400">
                Async Kafka worker will clone, chunk &amp; embed into isolated ChromaDB
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {error && (
          <div className="mb-4 flex items-start gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-300">
            <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1.5">
              Public Repository URL
            </label>
            <input
              type="url"
              required
              value={repoUrl}
              onChange={(e) => handleUrlChange(e.target.value)}
              placeholder="https://github.com/octocat/Spoon-Knife"
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none font-mono"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1.5">
              Display Name
            </label>
            <input
              type="text"
              required
              minLength={2}
              maxLength={150}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. FastAPI Backend"
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-300 hover:bg-slate-800 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex items-center gap-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 px-4 py-2 text-sm font-semibold text-white cursor-pointer"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {submitting ? 'Queuing...' : 'Start Indexing'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}