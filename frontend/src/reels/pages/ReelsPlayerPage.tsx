import React, { useEffect, useRef, useState, useCallback } from 'react';
import { useReels } from '../hooks/useReels';
import { useAuth } from '../../auth';
import { ReelVideoCard } from '../components/ReelVideoCard';
import { ReelUploadModal } from '../components/ReelUploadModal';
import { CommentsSheet } from '../components/CommentsSheet';
import { ReportReelDialog } from '../components/ReportReelDialog';
import { CampusReel, reelsApi } from '../api/reels.api';

export function ReelsPlayerPage() {
  const {
    reels,
    isLoading,
    errorMessage,
    loadMore,
    prependReel,
    updateReel,
    removeReel,
    toggleLike,
  } = useReels();
  const { user } = useAuth();

  const [activeIndex, setActiveIndex] = useState(0);
  const [isMuted, setIsMuted] = useState(true);
  const [isUploadOpen, setIsUploadOpen] = useState(false);

  const [commentsReelId, setCommentsReelId] = useState<string | null>(null);
  const [reportedReel, setReportedReel] = useState<CampusReel | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const commentsReel = reels.find((r) => r.id === commentsReelId) ?? null;
  const isOverlayOpen = isUploadOpen || Boolean(commentsReel) || Boolean(reportedReel);
  const closeComments = useCallback(() => setCommentsReelId(null), []);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 3500);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const handleDelete = async (reel: CampusReel) => {
    if (!window.confirm('Ștergi definitiv acest reel? Comentariile și raportările lui vor fi șterse.')) return;
    try {
      await reelsApi.deleteReel(reel.id);
      removeReel(reel.id);
      setNotice('Reel-ul a fost șters.');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Reel-ul nu a putut fi șters.');
    }
  };

  const containerRef = useRef<HTMLDivElement | null>(null);
  const slideRefs = useRef<Array<HTMLDivElement | null>>([]);
  const touchStartYRef = useRef<number | null>(null);

  const scrollToIndex = useCallback(
      (targetIndex: number) => {
        const clamped = Math.max(0, Math.min(reels.length - 1, targetIndex));
        const targetEl = slideRefs.current[clamped];
        if (targetEl) {
          targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      },
      [reels.length],
  );

  // Detectează automat reel-ul vizibil >= 65% pentru autoplay / pause pe scroll
  useEffect(() => {
    const root = containerRef.current;
    if (!root || reels.length === 0) return;

    const observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting && entry.intersectionRatio >= 0.65) {
              const idx = Number((entry.target as HTMLElement).dataset.index);
              if (!Number.isNaN(idx)) {
                setActiveIndex(idx);
                if (idx >= reels.length - 2) {
                  void loadMore();
                }
              }
            }
          }
        },
        { root, threshold: [0.65] },
    );

    slideRefs.current.forEach((el) => {
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, [reels.length, loadMore]);

  // Navigare din tastatură (ArrowUp / ArrowDown)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isOverlayOpen) return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        scrollToIndex(activeIndex + 1);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        scrollToIndex(activeIndex - 1);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeIndex, isOverlayOpen, scrollToIndex]);

  // Suport explicit pentru gesturi de swipe vertical
  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartYRef.current = e.touches[0]?.clientY ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartYRef.current === null) return;
    const endY = e.changedTouches[0]?.clientY ?? touchStartYRef.current;
    const deltaY = touchStartYRef.current - endY;
    touchStartYRef.current = null;

    if (Math.abs(deltaY) > 45) {
      if (deltaY > 0) {
        scrollToIndex(activeIndex + 1);
      } else {
        scrollToIndex(activeIndex - 1);
      }
    }
  };

  return (
      <div className="relative flex h-[calc(100dvh-4rem)] w-full items-center justify-center overflow-hidden bg-neutral-950">
        {/* Header overlay cu butonul de Upload Reel */}
        <div className="pointer-events-none absolute inset-x-0 top-4 z-30 mx-auto flex max-w-md items-center justify-between px-4">
        <span className="rounded-full bg-black/50 px-3 py-1 text-xs font-bold tracking-wide text-white backdrop-blur-md">
          Campus Reels
        </span>

          <button
              type="button"
              onClick={() => setIsUploadOpen(true)}
              className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-lg transition-colors hover:bg-indigo-500"
          >
            <span>+</span>
            Încarcă Reel
          </button>
        </div>

        {/* Container vertical full-screen cu snap scroll */}
        {isLoading ? (
            <div className="flex flex-col items-center gap-3 text-white">
              <span className="h-8 w-8 animate-spin rounded-full border-2 border-indigo-500 border-t-transparent" />
              <p className="text-xs text-neutral-300">Se încarcă Campus Reels...</p>
            </div>
        ) : errorMessage ? (
            <div className="max-w-sm rounded-2xl border border-neutral-800 bg-neutral-900 p-6 text-center text-white">
              <p className="text-sm font-semibold">{errorMessage}</p>
            </div>
        ) : (
            <div
                ref={containerRef}
                onTouchStart={handleTouchStart}
                onTouchEnd={handleTouchEnd}
                className="h-full w-full max-w-[440px] snap-y snap-mandatory overflow-y-scroll scroll-smooth bg-black shadow-2xl [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              {reels.map((reel, index) => (
                  <div
                      key={reel.id}
                      data-index={index}
                      ref={(el) => {
                        slideRefs.current[index] = el;
                      }}
                      className="h-full w-full snap-start snap-always"
                  >
                    <ReelVideoCard
                        reel={reel}
                        isActive={index === activeIndex}
                        isMuted={isMuted}
                        onToggleMute={() => setIsMuted((prev) => !prev)}
                        onToggleLike={(target) => void toggleLike(target)}
                        onOpenComments={(target) => setCommentsReelId(target.id)}
                        onReport={setReportedReel}
                        onDelete={(target) => void handleDelete(target)}
                        currentUserId={user?.id}
                    />
                  </div>
              ))}
            </div>
        )}

        {/* Controale rapide Sus / Jos pe desktop */}
        {reels.length > 1 && (
            <div className="fixed right-6 top-1/2 z-30 hidden -translate-y-1/2 flex-col gap-2 md:flex">
              <button
                  type="button"
                  disabled={activeIndex === 0}
                  onClick={() => scrollToIndex(activeIndex - 1)}
                  aria-label="Reel-ul anterior"
                  className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-white/10 text-white backdrop-blur-md transition-colors hover:bg-white/20 disabled:opacity-30"
              >
                ↑
              </button>
              <button
                  type="button"
                  disabled={activeIndex >= reels.length - 1}
                  onClick={() => scrollToIndex(activeIndex + 1)}
                  aria-label="Reel-ul următor"
                  className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-white/10 text-white backdrop-blur-md transition-colors hover:bg-white/20 disabled:opacity-30"
              >
                ↓
              </button>
            </div>
        )}

        {notice && (
            <div className="absolute bottom-6 left-1/2 z-30 -translate-x-1/2 rounded-full bg-black/75 px-4 py-2 text-xs font-medium text-white backdrop-blur-md">
              {notice}
            </div>
        )}

        <CommentsSheet
            reel={commentsReel}
            currentUserId={user?.id}
            onClose={closeComments}
            onCountChange={(id, commentCount) => updateReel(id, { commentCount })}
        />

        <ReportReelDialog reel={reportedReel} onClose={() => setReportedReel(null)} />

        <ReelUploadModal
            isOpen={isUploadOpen}
            onClose={() => setIsUploadOpen(false)}
            onUploaded={(newReel) => {
              prependReel(newReel);
              setActiveIndex(0);
              scrollToIndex(0);
            }}
        />
      </div>
  );
}