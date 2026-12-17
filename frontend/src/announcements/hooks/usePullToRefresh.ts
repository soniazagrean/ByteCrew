import { useEffect, useRef, useState } from 'react';
import { PULL_REFRESH_THRESHOLD, pullDistance, pullStatus } from './feedState';

export function usePullToRefresh(onRefresh: () => Promise<void> | void, isRefreshing: boolean, disabled = false) {
    const [distance, setDistance] = useState(0);
    const startYRef = useRef<number | null>(null);
    const distanceRef = useRef(0);
    const refreshRef = useRef(onRefresh);
    refreshRef.current = onRefresh;

    useEffect(() => {
        if (disabled) return;

        const previousOverscroll = document.body.style.overscrollBehaviorY;
        document.body.style.overscrollBehaviorY = 'contain';

        const reset = () => {
            startYRef.current = null;
            distanceRef.current = 0;
            setDistance(0);
        };

        const handleTouchStart = (event: TouchEvent) => {
            if (window.scrollY > 0 || event.touches.length !== 1) {
                startYRef.current = null;
                return;
            }
            startYRef.current = event.touches[0].clientY;
        };

        const handleTouchMove = (event: TouchEvent) => {
            if (startYRef.current === null) return;
            if (window.scrollY > 0) {
                reset();
                return;
            }
            const next = pullDistance(event.touches[0].clientY - startYRef.current);
            if (next > 0 && event.cancelable) {
                event.preventDefault();
            }
            distanceRef.current = next;
            setDistance(next);
        };

        const handleTouchEnd = () => {
            const shouldRefresh = distanceRef.current >= PULL_REFRESH_THRESHOLD;
            reset();
            if (shouldRefresh) {
                void refreshRef.current();
            }
        };

        window.addEventListener('touchstart', handleTouchStart, { passive: true });
        window.addEventListener('touchmove', handleTouchMove, { passive: false });
        window.addEventListener('touchend', handleTouchEnd);
        window.addEventListener('touchcancel', reset);

        return () => {
            document.body.style.overscrollBehaviorY = previousOverscroll;
            window.removeEventListener('touchstart', handleTouchStart);
            window.removeEventListener('touchmove', handleTouchMove);
            window.removeEventListener('touchend', handleTouchEnd);
            window.removeEventListener('touchcancel', reset);
        };
    }, [disabled]);

    return {
        distance,
        status: pullStatus(distance, isRefreshing),
    };
}
