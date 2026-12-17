const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

export type EventTypeValue =
    | 'EVENT'
    | 'HACKATHON'
    | 'SOCIAL_GATHERING'
    | 'WORKSHOP'
    | 'CONFERENCE';

export interface CampusEvent {
    id: string;
    title: string;
    description: string | null;
    type: EventTypeValue;
    organizer: string | null;
    location: string | null;
    registrationUrl: string | null;
    startsAt: string;
    endsAt: string | null;
    createdAt?: string;
    updatedAt?: string;
}

export interface PaginatedEventsResponse {
    items: CampusEvent[];
    total: number;
    page: number;
    limit: number;
}

export interface EventQueryParams {
    type?: EventTypeValue;
    from?: string;
    to?: string;
    search?: string;
    page?: number;
    limit?: number;
}

export class EventsApiError extends Error {
    constructor(
        message: string,
        readonly status: number,
    ) {
        super(message);
        this.name = 'EventsApiError';
    }
}

function buildQueryString(params: EventQueryParams): string {
    const searchParams = new URLSearchParams();
    if (params.type) searchParams.set('type', params.type);
    if (params.from) searchParams.set('from', params.from);
    if (params.to) searchParams.set('to', params.to);
    if (params.search?.trim()) searchParams.set('search', params.search.trim());
    if (params.page) searchParams.set('page', String(params.page));
    if (params.limit) searchParams.set('limit', String(params.limit));

    const query = searchParams.toString();
    return query ? `?${query}` : '';
}

export const eventsApi = {
    async getUpcomingEvents(params: EventQueryParams = {}): Promise<PaginatedEventsResponse> {
        const headers = new Headers();
        const token =
            localStorage.getItem('access_token') || localStorage.getItem('token');
        if (token) {
            headers.set('Authorization', `Bearer ${token}`);
        }

        let response: Response;
        try {
            response = await fetch(
                `${API_BASE_URL}/events${buildQueryString(params)}`,
                { headers },
            );
        } catch {
            throw new EventsApiError('Could not reach the server.', 0);
        }

        if (!response.ok) {
            throw new EventsApiError(
                `Request failed (${response.status}).`,
                response.status,
            );
        }

        return (await response.json()) as PaginatedEventsResponse;
    },
};