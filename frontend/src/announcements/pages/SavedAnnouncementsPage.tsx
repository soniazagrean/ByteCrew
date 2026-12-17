import React from 'react';
import { Link } from 'react-router-dom';
import { FeedCard } from '../components/FeedCard';
import { useBookmarkToggle } from '../hooks/useBookmarkToggle';
import { useSavedAnnouncements } from '../hooks/useSavedAnnouncements';

export function SavedAnnouncementsPage() {
  const saved = useSavedAnnouncements();
  const bookmarks = useBookmarkToggle(saved.setBookmarked);

  return (
      <div className="min-h-screen bg-slate-50 px-4 py-8 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-5xl space-y-6">
          <div>
            <Link
                to="/announcements"
                className="mb-3 inline-flex items-center gap-1 text-sm font-medium text-slate-500 transition-colors hover:text-indigo-600"
            >
              <span aria-hidden="true">←</span>
              Înapoi la anunțuri
            </Link>
            <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">Anunțuri salvate</h1>
            <p className="mt-1 text-sm text-slate-500">
              {saved.isLoading || saved.requiresLogin || saved.error
                  ? 'Anunțurile pe care le-ai marcat ca să revii la ele.'
                  : saved.total === 1
                      ? '1 anunț salvat'
                      : `${saved.total} anunțuri salvate`}
            </p>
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

          {saved.isLoading ? (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {[1, 2].map((skeleton) => (
                    <div
                        key={skeleton}
                        className="h-48 animate-pulse rounded-2xl border border-slate-200 bg-white p-5"
                    />
                ))}
              </div>
          ) : saved.requiresLogin ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
                <p className="text-sm font-semibold text-slate-900">Autentifică-te ca să vezi anunțurile salvate.</p>
                <Link
                    to="/login"
                    className="mt-4 inline-flex rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
                >
                  Autentificare
                </Link>
              </div>
          ) : saved.error ? (
              <div className="rounded-2xl border border-rose-200 bg-white p-8 text-center">
                <p className="text-sm font-semibold text-slate-900">{saved.error}</p>
                <button
                    type="button"
                    onClick={() => void saved.refresh()}
                    className="mt-4 inline-flex rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:border-indigo-200 hover:text-indigo-700"
                >
                  Reîncearcă
                </button>
              </div>
          ) : saved.announcements.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
                <p className="text-sm font-semibold text-slate-900">Nu ai salvat încă niciun anunț.</p>
                <p className="mt-1 text-sm text-slate-500">
                  Apasă pe iconița de semn de carte de pe un anunț ca să-l găsești aici mai târziu.
                </p>
                <Link
                    to="/announcements"
                    className="mt-4 inline-flex rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
                >
                  Vezi anunțurile
                </Link>
              </div>
          ) : (
              <>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {saved.announcements.map((item) => (
                      <FeedCard
                          key={item.id}
                          announcement={item}
                          onToggleBookmark={bookmarks.toggle}
                          isBookmarkPending={bookmarks.isPending(item.id)}
                      />
                  ))}
                </div>
                {saved.hasNextPage && (
                    <div className="flex justify-center">
                      <button
                          type="button"
                          onClick={() => void saved.loadMore()}
                          disabled={saved.isLoadingMore}
                          className="rounded-xl border border-slate-200 bg-white px-5 py-2 text-sm font-semibold text-slate-700 shadow-sm hover:border-indigo-200 hover:text-indigo-700 disabled:opacity-60"
                      >
                        {saved.isLoadingMore ? 'Se încarcă...' : 'Încarcă mai multe'}
                      </button>
                    </div>
                )}
              </>
          )}
        </div>
      </div>
  );
}
