import { useCallback, useEffect, useRef, useState } from 'react';
import {
    announcementsApi,
    AnnouncementsApiError,
    AnnouncementQueryParams,
    AnnouncementPagination,
} from '../api/announcements.api';
import { AnnouncementItem } from '../components/FeedCard';
import { mergeAnnouncements } from './feedState';

export type FeedLoadError = 'unauthorized' | 'unavailable';

type LoadMode = 'initial' | 'more' | 'refresh';

const DEFAULT_PAGE_SIZE = 10;

function toLoadError(error: unknown): FeedLoadError {
    return error instanceof AnnouncementsApiError && error.status === 401 ? 'unauthorized' : 'unavailable';
}

export function useAnnouncements(initialParams: AnnouncementQueryParams = {}) {
    const [params, setParams] = useState<AnnouncementQueryParams>(initialParams);
    const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([]);
    const [pagination, setPagination] = useState<AnnouncementPagination | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [isLoadingMore, setIsLoadingMore] = useState(false);
    const [isRefreshing, setIsRefreshing] = useState(false);
    const [error, setError] = useState<FeedLoadError | null>(null);
    const [loadMoreError, setLoadMoreError] = useState(false);
    const [refreshError, setRefreshError] = useState(false);

    const requestIdRef = useRef(0);
    const busyRef = useRef(false);
    const paginationRef = useRef<AnnouncementPagination | null>(null);
    const limit = params.limit ?? DEFAULT_PAGE_SIZE;

    const load = useCallback(
        async (mode: LoadMode) => {
            if (mode === 'more' && busyRef.current) return;

            const page = mode === 'more' ? (paginationRef.current?.page ?? 0) + 1 : 1;
            const requestId = ++requestIdRef.current;
            busyRef.current = true;

            if (mode === 'initial') {
                setIsLoading(true);
                setError(null);
            } else if (mode === 'more') {
                setIsLoadingMore(true);
                setLoadMoreError(false);
            } else {
                setIsRefreshing(true);
                setRefreshError(false);
            }

            try {
                const response = await announcementsApi.getAnnouncements({ ...params, page, limit });
                if (requestId !== requestIdRef.current) return;

                setAnnouncements((current) =>
                    mode === 'more' ? mergeAnnouncements(current, response.data) : response.data,
                );
                paginationRef.current = response.pagination;
                setPagination(response.pagination);
                setError(null);
                setLoadMoreError(false);
                setRefreshError(false);
            } catch (err) {
                if (requestId !== requestIdRef.current) return;

                if (mode === 'more') {
                    setLoadMoreError(true);
                } else if (mode === 'refresh' && paginationRef.current) {
                    setRefreshError(true);
                } else {
                    setError(toLoadError(err));
                }
            } finally {
                if (requestId === requestIdRef.current) {
                    busyRef.current = false;
                    setIsLoading(false);
                    setIsLoadingMore(false);
                    setIsRefreshing(false);
                }
            }
        },
        [params, limit],
    );

    useEffect(() => {
        paginationRef.current = null;
        setAnnouncements([]);
        setPagination(null);
        void load('initial');
    }, [load]);

    const hasNextPage = pagination?.hasNextPage ?? false;

    const loadMore = useCallback(() => {
        if (!paginationRef.current?.hasNextPage) return Promise.resolve();
        return load('more');
    }, [load]);

    const refresh = useCallback(() => load(paginationRef.current ? 'refresh' : 'initial'), [load]);

    const setBookmarked = useCallback((announcementId: string, isBookmarked: boolean) => {
        setAnnouncements((previous) =>
            previous.map((item) => (item.id === announcementId ? { ...item, isBookmarked } : item)),
        );
    }, []);

    return {
        announcements,
        pagination,
        hasNextPage,
        isLoading,
        isLoadingMore,
        isRefreshing,
        error,
        loadMoreError,
        refreshError,
        dismissRefreshError: () => setRefreshError(false),
        params,
        setParams,
        loadMore,
        refresh,
        setBookmarked,
    };
}
