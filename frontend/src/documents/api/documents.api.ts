import {
  AcademicDocument,
  DocumentReportRecord,
  ReportDocumentPayload,
  ReportReason,
} from '../../../types/document';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

const FAVORITES_STORAGE_KEY = 'bytecrew_favorite_document_ids_v1';
const RATINGS_STORAGE_KEY = 'bytecrew_document_ratings_v1';
const REPORTS_STORAGE_KEY = 'bytecrew_document_reports_v1';

export interface DocumentFilters {
  search?: string;
  specialization?: string;
  year?: number | '';
  semester?: number | '';
  fileType?: 'pdf' | 'docx' | '';
}

export interface UploadDocumentPayload {
  file: File;
  title: string;
  specialization: string;
  year: number;
  semester: number;
  course: string;
  tags: string[];
}

interface StoredRatingMap {
  [documentId: string]: {
    userRating: number;
    baseAverage: number;
    baseCount: number;
  };
}

function getAuthHeaders(): Record<string, string> {
  const token =
    typeof window !== 'undefined'
      ? localStorage.getItem('access_token') || localStorage.getItem('token')
      : null;
  return token
    ? { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }
    : { 'Content-Type': 'application/json' };
}

interface ServerRatingSummary {
  averageScore: number | null;
  ratingsCount: number;
  userScore: number | null;
}

type ApiReportReason = 'spam' | 'inappropriate' | 'copyright' | 'wrong_course' | 'corrupted_file' | 'other';

const REPORT_REASON_TO_API: Record<ReportReason, { reason: ApiReportReason; label?: string }> = {
  INCORRECT_CONTENT: { reason: 'wrong_course' },
  LOW_QUALITY: { reason: 'corrupted_file' },
  DUPLICATE: { reason: 'other', label: 'Document duplicat' },
  SPAM_OR_INAPPROPRIATE: { reason: 'inappropriate' },
  COPYRIGHT: { reason: 'copyright' },
  OTHER: { reason: 'other' },
};

export function toApiReport(payload: ReportDocumentPayload): { reason: ApiReportReason; details?: string } {
  const mapped = REPORT_REASON_TO_API[payload.reason];
  const details = [mapped.label, payload.details?.trim()].filter(Boolean).join(': ').slice(0, 500);
  return details ? { reason: mapped.reason, details } : { reason: mapped.reason };
}

function readFavoriteIds(): string[] {
  try {
    const raw = localStorage.getItem(FAVORITES_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function writeFavoriteIds(ids: string[]): void {
  try {
    localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(Array.from(new Set(ids))));
  } catch {
    // Ignoră în medii fără localStorage (ex. Node/Vitest)
  }
}

function readRatingsMap(): StoredRatingMap {
  try {
    const raw = localStorage.getItem(RATINGS_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function writeRatingsMap(map: StoredRatingMap): void {
  try {
    localStorage.setItem(RATINGS_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignoră în medii fără localStorage (ex. Node/Vitest)
  }
}

function readReports(): DocumentReportRecord[] {
  try {
    const raw = localStorage.getItem(REPORTS_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function writeReports(reports: DocumentReportRecord[]): void {
  try {
    localStorage.setItem(REPORTS_STORAGE_KEY, JSON.stringify(reports));
  } catch {
    // Ignoră în medii fără localStorage (ex. Node/Vitest)
  }
}

function rememberServerRating(
  documentId: string,
  summary: ServerRatingSummary,
): { averageRating: number; ratingCount: number; userRating: number } {
  const average = summary.averageScore ?? 0;
  const count = summary.ratingsCount;
  const userRating = summary.userScore ?? 0;

  const map = readRatingsMap();
  if (summary.userScore === null) {
    delete map[documentId];
  } else if (count > 1) {
    map[documentId] = {
      userRating,
      baseCount: count - 1,
      baseAverage: (average * count - userRating) / (count - 1),
    };
  } else {
    map[documentId] = { userRating, baseCount: 0, baseAverage: 0 };
  }
  writeRatingsMap(map);

  return { averageRating: average, ratingCount: count, userRating };
}

// Stocare locală în memorie pentru modul offline/demo (când backend-ul nu rulează)
const uploadedFilesStore = new Map<string, File>();

function createValidDummyPdfBlob(doc: AcademicDocument): Blob {
  const cleanText = (str: string) =>
    str
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[()\\]/g, '')
      .replace(/[^\x20-\x7E]/g, '');

  const title = cleanText(doc.title);
  const course = cleanText(doc.course);
  const spec = cleanText(doc.specialization);

  const streamContent = [
    'BT',
    '/F1 16 Tf',
    '50 740 Td',
    `(${title}) Tj`,
    '0 -28 Td',
    '/F1 12 Tf',
    `(Materie: ${course}) Tj`,
    '0 -20 Td',
    `(Specializare: ${spec} | Anul ${doc.year}, Semestrul ${doc.semester}) Tj`,
    '0 -30 Td',
    '/F1 10 Tf',
    '(Document demonstrativ - Arhiva Studenteasca UBB FMI) Tj',
    'ET',
  ].join('\n');

  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /Resources << /Font << /F1 4 0 R >> >> /MediaBox [0 0 612 792] /Contents 5 0 R >>\nendobj\n',
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
    `5 0 obj\n<< /Length ${streamContent.length} >>\nstream\n${streamContent}\nendstream\nendobj\n`,
  ];

  const header = '%PDF-1.4\n';
  let body = '';
  const offsets: number[] = [0];

  for (const obj of objects) {
    offsets.push(header.length + body.length);
    body += obj;
  }

  const xrefStart = header.length + body.length;
  const xrefLines = [
    'xref',
    `0 ${objects.length + 1}`,
    '0000000000 65535 f ',
    ...offsets.slice(1).map((offset) => `${String(offset).padStart(10, '0')} 00000 n `),
  ];

  const trailer = [
    'trailer',
    `<< /Size ${objects.length + 1} /Root 1 0 R >>`,
    'startxref',
    String(xrefStart),
    '%%EOF',
  ];

  const fullPdf = header + body + xrefLines.join('\n') + '\n' + trailer.join('\n');
  return new Blob([fullPdf], { type: 'application/pdf' });
}

let mockDocuments: AcademicDocument[] = [
  {
    id: '11111111-1111-4111-8111-111111111101',
    title: 'Subiecte Examen Sesiune Iarnă + Rezolvări Procese și Thread-uri',
    course: 'Sisteme de Operare',
    year: 1,
    semester: 2,
    specialization: 'Informatică (Română)',
    tags: ['examen', 'rezolvari', 'sesiune', 'bash', 'c'],
    fileKey: 'fmi/so-examen-2026.pdf',
    fileType: 'pdf',
    sizeBytes: 2457600,
    downloadCount: 189,
    uploaderId: 'stud-fmi-101',
    createdAt: '2026-06-15T10:30:00Z',
    averageRating: 4.8,
    ratingCount: 24,
  },
  {
    id: '11111111-1111-4111-8111-111111111102',
    title: 'Modele Test Practic + Arhitectură Layered (C# / Java)',
    course: 'Metode Avansate de Programare',
    year: 2,
    semester: 1,
    specialization: 'Informatică (Română)',
    tags: ['practic', 'map', 'design-patterns', 'examen'],
    fileKey: 'fmi/map-practic.docx',
    fileType: 'docx',
    sizeBytes: 1280000,
    downloadCount: 142,
    uploaderId: 'stud-fmi-204',
    createdAt: '2026-01-20T14:15:00Z',
    averageRating: 4.6,
    ratingCount: 17,
  },
  {
    id: '11111111-1111-4111-8111-111111111103',
    title: 'Exam Subjects + Solutions (Backtracking & Divide et Impera)',
    course: 'Fundamentals of Programming',
    year: 1,
    semester: 1,
    specialization: 'Informatică (Engleză)',
    tags: ['exam', 'python', 'recursion', 'session'],
    fileKey: 'fmi/fp-en-exam.pdf',
    fileType: 'pdf',
    sizeBytes: 3120000,
    downloadCount: 231,
    uploaderId: 'stud-fmi-089',
    createdAt: '2026-01-28T09:00:00Z',
    averageRating: 4.9,
    ratingCount: 31,
  },
  {
    id: '11111111-1111-4111-8111-111111111104',
    title: 'Formularistică Serii, Integrale Duble și Criterii de Convergență',
    course: 'Analiză Matematică II (Calcul Integral)',
    year: 1,
    semester: 2,
    specialization: 'Matematică Informatică (Română)',
    tags: ['formule', 'sinteza', 'examen', 'integrale'],
    fileKey: 'fmi/am2-formule.pdf',
    fileType: 'pdf',
    sizeBytes: 1945600,
    downloadCount: 114,
    uploaderId: 'stud-fmi-312',
    createdAt: '2026-05-30T16:45:00Z',
    averageRating: 4.5,
    ratingCount: 12,
  },
  {
    id: '11111111-1111-4111-8111-111111111105',
    title: 'Lecture Notes & Gradient Descent Proofs',
    course: 'Machine Learning',
    year: 2,
    semester: 1,
    specialization: 'Inteligență Artificială (Engleză)',
    tags: ['notes', 'ml', 'exam', 'math'],
    fileKey: 'fmi/ml-notes.pdf',
    fileType: 'pdf',
    sizeBytes: 4194304,
    downloadCount: 97,
    uploaderId: 'stud-fmi-155',
    createdAt: '2026-02-04T11:20:00Z',
    averageRating: 4.7,
    ratingCount: 15,
  },
  {
    id: '11111111-1111-4111-8111-111111111106',
    title: 'Subiecte Restanță + Barem Oficial (Prolog & Lisp)',
    course: 'Programare Logică și Funcțională',
    year: 2,
    semester: 1,
    specialization: 'Informatică (Română)',
    tags: ['restanta', 'barem', 'prolog', 'lisp'],
    fileKey: 'fmi/plf-restanta.docx',
    fileType: 'docx',
    sizeBytes: 980000,
    downloadCount: 164,
    uploaderId: null,
    createdAt: '2026-09-02T08:10:00Z',
    averageRating: 4.4,
    ratingCount: 9,
  },
];

function enrichDocumentState(doc: AcademicDocument): AcademicDocument {
  const favoriteIds = readFavoriteIds();
  const ratingsMap = readRatingsMap();
  const savedRating = ratingsMap[doc.id];

  const baseAverage = doc.averageRating ?? 0;
  const baseCount = doc.ratingCount ?? 0;

  if (!savedRating) {
    return {
      ...doc,
      isFavorite: doc.isFavorite ?? favoriteIds.includes(doc.id),
      averageRating: baseAverage,
      ratingCount: baseCount,
      userRating: doc.userRating ?? null,
    };
  }

  const newCount = baseCount + 1;
  const newAverage = Number(
    ((baseAverage * baseCount + savedRating.userRating) / newCount).toFixed(1)
  );

  return {
    ...doc,
    isFavorite: favoriteIds.includes(doc.id),
    averageRating: newAverage,
    ratingCount: newCount,
    userRating: savedRating.userRating,
  };
}

function filterMockDocuments(filters: DocumentFilters): AcademicDocument[] {
  return mockDocuments
    .filter((doc) => {
      if (filters.specialization && doc.specialization !== filters.specialization) return false;
      if (filters.year !== '' && filters.year !== undefined && doc.year !== Number(filters.year)) {
        return false;
      }
      if (
        filters.semester !== '' &&
        filters.semester !== undefined &&
        doc.semester !== Number(filters.semester)
      ) {
        return false;
      }
      if (filters.fileType && doc.fileType !== filters.fileType) return false;
      if (filters.search && filters.search.trim() !== '') {
        const q = filters.search.toLowerCase().trim();
        const matchesTitle = doc.title.toLowerCase().includes(q);
        const matchesCourse = doc.course.toLowerCase().includes(q);
        const matchesSpec = doc.specialization.toLowerCase().includes(q);
        const matchesTags = doc.tags.some((t) => t.toLowerCase().includes(q));
        if (!matchesTitle && !matchesCourse && !matchesSpec && !matchesTags) return false;
      }
      return true;
    })
    .map(enrichDocumentState);
}

function uploadErrorMessage(status: number, responseText: string): string {
  let reason: unknown;
  try {
    reason = JSON.parse(responseText).message;
  } catch {
    // răspuns non-JSON
  }
  const detail = Array.isArray(reason) ? reason.join(', ') : reason;
  return `Încărcarea a eșuat (${status})${typeof detail === 'string' ? `: ${detail}` : '.'}`;
}

export const documentsApi = {
  async getDocuments(filters: DocumentFilters): Promise<AcademicDocument[]> {
    const params = new URLSearchParams();
    if (filters.search?.trim()) params.set('q', filters.search.trim());
    if (filters.specialization) params.set('specialization', filters.specialization);
    if (filters.year !== '' && filters.year !== undefined) params.set('year', String(filters.year));

    try {
      const response = await fetch(`${API_BASE_URL}/documents?${params.toString()}`, {
        headers: getAuthHeaders(),
      });
      if (!response.ok) throw new Error('Backend unavailable');

      const data: { items: AcademicDocument[] } = await response.json();
      return data.items
        .filter((doc) => {
          if (
            filters.semester !== '' &&
            filters.semester !== undefined &&
            doc.semester !== Number(filters.semester)
          ) {
            return false;
          }
          if (filters.fileType && doc.fileType !== filters.fileType) {
            return false;
          }
          return true;
        })
        .map(enrichDocumentState);
    } catch {
      return filterMockDocuments(filters);
    }
  },

  async getFavoriteDocuments(): Promise<AcademicDocument[]> {
    try {
      const response = await fetch(`${API_BASE_URL}/documents/favorites/me`, {
        headers: getAuthHeaders(),
      });
      if (!response.ok) throw new Error('Favorites endpoint unavailable');
      const items: AcademicDocument[] = await response.json();
      writeFavoriteIds(items.map((doc) => doc.id));
      return items.map((doc) => ({ ...enrichDocumentState(doc), isFavorite: true }));
    } catch {
      const favoriteIds = readFavoriteIds();
      return mockDocuments
        .filter((doc) => favoriteIds.includes(doc.id))
        .map(enrichDocumentState);
    }
  },

  async toggleFavorite(documentId: string, nextFavorite: boolean): Promise<boolean> {
    try {
      const response = await fetch(`${API_BASE_URL}/documents/${documentId}/favorite`, {
        method: nextFavorite ? 'POST' : 'DELETE',
        headers: getAuthHeaders(),
      });
      if (!response.ok) throw new Error('Favorite endpoint unavailable');
    } catch {
      // Fallback în localStorage
    }

    const current = readFavoriteIds();
    const updated = nextFavorite
      ? [...current, documentId]
      : current.filter((id) => id !== documentId);
    writeFavoriteIds(updated);
    return nextFavorite;
  },

  async rateDocument(
    doc: AcademicDocument,
    rating: number
  ): Promise<{ averageRating: number; ratingCount: number; userRating: number }> {
    try {
      const response = await fetch(`${API_BASE_URL}/documents/${doc.id}/rating`, {
        method: 'PUT',
        headers: getAuthHeaders(),
        body: JSON.stringify({ score: rating }),
      });
      if (response.ok) {
        const summary: ServerRatingSummary = await response.json();
        return rememberServerRating(doc.id, summary);
      }
    } catch {
      // Fallback local
    }

    const map = readRatingsMap();
    const baseAverage = map[doc.id]?.baseAverage ?? doc.averageRating ?? 0;
    const baseCount = map[doc.id]?.baseCount ?? doc.ratingCount ?? 0;

    map[doc.id] = {
      userRating: rating,
      baseAverage,
      baseCount,
    };
    writeRatingsMap(map);

    const newCount = baseCount + 1;
    const newAverage = Number(((baseAverage * baseCount + rating) / newCount).toFixed(1));
    return {
      averageRating: newAverage,
      ratingCount: newCount,
      userRating: rating,
    };
  },

  async reportDocument(
    doc: AcademicDocument,
    payload: ReportDocumentPayload
  ): Promise<DocumentReportRecord> {
    try {
      const response = await fetch(`${API_BASE_URL}/documents/${doc.id}/report`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(toApiReport(payload)),
      });
      if (response.ok) {
        const saved: { id: string; createdAt: string } = await response.json();
        const report: DocumentReportRecord = {
          id: saved.id,
          documentId: doc.id,
          documentTitle: doc.title,
          reason: payload.reason,
          details: payload.details?.trim() || undefined,
          status: 'PENDING',
          createdAt: saved.createdAt,
        };
        writeReports([report, ...readReports()]);
        return report;
      }
    } catch {
      // Fallback local
    }

    const report: DocumentReportRecord = {
      id: crypto.randomUUID(),
      documentId: doc.id,
      documentTitle: doc.title,
      reason: payload.reason,
      details: payload.details?.trim() || undefined,
      status: 'PENDING',
      createdAt: new Date().toISOString(),
    };

    const existing = readReports();
    writeReports([report, ...existing]);
    return report;
  },

  async uploadDocument(
    payload: UploadDocumentPayload,
    onProgress?: (percent: number) => void
  ): Promise<AcademicDocument> {
    const saved = await new Promise<AcademicDocument>((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', `${API_BASE_URL}/documents/upload`);

      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable) {
          onProgress?.(Math.round((event.loaded / event.total) * 100));
        }
      };

      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve(JSON.parse(xhr.responseText));
        } else {
          reject(new Error(uploadErrorMessage(xhr.status, xhr.responseText)));
        }
      };

      xhr.onerror = () => reject(new Error('Nu s-a putut contacta serverul. Încearcă din nou.'));

      const formData = new FormData();
      formData.append('title', payload.title.trim());
      formData.append('course', payload.course.trim());
      formData.append('year', String(payload.year));
      formData.append('semester', String(payload.semester));
      formData.append('specialization', payload.specialization);
      formData.append('tags', payload.tags.join(','));
      formData.append('file', payload.file);
      xhr.send(formData);
    });

    uploadedFilesStore.set(saved.id, payload.file);
    return saved;
  },

  async downloadDocument(doc: AcademicDocument): Promise<AcademicDocument> {
    try {
      const response = await fetch(`${API_BASE_URL}/documents/${doc.id}/file`);
      if (!response.ok) throw new Error('Download endpoint unavailable');

      const blob = await response.blob();
      saveBlob(blob, downloadFileName(doc));

      return { ...doc, downloadCount: doc.downloadCount + 1 };
    } catch (error) {
      const isLocalDocument =
        uploadedFilesStore.has(doc.id) || mockDocuments.some((item) => item.id === doc.id);
      if (!isLocalDocument) {
        throw error instanceof Error ? error : new Error('Descărcarea a eșuat.');
      }

      mockDocuments = mockDocuments.map((item) =>
        item.id === doc.id ? { ...item, downloadCount: item.downloadCount + 1 } : item
      );

      const realUploadedFile = uploadedFilesStore.get(doc.id);
      const blob = realUploadedFile ? realUploadedFile : createValidDummyPdfBlob(doc);
      const fileName = realUploadedFile
        ? realUploadedFile.name
        : `${doc.title.replace(/[^a-zA-Z0-9-_ ]/g, '').trim() || 'document'}.pdf`;

      saveBlob(blob, fileName);

      return { ...doc, downloadCount: doc.downloadCount + 1 };
    }
  },
};

export function downloadFileName(doc: AcademicDocument): string {
  const base =
    doc.title
      .replace(/[\\/:*?"<>|]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim() || 'document';
  return `${base}.${doc.fileType || 'pdf'}`;
}

function saveBlob(blob: Blob, fileName: string): void {
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}