export interface GpaEntry {
  course?: string | null;
  grade: number | null;
  ects: number | null;
}

export interface GpaCalculationRequest {
  entries: GpaEntry[];
}

export interface GpaCalculationResult {
  gpa: number | null;
  totalCredits: number;
  earnedCredits: number;
}

export interface SavedGpaEntry {
  course: string | null;
  grade: number;
  ects: number;
}

export interface GpaSemester extends GpaCalculationResult {
  studyYear: number;
  semester: number;
  entries: SavedGpaEntry[];
  updatedAt: string;
}

export interface GpaYearSummary extends GpaCalculationResult {
  studyYear: number;
  semesters: number[];
}

export interface GpaOverview {
  semesters: GpaSemester[];
  years: GpaYearSummary[];
  overall: GpaCalculationResult;
}

export type GpaExportFormat = 'csv' | 'pdf';

export interface GpaExportTarget {
  studyYear?: number;
  semester?: number;
}
