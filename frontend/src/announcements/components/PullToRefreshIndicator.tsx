import React from 'react';
import { PULL_REFRESH_THRESHOLD, PullStatus } from '../hooks/feedState';

interface PullToRefreshIndicatorProps {
    distance: number;
    status: PullStatus;
}

const LABELS: Record<PullStatus, string> = {
    idle: '',
    pulling: 'Trage în jos ca să reîmprospătezi',
    ready: 'Eliberează ca să reîmprospătezi',
    refreshing: 'Se reîmprospătează...',
};

export function PullToRefreshIndicator({ distance, status }: PullToRefreshIndicatorProps) {
    const height = status === 'refreshing' ? 48 : distance;
    if (height === 0) return null;

    const rotation = Math.min(distance / PULL_REFRESH_THRESHOLD, 1) * 180;

    return (
        <div
            className="flex items-end justify-center overflow-hidden transition-[height] duration-150 md:hidden"
            style={{ height }}
            aria-live="polite"
        >
            <div className="flex items-center gap-2 pb-2 text-xs font-medium text-slate-500">
                {status === 'refreshing' ? (
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-indigo-500 border-t-transparent" />
                ) : (
                    <span
                        className="inline-block text-base text-indigo-500 transition-transform"
                        style={{ transform: `rotate(${rotation}deg)` }}
                        aria-hidden="true"
                    >
                        ↓
                    </span>
                )}
                <span>{LABELS[status]}</span>
            </div>
        </div>
    );
}
