import { useCallback, useEffect, useState } from 'react';
import { announcementsApi, AnnouncementsApiError } from '../api/announcements.api';
import { AnnouncementItem } from '../components/FeedCard';

const PAGE_SIZE = 20;

export function useSavedAnnouncements() {
    const [items, setItems] = useState<AnnouncementItem[]>([]);
    const [hiddenIds, setHiddenIds] = useState<ReadonlySet<string>>(new Set());
    const [page, setPage] = useState(1);
    const [total, setTotal] = useState(0);
    const [hasNextPage, setHasNextPage] = useState(false);
    const [isLoading, setIsLoading] = useState(true);
    const [isLoadingMore, setIsLoadingMore] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [requiresLogin, setRequiresLogin] = useState(false);

    const load = useCallback(async (targetPage: number) => {
        const isFirstPage = targetPage === 1;
        if (isFirstPage) {
            setIsLoading(true);
        } else {
            setIsLoadingMore(true);
        }
        setError(null);

        try {
            const response = await announcementsApi.getBookmarks({ page: targetPage, limit: PAGE_SIZE });
            setItems((previous) => {
                if (isFirstPage) return response.data;
                const known = new Set(previous.map((item) => item.id));
                return [...previous, ...response.data.filter((item) => !known.has(item.id))];
            });
            if (isFirstPage) setHiddenIds(new Set());
            setPage(response.pagination.page);
            setTotal(response.pagination.total);
            setHasNextPage(response.pagination.hasNextPage);
            setRequiresLogin(false);
        } catch (err) {
            if (err instanceof AnnouncementsApiError && err.status === 401) {
                setRequiresLogin(true);
            } else {
                setError('Nu am putut încărca anunțurile salvate.');
            }
        } finally {
            setIsLoading(false);
            setIsLoadingMore(false);
        }
    }, []);

    useEffect(() => {
        void load(1);
    }, [load]);

    const setBookmarked = useCallback((announcementId: string, isBookmarked: boolean) => {
        setHiddenIds((previous) => {
            const next = new Set(previous);
            if (isBookmarked) {
                next.delete(announcementId);
            } else {
                next.add(announcementId);
            }
            return next;
        });
        setItems((previous) =>
            previous.map((item) => (item.id === announcementId ? { ...item, isBookmarked } : item)),
        );
    }, []);

    const visibleItems = items.filter((item) => !hiddenIds.has(item.id));

    return {
        announcements: visibleItems,
        total: Math.max(total - hiddenIds.size, 0),
        hasNextPage,
        isLoading,
        isLoadingMore,
        error,
        requiresLogin,
        setBookmarked,
        loadMore: () => load(page + 1),
        refresh: () => load(1),
    };
}
