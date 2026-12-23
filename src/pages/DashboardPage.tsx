import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  ApiError,
  askRepoQuestion,
  deleteRepo,
  fetchQuota,
  fetchRepoMessages,
  fetchRepos,
} from '../lib/api';
import type { ChatMessage, QuotaStatus, RepositoryItem } from '../lib/api';
import { RepoSidebar } from '../components/RepoSidebar';
import { ChatWorkspace } from '../components/ChatWorkspace';
import { AddRepoModal } from '../components/AddRepoModal';

export function DashboardPage() {
  const { user, logout } = useAuth();

  const [repos, setRepos] = useState<RepositoryItem[]>([]);
  const [selectedRepoId, setSelectedRepoId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [quota, setQuota] = useState<QuotaStatus | null>(null);

  const [loadingMessages, setLoadingMessages] = useState(false);
  const [asking, setAsking] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  const handleApiFailure = useCallback(
    (err: unknown) => {
      if (err instanceof ApiError && err.status === 401) {
        logout();
      }
    },
    [logout]
  );

  const loadRepos = useCallback(async () => {
    try {
      const list = await fetchRepos();
      setRepos(list);
      setSelectedRepoId((current) => {
        if (current && list.some((r) => r.id === current)) return current;
        return list.length > 0 ? list[0].id : null;
      });
    } catch (err) {
      handleApiFailure(err);
    }
  }, [handleApiFailure]);

  const loadQuota = useCallback(async () => {
    try {
      const q = await fetchQuota();
      setQuota(q);
    } catch (err) {
      handleApiFailure(err);
    }
  }, [handleApiFailure]);

  // Initial load: repos + Redis daily quota
  useEffect(() => {
    void loadRepos();
    void loadQuota();
  }, [loadRepos, loadQuota]);

  // Conditional auto-polling: sirf tab jab koi repo INDEXING state mein ho
  const hasIndexingRepo = useMemo(
    () => repos.some((r) => r.status === 'INDEXING'),
    [repos]
  );

  useEffect(() => {
    if (!hasIndexingRepo) return;
    const timer = window.setInterval(() => {
      void loadRepos();
    }, 3000);
    return () => window.clearInterval(timer);
  }, [hasIndexingRepo, loadRepos]);

  const selectedRepo = useMemo(
    () => repos.find((r) => r.id === selectedRepoId) ?? null,
    [repos, selectedRepoId]
  );

  // Selected repo READY hote hi uski MySQL chat history load karo
  useEffect(() => {
    setChatError(null);
    if (!selectedRepo || selectedRepo.status !== 'READY') {
      setMessages([]);
      return;
    }

    let cancelled = false;
    setLoadingMessages(true);
    fetchRepoMessages(selectedRepo.id)
      .then((history) => {
        if (!cancelled) setMessages(history);
      })
      .catch((err) => {
        handleApiFailure(err);
        if (!cancelled) {
          setChatError(err instanceof Error ? err.message : 'Failed to load chat history');
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingMessages(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedRepo?.id, selectedRepo?.status, handleApiFailure]);

  const handleRepoCreated = (created: RepositoryItem) => {
    setRepos((prev) => [created, ...prev]);
    setSelectedRepoId(created.id);
    setMessages([]);
  };

  const handleDeleteRepo = async (repoId: string) => {
    const confirmed = window.confirm(
      'Delete this repository and its saved chat history?'
    );
    if (!confirmed) return;

    try {
      await deleteRepo(repoId);
      setRepos((prev) => {
        const next = prev.filter((r) => r.id !== repoId);
        if (selectedRepoId === repoId) {
          setSelectedRepoId(next.length > 0 ? next[0].id : null);
        }
        return next;
      });
    } catch (err) {
      handleApiFailure(err);
      setChatError(err instanceof Error ? err.message : 'Failed to delete repository');
    }
  };

  const handleAsk = async (question: string) => {
    if (!selectedRepo) return;
    setChatError(null);
    setAsking(true);

    try {
      const response = await askRepoQuestion(selectedRepo.id, question);
      setMessages((prev) => [...prev, response]);

      if (response.remainingQuota !== null) {
        setQuota((prev) =>
          prev
            ? {
                ...prev,
                remaining: response.remainingQuota as number,
                usedToday: Math.max(0, prev.dailyLimit - (response.remainingQuota as number)),
              }
            : prev
        );
      }
    } catch (err) {
      handleApiFailure(err);
      setChatError(err instanceof Error ? err.message : 'Failed to get answer');
      // 429 rate-limit hone par Redis quota refresh kar lo
      void loadQuota();
    } finally {
      setAsking(false);
    }
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-slate-950 text-slate-100">
      <RepoSidebar
        repos={repos}
        selectedRepoId={selectedRepoId}
        onSelectRepo={setSelectedRepoId}
        onOpenAddModal={() => setIsAddModalOpen(true)}
        onDeleteRepo={(id) => void handleDeleteRepo(id)}
        quota={quota}
        user={user}
        onLogout={logout}
        isPolling={hasIndexingRepo}
      />

      <ChatWorkspace
        repo={selectedRepo}
        messages={messages}
        loadingMessages={loadingMessages}
        asking={asking}
        error={chatError}
        quotaRemaining={quota?.remaining ?? null}
        onAsk={handleAsk}
        onOpenAddModal={() => setIsAddModalOpen(true)}
      />

      <AddRepoModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onCreated={handleRepoCreated}
      />
    </div>
  );
}