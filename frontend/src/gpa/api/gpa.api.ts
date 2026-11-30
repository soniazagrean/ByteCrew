import { GpaCalculationRequest, GpaCalculationResult, GpaEntry } from '../../../types/gpa';

// TODO: switch to the shared api-client (shared/lib/api-client.ts) once it exists.
const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

export class GpaApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = 'GpaApiError';
  }
}

function errorMessage(body: unknown, status: number): string {
  const message = (body as { message?: unknown } | null)?.message;
  if (typeof message === 'string' && message) return message;
  if (Array.isArray(message) && message.length) return message.join(' ');
  return status === 0 ? 'Could not reach the server.' : `Request failed (${status}).`;
}

export const gpaApi = {
  async calculate(entries: GpaEntry[]): Promise<GpaCalculationResult> {
    const body: GpaCalculationRequest = { entries };

    let response: Response;
    try {
      response = await fetch(`${API_BASE_URL}/gpa/calculate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
    } catch {
      throw new GpaApiError(errorMessage(null, 0), 0);
    }

    const data: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      throw new GpaApiError(errorMessage(data, response.status), response.status);
    }
    return data as GpaCalculationResult;
  },
};
