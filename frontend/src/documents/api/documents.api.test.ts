import { afterEach, describe, expect, it, vi } from 'vitest';
import { documentsApi, toApiReport } from './documents.api';

const payload = {
  file: new File(['%PDF-1.4'], 'a.pdf', { type: 'application/pdf' }),
  title: 'Title',
  specialization: 'Spec',
  year: 1,
  semester: 1,
  course: 'Course',
  tags: [],
};

/** Replaces XMLHttpRequest with one that answers every request the same way. */
function stubXhr(status: number, responseText = '') {
  const sent: FormData[] = [];
  vi.stubGlobal(
    'XMLHttpRequest',
    class {
      status = status;
      responseText = responseText;
      upload = {};
      onload?: () => void;
      onerror?: () => void;
      open() {}
      send(body: FormData) {
        sent.push(body);
        queueMicrotask(() => (status === 0 ? this.onerror?.() : this.onload?.()));
      }
    },
  );
  return sent;
}

describe('documentsApi.uploadDocument', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('sends the details with the file and returns the saved document', async () => {
    const saved = { id: 'server-id', title: 'Title', fileKey: 'key' };
    const sent = stubXhr(201, JSON.stringify(saved));

    await expect(documentsApi.uploadDocument({ ...payload, tags: ['a', 'b'] })).resolves.toEqual(saved);
    expect(Object.fromEntries(sent[0])).toMatchObject({
      title: 'Title',
      course: 'Course',
      year: '1',
      semester: '1',
      specialization: 'Spec',
      tags: 'a,b',
    });
  });

  it('rejects with the server reason when the file is refused', async () => {
    stubXhr(422, JSON.stringify({ message: 'The file was rejected by the virus scanner.' }));
    await expect(documentsApi.uploadDocument(payload)).rejects.toThrow(/virus scanner/);
  });

  it('rejects on a server error with a non-JSON body', async () => {
    stubXhr(502, '<html>Bad gateway</html>');
    await expect(documentsApi.uploadDocument(payload)).rejects.toThrow(/502/);
  });

  it('rejects when the server cannot be reached', async () => {
    stubXhr(0);
    await expect(documentsApi.uploadDocument(payload)).rejects.toThrow(/contacta serverul/);
  });
});

function stubFetch(status: number, body: unknown) {
  const fetchMock = vi.fn().mockResolvedValue(
    new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }),
  );
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

const doc = {
  id: '11111111-1111-4111-8111-111111111101',
  title: 'Subiecte examen',
  course: 'Algebră',
  year: 1,
  semester: 1,
  specialization: 'Informatică (Română)',
  tags: [],
  fileKey: 'key',
  fileType: 'pdf' as const,
  sizeBytes: 100,
  downloadCount: 0,
  uploaderId: null,
  createdAt: '2026-12-01T00:00:00.000Z',
};

describe('documentsApi favorites, ratings and reports use the backend contract', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('loads favorites from GET /documents/favorites/me', async () => {
    const fetchMock = stubFetch(200, [doc]);

    const favorites = await documentsApi.getFavoriteDocuments();

    expect(fetchMock.mock.calls[0][0]).toMatch(/\/documents\/favorites\/me$/);
    expect(favorites.map((d) => d.id)).toEqual([doc.id]);
    expect(favorites[0].isFavorite).toBe(true);
  });

  it('rates with PUT /documents/:id/rating { score } and maps the summary', async () => {
    const fetchMock = stubFetch(200, { documentId: doc.id, averageScore: 4.5, ratingsCount: 2, userScore: 5 });

    const result = await documentsApi.rateDocument(doc, 5);

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toMatch(new RegExp(`/documents/${doc.id}/rating$`));
    expect(init.method).toBe('PUT');
    expect(JSON.parse(init.body)).toEqual({ score: 5 });
    expect(result).toEqual({ averageRating: 4.5, ratingCount: 2, userRating: 5 });
  });

  it('reports with a reason the backend accepts', async () => {
    const fetchMock = stubFetch(201, { id: 'report-1', createdAt: '2026-12-13T10:00:00.000Z' });

    const report = await documentsApi.reportDocument(doc, { reason: 'LOW_QUALITY', details: ' pagini lipsă ' });

    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ reason: 'corrupted_file', details: 'pagini lipsă' });
    expect(report).toMatchObject({ id: 'report-1', documentId: doc.id, reason: 'LOW_QUALITY', status: 'PENDING' });
  });

  it.each([
    ['INCORRECT_CONTENT', undefined, { reason: 'wrong_course' }],
    ['LOW_QUALITY', undefined, { reason: 'corrupted_file' }],
    ['SPAM_OR_INAPPROPRIATE', undefined, { reason: 'inappropriate' }],
    ['COPYRIGHT', undefined, { reason: 'copyright' }],
    ['OTHER', 'altceva', { reason: 'other', details: 'altceva' }],
    ['DUPLICATE', undefined, { reason: 'other', details: 'Document duplicat' }],
    ['DUPLICATE', 'există deja', { reason: 'other', details: 'Document duplicat: există deja' }],
  ] as const)('maps %s to the backend reason', (reason, details, expected) => {
    expect(toApiReport({ reason, details })).toEqual(expected);
  });
});
