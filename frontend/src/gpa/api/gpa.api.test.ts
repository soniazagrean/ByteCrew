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
    expect(init).toMatchObject({ method: 'POST', headers: { 'Content-Type': 'application/json' } });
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
