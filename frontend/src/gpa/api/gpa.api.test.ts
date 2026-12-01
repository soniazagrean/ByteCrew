import { afterEach, describe, expect, it, vi } from 'vitest';
import { GpaApiError, gpaApi } from './gpa.api';

function stubFetch(status: number, body: unknown) {
  const fetchMock = vi.fn().mockResolvedValue(
    new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }),
  );
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

describe('gpaApi.calculate', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('POSTs the rows as JSON and returns the result', async () => {
    const result = { gpa: 5.67, totalCredits: 15, earnedCredits: 9 };
    const fetchMock = stubFetch(200, result);
    const entries = [
      { grade: 9, ects: 5 },
      { grade: null, ects: null },
    ];

    await expect(gpaApi.calculate(entries)).resolves.toEqual(result);

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toMatch(/\/gpa\/calculate$/);
    expect(init.method).toBe('POST');
    expect(new Headers(init.headers).get('Content-Type')).toBe('application/json');
    expect(JSON.parse(init.body)).toEqual({ entries });
  });

  it('throws the backend message for a 400', async () => {
    stubFetch(400, { statusCode: 400, message: 'Row 2: ECTS credits are missing.' });

    const error = await gpaApi.calculate([{ grade: 9, ects: null }]).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(GpaApiError);
    expect(error).toMatchObject({ status: 400, message: 'Row 2: ECTS credits are missing.' });
  });

  it('joins a list of validation messages', async () => {
    stubFetch(400, { message: ['entries.0.grade must not be greater than 10', 'entries.1.ects must be a positive number'] });

    await expect(gpaApi.calculate([])).rejects.toThrow(
      'entries.0.grade must not be greater than 10 entries.1.ects must be a positive number',
    );
  });

  it('reports a server it cannot reach', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));

    await expect(gpaApi.calculate([])).rejects.toMatchObject({ status: 0, message: 'Could not reach the server.' });
  });
});

describe('gpaApi saved semesters', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const authHeader = (init: RequestInit) => new Headers(init.headers).get('Authorization');

  it('getOverview sends the access token', async () => {
    const overview = { semesters: [], years: [], overall: { gpa: null, totalCredits: 0, earnedCredits: 0 } };
    const fetchMock = stubFetch(200, overview);

    await expect(gpaApi.getOverview('token-1')).resolves.toEqual(overview);

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toMatch(/\/gpa\/semesters$/);
    expect(authHeader(init)).toBe('Bearer token-1');
  });

  it('saveSemester PUTs the rows to /gpa/semesters/:year/:semester', async () => {
    const fetchMock = stubFetch(200, { studyYear: 2, semester: 1 });
    const entries = [{ course: 'Algebră', grade: 9, ects: 5 }];

    await gpaApi.saveSemester('token-1', 2, 1, entries);

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toMatch(/\/gpa\/semesters\/2\/1$/);
    expect(init.method).toBe('PUT');
    expect(authHeader(init)).toBe('Bearer token-1');
    expect(JSON.parse(init.body)).toEqual({ entries });
  });

  it('deleteSemester accepts an empty 204 response', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(gpaApi.deleteSemester('token-1', 2, 1)).resolves.toBeUndefined();
    expect(fetchMock.mock.calls[0][1].method).toBe('DELETE');
  });

  it('turns a 401 into a GpaApiError', async () => {
    stubFetch(401, { statusCode: 401, message: 'Invalid or expired access token.' });

    await expect(gpaApi.getOverview('expired')).rejects.toMatchObject({
      status: 401,
      message: 'Invalid or expired access token.',
    });
  });

  it.each([
    [{ studyYear: 2, semester: 1 }, /\/gpa\/semesters\/2\/1\/export\?format=pdf$/],
    [{ studyYear: 2 }, /\/gpa\/years\/2\/export\?format=pdf$/],
    [{}, /\/gpa\/export\?format=pdf$/],
  ])('fetchExport %o calls the right URL and returns the file', async (target, expectedUrl) => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response('%PDF-1.7', {
        status: 200,
        headers: {
          'Content-Type': 'application/pdf',
          'Content-Disposition': 'attachment; filename="media-anul-2.pdf"',
        },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const { blob, fileName } = await gpaApi.fetchExport('token-1', target, 'pdf');

    expect(fetchMock.mock.calls[0][0]).toMatch(expectedUrl);
    expect(fileName).toBe('media-anul-2.pdf');
    expect(await blob.text()).toBe('%PDF-1.7');
  });
});
