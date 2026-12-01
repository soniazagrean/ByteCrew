import { Injectable } from '@nestjs/common';
import PDFDocument = require('pdfkit');
import { GpaResultDto } from './dto/gpa-result.dto';
import { GpaOverviewDto, GpaSemesterDto } from './dto/gpa-semester.dto';
import { PASSING_GRADE } from './gpa-calculation.util';

export interface ExportMeta {
  title: string;
  email: string;
  generatedAt?: Date;
}

const CSV_SEPARATOR = ';';
const UTF8_BOM = '﻿';
const FORMULA_START = /^[=+\-@\t\r]/;

const formatNumber = (value: number | null): string =>
  value === null ? '' : String(Math.round(value * 100) / 100).replace('.', ',');

const formatGpa = (value: number | null): string => (value === null ? '' : value.toFixed(2).replace('.', ','));

function csvCell(value: string | number | null): string {
  let text = typeof value === 'number' ? formatNumber(value) : (value ?? '');
  if (FORMULA_START.test(text)) text = `'${text}`;
  return /[;"\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

const csvLine = (cells: (string | number | null)[]) => cells.map(csvCell).join(CSV_SEPARATOR);

function fontPath(file: string): string {
  return require.resolve(`dejavu-fonts-ttf/ttf/${file}`);
}

@Injectable()
export class GpaExportService {
  toCsv(overview: GpaOverviewDto): Buffer {
    const lines = [csvLine(['An', 'Semestru', 'Materie', 'Notă', 'Credite'])];
    for (const semester of overview.semesters) {
      for (const entry of semester.entries) {
        lines.push(csvLine([semester.studyYear, semester.semester, entry.course, entry.grade, entry.ects]));
      }
    }

    lines.push('', csvLine(['Medie', 'An', 'Semestru', 'Media', 'Credite', 'Credite obținute']));
    for (const semester of overview.semesters) {
      lines.push(csvLine(['Semestru', semester.studyYear, semester.semester, ...resultCells(semester)]));
    }
    for (const year of overview.years) {
      lines.push(csvLine(['An', year.studyYear, null, ...resultCells(year)]));
    }
    lines.push(csvLine(['Generală', null, null, ...resultCells(overview.overall)]));

    return Buffer.from(UTF8_BOM + lines.join('\r\n') + '\r\n', 'utf8');
  }

  toPdf(overview: GpaOverviewDto, meta: ExportMeta): Promise<Buffer> {
    const doc = new PDFDocument({ size: 'A4', margin: 50, info: { Title: meta.title } });
    doc.registerFont('regular', fontPath('DejaVuSans.ttf'));
    doc.registerFont('bold', fontPath('DejaVuSans-Bold.ttf'));

    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    const finished = new Promise<Buffer>((resolve, reject) => {
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);
    });

    const generatedAt = (meta.generatedAt ?? new Date()).toLocaleDateString('ro-RO');
    doc.font('bold').fontSize(16).text(meta.title);
    doc.font('regular').fontSize(9).fillColor('#555555').text(`${meta.email} · generat la ${generatedAt}`);
    doc.moveDown(1);

    for (const year of overview.years) {
      ensureSpace(doc, 80);
      doc.font('bold').fontSize(13).fillColor('#000000').text(`Anul ${year.studyYear}`);
      doc.moveDown(0.3);

      for (const semester of overview.semesters.filter((s) => s.studyYear === year.studyYear)) {
        drawSemester(doc, semester);
      }

      if (year.semesters.length > 1) {
        summaryLine(doc, `Media anului ${year.studyYear}`, year);
      }
      doc.moveDown(0.8);
    }

    if (overview.years.length > 1) {
      ensureSpace(doc, 40);
      summaryLine(doc, 'Media generală', overview.overall);
    }

    ensureSpace(doc, 30);
    doc
      .font('regular')
      .fontSize(8)
      .fillColor('#555555')
      .text(
        `Media ponderată = Σ(notă × credite) / Σ credite. O notă sub ${PASSING_GRADE} contează 0, dar creditele materiei rămân în calcul.`,
        doc.page.margins.left,
        doc.y,
      );

    doc.end();
    return finished;
  }
}

function resultCells(result: GpaResultDto): (string | number | null)[] {
  return [formatGpa(result.gpa), result.totalCredits, result.earnedCredits];
}

const COLUMNS = { nr: 50, course: 80, grade: 400, ects: 470 };
const ROW_HEIGHT = 16;

function ensureSpace(doc: PDFKit.PDFDocument, height: number): void {
  if (doc.y + height > doc.page.height - doc.page.margins.bottom) {
    doc.addPage();
  }
}

function drawRow(doc: PDFKit.PDFDocument, cells: [string, string, string, string], bold = false, failed = false): void {
  ensureSpace(doc, ROW_HEIGHT);
  const y = doc.y;
  doc.font(bold ? 'bold' : 'regular').fontSize(9).fillColor('#000000');
  doc.text(cells[0], COLUMNS.nr, y, { width: 25 });
  doc.text(cells[1], COLUMNS.course, y, { width: 310, lineBreak: false, ellipsis: true });
  doc.fillColor(failed ? '#B00020' : '#000000').text(cells[2], COLUMNS.grade, y, { width: 50, align: 'right' });
  doc.fillColor('#000000').text(cells[3], COLUMNS.ects, y, { width: 50, align: 'right' });
  doc.x = doc.page.margins.left;
  doc.y = y + ROW_HEIGHT;
}

function drawSemester(doc: PDFKit.PDFDocument, semester: GpaSemesterDto): void {
  ensureSpace(doc, ROW_HEIGHT * 4);
  doc.font('bold').fontSize(11).fillColor('#000000').text(`Semestrul ${semester.semester}`, doc.page.margins.left, doc.y);
  doc.moveDown(0.2);

  drawRow(doc, ['Nr.', 'Materie', 'Notă', 'Credite'], true);
  semester.entries.forEach((entry, index) => {
    drawRow(
      doc,
      [String(index + 1), entry.course ?? '—', formatNumber(entry.grade), formatNumber(entry.ects)],
      false,
      entry.grade < PASSING_GRADE,
    );
  });

  summaryLine(doc, 'Media semestrului', semester);
  doc.moveDown(0.5);
}

function summaryLine(doc: PDFKit.PDFDocument, label: string, result: GpaResultDto): void {
  ensureSpace(doc, ROW_HEIGHT * 2);
  const gpa = result.gpa === null ? '—' : formatGpa(result.gpa);
  doc
    .font('bold')
    .fontSize(10)
    .fillColor('#000000')
    .text(
      `${label}: ${gpa}   (${formatNumber(result.totalCredits)} credite, ${formatNumber(result.earnedCredits)} obținute)`,
      doc.page.margins.left,
      doc.y + 4,
    );
}
