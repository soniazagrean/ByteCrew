import { AnnouncementItem } from '../components/FeedCard';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

export interface AnnouncementQueryParams {
    page?: number;
    limit?: number;
    keyword?: string;
    faculty?: string;
    dateFrom?: string;
    dateTo?: string;
}

export interface BookmarkQueryParams {
    page?: number;
    limit?: number;
}

export interface AnnouncementPagination {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPreviousPage: boolean;
}

export interface PaginatedAnnouncementsResponse {
    data: AnnouncementItem[];
    pagination: AnnouncementPagination;
}

export interface BookmarkStatus {
    announcementId: string;
    bookmarked: boolean;
}

export class AnnouncementsApiError extends Error {
    constructor(
        message: string,
        readonly status: number,
    ) {
        super(message);
        this.name = 'AnnouncementsApiError';
    }
}

function buildQueryString(params: AnnouncementQueryParams): string {
    const searchParams = new URLSearchParams();
    if (params.page) searchParams.set('page', String(params.page));
    if (params.limit) searchParams.set('limit', String(params.limit));
    if (params.keyword?.trim()) searchParams.set('keyword', params.keyword.trim());
    if (params.faculty?.trim()) searchParams.set('faculty', params.faculty.trim());
    if (params.dateFrom) searchParams.set('dateFrom', params.dateFrom);
    if (params.dateTo) searchParams.set('dateTo', params.dateTo);

    const query = searchParams.toString();
    return query ? `?${query}` : '';
}

function authHeaders(accessToken?: string): Headers {
    const headers = new Headers();
    const token =
        accessToken ||
        localStorage.getItem('access_token') ||
        localStorage.getItem('token');

    if (token) {
        headers.set('Authorization', `Bearer ${token}`);
    }
    return headers;
}

async function request<T>(path: string, init: RequestInit = {}, accessToken?: string): Promise<T> {
    let response: Response;
    try {
        response = await fetch(`${API_BASE_URL}${path}`, {
            ...init,
            headers: authHeaders(accessToken),
        });
    } catch {
        throw new AnnouncementsApiError('Could not reach the server.', 0);
    }

    if (!response.ok) {
        throw new AnnouncementsApiError(
            `Request failed (${response.status}).`,
            response.status,
        );
    }

    return (await response.json()) as T;
}

export const announcementsApi = {
    getAnnouncements(
        params: AnnouncementQueryParams = {},
        accessToken?: string,
    ): Promise<PaginatedAnnouncementsResponse> {
        return request<PaginatedAnnouncementsResponse>(
            `/announcements${buildQueryString(params)}`,
            {},
            accessToken,
        );
    },

    getBookmarks(params: BookmarkQueryParams = {}): Promise<PaginatedAnnouncementsResponse> {
        return request<PaginatedAnnouncementsResponse>(
            `/announcements/bookmarks${buildQueryString({ page: params.page, limit: params.limit })}`,
        );
    },

    addBookmark(announcementId: string): Promise<BookmarkStatus> {
        return request<BookmarkStatus>(
            `/announcements/${encodeURIComponent(announcementId)}/bookmark`,
            { method: 'POST' },
        );
    },

    removeBookmark(announcementId: string): Promise<BookmarkStatus> {
        return request<BookmarkStatus>(
            `/announcements/${encodeURIComponent(announcementId)}/bookmark`,
            { method: 'DELETE' },
        );
    },
};

export function bookmarkErrorMessage(error: unknown): string {
    if (error instanceof AnnouncementsApiError) {
        if (error.status === 401) return 'Sesiunea a expirat. Autentifică-te din nou ca să salvezi anunțuri.';
        if (error.status === 404) return 'Anunțul nu mai există.';
        if (error.status === 0) return 'Serverul nu răspunde. Încearcă din nou.';
    }
    return 'Nu am putut actualiza anunțurile salvate. Încearcă din nou.';
}
