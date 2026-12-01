import { Injectable } from '@nestjs/common';

export type RateLimitDecision =
  | { allowed: true }
  | { allowed: false; reason: 'minute' | 'daily'; retryAfterSeconds: number };

interface UserUsage {
  requests: number[];
  day: string;
  tokens: number;
}

const WINDOW_MS = 60_000;
const DAY_MS = 24 * 60 * 60 * 1000;
const SWEEP_THRESHOLD = 10_000;

@Injectable()
export class AssistantRateLimiter {
  private readonly requestsPerMinute = readPositiveInt('ASSISTANT_RATE_LIMIT_PER_MINUTE', 10);
  private readonly dailyTokenLimit = readPositiveInt('ASSISTANT_DAILY_TOKEN_LIMIT', 200_000);
  private readonly usage = new Map<string, UserUsage>();

  consume(userId: string): RateLimitDecision {
    const now = Date.now();
    const usage = this.getUsage(userId, now);

    if (usage.tokens >= this.dailyTokenLimit) {
      return { allowed: false, reason: 'daily', retryAfterSeconds: secondsUntilNextUtcDay(now) };
    }

    usage.requests = usage.requests.filter((timestamp) => now - timestamp < WINDOW_MS);
    if (usage.requests.length >= this.requestsPerMinute) {
      const retryAfterMs = WINDOW_MS - (now - usage.requests[0]);
      return { allowed: false, reason: 'minute', retryAfterSeconds: Math.max(1, Math.ceil(retryAfterMs / 1000)) };
    }

    usage.requests.push(now);
    return { allowed: true };
  }

  recordTokens(userId: string, tokens: number): void {
    if (!Number.isFinite(tokens) || tokens <= 0) {
      return;
    }
    this.getUsage(userId, Date.now()).tokens += Math.ceil(tokens);
  }

  private getUsage(userId: string, now: number): UserUsage {
    const day = utcDay(now);
    let usage = this.usage.get(userId);
    if (!usage) {
      if (this.usage.size >= SWEEP_THRESHOLD) {
        this.sweep(now);
      }
      usage = { requests: [], day, tokens: 0 };
      this.usage.set(userId, usage);
    } else if (usage.day !== day) {
      usage.day = day;
      usage.tokens = 0;
    }
    return usage;
  }

  private sweep(now: number): void {
    const today = utcDay(now);
    for (const [userId, usage] of this.usage) {
      const active = usage.requests.some((timestamp) => now - timestamp < WINDOW_MS);
      if (!active && usage.day !== today) {
        this.usage.delete(userId);
      }
    }
  }
}

function utcDay(now: number): string {
  return new Date(now).toISOString().slice(0, 10);
}

function secondsUntilNextUtcDay(now: number): number {
  const nextDay = Math.floor(now / DAY_MS) * DAY_MS + DAY_MS;
  return Math.max(1, Math.ceil((nextDay - now) / 1000));
}

function readPositiveInt(name: string, fallback: number): number {
  const raw = process.env[name];
  if (raw === undefined || raw.trim() === '') {
    return fallback;
  }
  const value = Number(raw);
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error(`${name} must be a positive integer, got "${raw}"`);
  }
  return value;
}
