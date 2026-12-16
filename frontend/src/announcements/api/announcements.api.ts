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

export const announcementsApi = {
    async getAnnouncements(
        params: AnnouncementQueryParams = {},
        accessToken?: string,
    ): Promise<PaginatedAnnouncementsResponse> {
        const headers = new Headers();
        const token =
            accessToken ||
            localStorage.getItem('access_token') ||
            localStorage.getItem('token');

        if (token) {
            headers.set('Authorization', `Bearer ${token}`);
        }

        let response: Response;
        try {
            response = await fetch(
                `${API_BASE_URL}/announcements${buildQueryString(params)}`,
                { headers },
            );
        } catch {
            throw new AnnouncementsApiError('Could not reach the server.', 0);
        }

        if (!response.ok) {
            throw new AnnouncementsApiError(
                `Request failed (${response.status}).`,
                response.status,
            );
        }

        return (await response.json()) as PaginatedAnnouncementsResponse;
    },
};