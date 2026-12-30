export interface AcademicDocument {
  id: string;
  title: string;
  course: string;
  year: number;
  semester: number;
  specialization: string;
  tags: string[];
  fileKey: string;
  fileType: 'pdf' | 'docx';
  sizeBytes: number;
  downloadCount: number;
  uploaderId: string | null;
  createdAt: string;
  averageRating?: number;
  ratingCount?: number;
  userRating?: number | null;
  isFavorite?: boolean;
}

export type ReportReason =
  | 'INCORRECT_CONTENT'
  | 'DUPLICATE'
  | 'LOW_QUALITY'
  | 'SPAM_OR_INAPPROPRIATE'
  | 'COPYRIGHT'
  | 'OTHER';

export interface ReportDocumentPayload {
  reason: ReportReason;
  details?: string;
}

export interface DocumentReportRecord {
  id: string;
  documentId: string;
  documentTitle: string;
  reason: ReportReason;
  details?: string;
  status: 'PENDING';
  createdAt: string;
}