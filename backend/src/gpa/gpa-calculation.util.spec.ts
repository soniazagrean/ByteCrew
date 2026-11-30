import { calculateGpa, GpaValidationError } from './gpa-calculation.util';

describe('calculateGpa', () => {
  describe('weighted average', () => {
    it('computes sum(grade * ECTS) / sum(ECTS) rounded to 2 decimals', () => {
      expect(
        calculateGpa([
          { grade: 9, ects: 5 },
          { grade: 10, ects: 4 },
          { grade: 7, ects: 6 },
        ]),
      ).toEqual({ gpa: 8.47, totalCredits: 15, earnedCredits: 15 });
    });

    it('weights by credits, not by number of courses', () => {
      expect(calculateGpa([{ grade: 10, ects: 1 }, { grade: 6, ects: 9 }]).gpa).toBe(6.4);
    });

    it('rounds half up', () => {
      expect(calculateGpa([{ grade: 9, ects: 1 }, { grade: 10, ects: 2 }]).gpa).toBe(9.67);
      expect(calculateGpa([{ grade: 8.125, ects: 1 }, { grade: 8.125, ects: 1 }]).gpa).toBe(8.13);
    });

    it('accepts decimal grades and credits', () => {
      expect(calculateGpa([{ grade: 9.5, ects: 2.5 }])).toEqual({ gpa: 9.5, totalCredits: 2.5, earnedCredits: 2.5 });
    });

    it('accepts the limits 1 and 10', () => {
      expect(calculateGpa([{ grade: 10, ects: 5 }]).gpa).toBe(10);
      expect(calculateGpa([{ grade: 1, ects: 5 }]).gpa).toBe(0);
    });
  });

  describe('failed courses (grade below 5)', () => {
    it('counts a failed grade as 0 but keeps its credits in the total', () => {
      expect(calculateGpa([{ grade: 10, ects: 5 }, { grade: 4, ects: 5 }])).toEqual({
        gpa: 5,
        totalCredits: 10,
        earnedCredits: 5,
      });
    });

    it('treats exactly 5 as passed', () => {
      expect(calculateGpa([{ grade: 5, ects: 5 }])).toEqual({ gpa: 5, totalCredits: 5, earnedCredits: 5 });
    });

    it('treats 4.99 as failed', () => {
      expect(calculateGpa([{ grade: 4.99, ects: 5 }])).toEqual({ gpa: 0, totalCredits: 5, earnedCredits: 0 });
    });

    it('returns 0, not null, when every course is failed', () => {
      expect(calculateGpa([{ grade: 3, ects: 5 }, { grade: 4, ects: 4 }]).gpa).toBe(0);
    });
  });

  describe('empty rows', () => {
    it('ignores rows with neither grade nor credits', () => {
      expect(
        calculateGpa([{}, { grade: null, ects: null }, { grade: 8, ects: 5 }, { grade: undefined, ects: undefined }]),
      ).toEqual({ gpa: 8, totalCredits: 5, earnedCredits: 5 });
    });

    it('returns no GPA for an empty list', () => {
      expect(calculateGpa([])).toEqual({ gpa: null, totalCredits: 0, earnedCredits: 0 });
    });

    it('returns no GPA when every row is empty', () => {
      expect(calculateGpa([{}, { grade: null, ects: null }])).toEqual({ gpa: null, totalCredits: 0, earnedCredits: 0 });
    });
  });

  describe('validation', () => {
    const errorFor = (entries: Parameters<typeof calculateGpa>[0]): GpaValidationError => {
      try {
        calculateGpa(entries);
      } catch (error) {
        if (error instanceof GpaValidationError) return error;
        throw error;
      }
      throw new Error('expected a GpaValidationError');
    };

    it('rejects a row with a grade but no credits, naming the row', () => {
      const error = errorFor([{ grade: 8, ects: 5 }, { grade: 9 }]);
      expect(error.row).toBe(2);
      expect(error.message).toBe('Row 2: ECTS credits are missing.');
    });

    it('rejects a row with credits but no grade', () => {
      expect(errorFor([{ grade: null, ects: 5 }]).message).toBe('Row 1: grade is missing.');
    });

    it.each([0, 0.99, 10.01, 11, -3, NaN, Infinity])('rejects grade %p', (grade) => {
      expect(errorFor([{ grade, ects: 5 }]).message).toBe('Row 1: grade must be between 1 and 10.');
    });

    it.each([0, -1, NaN, Infinity])('rejects ECTS %p', (ects) => {
      expect(errorFor([{ grade: 8, ects }]).message).toBe('Row 1: ECTS credits must be greater than 0.');
    });

    it('counts row numbers including empty rows, as shown in the table', () => {
      expect(errorFor([{}, {}, { grade: 12, ects: 5 }]).row).toBe(3);
    });
  });
});
