const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

export type ScraperRunStatus = 'running' | 'success' | 'failed';

export interface ScraperSelectors {
    container: string;
    title: string;
    date: string;
    description: string;
    image: string;
    nextPage: string;
}

export interface ScraperSource {
    id: string;
    name: string;
    faculty: string;
    url: string;
    maxPages: number;
    selectors: ScraperSelectors;
    enabled: boolean;
    isRunning: boolean;
    lastRunAt: string | null;
    lastRunStatus: ScraperRunStatus | null;
    lastRunError: string | null;
    lastRunFound: number | null;
    lastRunCreated: number | null;
    lastRunUpdated: number | null;
    createdAt: string;
}

export interface CreateScraperSourcePayload {
    name: string;
    faculty: string;
    url: string;
    maxPages: number;
    selectors: ScraperSelectors;
}

export type UpdateScraperSourcePayload = Partial<CreateScraperSourcePayload> & { enabled?: boolean };

export const DEFAULT_SELECTORS: ScraperSelectors = {
    container: '.post-wrap .post',
    title: 'h2.title a',
    date: '.postmeta-primary .meta_date',
    description: '.entry',
    image: '.thumbnail_container img',
    nextPage: '.alignleft a',
};

export class AdminApiError extends Error {
    constructor(
        message: string,
        readonly status: number,
    ) {
        super(message);
        this.name = 'AdminApiError';
    }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const headers = new Headers();
    const token = localStorage.getItem('access_token') || localStorage.getItem('token');
    if (token) {
        headers.set('Authorization', `Bearer ${token}`);
    }
    if (init.body) {
        headers.set('Content-Type', 'application/json');
    }

    let response: Response;
    try {
        response = await fetch(`${API_BASE_URL}${path}`, { ...init, headers });
    } catch {
        throw new AdminApiError('Serverul nu răspunde.', 0);
    }

    if (!response.ok) {
        let message = `Cererea a eșuat (${response.status}).`;
        try {
            const body = (await response.json()) as { message?: string | string[] };
            if (Array.isArray(body.message)) {
                message = body.message.join(', ');
            } else if (typeof body.message === 'string') {
                message = body.message;
            }
        } catch {
            message = `Cererea a eșuat (${response.status}).`;
        }
        throw new AdminApiError(message, response.status);
    }

    return (await response.json()) as T;
}

export const scraperSourcesApi = {
    list(): Promise<ScraperSource[]> {
        return request<ScraperSource[]>('/admin/scraper-sources');
    },

    create(payload: CreateScraperSourcePayload): Promise<ScraperSource> {
        return request<ScraperSource>('/admin/scraper-sources', {
            method: 'POST',
            body: JSON.stringify(payload),
        });
    },

    update(id: string, payload: UpdateScraperSourcePayload): Promise<ScraperSource> {
        return request<ScraperSource>(`/admin/scraper-sources/${encodeURIComponent(id)}`, {
            method: 'PATCH',
            body: JSON.stringify(payload),
        });
    },

    run(id: string): Promise<ScraperSource> {
        return request<ScraperSource>(`/admin/scraper-sources/${encodeURIComponent(id)}/run`, {
            method: 'POST',
        });
    },
};

export function adminErrorMessage(error: unknown): string {
    if (error instanceof AdminApiError) {
        if (error.status === 401) return 'Sesiunea a expirat. Autentifică-te din nou.';
        if (error.status === 403) return 'Doar administratorii pot gestiona sursele.';
        if (error.status === 409) return 'Există deja o sursă cu acest nume sau link.';
        if (error.status === 0) return 'Serverul nu răspunde. Încearcă din nou.';
        return error.message;
    }
    return 'A apărut o eroare. Încearcă din nou.';
}
