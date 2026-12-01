import { GpaOverviewDto } from './dto/gpa-semester.dto';
import { calculateGpa } from './gpa-calculation.util';
import { GpaExportService } from './gpa-export.service';
import { summarize } from './gpa-semesters.service';

const semester = (studyYear: number, number: number, entries: { course: string | null; grade: number; ects: number }[]) => ({
  studyYear,
  semester: number,
  entries,
  ...calculateGpa(entries),
  updatedAt: new Date(),
});

describe('GpaExportService', () => {
  const service = new GpaExportService();
  const overview: GpaOverviewDto = summarize([
    semester(1, 1, [
      { course: 'Algebră', grade: 9, ects: 5 },
      { course: 'Logică; "computațională"', grade: 4, ects: 4.5 },
    ]),
  ]);

  describe('toCsv', () => {
    const csv = service.toCsv(overview).toString('utf8');

    it('starts with a BOM so Excel reads the diacritics', () => {
      expect(csv.charCodeAt(0)).toBe(0xfeff);
    });

    it('uses ; between cells and a decimal comma, as Excel expects in Romanian', () => {
      expect(csv).toContain('An;Semestru;Materie;Notă;Credite\r\n');
      expect(csv).toContain('1;1;Algebră;9;5\r\n');
      expect(csv).toContain(';4;4,5\r\n');
    });

    it('quotes cells that contain ; or quotes', () => {
      expect(csv).toContain('"Logică; ""computațională"""');
    });

    it('ends with the semester, year and overall averages', () => {
      // (9*5 + 0*4.5) / 9.5 = 4.736...
      expect(csv).toContain('Semestru;1;1;4,74;9,5;5\r\n');
      expect(csv).toContain('An;1;;4,74;9,5;5\r\n');
      expect(csv).toContain('Generală;;;4,74;9,5;5\r\n');
    });

    it('neutralises course names that a spreadsheet would run as formulas', () => {
      const risky = summarize([semester(1, 1, [{ course: '=HYPERLINK("http://evil")', grade: 9, ects: 5 }])]);
      const text = service.toCsv(risky).toString('utf8');

      expect(text).toContain(`"'=HYPERLINK(""http://evil"")"`);
      expect(text).not.toContain(';=HYPERLINK');
    });
  });

  describe('toPdf', () => {
    it('produces a PDF, including Romanian diacritics in course names', async () => {
      const pdf = await service.toPdf(overview, { title: 'Media ponderată – Anul 1', email: 'ana@stud.ubbcluj.ro' });

      expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
      expect(pdf.length).toBeGreaterThan(1000);
    });

    it('handles more rows than fit on one page', async () => {
      const many = summarize([
        semester(
          1,
          1,
          Array.from({ length: 80 }, (_, i) => ({ course: `Materia ${i + 1}`, grade: 8, ects: 5 })),
        ),
      ]);

      const pdf = await service.toPdf(many, { title: 'Test', email: 'ana@stud.ubbcluj.ro' });
      expect(pdf.toString('latin1').match(/\/Type \/Page\b/g)?.length).toBeGreaterThan(1);
    });
  });
});
