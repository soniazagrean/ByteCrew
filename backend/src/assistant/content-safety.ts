export const MAX_MESSAGE_LENGTH = 4000;
export const MAX_CONTEXT_VALUE_LENGTH = 100;

export const REFUSAL_REPLY =
  'Nu te pot ajuta cu această cerere. Sunt aici pentru întrebări academice: explicarea materiei, ' +
  'pregătirea pentru examene și organizarea studiului.\n\n' +
  "I can't help with that request. I'm here for academic questions: explaining course material, " +
  'preparing for exams and planning your studies.';

const INVISIBLE_CODE_POINTS: ReadonlyArray<readonly [number, number]> = [
  [0x200b, 0x200f],
  [0x202a, 0x202e],
  [0x2060, 0x2064],
  [0x2066, 0x2069],
  [0xfeff, 0xfeff],
];
const CONTEXT_MARKUP = /[<>{}[\]`]/g;

export function sanitizeMessage(raw: string): string {
  return raw
    .normalize('NFC')
    .replace(/\r\n?/g, '\n')
    .split('')
    .filter((char) => !isControlCharacter(char, true) && !isInvisibleCharacter(char))
    .join('')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function sanitizeContextValue(raw: string): string {
  return raw
    .normalize('NFC')
    .split('')
    .map((char) => (isControlCharacter(char, false) ? ' ' : char))
    .filter((char) => !isInvisibleCharacter(char))
    .join('')
    .replace(CONTEXT_MARKUP, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function isControlCharacter(char: string, keepLineBreaks: boolean): boolean {
  const code = char.charCodeAt(0);
  if (keepLineBreaks && (code === 0x09 || code === 0x0a)) {
    return false;
  }
  return code <= 0x1f || (code >= 0x7f && code <= 0x9f);
}

function isInvisibleCharacter(char: string): boolean {
  const code = char.charCodeAt(0);
  return INVISIBLE_CODE_POINTS.some(([from, to]) => code >= from && code <= to);
}
