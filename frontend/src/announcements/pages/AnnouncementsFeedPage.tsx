import React from 'react';
import { FeedCard } from '../components/FeedCard';
import { useAnnouncements } from '../hooks/useAnnouncements';

export function AnnouncementsFeedPage() {
  const { announcements, isLoading } = useAnnouncements();

  return (
      <div className="min-h-screen bg-slate-50 px-4 py-8 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-5xl space-y-6">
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
                    <FeedCard key={item.id} announcement={item} />
                ))}
              </div>
          )}
        </div>
      </div>
  );
}