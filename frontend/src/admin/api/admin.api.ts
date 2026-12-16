const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

export type AdminUserRole = 'student' | 'admin';
export type ReportedContentType = 'document' | 'reel';

export interface AdminUser {
  id: string;
  email: string;
  role: AdminUserRole;
  bannedAt: string | null;
  createdAt: string;
}

interface BaseReport {
  id: string;
  reporterId: string;
  reason: string;
  details: string | null;
  status: 'open' | 'resolved';
  createdAt: string;
}

export interface DocumentReport extends BaseReport {
  type: 'document';
  documentId: string;
  document: { id: string; title: string; status: string };
}

export interface ReelReport extends BaseReport {
  type: 'reel';
  reelId: string;
  reel: { id: string; caption: string | null; status: string };
}

export type ContentReport = DocumentReport | ReelReport;

export interface OpenReports {
  documents: DocumentReport[];
  reels: ReelReport[];
}

export type ReelModerationView = 'flagged' | 'hidden' | 'removed' | 'all';
export type ReelModerationAction = 'hide' | 'remove' | 'restore';

export interface ModeratedReel {
  id: string;
  caption: string | null;
  status: 'visible' | 'hidden' | 'removed';
  reportCount: number;
  flaggedAt: string | null;
  durationSeconds: number;
  commentCount: number;
  createdAt: string;
  author: { id: string; email: string | null; warnings: number };
  openReports: Array<{ id: string; reason: string; details: string | null; createdAt: string }>;
  videoUrl: string | null;
  thumbnailUrl: string | null;
}

export interface AuditLogEntry {
  id: string;
  adminId: string | null;
  adminEmail: string | null;
  action: string;
  targetType: string;
  targetId: string;
  details: Record<string, string | number | boolean | null> | null;
  createdAt: string;
}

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
  const token = localStorage.getItem('access_token') || localStorage.getItem('token');
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, { ...init, headers });
  } catch {
    throw new AdminApiError('Serverul nu este disponibil.', 0);
  }

  if (!response.ok) {
    let message = `Cererea a eșuat (${response.status}).`;
    if (response.status === 401) message = 'Sesiunea a expirat. Autentifică-te din nou.';
    else if (response.status === 403) message = 'Doar administratorii au acces la această secțiune.';
    else {
      try {
        const body = (await response.json()) as { message?: string | string[] };
        if (Array.isArray(body.message)) message = body.message.join(', ');
        else if (typeof body.message === 'string') message = body.message;
      } catch {
        // ignore non-JSON body
      }
    }
    throw new AdminApiError(message, response.status);
  }
  return (await response.json()) as T;
}

export const adminApi = {
  listUsers: () => request<AdminUser[]>('/admin/users'),

  setBanned: (userId: string, banned: boolean) =>
    request<AdminUser>(`/admin/users/${userId}/ban`, { method: 'PATCH', body: JSON.stringify({ banned }) }),

  setRole: (userId: string, role: AdminUserRole) =>
    request<AdminUser>(`/admin/users/${userId}/role`, { method: 'PATCH', body: JSON.stringify({ role }) }),

  listReports: () => request<OpenReports>('/admin/reports'),

  reviewReport: (type: ReportedContentType, reportId: string, removeContent: boolean) =>
    request<BaseReport>(`/admin/reports/${type}/${reportId}`, {
      method: 'PATCH',
      body: JSON.stringify({ removeContent }),
    }),

  listAuditLog: () => request<AuditLogEntry[]>('/admin/audit-log'),

  listReels: (view: ReelModerationView) => request<ModeratedReel[]>(`/admin/reels?view=${view}`),

  moderateReel: (reelId: string, action: ReelModerationAction) =>
    request<{ id: string; status: string }>(`/admin/reels/${reelId}`, {
      method: 'PATCH',
      body: JSON.stringify({ action }),
    }),

  warnAuthor: (reelId: string, message: string) =>
    request<{ warned: boolean }>(`/admin/reels/${reelId}/warn`, {
      method: 'POST',
      body: JSON.stringify({ message }),
    }),
};
