import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

export interface GeneratedVerificationToken {
  rawToken: string;
  tokenHash: string;
  expiresAt: Date;
}

const DEFAULT_TTL_HOURS = 24;

export function hashVerificationToken(rawToken: string): string {
  return createHash('sha256').update(rawToken).digest('hex');
}

export function generateVerificationToken(
  ttlHours = DEFAULT_TTL_HOURS,
): GeneratedVerificationToken {
  const rawToken = randomBytes(32).toString('base64url');
  const tokenHash = hashVerificationToken(rawToken);
  const expiresAt = new Date(Date.now() + ttlHours * 60 * 60 * 1000);

  return { rawToken, tokenHash, expiresAt };
}

export function verifyTokenHash(rawToken: string, expectedHash: string): boolean {
  const actualHash = hashVerificationToken(rawToken);
  const actualBuf = Buffer.from(actualHash, 'utf8');
  const expectedBuf = Buffer.from(expectedHash, 'utf8');

  if (actualBuf.length !== expectedBuf.length) {
    return false;
  }

  return timingSafeEqual(actualBuf, expectedBuf);
}
