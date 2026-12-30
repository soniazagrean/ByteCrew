import React, { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { FeedCard } from '../components/FeedCard';
import { PullToRefreshIndicator } from '../components/PullToRefreshIndicator';
import { useAnnouncements } from '../hooks/useAnnouncements';
import { useBookmarkToggle } from '../hooks/useBookmarkToggle';
import { useInfiniteScroll } from '../hooks/useInfiniteScroll';
import { usePullToRefresh } from '../hooks/usePullToRefresh';
import { useAcademicPreferences } from '../../preferences';

function SkeletonGrid({ count }: { count: number }) {
  return (
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2" aria-hidden="true">
        {Array.from({ length: count }, (_, index) => (
            <div
                key={index}
                className="h-48 animate-pulse rounded-2xl border border-slate-200 bg-white p-5"
            />
        ))}
      </div>
  );
}

function RefreshIcon({ spinning }: { spinning: boolean }) {
  return (
      <svg
          viewBox="0 0 24 24"
          className={`h-4 w-4 ${spinning ? 'animate-spin' : ''}`}
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
      >
        <path d="M20 11a8 8 0 0 0-14.9-4M4 5v4h4" />
        <path d="M4 13a8 8 0 0 0 14.9 4M20 19v-4h-4" />
      </svg>
  );
}

export function AnnouncementsFeedPage() {
  const feed = useAnnouncements();
  const bookmarks = useBookmarkToggle(feed.setBookmarked);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const { preferences, hasPreferences } = useAcademicPreferences();
  const [onlyMyProfile, setOnlyMyProfile] = useState<boolean>(hasPreferences);

  const visibleAnnouncements =
      onlyMyProfile && hasPreferences
          ? feed.announcements.filter((item) => {
            const haystack = JSON.stringify(item).toLowerCase();
            const tokens = [
              preferences.faculty,
              preferences.specialization,
              preferences.studyYear ? `anul ${preferences.studyYear}` : '',
            ]
                .filter(Boolean)
                .map((t) => t.toLowerCase());
            return tokens.some((token) => haystack.includes(token));
          })
          : feed.announcements;

  const canLoadMore =
      !feed.isLoading && !feed.isLoadingMore && !feed.loadMoreError && !feed.error && feed.hasNextPage;
  useInfiniteScroll(sentinelRef, () => void feed.loadMore(), canLoadMore);

  const pull = usePullToRefresh(feed.refresh, feed.isRefreshing, feed.isLoading);

  return (
      <div className="min-h-screen bg-slate-50 px-4 py-8 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-5xl space-y-6">
          <PullToRefreshIndicator distance={pull.distance} status={pull.status} />

          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="mb-2 inline-block rounded-full bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-600">
                UBB Cluj • Noutăți & Anunțuri
              </span>
              <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
                Anunțuri Facultate
              </h1>
              <p className="mt-1 text-sm text-slate-500">
                Ultimele comunicări oficiale și informații utile pentru studenți
              </p>
            </div>
            <div className="flex items-center gap-2">
              {hasPreferences && (
                  <button
                      type="button"
                      onClick={() => setOnlyMyProfile((prev) => !prev)}
                      className={`rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                          onlyMyProfile
                              ? 'border-indigo-200 bg-indigo-50 text-indigo-700'
                              : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                  >
                    {onlyMyProfile ? 'Profilul meu' : 'Toate anunțurile'}
                  </button>
              )}
              <button
                  type="button"
                  onClick={() => void feed.refresh()}
                  disabled={feed.isLoading || feed.isRefreshing}
                  aria-label="Reîmprospătează anunțurile"
                  title="Reîmprospătează"
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 shadow-sm transition-colors hover:border-indigo-200 hover:text-indigo-700 disabled:opacity-60"
              >
                <RefreshIcon spinning={feed.isRefreshing} />
                <span className="hidden sm:inline">Reîmprospătează</span>
              </button>
              <Link
                  to="/announcements/saved"
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm transition-colors hover:border-indigo-200 hover:text-indigo-700"
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden="true">
                  <path d="M6 3.75h12a.75.75 0 0 1 .75.75v16.03a.5.5 0 0 1-.79.41L12 16.75l-5.96 4.19a.5.5 0 0 1-.79-.41V4.5A.75.75 0 0 1 6 3.75Z" />
                </svg>
                Salvate
              </Link>
            </div>
          </div>

          {bookmarks.error && (
              <div
                  role="alert"
                  className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
              >
                <span>{bookmarks.error}</span>
                <button
                    type="button"
                    onClick={bookmarks.clearError}
                    className="text-xs font-semibold text-rose-700 hover:text-rose-900"
                >
                  Închide
                </button>
              </div>
          )}

          {feed.refreshError && (
              <div
                  role="alert"
                  className="flex items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800"
              >
                <span>Nu am putut reîmprospăta anunțurile. Vezi în continuare lista anterioară.</span>
                <button
                    type="button"
                    onClick={feed.dismissRefreshError}
                    className="text-xs font-semibold text-amber-800 hover:text-amber-950"
                >
                  Închide
                </button>
              </div>
          )}

          {feed.isLoading ? (
              <div role="status" aria-label="Se încarcă anunțurile">
                <SkeletonGrid count={4} />
              </div>
          ) : feed.error === 'unauthorized' ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
                <p className="text-sm font-semibold text-slate-900">Autentifică-te ca să vezi anunțurile facultății.</p>
                <Link
                    to="/login"
                    className="mt-4 inline-flex rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
                >
                  Autentificare
                </Link>
              </div>
          ) : feed.error ? (
              <div className="rounded-2xl border border-rose-200 bg-white p-8 text-center">
                <p className="text-sm font-semibold text-slate-900">Nu am putut încărca anunțurile.</p>
                <p className="mt-1 text-sm text-slate-500">Verifică conexiunea și încearcă din nou.</p>
                <button
                    type="button"
                    onClick={() => void feed.refresh()}
                    className="mt-4 inline-flex rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:border-indigo-200 hover:text-indigo-700"
                >
                  Reîncearcă
                </button>
              </div>
          ) : visibleAnnouncements.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
                <p className="text-sm font-semibold text-slate-900">Nu există anunțuri momentan.</p>
                <p className="mt-1 text-sm text-slate-500">
                  {onlyMyProfile
                      ? 'Nu am găsit anunțuri specifice profilului tău academic. Poți afișa toate anunțurile.'
                      : 'Anunțurile noi de pe site-ul facultății apar aici automat.'}
                </p>
                {onlyMyProfile ? (
                    <button
                        type="button"
                        onClick={() => setOnlyMyProfile(false)}
                        className="mt-4 inline-flex rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2 text-sm font-semibold text-indigo-700 hover:bg-indigo-100"
                    >
                      Arată toate anunțurile
                    </button>
                ) : (
                    <button
                        type="button"
                        onClick={() => void feed.refresh()}
                        className="mt-4 inline-flex rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:border-indigo-200 hover:text-indigo-700"
                    >
                      Reîmprospătează
                    </button>
                )}
              </div>
          ) : (
              <>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {visibleAnnouncements.map((item) => (
                      <FeedCard
                          key={item.id}
                          announcement={item}
                          onToggleBookmark={bookmarks.toggle}
                          isBookmarkPending={bookmarks.isPending(item.id)}
                      />
                  ))}
                </div>

                <div ref={sentinelRef} className="h-px" aria-hidden="true" />

                {feed.isLoadingMore && (
                    <div role="status" aria-label="Se încarcă mai multe anunțuri">
                      <SkeletonGrid count={2} />
                    </div>
                )}

                {feed.loadMoreError && (
                    <div className="flex flex-col items-center gap-2 py-4 text-center">
                      <p className="text-sm text-slate-600">Nu am putut încărca mai multe anunțuri.</p>
                      <button
                          type="button"
                          onClick={() => void feed.loadMore()}
                          className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:border-indigo-200 hover:text-indigo-700"
                      >
                        Reîncearcă
                      </button>
                    </div>
                )}

                {!feed.hasNextPage && !feed.isLoadingMore && (
                    <p className="py-4 text-center text-xs font-medium text-slate-400">
                      Ai văzut toate anunțurile.
                    </p>
                )}
              </>
          )}
        </div>
      </div>
  );
}