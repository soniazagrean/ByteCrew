import { useCallback, useRef, useState } from 'react';
import { announcementsApi, bookmarkErrorMessage } from '../api/announcements.api';
import { AnnouncementItem } from '../components/FeedCard';

export function useBookmarkToggle(onChange: (announcementId: string, isBookmarked: boolean) => void) {
    const pendingRef = useRef(new Set<string>());
    const [pendingIds, setPendingIds] = useState<ReadonlySet<string>>(new Set());
    const [error, setError] = useState<string | null>(null);

    const setPending = useCallback((announcementId: string, pending: boolean) => {
        if (pending) {
            pendingRef.current.add(announcementId);
        } else {
            pendingRef.current.delete(announcementId);
        }
        setPendingIds(new Set(pendingRef.current));
    }, []);

    const toggle = useCallback(
        async (announcement: AnnouncementItem) => {
            if (pendingRef.current.has(announcement.id)) return;

            const next = !announcement.isBookmarked;
            setError(null);
            setPending(announcement.id, true);
            onChange(announcement.id, next);

            try {
                if (next) {
                    await announcementsApi.addBookmark(announcement.id);
                } else {
                    await announcementsApi.removeBookmark(announcement.id);
                }
            } catch (err) {
                onChange(announcement.id, !next);
                setError(bookmarkErrorMessage(err));
            } finally {
                setPending(announcement.id, false);
            }
        },
        [onChange, setPending],
    );

    const isPending = useCallback((announcementId: string) => pendingIds.has(announcementId), [pendingIds]);

    return {
        toggle,
        isPending,
        error,
        clearError: () => setError(null),
    };
}
