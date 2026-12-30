import React, { useEffect, useRef, useState } from 'react';
import { CampusReel } from '../api/reels.api';

export interface ReelVideoCardProps {
    reel: CampusReel;
    isActive: boolean;
    isMuted: boolean;
    onToggleMute: () => void;
    onOpenComments?: (reel: CampusReel) => void;
    onToggleLike?: (reel: CampusReel) => void;
    onReport?: (reel: CampusReel) => void;
    onDelete?: (reel: CampusReel) => void;
    currentUserId?: string | null;
}

const DOUBLE_TAP_MS = 280;
const compactNumber = new Intl.NumberFormat('ro-RO', { notation: 'compact', maximumFractionDigits: 1 });

export function formatCount(value: number): string {
    return compactNumber.format(value);
}

// Evidențiază #hashtag-urile și @mențiunile din descriere
function renderCaption(caption: string) {
    return caption.split(/([#@][\p{L}\p{N}_]+(?:\.[\p{L}\p{N}_]+)*)/u).map((part, i) =>
        /^[#@]/.test(part) ? (
            <span key={i} className="font-semibold text-indigo-300">
                {part}
            </span>
        ) : (
            part
        ),
    );
}

export function ReelVideoCard({
                                  reel,
                                  isActive,
                                  isMuted,
                                  onToggleMute,
                                  onOpenComments,
                                  onToggleLike,
                                  onReport,
                                  onDelete,
                                  currentUserId,
                              }: ReelVideoCardProps) {
    const videoRef = useRef<HTMLVideoElement | null>(null);
    const tapTimerRef = useRef<number | null>(null);
    const [isPausedByUser, setIsPausedByUser] = useState(false);
    const [progress, setProgress] = useState(0);
    const [isCaptionExpanded, setIsCaptionExpanded] = useState(false);
    const [heartBurstKey, setHeartBurstKey] = useState(0);

    const authorName = reel.authorName ?? reel.authorId.slice(0, 8);
    const isOwnReel = Boolean(currentUserId) && currentUserId === reel.authorId;
    const isLongCaption = (reel.caption?.length ?? 0) > 110 || (reel.caption ?? '').includes('\n');

    useEffect(() => () => {
        if (tapTimerRef.current) window.clearTimeout(tapTimerRef.current);
    }, []);

    useEffect(() => {
        const video = videoRef.current;
        if (!video) return;

        if (isActive) {
            setIsPausedByUser(false);
            video.currentTime = 0;
            const playPromise = video.play();
            if (playPromise !== undefined) {
                playPromise.catch(() => {
                    // Browser autoplay policy fallback: asigură muted și reîncearcă
                    video.muted = true;
                    void video.play().catch(() => {
                        setIsPausedByUser(true);
                    });
                });
            }
        } else {
            video.pause();
            setIsPausedByUser(false);
            setIsCaptionExpanded(false);
        }
    }, [isActive]);

    useEffect(() => {
        if (videoRef.current) {
            videoRef.current.muted = isMuted;
        }
    }, [isMuted]);

    const handleTogglePlay = () => {
        const video = videoRef.current;
        if (!video) return;
        if (video.paused) {
            void video.play();
            setIsPausedByUser(false);
        } else {
            video.pause();
            setIsPausedByUser(true);
        }
    };

    // Un tap = play/pauză, dublu tap = apreciere (ca în aplicațiile de reels)
    const handleVideoTap = () => {
        if (tapTimerRef.current) {
            window.clearTimeout(tapTimerRef.current);
            tapTimerRef.current = null;
            setHeartBurstKey((k) => k + 1);
            if (!reel.likedByMe) onToggleLike?.(reel);
            return;
        }
        tapTimerRef.current = window.setTimeout(() => {
            tapTimerRef.current = null;
            handleTogglePlay();
        }, DOUBLE_TAP_MS);
    };

    const handleTimeUpdate = () => {
        const video = videoRef.current;
        if (!video || !video.duration) return;
        setProgress((video.currentTime / video.duration) * 100);
    };

    const formattedDate = new Date(reel.createdAt).toLocaleDateString('ro-RO', {
        day: 'numeric',
        month: 'short',
    });

    return (
        <div className="relative flex h-full w-full snap-start snap-always items-center justify-center bg-black select-none">
            <video
                ref={videoRef}
                src={reel.videoUrl}
                poster={reel.thumbnailUrl || undefined}
                playsInline
                loop
                muted={isMuted}
                preload="metadata"
                onClick={handleVideoTap}
                onTimeUpdate={handleTimeUpdate}
                className="h-full w-full cursor-pointer object-cover"
            />

            {/* Gradient superior și inferior pentru lizibilitate */}
            <div className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-black/60 to-transparent" />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-black/85 via-black/40 to-transparent" />

            {heartBurstKey > 0 && (
                <svg
                    key={heartBurstKey}
                    className="pointer-events-none absolute h-24 w-24 animate-ping text-rose-500 drop-shadow-lg [animation-iteration-count:1]"
                    fill="currentColor"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                >
                    <path d="M11.645 20.91l-.007-.003-.022-.012a15.247 15.247 0 01-.383-.218 25.18 25.18 0 01-4.244-3.17C4.688 15.36 2.25 12.174 2.25 8.25 2.25 5.322 4.714 3 7.688 3A5.5 5.5 0 0112 5.052 5.5 5.5 0 0116.313 3c2.973 0 5.437 2.322 5.437 5.25 0 3.925-2.438 7.111-4.739 9.256a25.175 25.175 0 01-4.244 3.17 15.247 15.247 0 01-.383.219l-.022.012-.007.004-.003.001a.752.752 0 01-.704 0l-.003-.001z" />
                </svg>
            )}

            {/* Indicator central când videoclipul este pus pe pauză */}
            {isPausedByUser && (
                <button
                    type="button"
                    onClick={handleTogglePlay}
                    aria-label="Redă videoclipul"
                    className="absolute flex h-16 w-16 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-xs transition-transform hover:scale-105"
                >
                    <svg className="ml-1 h-8 w-8" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M8 5v14l11-7z" />
                    </svg>
                </button>
            )}

            {/* Acțiuni laterale dreapta (Sunet, Aprecieri & Comentarii) */}
            <div className="absolute right-3.5 bottom-24 z-10 flex flex-col items-center gap-4">
                <button
                    type="button"
                    onClick={onToggleMute}
                    aria-label={isMuted ? 'Activează sunetul' : 'Dezactivează sunetul'}
                    className="flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-md transition-colors hover:bg-white/25"
                >
                    {isMuted ? (
                        <svg
                            className="h-5 w-5"
                            fill="none"
                            viewBox="0 0 24 24"
                            strokeWidth={2}
                            stroke="currentColor"
                        >
                            <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                d="M17.25 9.75 19.5 12m0 0 2.25 2.25M19.5 12l2.25-2.25M19.5 12l-2.25 2.25m-10.5-6 4.72-4.72a.75.75 0 0 1 1.28.53v15.88a.75.75 0 0 1-1.28.53l-4.72-4.72H4.51c-.88 0-1.704-.507-1.938-1.354A9.009 9.009 0 0 1 2.25 12c0-.83.112-1.633.322-2.396C2.806 8.756 3.63 8.25 4.51 8.25H6.75Z"
                            />
                        </svg>
                    ) : (
                        <svg
                            className="h-5 w-5"
                            fill="none"
                            viewBox="0 0 24 24"
                            strokeWidth={2}
                            stroke="currentColor"
                        >
                            <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                d="M19.114 5.636a9 9 0 0 1 0 12.728M16.463 8.288a5.25 5.25 0 0 1 0 7.424M6.75 8.25l4.72-4.72a.75.75 0 0 1 1.28.53v15.88a.75.75 0 0 1-1.28.53l-4.72-4.72H4.51c-.88 0-1.704-.507-1.938-1.354A9.009 9.009 0 0 1 2.25 12c0-.83.112-1.633.322-2.396C2.806 8.756 3.63 8.25 4.51 8.25H6.75Z"
                            />
                        </svg>
                    )}
                </button>

                <button
                    type="button"
                    onClick={() => onToggleLike?.(reel)}
                    aria-label={reel.likedByMe ? 'Retrage aprecierea' : 'Apreciază'}
                    aria-pressed={reel.likedByMe}
                    className="flex flex-col items-center gap-1 text-white"
                >
                    <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white/15 backdrop-blur-md transition-colors hover:bg-white/25">
                        <svg
                            className={`h-5 w-5 transition-transform ${reel.likedByMe ? 'scale-110 text-rose-500' : ''}`}
                            fill={reel.likedByMe ? 'currentColor' : 'none'}
                            viewBox="0 0 24 24"
                            strokeWidth={2}
                            stroke="currentColor"
                        >
                            <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                d="M21 8.25c0-2.485-2.099-4.5-4.688-4.5-1.935 0-3.597 1.126-4.312 2.733-.715-1.607-2.377-2.733-4.313-2.733C5.1 3.75 3 5.765 3 8.25c0 7.22 9 12 9 12s9-4.78 9-12Z"
                            />
                        </svg>
                    </span>
                    <span className="text-[11px] font-semibold">{formatCount(reel.likeCount)}</span>
                </button>

                <button
                    type="button"
                    onClick={() => onOpenComments?.(reel)}
                    aria-label="Comentarii"
                    className="flex flex-col items-center gap-1 text-white"
                >
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white/15 backdrop-blur-md transition-colors hover:bg-white/25">
            <svg
                className="h-5 w-5"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth={2}
                stroke="currentColor"
            >
              <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M12 20.25c4.97 0 9-3.694 9-8.25s-4.03-8.25-9-8.25S3 7.444 3 12c0 2.104.859 4.023 2.273 5.48.432.447.74 1.04.586 1.641a4.483 4.483 0 0 1-.923 1.785A5.969 5.969 0 0 0 6 21c1.282 0 2.47-.402 3.445-1.087.81.22 1.668.337 2.555.337Z"
              />
            </svg>
          </span>
                    <span className="text-[11px] font-semibold">{formatCount(reel.commentCount)}</span>
                </button>

                {isOwnReel ? (
                    <button
                        type="button"
                        onClick={() => onDelete?.(reel)}
                        aria-label="Șterge reel-ul"
                        title="Șterge reel-ul"
                        className="flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-md transition-colors hover:bg-rose-600/80"
                    >
                        <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                            <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                d="m14.74 9-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 0 1-2.244 2.077H8.084a2.25 2.25 0 0 1-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 0 0-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 0 1 3.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 0 0-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 0 0-7.5 0"
                            />
                        </svg>
                    </button>
                ) : (
                    <button
                        type="button"
                        onClick={() => onReport?.(reel)}
                        aria-label="Raportează reel-ul"
                        title="Raportează reel-ul"
                        className="flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-md transition-colors hover:bg-white/25"
                    >
                        <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                            <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                d="M3 3v1.5M3 21v-6m0 0 2.77-.693a9 9 0 0 1 6.208.682l.108.054a9 9 0 0 0 6.086.71l3.114-.732a48.524 48.524 0 0 1-.005-10.499l-3.11.732a9 9 0 0 1-6.085-.711l-.108-.054a9 9 0 0 0-6.208-.682L3 4.5M3 15V4.5"
                            />
                        </svg>
                    </button>
                )}
            </div>

            {/* Detalii autor & descriere în partea de jos */}
            <div className="pointer-events-none absolute right-16 bottom-6 left-4 z-10 text-white">
                <div className="mb-1.5 flex items-center gap-2">
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-indigo-600 text-xs font-bold uppercase">
                        {authorName.charAt(0)}
                    </span>
                    <span className="max-w-[10rem] truncate text-xs font-semibold tracking-wide">@{authorName}</span>
                    {isOwnReel && (
                        <span className="rounded-full bg-indigo-500/80 px-2 py-0.5 text-[10px] font-semibold">Tu</span>
                    )}
                    <span className="rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-medium backdrop-blur-xs">
                        {Math.round(reel.durationSeconds)}s • {formattedDate}
                    </span>
                </div>

                {reel.caption && (
                    <button
                        type="button"
                        onClick={() => setIsCaptionExpanded((prev) => !prev)}
                        disabled={!isLongCaption}
                        className={`pointer-events-auto block w-full text-left text-sm leading-snug text-white/95 ${
                            isCaptionExpanded ? 'max-h-48 overflow-y-auto rounded-lg bg-black/40 p-2 backdrop-blur-xs' : ''
                        }`}
                    >
                        <span className={`block whitespace-pre-line ${isCaptionExpanded ? '' : 'line-clamp-3'}`}>
                            {renderCaption(reel.caption)}
                        </span>
                        {isLongCaption && (
                            <span className="text-xs font-semibold text-white/70">
                                {isCaptionExpanded ? 'mai puțin' : 'mai mult'}
                            </span>
                        )}
                    </button>
                )}
            </div>

            {/* Bară de progres fină jos */}
            <div className="absolute inset-x-0 bottom-0 z-20 h-1 bg-white/20">
                <div
                    className="h-full bg-indigo-500 transition-[width] duration-150"
                    style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
                />
            </div>
        </div>
    );
}