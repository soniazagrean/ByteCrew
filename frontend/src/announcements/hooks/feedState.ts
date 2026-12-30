import { AnnouncementItem } from '../components/FeedCard';

export const PULL_REFRESH_THRESHOLD = 70;
export const PULL_MAX_DISTANCE = 120;

export type PullStatus = 'idle' | 'pulling' | 'ready' | 'refreshing';

export function mergeAnnouncements(
    current: AnnouncementItem[],
    incoming: AnnouncementItem[],
): AnnouncementItem[] {
    const known = new Set(current.map((item) => item.id));
    return [...current, ...incoming.filter((item) => !known.has(item.id))];
}

export function pullDistance(deltaY: number): number {
    if (deltaY <= 0) return 0;
    return Math.min(Math.round(deltaY * 0.5), PULL_MAX_DISTANCE);
}

export function pullStatus(distance: number, isRefreshing: boolean): PullStatus {
    if (isRefreshing) return 'refreshing';
    if (distance >= PULL_REFRESH_THRESHOLD) return 'ready';
    if (distance > 0) return 'pulling';
    return 'idle';
}
