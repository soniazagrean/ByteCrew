const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

export const REEL_UPLOAD_CONSTRAINTS = {
    fieldName: 'video',
    maxSizeMb: 100,
    maxSizeBytes: 100 * 1024 * 1024,
    minDurationSeconds: 1,
    maxDurationSeconds: 60,
    maxCaptionLength: 300,
    acceptedMimeTypes: ['video/mp4', 'video/x-m4v', 'video/quicktime', 'video/webm'],
    acceptAttribute: '.mp4,.m4v,.mov,.webm,video/mp4,video/quicktime,video/webm',
} as const;

export interface CampusReel {
    id: string;
    authorId: string;
    authorName: string | null;
    caption: string | null;
    videoUrl: string;
    thumbnailUrl: string;
    durationSeconds: number;
    width: number;
    height: number;
    sizeBytes: number;
    originalSizeBytes: number;
    commentCount: number;
    likeCount: number;
    likedByMe: boolean;
    createdAt: string;
}

export interface ReelLikeState {
    likeCount: number;
    likedByMe: boolean;
}

export const REEL_COMMENT_MAX_LENGTH = 500;
export const REEL_REPORT_DETAILS_MAX_LENGTH = 500;

export interface ReelComment {
    id: string;
    reelId: string;
    authorId: string;
    authorName: string | null;
    body: string;
    createdAt: string;
}

export interface PaginatedCommentsResponse {
    items: ReelComment[];
    nextCursor: string | null;
}

export type ReelReportReason =
    | 'spam'
    | 'harassment'
    | 'hate_speech'
    | 'nudity'
    | 'violence'
    | 'self_harm'
    | 'misinformation'
    | 'copyright'
    | 'other';

export interface PaginatedReelsResponse {
    items: CampusReel[];
    nextCursor: string | null;
}

export interface ListReelsParams {
    cursor?: string;
    limit?: number;
}

export class ReelsApiError extends Error {
    constructor(
        message: string,
        readonly status: number,
    ) {
        super(message);
        this.name = 'ReelsApiError';
    }
}

function getAuthHeaders(): Headers {
    const headers = new Headers();
    const token =
        localStorage.getItem('access_token') || localStorage.getItem('token');
    if (token) {
        headers.set('Authorization', `Bearer ${token}`);
    }
    return headers;
}

async function errorMessage(response: Response, fallback: string): Promise<string> {
    try {
        const err = (await response.json()) as { message?: string | string[] };
        if (Array.isArray(err.message)) return err.message.join(', ');
        if (typeof err.message === 'string') return err.message;
    } catch {
        // ignore non-JSON body
    }
    return fallback;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const headers = getAuthHeaders();
    if (init.body) headers.set('Content-Type', 'application/json');

    let response: Response;
    try {
        response = await fetch(`${API_BASE_URL}${path}`, { ...init, headers });
    } catch {
        throw new ReelsApiError('Serverul nu este disponibil.', 0);
    }

    if (!response.ok) {
        throw new ReelsApiError(
            await errorMessage(response, `Cererea a eșuat (${response.status}).`),
            response.status,
        );
    }
    return (response.status === 204 ? undefined : await response.json()) as T;
}

export const reelsApi = {
    async listReels(params: ListReelsParams = {}): Promise<PaginatedReelsResponse> {
        const query = new URLSearchParams();
        if (params.cursor) query.set('cursor', params.cursor);
        if (params.limit) query.set('limit', String(params.limit));
        const qs = query.toString() ? `?${query.toString()}` : '';

        let response: Response;
        try {
            response = await fetch(`${API_BASE_URL}/reels${qs}`, {
                headers: getAuthHeaders(),
            });
        } catch {
            throw new ReelsApiError('Serverul nu este disponibil.', 0);
        }

        if (!response.ok) {
            throw new ReelsApiError(`Cererea a eșuat (${response.status}).`, response.status);
        }

        return (await response.json()) as PaginatedReelsResponse;
    },

    async uploadReel(file: File, caption?: string): Promise<CampusReel> {
        const formData = new FormData();
        formData.append(REEL_UPLOAD_CONSTRAINTS.fieldName, file);
        if (caption && caption.trim()) {
            formData.append('caption', caption.trim());
        }

        let response: Response;
        try {
            response = await fetch(`${API_BASE_URL}/reels/upload`, {
                method: 'POST',
                headers: getAuthHeaders(),
                body: formData,
            });
        } catch {
            throw new ReelsApiError('Serverul nu este disponibil.', 0);
        }

        if (!response.ok) {
            let message = `Încărcarea a eșuat (${response.status}).`;
            try {
                const err = (await response.json()) as { message?: string | string[] };
                if (Array.isArray(err.message)) {
                    message = err.message.join(', ');
                } else if (typeof err.message === 'string') {
                    message = err.message;
                }
            } catch {
                // ignore non-JSON body
            }
            throw new ReelsApiError(message, response.status);
        }

        return (await response.json()) as CampusReel;
    },

    setLiked(reelId: string, liked: boolean): Promise<ReelLikeState> {
        return request<ReelLikeState>(`/reels/${reelId}/like`, { method: liked ? 'POST' : 'DELETE' });
    },

    listComments(reelId: string, cursor?: string): Promise<PaginatedCommentsResponse> {
        const qs = cursor ? `?limit=20&cursor=${cursor}` : '?limit=20';
        return request<PaginatedCommentsResponse>(`/reels/${reelId}/comments${qs}`);
    },

    addComment(reelId: string, body: string): Promise<ReelComment> {
        return request<ReelComment>(`/reels/${reelId}/comments`, {
            method: 'POST',
            body: JSON.stringify({ body }),
        });
    },

    deleteComment(reelId: string, commentId: string): Promise<void> {
        return request<void>(`/reels/${reelId}/comments/${commentId}`, { method: 'DELETE' });
    },

    reportReel(reelId: string, reason: ReelReportReason, details?: string): Promise<void> {
        return request<void>(`/reels/${reelId}/reports`, {
            method: 'POST',
            body: JSON.stringify({ reason, ...(details ? { details } : {}) }),
        });
    },

    deleteReel(reelId: string): Promise<void> {
        return request<void>(`/reels/${reelId}`, { method: 'DELETE' });
    },
};