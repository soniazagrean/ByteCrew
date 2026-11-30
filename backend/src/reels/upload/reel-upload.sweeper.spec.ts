import { existsSync, mkdirSync } from 'fs';
import { rm, utimes, writeFile } from 'fs/promises';
import { join } from 'path';
import { REEL_UPLOAD_DIR } from './reel-upload.storage';
import { ReelUploadSweeper, STALE_UPLOAD_AGE_MS } from './reel-upload.sweeper';

describe('ReelUploadSweeper', () => {
  const sweeper = new ReelUploadSweeper();
  const stale = join(REEL_UPLOAD_DIR, 'sweeper-test-stale.upload');
  const fresh = join(REEL_UPLOAD_DIR, 'sweeper-test-fresh.upload');

  beforeAll(() => {
    mkdirSync(REEL_UPLOAD_DIR, { recursive: true });
  });

  afterAll(async () => {
    await Promise.all([rm(stale, { force: true }), rm(fresh, { force: true })]);
  });

  it('removes temporary uploads older than an hour and keeps recent ones', async () => {
    const now = Date.now();
    await writeFile(stale, 'old');
    await writeFile(fresh, 'new');
    const old = new Date(now - STALE_UPLOAD_AGE_MS - 60_000);
    await utimes(stale, old, old);

    const removed = await sweeper.sweep(now);

    expect(removed).toBeGreaterThanOrEqual(1);
    expect(existsSync(stale)).toBe(false);
    expect(existsSync(fresh)).toBe(true);
  });
});
