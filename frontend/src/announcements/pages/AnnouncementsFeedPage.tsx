import React from 'react';
import { Link } from 'react-router-dom';
import { FeedCard } from '../components/FeedCard';
import { useAnnouncements } from '../hooks/useAnnouncements';
import { useBookmarkToggle } from '../hooks/useBookmarkToggle';

export function AnnouncementsFeedPage() {
  const { announcements, isLoading, isUsingMockData, setBookmarked } = useAnnouncements();
  const bookmarks = useBookmarkToggle(setBookmarked);

  return (
      <div className="min-h-screen bg-slate-50 px-4 py-8 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-5xl space-y-6">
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

          {isLoading ? (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {[1, 2].map((skeleton) => (
                    <div
                        key={skeleton}
                        className="h-48 animate-pulse rounded-2xl border border-slate-200 bg-white p-5"
                    />
                ))}
              </div>
          ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {announcements.map((item) => (
                    <FeedCard
                        key={item.id}
                        announcement={item}
                        onToggleBookmark={isUsingMockData ? undefined : bookmarks.toggle}
                        isBookmarkPending={bookmarks.isPending(item.id)}
                    />
                ))}
              </div>
          )}
        </div>
      </div>
  );
}
