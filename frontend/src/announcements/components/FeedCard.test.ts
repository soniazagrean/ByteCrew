import { describe, expect, it } from 'vitest';
import { sourceLabel } from './FeedCard';

describe('sourceLabel', () => {
    it('shows the website the announcement comes from', () => {
        expect(sourceLabel({ url: 'https://www.cs.ubbcluj.ro/anunt/evaluarea-activitatii/' })).toBe('cs.ubbcluj.ro');
    });

    it('keeps subdomains other than www', () => {
        expect(sourceLabel({ url: 'https://econ.ubbcluj.ro/noutati' })).toBe('econ.ubbcluj.ro');
    });

    it('falls back to a generic label for an invalid link', () => {
        expect(sourceLabel({ url: 'not a url' })).toBe('Sursă oficială');
    });
});
