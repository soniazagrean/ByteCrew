import React from 'react';
import { CampusEvent, EventTypeValue } from '../api/events.api';

export interface EventCardProps {
    event: CampusEvent;
}

const TYPE_BADGES: Record<EventTypeValue, { label: string; badgeClass: string }> = {
    EVENT: {
        label: 'Eveniment',
        badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    },
    HACKATHON: {
        label: 'Hackathon',
        badgeClass: 'bg-purple-50 text-purple-700 border-purple-200',
    },
    SOCIAL_GATHERING: {
        label: 'Social Gathering',
        badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
    },
    WORKSHOP: {
        label: 'Workshop',
        badgeClass: 'bg-sky-50 text-sky-700 border-sky-200',
    },
    CONFERENCE: {
        label: 'Conferință',
        badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    },
};

function formatEventDateTime(startIso: string, endIso: string | null): string {
    const start = new Date(startIso);
    const datePart = start.toLocaleDateString('ro-RO', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
    });
    const startTime = start.toLocaleTimeString('ro-RO', {
        hour: '2-digit',
        minute: '2-digit',
    });

    if (!endIso) {
        return `${datePart} • ${startTime}`;
    }

    const end = new Date(endIso);
    const sameDay = start.toDateString() === end.toDateString();
    const endTime = end.toLocaleTimeString('ro-RO', {
        hour: '2-digit',
        minute: '2-digit',
    });

    if (sameDay) {
        return `${datePart} • ${startTime} – ${endTime}`;
    }

    const endDatePart = end.toLocaleDateString('ro-RO', {
        day: 'numeric',
        month: 'short',
    });
    return `${datePart}, ${startTime} – ${endDatePart}, ${endTime}`;
}

export function EventCard({ event }: EventCardProps) {
    const badge = TYPE_BADGES[event.type] ?? {
        label: event.type,
        badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
    };
    const formattedDate = formatEventDateTime(event.startsAt, event.endsAt);

    return (
        <article className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition-all hover:border-indigo-200 hover:shadow-md">
        <div>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <span
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${badge.badgeClass}`}
>
    {badge.label}
    </span>

    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600">
    <svg
        className="h-3.5 w-3.5 text-indigo-500"
    fill="none"
    viewBox="0 0 24 24"
    strokeWidth={2}
    stroke="currentColor"
    >
    <path
        strokeLinecap="round"
    strokeLinejoin="round"
    d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 0 1 2.25-2.25h13.5A2.25 2.25 0 0 1 21 7.5v11.25m-18 0A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75m-18 0v-7.5A2.25 2.25 0 0 1 5.25 9h13.5A2.25 2.25 0 0 1 21 11.25v7.5"
        />
        </svg>
    {formattedDate}
    </span>
    </div>

    <h3 className="text-lg font-bold text-slate-900">{event.title}</h3>

    {event.description && (
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
            {event.description}
            </p>
    )}

    {(event.organizer || event.location) && (
        <div className="mt-4 space-y-2 rounded-xl bg-slate-50 p-3 text-xs text-slate-700">
            {event.organizer && (
                    <div className="flex items-start gap-2">
                    <span className="font-semibold text-slate-500">Organizator:</span>
    <span className="font-medium text-slate-900">{event.organizer}</span>
        </div>
    )}

        {event.location && (
            <div className="flex items-start gap-2">
            <span className="font-semibold text-slate-500">Locație:</span>
        <span>{event.location}</span>
        </div>
        )}
        </div>
    )}
    </div>

    {event.registrationUrl && (
        <div className="mt-4 flex justify-end border-t border-slate-100 pt-3">
        <a
            href={event.registrationUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 transition-colors hover:bg-indigo-100"
            >
            Detalii & Înscriere
            <svg
        className="h-3.5 w-3.5"
        fill="none"
        viewBox="0 0 24 24"
        strokeWidth={2}
        stroke="currentColor"
        >
        <path
            strokeLinecap="round"
        strokeLinejoin="round"
        d="M13.5 6H5.25A2.25 2.25 0 0 0 3 8.25v10.5A2.25 2.25 0 0 0 5.25 21h10.5A2.25 2.25 0 0 0 18 18.75V10.5m-10.5 6L21 3m0 0h-5.25M21 3v5.25"
            />
            </svg>
            </a>
            </div>
    )}
    </article>
);
}