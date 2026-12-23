import {
  Plus,
  FolderGit2,
  Trash2,
  LogOut,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Gauge,
  Code2,
} from 'lucide-react';
import type { QuotaStatus, RepositoryItem, UserProfile } from '../lib/api';

interface RepoSidebarProps {
  repos: RepositoryItem[];
  selectedRepoId: string | null;
  onSelectRepo: (repoId: string) => void;
  onOpenAddModal: () => void;
  onDeleteRepo: (repoId: string) => void;
  quota: QuotaStatus | null;
  user: UserProfile | null;
  onLogout: () => void;
  isPolling: boolean;
}

export function RepoSidebar({
  repos,
  selectedRepoId,
  onSelectRepo,
  onOpenAddModal,
  onDeleteRepo,
  quota,
  user,
  onLogout,
  isPolling,
}: RepoSidebarProps) {
  const quotaPercent = quota
    ? Math.min(100, Math.round((quota.usedToday / Math.max(1, quota.dailyLimit)) * 100))
    : 0;

  const barColor =
    quotaPercent >= 90
      ? 'bg-rose-500'
      : quotaPercent >= 70
      ? 'bg-amber-500'
      : 'bg-indigo-500';

  return (
    <aside className="w-80 shrink-0 border-r border-slate-800 bg-slate-900/70 flex flex-col h-screen">
      {/* Top Brand */}
      <div className="p-4 border-b border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="h-8 w-8 rounded-lg bg-indigo-600/20 border border-indigo-500/40 flex items-center justify-center text-indigo-400">
            <Code2 className="h-4 w-4" />
          </div>
          <div>
            <h1 className="text-sm font-bold text-white leading-tight">DevRAG</h1>
            <p className="text-[11px] text-slate-400">Codebase Intelligence</p>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenAddModal}
          className="flex items-center gap-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 px-3 py-1.5 text-xs font-semibold text-white transition cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
          Add Repo
        </button>
      </div>

      {/* Repo List Header */}
      <div className="px-4 pt-3 pb-2 flex items-center justify-between">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          Repositories ({repos.length})
        </span>
        {isPolling && (
          <span className="flex items-center gap-1 text-[11px] text-amber-400">
            <RefreshCw className="h-3 w-3 animate-spin" />
            Syncing
          </span>
        )}
      </div>

      {/* Repo Items */}
      <div className="flex-1 overflow-y-auto px-2.5 space-y-1.5 pb-3">
        {repos.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-800 p-5 text-center mt-2">
            <FolderGit2 className="h-7 w-7 text-slate-600 mx-auto mb-2" />
            <p className="text-xs text-slate-400">No repositories indexed yet.</p>
            <button
              type="button"
              onClick={onOpenAddModal}
              className="mt-3 text-xs font-medium text-indigo-400 hover:text-indigo-300 cursor-pointer"
            >
              + Index your first Git repo
            </button>
          </div>
        ) : (
          repos.map((repo) => {
            const isSelected = repo.id === selectedRepoId;
            return (
              <div
                key={repo.id}
                onClick={() => onSelectRepo(repo.id)}
                className={`group rounded-xl p-3 border transition cursor-pointer ${
                  isSelected
                    ? 'border-indigo-500/50 bg-indigo-500/10'
                    : 'border-transparent hover:border-slate-800 hover:bg-slate-800/50'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-white truncate">
                      {repo.name}
                    </p>
                    <p className="text-[11px] font-mono text-slate-500 truncate mt-0.5">
                      {repo.repoUrl.replace(/^https?:\/\//, '')}
                    </p>
                  </div>

                  <button
                    type="button"
                    title="Delete repository"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteRepo(repo.id);
                    }}
                    className="opacity-0 group-hover:opacity-100 rounded p-1 text-slate-500 hover:bg-rose-500/15 hover:text-rose-400 transition cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>

                {/* Status Badge + Metrics */}
                <div className="mt-2.5 flex items-center justify-between text-[11px]">
                  {repo.status === 'READY' && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 text-emerald-300 font-medium">
                      <CheckCircle2 className="h-3 w-3" />
                      READY
                    </span>
                  )}
                  {repo.status === 'INDEXING' && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 border border-amber-500/30 px-2 py-0.5 text-amber-300 font-medium">
                      <Loader2 className="h-3 w-3 animate-spin" />
                      INDEXING
                    </span>
                  )}
                  {repo.status === 'FAILED' && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 border border-rose-500/30 px-2 py-0.5 text-rose-300 font-medium">
                      <AlertTriangle className="h-3 w-3" />
                      FAILED
                    </span>
                  )}

                  {repo.status === 'READY' && (
                    <span className="text-slate-500 font-mono">
                      {repo.filesIndexed ?? 0}f &bull; {repo.chunksIndexed ?? 0}c
                    </span>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Bottom Quota + User Footer */}
      <div className="border-t border-slate-800 p-3.5 space-y-3 bg-slate-950/60">
        {quota && (
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-3">
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="flex items-center gap-1.5 text-slate-300 font-medium">
                <Gauge className="h-3.5 w-3.5 text-indigo-400" />
                Daily Ask Quota
              </span>
              <span className="font-mono text-slate-300">
                {quota.remaining}/{quota.dailyLimit} left
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                style={{ width: `${quotaPercent}%` }}
              />
            </div>
          </div>
        )}

        <div className="flex items-center justify-between gap-2 px-1">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-white truncate">
              {user?.fullName || 'Developer'}
            </p>
            <p className="text-[11px] text-slate-500 truncate">{user?.subject}</p>
          </div>
          <button
            type="button"
            onClick={onLogout}
            title="Sign Out"
            className="rounded-lg border border-slate-800 bg-slate-900 hover:bg-slate-800 p-2 text-slate-400 hover:text-white transition cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </aside>
  );
}