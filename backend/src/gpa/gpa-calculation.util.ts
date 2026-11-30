export const MIN_GRADE = 1;
export const MAX_GRADE = 10;
export const PASSING_GRADE = 5;

export interface GpaEntry {
  grade?: number | null;
  ects?: number | null;
}

export interface GpaResult {
  gpa: number | null;
  totalCredits: number;
  earnedCredits: number;
}

export class GpaValidationError extends Error {
  constructor(
    readonly row: number,
    reason: string,
  ) {
    super(`Row ${row}: ${reason}`);
    this.name = 'GpaValidationError';
  }
}

const isBlank = (value: number | null | undefined): value is null | undefined =>
  value === null || value === undefined;

export function calculateGpa(entries: readonly GpaEntry[]): GpaResult {
  let weightedSum = 0;
  let totalCredits = 0;
  let earnedCredits = 0;

  entries.forEach(({ grade, ects }, index) => {
    const row = index + 1;
    if (isBlank(grade) && isBlank(ects)) return;
    if (isBlank(grade)) throw new GpaValidationError(row, 'grade is missing.');
    if (isBlank(ects)) throw new GpaValidationError(row, 'ECTS credits are missing.');
    if (!Number.isFinite(grade) || grade < MIN_GRADE || grade > MAX_GRADE) {
      throw new GpaValidationError(row, `grade must be between ${MIN_GRADE} and ${MAX_GRADE}.`);
    }
    if (!Number.isFinite(ects) || ects <= 0) {
      throw new GpaValidationError(row, 'ECTS credits must be greater than 0.');
    }

    const passed = grade >= PASSING_GRADE;
    weightedSum += (passed ? grade : 0) * ects;
    totalCredits += ects;
    if (passed) earnedCredits += ects;
  });

  return {
    gpa: totalCredits > 0 ? roundTo2(weightedSum / totalCredits) : null,
    totalCredits,
    earnedCredits,
  };
}

function roundTo2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}
