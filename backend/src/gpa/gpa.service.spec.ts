import { BadRequestException } from '@nestjs/common';
import { GpaService } from './gpa.service';

describe('GpaService', () => {
  const service = new GpaService();

  it('returns the calculation result', () => {
    expect(service.calculate({ entries: [{ grade: 9, ects: 5 }, { grade: 4, ects: 5 }] })).toEqual({
      gpa: 4.5,
      totalCredits: 10,
      earnedCredits: 5,
    });
  });

  it('turns a validation error into 400 Bad Request with the row in the message', () => {
    expect(() => service.calculate({ entries: [{ grade: 9 }] })).toThrow(
      new BadRequestException('Row 1: ECTS credits are missing.'),
    );
  });
});
