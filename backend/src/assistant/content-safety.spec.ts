import { REFUSAL_REPLY, sanitizeContextValue, sanitizeMessage } from './content-safety';

describe('sanitizeMessage', () => {
  it('keeps normal text, line breaks, diacritics, maths and emoji', () => {
    const text = 'Ce este o funcție bijectivă?\n\nf: ℝ → ℝ, f(x) = x² 🤔\n\tcode()';

    expect(sanitizeMessage(text)).toBe(text);
  });

  it('removes control characters', () => {
    expect(sanitizeMessage('a\u0000b\u0007c\u001bd\u007fe')).toBe('abcde');
  });

  it('removes invisible and text-direction characters', () => {
    expect(sanitizeMessage('pa​ss‮word﻿')).toBe('password');
  });

  it('normalises line endings and trailing spaces, and collapses blank lines', () => {
    expect(sanitizeMessage('  one  \r\ntwo\r\n\r\n\r\n\r\nthree \n')).toBe('one\ntwo\n\nthree');
  });

  it('turns whitespace-only input into an empty string', () => {
    expect(sanitizeMessage(' \n\t​ ')).toBe('');
  });
});

describe('REFUSAL_REPLY', () => {
  it('answers in Romanian and English', () => {
    expect(REFUSAL_REPLY).toMatch(/^Nu te pot ajuta/);
    expect(REFUSAL_REPLY).toContain("I can't help with that request.");
  });
});

describe('sanitizeContextValue', () => {
  it('keeps a normal value', () => {
    expect(sanitizeContextValue('Matematică-Informatică')).toBe('Matematică-Informatică');
  });

  it('flattens to a single line', () => {
    expect(sanitizeContextValue('Informatica\nanul 2\t engleza')).toBe('Informatica anul 2 engleza');
  });

  it('strips markup characters', () => {
    expect(sanitizeContextValue('<b>FMI</b> {x} [y] `z`')).toBe('bFMI/b x y z');
  });
});
