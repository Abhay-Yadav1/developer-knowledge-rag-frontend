import { useEffect, useRef, useState } from 'react';
import type { FormEvent, KeyboardEvent } from 'react';
import {
  Send,
  Sparkles,
  FileCode2,
  ExternalLink,
  Zap,
  Loader2,
  AlertCircle,
  Plus,
  ChevronDown,
  ChevronUp,
  GitBranch,
} from 'lucide-react';
import type { ChatMessage, RepositoryItem, SourceCitation } from '../lib/api';

interface ChatWorkspaceProps {
  repo: RepositoryItem | null;
  messages: ChatMessage[];
  loadingMessages: boolean;
  asking: boolean;
  error: string | null;
  quotaRemaining: number | null;
  onAsk: (question: string) => Promise<void>;
  onOpenAddModal: () => void;
}

const STARTER_PROMPTS = [
  'Summarize the overall architecture and key files in this repository.',
  'What is the entry point of this project and how does it work?',
  'List the main functions or classes and where they are defined.',
];

function getCitationPath(src: SourceCitation): string {
  return src.file_path || src.source || src.path || 'unknown-file';
}

function buildGitHubFileLink(repoUrl: string, src: SourceCitation): string | null {
  if (!repoUrl.startsWith('https://github.com/')) return null;
  const base = repoUrl.replace(/\/+$/, '').replace(/\.git$/, '');
  const filePath = getCitationPath(src).replace(/^\/+/, '');
  if (!filePath || filePath === 'unknown-file' || filePath === '__REPO_OVERVIEW__.md') return null;

  const lineAnchor =
    src.start_line && src.end_line
      ? `#L${src.start_line}-L${src.end_line}`
      : src.start_line
      ? `#L${src.start_line}`
      : '';

  return `${base}/blob/HEAD/${filePath}${lineAnchor}`;
}

/**
 * Lightweight answer renderer: fenced ```code``` blocks ko clean dark terminal cards mein dikhata hai
 * bina kisi extra npm package ke.
 */
function FormattedAnswer({ text }: { text: string }) {
  const parts = text.split(/(```[\s\S]*?```)/g);

  return (
    <div className="space-y-2.5 text-sm text-slate-200 leading-relaxed">
      {parts.map((part, idx) => {
        if (part.startsWith('```') && part.endsWith('```')) {
          const inner = part.slice(3, -3);
          const firstNewLine = inner.indexOf('\n');
          const lang = firstNewLine > -1 ? inner.slice(0, firstNewLine).trim() : '';
          const code = firstNewLine > -1 ? inner.slice(firstNewLine + 1) : inner;

          return (
            <div
              key={idx}
              className="rounded-lg border border-slate-800 bg-slate-950 overflow-hidden"
            >
              {lang && (
                <div className="px-3 py-1 text-[10px] uppercase tracking-wider font-mono text-slate-400 border-b border-slate-800 bg-slate-900/70">
                  {lang}
                </div>
              )}
              <pre className="p-3 overflow-x-auto text-xs font-mono text-indigo-200">
                <code>{code.trimEnd()}</code>
              </pre>
            </div>
          );
        }

        if (!part.trim()) return null;
        return (
          <p key={idx} className="whitespace-pre-wrap">
            {part.trim()}
          </p>
        );
      })}
    </div>
  );
}

function CitationList({
  sources,
  repoUrl,
}: {
  sources: SourceCitation[];
  repoUrl: string;
}) {
  const [expanded, setExpanded] = useState(true);

  if (!sources || sources.length === 0) return null;

  return (
    <div className="mt-3 pt-3 border-t border-slate-800/80">
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className="flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-slate-200 cursor-pointer"
      >
        <FileCode2 className="h-3.5 w-3.5 text-indigo-400" />
        Sources ({sources.length})
        {expanded ? (
          <ChevronUp className="h-3.5 w-3.5" />
        ) : (
          <ChevronDown className="h-3.5 w-3.5" />
        )}
      </button>

      {expanded && (
        <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-2">
          {sources.map((src, index) => {
            const path = getCitationPath(src);
            const lines =
              src.start_line && src.end_line
                ? `L${src.start_line}–${src.end_line}`
                : src.start_line
                ? `L${src.start_line}`
                : null;
            const link = buildGitHubFileLink(repoUrl, src);

            return (
              <div
                key={`${path}-${index}`}
                className="rounded-lg border border-slate-800 bg-slate-950/90 px-3 py-2 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="inline-flex h-4 min-w-4 items-center justify-center rounded bg-indigo-500/20 px-1 text-[10px] font-mono font-semibold text-indigo-300">
                      {index + 1}
                    </span>
                    <span
                      className="text-xs font-mono text-slate-200 truncate"
                      title={path}
                    >
                      {path}
                    </span>
                  </div>
                  <div className="mt-0.5 flex items-center gap-2 text-[11px] font-mono text-slate-500">
                    {lines && <span>{lines}</span>}
                    {typeof src.score === 'number' && (
                      <span>score: {src.score.toFixed(2)}</span>
                    )}
                  </div>
                </div>

                {link && (
                  <a
                    href={link}
                    target="_blank"
                    rel="noreferrer"
                    title="Open exact lines on GitHub"
                    className="shrink-0 rounded p-1.5 text-slate-400 hover:bg-slate-800 hover:text-indigo-300 transition"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function ChatWorkspace({
  repo,
  messages,
  loadingMessages,
  asking,
  error,
  quotaRemaining,
  onAsk,
  onOpenAddModal,
}: ChatWorkspaceProps) {
  const [question, setQuestion] = useState('');
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, asking]);

  const handleSubmit = async (e?: FormEvent) => {
    e?.preventDefault();
    const trimmed = question.trim();
    if (!trimmed || asking || !repo || repo.status !== 'READY') return;

    setQuestion('');
    await onAsk(trimmed);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void handleSubmit();
    }
  };

  // State 1: No repository selected yet
  if (!repo) {
    return (
      <main className="flex-1 flex flex-col items-center justify-center p-8 text-center bg-slate-950">
        <div className="max-w-md space-y-4">
          <div className="h-14 w-14 rounded-2xl bg-indigo-600/15 border border-indigo-500/30 flex items-center justify-center text-indigo-400 mx-auto">
            <Sparkles className="h-7 w-7" />
          </div>
          <h2 className="text-xl font-bold text-white">Ask Any Codebase Anything</h2>
          <p className="text-sm text-slate-400 leading-relaxed">
            Index a public Git repository to unlock LangGraph Corrective RAG search with exact file &amp; line-level citations.
          </p>
          <button
            type="button"
            onClick={onOpenAddModal}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 px-4 py-2.5 text-sm font-semibold text-white cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Add Repository
          </button>
        </div>
      </main>
    );
  }

  const quotaExhausted = quotaRemaining !== null && quotaRemaining <= 0;
  const canAsk = repo.status === 'READY' && !asking && !quotaExhausted;

  return (
    <main className="flex-1 flex flex-col h-screen bg-slate-950 min-w-0">
      {/* Workspace Header */}
      <header className="px-6 py-3.5 border-b border-slate-800 bg-slate-900/40 flex items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <GitBranch className="h-4 w-4 text-indigo-400 shrink-0" />
            <h2 className="text-base font-semibold text-white truncate">{repo.name}</h2>
            <span className="text-[11px] font-mono text-slate-500 hidden sm:inline">
              ({repo.id})
            </span>
          </div>
          <a
            href={repo.repoUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-xs font-mono text-slate-400 hover:text-indigo-300 mt-0.5 truncate"
          >
            {repo.repoUrl}
            <ExternalLink className="h-3 w-3 shrink-0" />
          </a>
        </div>

        {repo.status === 'READY' && (
          <div className="hidden md:flex items-center gap-3 text-xs text-slate-400 shrink-0">
            <span className="rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1 font-mono">
              {repo.filesIndexed ?? 0} files
            </span>
            <span className="rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1 font-mono">
              {repo.chunksIndexed ?? 0} chunks
            </span>
          </div>
        )}
      </header>

      {/* Body: INDEXING / FAILED / CHAT */}
      <div className="flex-1 overflow-y-auto px-6 py-6">
        {repo.status === 'INDEXING' ? (
          <div className="max-w-lg mx-auto mt-16 rounded-2xl border border-amber-500/30 bg-amber-500/5 p-8 text-center space-y-3">
            <Loader2 className="h-10 w-10 text-amber-400 animate-spin mx-auto" />
            <h3 className="text-lg font-semibold text-white">Indexing Repository...</h3>
            <p className="text-sm text-slate-400 leading-relaxed">
              The Kafka ingestion worker is cloning <span className="font-mono text-slate-200">{repo.name}</span>, splitting code into chunks, and generating FastEmbed vectors in ChromaDB. This screen updates automatically.
            </p>
          </div>
        ) : repo.status === 'FAILED' ? (
          <div className="max-w-lg mx-auto mt-16 rounded-2xl border border-rose-500/30 bg-rose-500/5 p-8 text-center space-y-3">
            <AlertCircle className="h-10 w-10 text-rose-400 mx-auto" />
            <h3 className="text-lg font-semibold text-white">Indexing Failed</h3>
            <p className="text-sm text-rose-300 font-mono">
              {repo.errorMessage || 'Unknown ingestion error occurred in worker.'}
            </p>
          </div>
        ) : loadingMessages ? (
          <div className="flex items-center justify-center h-40 text-sm text-slate-400 gap-2">
            <Loader2 className="h-4 w-4 animate-spin text-indigo-400" />
            Loading conversation history...
          </div>
        ) : (
          <div className="max-w-4xl mx-auto space-y-6">
            {messages.length === 0 && !asking && (
              <div className="py-10 text-center space-y-5">
                <div className="inline-flex items-center gap-2 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3.5 py-1 text-xs text-indigo-300">
                  <Sparkles className="h-3.5 w-3.5" />
                  Repository Ready &bull; Ask a Technical Question
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-left">
                  {STARTER_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      disabled={!canAsk}
                      onClick={() => void onAsk(prompt)}
                      className="rounded-xl border border-slate-800 bg-slate-900/70 hover:border-indigo-500/40 hover:bg-slate-900 p-3.5 text-xs text-slate-300 leading-relaxed transition cursor-pointer disabled:opacity-50"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((msg) => (
              <div key={msg.messageId} className="space-y-3">
                {/* User Question */}
                <div className="flex justify-end">
                  <div className="max-w-2xl rounded-2xl rounded-tr-sm bg-indigo-600 px-4 py-3 text-sm text-white shadow">
                    {msg.question}
                  </div>
                </div>

                {/* Assistant Answer + Citations */}
                <div className="rounded-2xl rounded-tl-sm border border-slate-800 bg-slate-900/80 p-5 shadow">
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="text-xs font-semibold text-indigo-400 flex items-center gap-1.5">
                      <Sparkles className="h-3.5 w-3.5" />
                      DevRAG Agent
                    </span>
                    <div className="flex items-center gap-2">
                      {msg.cached && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                          <Zap className="h-2.5 w-2.5" />
                          Redis Cache Hit
                        </span>
                      )}
                      {msg.createdAt && (
                        <span className="text-[11px] text-slate-500">
                          {new Date(msg.createdAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      )}
                    </div>
                  </div>

                  <FormattedAnswer text={msg.answer} />
                  <CitationList sources={msg.sources} repoUrl={repo.repoUrl} />
                </div>
              </div>
            ))}

            {asking && (
              <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 flex items-center gap-3 text-sm text-slate-300">
                <Loader2 className="h-4 w-4 animate-spin text-indigo-400 shrink-0" />
                Searching vector store &amp; running LangGraph Corrective RAG...
              </div>
            )}

            {error && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-sm text-rose-300">
                <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div ref={bottomRef} />
          </div>
        )}
      </div>

      {/* Bottom Chat Input Bar */}
      <form
        onSubmit={handleSubmit}
        className="border-t border-slate-800 bg-slate-900/50 px-6 py-4"
      >
        <div className="max-w-4xl mx-auto">
          <div className="flex items-end gap-3 rounded-xl border border-slate-700 bg-slate-950 p-2 focus-within:border-indigo-500 transition">
            <textarea
              rows={1}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              onKeyDown={handleKeyDown}
              disabled={!canAsk}
              placeholder={
                repo.status !== 'READY'
                  ? 'Waiting for repository indexing to finish...'
                  : quotaExhausted
                  ? 'Daily question quota reached. Try again tomorrow.'
                  : `Ask a question about ${repo.name}... (Enter to send)`
              }
              className="flex-1 resize-none bg-transparent px-2.5 py-2 text-sm text-white placeholder-slate-500 focus:outline-none disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={!canAsk || !question.trim()}
              className="flex items-center gap-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 px-4 py-2 text-sm font-semibold text-white transition cursor-pointer"
            >
              <Send className="h-4 w-4" />
              Ask
            </button>
          </div>
        </div>
      </form>
    </main>
  );
}