import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { readdir, rm, stat } from 'fs/promises';
import { join } from 'path';
import { REEL_UPLOAD_DIR } from './reel-upload.storage';

export const STALE_UPLOAD_AGE_MS = 60 * 60 * 1000;
const SWEEP_INTERVAL_MS = 15 * 60 * 1000;

@Injectable()
export class ReelUploadSweeper implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(ReelUploadSweeper.name);
  private timer?: NodeJS.Timeout;

  onModuleInit(): void {
    void this.sweep();
    this.timer = setInterval(() => void this.sweep(), SWEEP_INTERVAL_MS);
    this.timer.unref();
  }

  onModuleDestroy(): void {
    clearInterval(this.timer);
  }

  async sweep(now = Date.now()): Promise<number> {
    let removed = 0;
    try {
      for (const name of await readdir(REEL_UPLOAD_DIR)) {
        const path = join(REEL_UPLOAD_DIR, name);
        const { mtimeMs } = await stat(path).catch(() => ({ mtimeMs: now }));
        if (now - mtimeMs > STALE_UPLOAD_AGE_MS) {
          await rm(path, { force: true });
          removed++;
        }
      }
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
        this.logger.warn(`Could not clean temporary uploads: ${error instanceof Error ? error.message : String(error)}`);
      }
    }
    if (removed > 0) {
      this.logger.log(`Removed ${removed} stale temporary upload(s)`);
    }
    return removed;
  }
}
