import {
  GpaCalculationRequest,
  GpaCalculationResult,
  GpaEntry,
  GpaExportFormat,
  GpaExportTarget,
  GpaOverview,
  GpaSemester,
} from '../../../types/gpa';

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

async function send(path: string, init: RequestInit = {}, accessToken?: string): Promise<Response> {
  const headers = new Headers(init.headers);
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`);

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, { ...init, headers });
  } catch {
    throw new GpaApiError(errorMessage(null, 0), 0);
  }

  if (!response.ok) {
    const body: unknown = await response.json().catch(() => null);
    throw new GpaApiError(errorMessage(body, response.status), response.status);
  }
  return response;
}

async function sendJson<T>(path: string, init: RequestInit = {}, accessToken?: string): Promise<T> {
  const response = await send(path, init, accessToken);
  return (await response.json()) as T;
}

const jsonBody = (body: unknown): RequestInit => ({
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});

function exportPath({ studyYear, semester }: GpaExportTarget, format: GpaExportFormat): string {
  if (studyYear !== undefined && semester !== undefined) {
    return `/gpa/semesters/${studyYear}/${semester}/export?format=${format}`;
  }
  if (studyYear !== undefined) {
    return `/gpa/years/${studyYear}/export?format=${format}`;
  }
  return `/gpa/export?format=${format}`;
}

function fileNameFrom(contentDisposition: string | null, fallback: string): string {
  const match = contentDisposition?.match(/filename="([^"]+)"/);
  return match?.[1] ?? fallback;
}

export const gpaApi = {
  calculate(entries: GpaEntry[]): Promise<GpaCalculationResult> {
    const body: GpaCalculationRequest = { entries };
    return sendJson('/gpa/calculate', { method: 'POST', ...jsonBody(body) });
  },

  getOverview(accessToken: string): Promise<GpaOverview> {
    return sendJson('/gpa/semesters', {}, accessToken);
  },

  saveSemester(accessToken: string, studyYear: number, semester: number, entries: GpaEntry[]): Promise<GpaSemester> {
    const body: GpaCalculationRequest = { entries };
    return sendJson(`/gpa/semesters/${studyYear}/${semester}`, { method: 'PUT', ...jsonBody(body) }, accessToken);
  },

  async deleteSemester(accessToken: string, studyYear: number, semester: number): Promise<void> {
    await send(`/gpa/semesters/${studyYear}/${semester}`, { method: 'DELETE' }, accessToken);
  },

  async fetchExport(
    accessToken: string,
    target: GpaExportTarget,
    format: GpaExportFormat,
  ): Promise<{ blob: Blob; fileName: string }> {
    const response = await send(exportPath(target, format), {}, accessToken);
    return {
      blob: await response.blob(),
      fileName: fileNameFrom(response.headers.get('Content-Disposition'), `medii.${format}`),
    };
  },
};

export function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
