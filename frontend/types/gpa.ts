export interface GpaEntry {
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
