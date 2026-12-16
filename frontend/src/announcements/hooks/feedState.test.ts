import { describe, expect, it } from 'vitest';
import { AnnouncementItem } from '../components/FeedCard';
import {
    mergeAnnouncements,
    PULL_MAX_DISTANCE,
    PULL_REFRESH_THRESHOLD,
    pullDistance,
    pullStatus,
} from './feedState';

function item(id: string): AnnouncementItem {
    return {
        id,
        title: `Anunț ${id}`,
        description: null,
        url: `https://example.com/${id}`,
        publishedAt: '2026-12-01',
    };
}

describe('mergeAnnouncements', () => {
    it('appends the next page after the current items', () => {
        const merged = mergeAnnouncements([item('a'), item('b')], [item('c'), item('d')]);

        expect(merged.map((announcement) => announcement.id)).toEqual(['a', 'b', 'c', 'd']);
    });

    it('skips items already shown when the feed shifted between pages', () => {
        const merged = mergeAnnouncements([item('a'), item('b')], [item('b'), item('c')]);

        expect(merged.map((announcement) => announcement.id)).toEqual(['a', 'b', 'c']);
    });

    it('keeps the current items when the next page is empty', () => {
        const current = [item('a')];

        expect(mergeAnnouncements(current, [])).toEqual(current);
    });
});

describe('pullDistance', () => {
    it('ignores upward movement', () => {
        expect(pullDistance(-40)).toBe(0);
        expect(pullDistance(0)).toBe(0);
    });

    it('moves the indicator at half the finger speed', () => {
        expect(pullDistance(100)).toBe(50);
    });

    it('stops at the maximum distance', () => {
        expect(pullDistance(1000)).toBe(PULL_MAX_DISTANCE);
    });
});

describe('pullStatus', () => {
    it('is idle without a pull', () => {
        expect(pullStatus(0, false)).toBe('idle');
    });

    it('asks to keep pulling below the threshold', () => {
        expect(pullStatus(PULL_REFRESH_THRESHOLD - 1, false)).toBe('pulling');
    });

    it('is ready to refresh from the threshold on', () => {
        expect(pullStatus(PULL_REFRESH_THRESHOLD, false)).toBe('ready');
    });

    it('shows the refresh in progress whatever the distance', () => {
        expect(pullStatus(0, true)).toBe('refreshing');
    });
});
