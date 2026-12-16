import { describe, expect, it } from 'vitest';
import { formatRunTime, runSummary } from './ScraperSourcesPage';

describe('runSummary', () => {
    it('summarises the last successful run', () => {
        expect(runSummary({ lastRunFound: 30, lastRunCreated: 2, lastRunUpdated: 1 })).toBe(
            '30 găsite · 2 noi · 1 actualizate',
        );
    });

    it('is empty when the source never finished a run', () => {
        expect(runSummary({ lastRunFound: null, lastRunCreated: null, lastRunUpdated: null })).toBe('');
    });
});

describe('formatRunTime', () => {
    it('says never when the source was not run', () => {
        expect(formatRunTime(null)).toBe('Niciodată');
    });

    it('formats the run time in Romanian', () => {
        expect(formatRunTime('2026-12-16T18:05:00.000Z')).toMatch(/16 dec\.? 2026/);
    });
});
