import { AssistantRateLimiter } from './rate-limiter.service';

const ENV_KEYS = ['ASSISTANT_RATE_LIMIT_PER_MINUTE', 'ASSISTANT_DAILY_TOKEN_LIMIT'] as const;

describe('AssistantRateLimiter', () => {
  const originalEnv = Object.fromEntries(ENV_KEYS.map((key) => [key, process.env[key]]));
  const alice = 'a1a1a1a1-0000-4000-8000-000000000001';
  const bob = 'b2b2b2b2-0000-4000-8000-000000000002';

  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-11-30T10:00:00.000Z'));
    process.env.ASSISTANT_RATE_LIMIT_PER_MINUTE = '3';
    process.env.ASSISTANT_DAILY_TOKEN_LIMIT = '1000';
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  afterAll(() => {
    for (const key of ENV_KEYS) {
      if (originalEnv[key] === undefined) delete process.env[key];
      else process.env[key] = originalEnv[key];
    }
  });

  it('allows requests up to the per-minute limit', () => {
    const limiter = new AssistantRateLimiter();

    expect([1, 2, 3].map(() => limiter.consume(alice).allowed)).toEqual([true, true, true]);
    expect(limiter.consume(alice)).toEqual({ allowed: false, reason: 'minute', retryAfterSeconds: 60 });
  });

  it('frees a slot once the oldest request leaves the one-minute window', () => {
    const limiter = new AssistantRateLimiter();
    limiter.consume(alice);
    jest.advanceTimersByTime(20_000);
    limiter.consume(alice);
    limiter.consume(alice);

    expect(limiter.consume(alice)).toMatchObject({ allowed: false, retryAfterSeconds: 40 });

    jest.advanceTimersByTime(40_000);
    expect(limiter.consume(alice).allowed).toBe(true);
  });

  it('limits each student separately', () => {
    const limiter = new AssistantRateLimiter();
    for (let i = 0; i < 3; i++) limiter.consume(alice);

    expect(limiter.consume(bob).allowed).toBe(true);
  });

  it('blocks a student who used the daily token budget until the next UTC day', () => {
    const limiter = new AssistantRateLimiter();
    limiter.recordTokens(alice, 600);
    expect(limiter.consume(alice).allowed).toBe(true);

    limiter.recordTokens(alice, 400);
    expect(limiter.consume(alice)).toEqual({ allowed: false, reason: 'daily', retryAfterSeconds: 14 * 60 * 60 });
    expect(limiter.consume(bob).allowed).toBe(true);

    jest.setSystemTime(new Date('2026-12-01T00:00:01.000Z'));
    expect(limiter.consume(alice).allowed).toBe(true);
  });

  it.each([
    ['ASSISTANT_RATE_LIMIT_PER_MINUTE', '0'],
    ['ASSISTANT_DAILY_TOKEN_LIMIT', '-1'],
  ])('rejects %s=%s at startup', (key, value) => {
    process.env[key] = value;

    expect(() => new AssistantRateLimiter()).toThrow(key);
  });
});
