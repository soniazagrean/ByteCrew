import React, { FormEvent, useEffect, useState } from 'react';
import { CampusReel, REEL_COMMENT_MAX_LENGTH, ReelComment, reelsApi } from '../api/reels.api';

export interface CommentsSheetProps {
  reel: CampusReel | null;
  currentUserId?: string | null;
  onClose: () => void;
  onCountChange: (reelId: string, commentCount: number) => void;
}

const relativeTime = new Intl.RelativeTimeFormat('ro-RO', { numeric: 'auto' });

function timeAgo(iso: string): string {
  const minutes = Math.round((new Date(iso).getTime() - Date.now()) / 60_000);
  if (Math.abs(minutes) < 60) return relativeTime.format(minutes, 'minute');
  if (Math.abs(minutes) < 60 * 24) return relativeTime.format(Math.round(minutes / 60), 'hour');
  return relativeTime.format(Math.round(minutes / (60 * 24)), 'day');
}

export function CommentsSheet({ reel, currentUserId, onClose, onCountChange }: CommentsSheetProps) {
  const [comments, setComments] = useState<ReelComment[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState('');

  const reelId = reel?.id;
  const isDemoReel = Boolean(reelId?.startsWith('demo-'));

  useEffect(() => {
    setComments([]);
    setNextCursor(null);
    setError(null);
    setDraft('');
    if (!reelId || reelId.startsWith('demo-')) return;

    let cancelled = false;
    setIsLoading(true);
    reelsApi
      .listComments(reelId)
      .then((page) => {
        if (cancelled) return;
        setComments(page.items);
        setNextCursor(page.nextCursor);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Nu s-au putut încărca comentariile.');
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [reelId]);

  useEffect(() => {
    if (!reelId) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [reelId, onClose]);

  if (!reel) return null;

  const loadMore = async () => {
    if (!nextCursor || isLoading) return;
    setIsLoading(true);
    try {
      const page = await reelsApi.listComments(reel.id, nextCursor);
      setComments((prev) => [...prev, ...page.items]);
      setNextCursor(page.nextCursor);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Nu s-au putut încărca comentariile.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const body = draft.trim();
    if (!body || isSubmitting) return;
    setIsSubmitting(true);
    setError(null);
    try {
      const created = await reelsApi.addComment(reel.id, body);
      setComments((prev) => [created, ...prev]);
      setDraft('');
      onCountChange(reel.id, reel.commentCount + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Comentariul nu a putut fi trimis.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (comment: ReelComment) => {
    setError(null);
    try {
      await reelsApi.deleteComment(reel.id, comment.id);
      setComments((prev) => prev.filter((c) => c.id !== comment.id));
      onCountChange(reel.id, Math.max(0, reel.commentCount - 1));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Comentariul nu a putut fi șters.');
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/40" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="comments-sheet-title"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[70dvh] w-full max-w-[440px] flex-col rounded-t-2xl bg-white shadow-2xl"
      >
        <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-slate-200" />
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
          <h2 id="comments-sheet-title" className="text-sm font-semibold text-slate-900">
            Comentarii <span className="text-slate-400">· {reel.commentCount}</span>
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Închide comentariile"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="min-h-[8rem] flex-1 space-y-3 overflow-y-auto px-4 py-3">
          {isDemoReel ? (
            <p className="py-6 text-center text-xs text-slate-500">
              Comentariile nu sunt disponibile pentru reel-urile demo.
            </p>
          ) : comments.length === 0 && !isLoading ? (
            <p className="py-6 text-center text-xs text-slate-500">
              Niciun comentariu încă. Fii primul care comentează!
            </p>
          ) : (
            comments.map((comment) => {
              const name = comment.authorName ?? comment.authorId.slice(0, 8);
              return (
                <div key={comment.id} className="group flex gap-2.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-xs font-bold uppercase text-indigo-700">
                    {name.charAt(0)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs text-slate-500">
                      <span className="font-semibold text-slate-800">@{name}</span>
                      {comment.authorId === reel.authorId && (
                        <span className="ml-1.5 rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700">
                          Autor
                        </span>
                      )}
                      <span className="ml-1.5">{timeAgo(comment.createdAt)}</span>
                    </p>
                    <p className="whitespace-pre-line break-words text-sm text-slate-900">{comment.body}</p>
                  </div>
                  {currentUserId === comment.authorId && (
                    <button
                      type="button"
                      onClick={() => void handleDelete(comment)}
                      aria-label="Șterge comentariul"
                      className="self-start rounded-lg p-1 text-slate-300 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="m14.74 9-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 0 1-2.244 2.077H8.084a2.25 2.25 0 0 1-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 0 0-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 0 1 3.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 0 0-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 0 0-7.5 0" />
                      </svg>
                    </button>
                  )}
                </div>
              );
            })
          )}

          {isLoading && (
            <div className="flex justify-center py-3">
              <span className="h-5 w-5 animate-spin rounded-full border-2 border-indigo-500 border-t-transparent" />
            </div>
          )}
          {nextCursor && !isLoading && (
            <button
              type="button"
              onClick={() => void loadMore()}
              className="w-full rounded-lg py-2 text-xs font-medium text-indigo-600 hover:bg-indigo-50"
            >
              Încarcă mai multe comentarii
            </button>
          )}
        </div>

        {error && <p className="px-4 pb-1 text-xs text-rose-600">{error}</p>}

        <form onSubmit={handleSubmit} className="flex items-center gap-2 border-t border-slate-100 px-3 py-3">
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            maxLength={REEL_COMMENT_MAX_LENGTH}
            disabled={isDemoReel}
            placeholder="Adaugă un comentariu..."
            aria-label="Comentariu nou"
            className="flex-1 rounded-full border border-slate-200 px-4 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none disabled:bg-slate-50"
          />
          <button
            type="submit"
            disabled={!draft.trim() || isSubmitting || isDemoReel}
            className="rounded-full bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-indigo-500 disabled:opacity-40"
          >
            {isSubmitting ? '...' : 'Trimite'}
          </button>
        </form>
      </div>
    </div>
  );
}
