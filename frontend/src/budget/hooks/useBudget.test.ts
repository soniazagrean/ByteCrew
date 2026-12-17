import { describe, expect, it } from 'vitest';
import { trendMonths } from './useBudget';

describe('trendMonths', () => {
    it('returns the selected month and the five before it, oldest first', () => {
        expect(trendMonths(12, 2026)).toEqual([
            { month: 7, year: 2026 },
            { month: 8, year: 2026 },
            { month: 9, year: 2026 },
            { month: 10, year: 2026 },
            { month: 11, year: 2026 },
            { month: 12, year: 2026 },
        ]);
    });

    it('crosses into the previous year', () => {
        expect(trendMonths(2, 2027, 4)).toEqual([
            { month: 11, year: 2026 },
            { month: 12, year: 2026 },
            { month: 1, year: 2027 },
            { month: 2, year: 2027 },
        ]);
    });
});
