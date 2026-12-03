import React from 'react';

export interface AnnouncementItem {
    id: string;
    title: string;
    description: string | null;
    url: string;
    faculty?: string;
    source?: string;
    imageUrl?: string | null;
    publishedAt: string; // YYYY-MM-DD sau ISO string
}

export interface FeedCardProps {
    announcement: AnnouncementItem;
    /** Permite forțarea badge-ului "Nou"; dacă lipsește, se calculează automat (ultimele 48h). */
    isNew?: boolean;
}

function isRecentAnnouncement(publishedAt: string, hoursThreshold = 48): boolean {
    const publishedDate = new Date(publishedAt);
    if (Number.isNaN(publishedDate.getTime())) return false;

    const now = new Date();
    const diffMs = now.getTime() - publishedDate.getTime();
    const thresholdMs = hoursThreshold * 60 * 60 * 1000;

    // Considerăm "nou" orice anunț publicat în ultimele 48h (inclusiv azi)
    return diffMs >= -24 * 60 * 60 * 1000 && diffMs <= thresholdMs;
}

function formatDate(dateString: string): string {
    const date = new Date(dateString);
    if (Number.isNaN(date.getTime())) return dateString;

    return date.toLocaleDateString('ro-RO', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
    });
}

export function FeedCard({ announcement, isNew }: FeedCardProps) {
    const showNewBadge = isNew ?? isRecentAnnouncement(announcement.publishedAt);

    return (
        <article className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-all hover:border-indigo-200 hover:shadow-md">
            <div>
                {/* Rândul de sus: Data + Badge Facultate/Sursă + Badge "Nou" */}
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                        <time dateTime={announcement.publishedAt} className="font-medium text-slate-600">
                            {formatDate(announcement.publishedAt)}
                        </time>
                        {announcement.faculty && (
                            <>
                                <span aria-hidden="true">•</span>
                                <span className="rounded-md bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
                  {announcement.faculty}
                </span>
                            </>
                        )}
                    </div>

                    {showNewBadge && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700 ring-1 ring-inset ring-indigo-600/20">
              <span className="h-1.5 w-1.5 rounded-full bg-indigo-600" />
              Nou
            </span>
                    )}
                </div>

                {/* Titlul anunțului */}
                <h3 className="mb-2 text-base font-bold leading-snug text-slate-900 transition-colors group-hover:text-indigo-600">
                    <a
                        href={announcement.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="focus:outline-none focus:underline"
                    >
                        {announcement.title}
                    </a>
                </h3>

                {/* Snippet / Descriere */}
                {announcement.description && (
                    <p className="line-clamp-3 text-sm leading-relaxed text-slate-600">
                        {announcement.description}
                    </p>
                )}
            </div>

            {/* Footer card: Link către sursa originală */}
            <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
        <span className="truncate text-xs text-slate-400">
          {announcement.source || 'Sursă oficială'}
        </span>

                <a
                    href={announcement.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 transition-colors hover:text-indigo-700"
                >
                    Citește sursa
                    <span aria-hidden="true">↗</span>
                </a>
            </div>
        </article>
    );
}