import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminApiError, adminErrorMessage, DEFAULT_SELECTORS, scraperSourcesApi } from './admin.api';

function stubFetch(body: unknown, status = 200) {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify(body), { status }));
    vi.stubGlobal('fetch', fetchMock);
    return fetchMock;
}

function call(fetchMock: ReturnType<typeof stubFetch>) {
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    return { url, init, headers: new Headers(init.headers) };
}

describe('scraperSourcesApi', () => {
    beforeEach(() => {
        vi.stubGlobal('localStorage', {
            getItem: (key: string) => (key === 'access_token' ? 'admin-token' : null),
        });
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('lists sources with the admin token', async () => {
        const fetchMock = stubFetch([]);

        await scraperSourcesApi.list();

        const { url, headers } = call(fetchMock);
        expect(url).toBe('http://localhost:3000/admin/scraper-sources');
        expect(headers.get('Authorization')).toBe('Bearer admin-token');
        expect(headers.get('Content-Type')).toBeNull();
    });

    it('creates a source with a JSON body', async () => {
        const fetchMock = stubFetch({ id: 'noutati-fsega' });
        const payload = {
            name: 'Noutăți FSEGA',
            faculty: 'FSEGA',
            url: 'https://econ.ubbcluj.ro/noutati',
            maxPages: 2,
            selectors: DEFAULT_SELECTORS,
        };

        await scraperSourcesApi.create(payload);

        const { url, init, headers } = call(fetchMock);
        expect(url).toBe('http://localhost:3000/admin/scraper-sources');
        expect(init.method).toBe('POST');
        expect(headers.get('Content-Type')).toBe('application/json');
        expect(JSON.parse(init.body as string)).toEqual(payload);
    });

    it('enables or disables a source with PATCH', async () => {
        const fetchMock = stubFetch({ id: 'ubb-fmi-students', enabled: false });

        await scraperSourcesApi.update('ubb-fmi-students', { enabled: false });

        const { url, init } = call(fetchMock);
        expect(url).toBe('http://localhost:3000/admin/scraper-sources/ubb-fmi-students');
        expect(init.method).toBe('PATCH');
        expect(JSON.parse(init.body as string)).toEqual({ enabled: false });
    });

    it('runs a source now', async () => {
        const fetchMock = stubFetch({ id: 'ubb-fmi-students' });

        await scraperSourcesApi.run('ubb-fmi-students');

        const { url, init } = call(fetchMock);
        expect(url).toBe('http://localhost:3000/admin/scraper-sources/ubb-fmi-students/run');
        expect(init.method).toBe('POST');
    });

    it('keeps the validation messages returned by the server', async () => {
        stubFetch({ message: ['url must be a URL address', 'faculty should not be empty'] }, 400);

        const error = await scraperSourcesApi.list().catch((err: unknown) => err);

        expect(error).toBeInstanceOf(AdminApiError);
        expect((error as AdminApiError).status).toBe(400);
        expect((error as AdminApiError).message).toBe('url must be a URL address, faculty should not be empty');
    });
});

describe('adminErrorMessage', () => {
    it.each([
        [401, 'Sesiunea a expirat. Autentifică-te din nou.'],
        [403, 'Doar administratorii pot gestiona sursele.'],
        [409, 'Există deja o sursă cu acest nume sau link.'],
        [0, 'Serverul nu răspunde. Încearcă din nou.'],
        [400, 'url must be a URL address'],
    ])('explains status %s', (status, message) => {
        expect(adminErrorMessage(new AdminApiError('url must be a URL address', status))).toBe(message);
    });
});
