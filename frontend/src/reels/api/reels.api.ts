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
    caption: string | null;
    videoUrl: string;
    thumbnailUrl: string;
    durationSeconds: number;
    width: number;
    height: number;
    sizeBytes: number;
    originalSizeBytes: number;
    commentCount: number;
    createdAt: string;
}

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
};