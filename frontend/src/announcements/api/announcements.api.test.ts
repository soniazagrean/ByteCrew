import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
    announcementsApi,
    AnnouncementsApiError,
    bookmarkErrorMessage,
} from './announcements.api';

const page = {
    data: [],
    pagination: {
        page: 1,
        limit: 20,
        total: 0,
        totalPages: 0,
        hasNextPage: false,
        hasPreviousPage: false,
    },
};

function stubFetch(body: unknown, status = 200) {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify(body), { status }));
    vi.stubGlobal('fetch', fetchMock);
    return fetchMock;
}

function lastCall(fetchMock: ReturnType<typeof stubFetch>) {
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    return { url, init, headers: new Headers(init.headers) };
}

describe('announcementsApi bookmarks', () => {
    beforeEach(() => {
        vi.stubGlobal('localStorage', {
            getItem: (key: string) => (key === 'access_token' ? 'token-123' : null),
        });
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('lists bookmarks with pagination and the access token', async () => {
        const fetchMock = stubFetch(page);

        await expect(announcementsApi.getBookmarks({ page: 2, limit: 20 })).resolves.toEqual(page);

        const { url, headers } = lastCall(fetchMock);
        expect(url).toBe('http://localhost:3000/announcements/bookmarks?page=2&limit=20');
        expect(headers.get('Authorization')).toBe('Bearer token-123');
    });

    it('adds a bookmark with POST', async () => {
        const fetchMock = stubFetch({ announcementId: 'a-1', bookmarked: true });

        await expect(announcementsApi.addBookmark('a-1')).resolves.toEqual({
            announcementId: 'a-1',
            bookmarked: true,
        });

        const { url, init } = lastCall(fetchMock);
        expect(url).toBe('http://localhost:3000/announcements/a-1/bookmark');
        expect(init.method).toBe('POST');
    });

    it('removes a bookmark with DELETE', async () => {
        const fetchMock = stubFetch({ announcementId: 'a-1', bookmarked: false });

        await announcementsApi.removeBookmark('a-1');

        const { url, init } = lastCall(fetchMock);
        expect(url).toBe('http://localhost:3000/announcements/a-1/bookmark');
        expect(init.method).toBe('DELETE');
    });

    it('throws an error with the HTTP status when the request fails', async () => {
        stubFetch({ message: 'Unauthorized' }, 401);

        const error = await announcementsApi.addBookmark('a-1').catch((err: unknown) => err);

        expect(error).toBeInstanceOf(AnnouncementsApiError);
        expect((error as AnnouncementsApiError).status).toBe(401);
    });

    it('reports status 0 when the server cannot be reached', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => {
            throw new TypeError('Failed to fetch');
        }));

        const error = await announcementsApi.getBookmarks().catch((err: unknown) => err);

        expect((error as AnnouncementsApiError).status).toBe(0);
    });

    it('keeps the feed filters when loading announcements', async () => {
        const fetchMock = stubFetch(page);

        await announcementsApi.getAnnouncements({ page: 3, limit: 10, keyword: ' burse ' });

        expect(lastCall(fetchMock).url).toBe(
            'http://localhost:3000/announcements?page=3&limit=10&keyword=burse',
        );
    });
});

describe('bookmarkErrorMessage', () => {
    it.each([
        [401, 'Sesiunea a expirat. Autentifică-te din nou ca să salvezi anunțuri.'],
        [404, 'Anunțul nu mai există.'],
        [0, 'Serverul nu răspunde. Încearcă din nou.'],
        [500, 'Nu am putut actualiza anunțurile salvate. Încearcă din nou.'],
    ])('explains status %s', (status, message) => {
        expect(bookmarkErrorMessage(new AnnouncementsApiError('x', status))).toBe(message);
    });
});
