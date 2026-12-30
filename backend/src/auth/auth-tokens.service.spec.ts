import { BadRequestException } from '@nestjs/common';
import { AuthTokenType } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { EmailService } from '../integrations/email/email.service';
import { hashVerificationToken } from '../integrations/email/verification-token.util';
import { AuthTokensService } from './auth-tokens.service';

describe('AuthTokensService', () => {
  const mockPrisma = {
    user: { findUnique: jest.fn(), update: jest.fn() },
    authToken: {
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    refreshToken: { updateMany: jest.fn() },
    $transaction: jest.fn((ops: Promise<unknown>[]) => Promise.all(ops)),
  };

  const mockEmail = {
    send: jest.fn().mockResolvedValue(true),
    sendVerificationEmail: jest.fn().mockResolvedValue(true),
  };

  let service: AuthTokensService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new AuthTokensService(
      mockPrisma as unknown as PrismaService,
      mockEmail as unknown as EmailService,
    );
  });

  it('verifies email with a valid non-expired token', async () => {
    const raw = 'valid-token';
    mockPrisma.authToken.findUnique.mockResolvedValue({
      id: 't1',
      userId: 'u1',
      type: AuthTokenType.EMAIL_VERIFICATION,
      tokenHash: hashVerificationToken(raw),
      expiresAt: new Date(Date.now() + 60_000),
      usedAt: null,
    });

    const result = await service.verifyEmail(raw);

    expect(result.message).toContain('verified');
    expect(mockPrisma.authToken.update).toHaveBeenCalled();
    expect(mockPrisma.user.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'u1' },
        data: expect.objectContaining({ emailVerifiedAt: expect.any(Date) }),
      }),
    );
  });

  it('rejects expired tokens', async () => {
    mockPrisma.authToken.findUnique.mockResolvedValue({
      id: 't1',
      userId: 'u1',
      type: AuthTokenType.PASSWORD_RESET,
      tokenHash: 'hash',
      expiresAt: new Date(Date.now() - 1_000),
      usedAt: null,
    });

    await expect(
      service.resetPassword('expired', 'NewPassword123'),
    ).rejects.toThrow(BadRequestException);
  });

  it('returns a generic message for unknown email on forgot-password', async () => {
    mockPrisma.user.findUnique.mockResolvedValue(null);

    const result = await service.requestPasswordReset('unknown@ubbcluj.ro');

    expect(result.message).toContain('If an account exists');
    expect(mockEmail.send).not.toHaveBeenCalled();
  });
});
