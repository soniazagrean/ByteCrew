import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { AuthService } from './auth.service';
import { TokensService } from './tokens.service';

describe('AuthService', () => {
  const tokens = {
    issueTokens: jest.fn().mockResolvedValue({ accessToken: 'a', refreshToken: 'r', expiresIn: 900 }),
    consumeRefreshToken: jest.fn(),
  };
  const prisma = { user: { create: jest.fn(), findUnique: jest.fn() } };
  const service = new AuthService(prisma as unknown as PrismaService, tokens as unknown as TokensService);

  beforeEach(() => jest.clearAllMocks());

  it('maps a unique-constraint race on email to 409', async () => {
    prisma.user.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('Unique constraint failed', { code: 'P2002', clientVersion: 'test' }),
    );

    await expect(service.register({ email: 'a@stud.ubbcluj.ro', password: 'parola-sigura-1' })).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('rethrows other database errors', async () => {
    const failure = new Error('connection lost');
    prisma.user.create.mockRejectedValue(failure);

    await expect(service.register({ email: 'a@stud.ubbcluj.ro', password: 'parola-sigura-1' })).rejects.toBe(failure);
  });

  it('refresh: 401 when the user was deleted after the token was issued', async () => {
    tokens.consumeRefreshToken.mockResolvedValue('deleted-user-id');
    prisma.user.findUnique.mockResolvedValue(null);

    await expect(service.refresh('token')).rejects.toBeInstanceOf(UnauthorizedException);
    expect(tokens.issueTokens).not.toHaveBeenCalled();
  });

  it('me: 401 when the user no longer exists', async () => {
    prisma.user.findUnique.mockResolvedValue(null);

    await expect(service.me({ id: 'x', email: 'a@stud.ubbcluj.ro', role: 'student' })).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });
});
