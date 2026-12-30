// CSV as Excel with Romanian regional settings opens it: ';' separator,
// decimal comma and a UTF-8 BOM.
const CSV_SEPARATOR = ';';
const UTF8_BOM = '﻿';
const FORMULA_START = /^[=+\-@\t\r]/;

export type CsvCell = string | number | null;

export const formatNumber = (value: number | null): string =>
  value === null ? '' : String(Math.round(value * 100) / 100).replace('.', ',');

function csvCell(value: CsvCell): string {
  let text = typeof value === 'number' ? formatNumber(value) : (value ?? '');
  // Keeps spreadsheets from running user text as a formula.
  if (FORMULA_START.test(text)) text = `'${text}`;
  return /[;"\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export const csvLine = (cells: CsvCell[]): string => cells.map(csvCell).join(CSV_SEPARATOR);

export const csvFile = (lines: string[]): Buffer => Buffer.from(UTF8_BOM + lines.join('\r\n') + '\r\n', 'utf8');
