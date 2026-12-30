import { RefObject, useEffect, useRef } from 'react';

export function useInfiniteScroll(
    sentinelRef: RefObject<Element>,
    onReachEnd: () => void,
    enabled: boolean,
    rootMargin = '400px',
) {
    const callbackRef = useRef(onReachEnd);
    callbackRef.current = onReachEnd;

    useEffect(() => {
        const sentinel = sentinelRef.current;
        if (!enabled || !sentinel || typeof IntersectionObserver === 'undefined') return;

        const observer = new IntersectionObserver(
            (entries) => {
                if (entries.some((entry) => entry.isIntersecting)) {
                    callbackRef.current();
                }
            },
            { rootMargin },
        );
        observer.observe(sentinel);

        return () => observer.disconnect();
    }, [sentinelRef, enabled, rootMargin]);
}
