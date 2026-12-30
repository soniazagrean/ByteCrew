import { useState, useEffect, useCallback } from 'react';
import { reelsApi, CampusReel, ReelsApiError } from '../api/reels.api';

const FALLBACK_REELS: CampusReel[] = [
    {
        id: 'demo-reel-1',
        authorId: 'student-fmi-01',
        authorName: 'ana.popescu',
        caption: 'Tur rapid prin campus și pregătirile pentru ByteCrew Winter Hackathon 🚀 #UBB #CampusLife',
        videoUrl: 'https://assets.mixkit.co/videos/preview/mixkit-students-walking-in-a-university-campus-4519-large.mp4',
        thumbnailUrl: '',
        durationSeconds: 15,
        width: 720,
        height: 1280,
        sizeBytes: 2_450_000,
        originalSizeBytes: 5_100_000,
        commentCount: 12,
        likeCount: 48,
        likedByMe: false,
        createdAt: '2026-12-03T10:30:00.000Z',
    },
    {
        id: 'demo-reel-2',
        authorId: 'student-hermes-02',
        authorName: 'mihai.ionescu',
        caption: 'Sesiune de coding târzie înainte de deadline-ul la Algoritmică 💻☕',
        videoUrl: 'https://assets.mixkit.co/videos/preview/mixkit-hands-of-a-man-working-on-a-computer-43527-large.mp4',
        thumbnailUrl: '',
        durationSeconds: 18,
        width: 720,
        height: 1280,
        sizeBytes: 3_120_000,
        originalSizeBytes: 6_800_000,
        commentCount: 8,
        likeCount: 31,
        likedByMe: false,
        createdAt: '2026-12-02T19:15:00.000Z',
    },
    {
        id: 'demo-reel-3',
        authorId: 'student-osubb-03',
        authorName: 'ioana.dobre',
        caption: 'Atmosfera de la seara de board games din căminul Economica 🎲✨',
        videoUrl: 'https://assets.mixkit.co/videos/preview/mixkit-young-people-having-fun-and-laughing-together-42745-large.mp4',
        thumbnailUrl: '',
        durationSeconds: 14,
        width: 720,
        height: 1280,
        sizeBytes: 2_180_000,
        originalSizeBytes: 4_700_000,
        commentCount: 19,
        likeCount: 76,
        likedByMe: false,
        createdAt: '2026-12-01T21:00:00.000Z',
    },
];

export function useReels() {
    const [reels, setReels] = useState<CampusReel[]>([]);
    const [nextCursor, setNextCursor] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState<boolean>(true);
    const [isLoadingMore, setIsLoadingMore] = useState<boolean>(false);
    const [isOfflineMode, setIsOfflineMode] = useState<boolean>(false);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);

    const fetchInitial = useCallback(async () => {
        setIsLoading(true);
        setErrorMessage(null);
        try {
            const response = await reelsApi.listReels({ limit: 10 });
            if (response.items.length > 0) {
                setReels(response.items);
                setNextCursor(response.nextCursor);
                setIsOfflineMode(false);
            } else {
                setReels(FALLBACK_REELS);
                setNextCursor(null);
                setIsOfflineMode(false);
            }
        } catch (err) {
            if (err instanceof ReelsApiError && (err.status === 0 || err.status === 401)) {
                setReels(FALLBACK_REELS);
                setNextCursor(null);
                setIsOfflineMode(true);
            } else {
                setErrorMessage(
                    err instanceof Error ? err.message : 'Nu s-au putut încărca reel-urile.',
                );
            }
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        void fetchInitial();
    }, [fetchInitial]);

    const loadMore = useCallback(async () => {
        if (!nextCursor || isLoadingMore || isOfflineMode) return;
        setIsLoadingMore(true);
        try {
            const response = await reelsApi.listReels({ cursor: nextCursor, limit: 10 });
            setReels((prev) => {
                const existingIds = new Set(prev.map((r) => r.id));
                const fresh = response.items.filter((r) => !existingIds.has(r.id));
                return [...prev, ...fresh];
            });
            setNextCursor(response.nextCursor);
        } catch {
            // păstrăm lista curentă dacă paginarea eșuează temporar
        } finally {
            setIsLoadingMore(false);
        }
    }, [nextCursor, isLoadingMore, isOfflineMode]);

    const prependReel = useCallback((newReel: CampusReel) => {
        setReels((prev) => [
            newReel,
            ...prev.filter((reel) => !FALLBACK_REELS.some((demo) => demo.id === reel.id)),
        ]);
        setIsOfflineMode(false);
    }, []);

    const updateReel = useCallback((id: string, patch: Partial<CampusReel>) => {
        setReels((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
    }, []);

    const removeReel = useCallback((id: string) => {
        setReels((prev) => prev.filter((r) => r.id !== id));
    }, []);

    // Optimistic: actualizăm imediat contorul și revenim dacă cererea eșuează
    const toggleLike = useCallback(
        async (reel: CampusReel) => {
            const liked = !reel.likedByMe;
            updateReel(reel.id, { likedByMe: liked, likeCount: Math.max(0, reel.likeCount + (liked ? 1 : -1)) });
            if (isOfflineMode || reel.id.startsWith('demo-')) return;
            try {
                updateReel(reel.id, await reelsApi.setLiked(reel.id, liked));
            } catch {
                updateReel(reel.id, { likedByMe: reel.likedByMe, likeCount: reel.likeCount });
            }
        },
        [isOfflineMode, updateReel],
    );

    return {
        reels,
        nextCursor,
        isLoading,
        isLoadingMore,
        isOfflineMode,
        errorMessage,
        loadMore,
        prependReel,
        updateReel,
        removeReel,
        toggleLike,
        refresh: fetchInitial,
    };
}