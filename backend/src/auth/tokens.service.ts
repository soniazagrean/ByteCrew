import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { User, UserRole } from '@prisma/client';
import { createHash, randomUUID } from 'crypto';
import { AuthUser } from '../common/decorators/current-user.decorator';
import { PrismaService } from '../database/prisma.service';
import { ACCESS_TOKEN_TTL_SECONDS, REFRESH_TOKEN_TTL_SECONDS } from './auth.constants';

interface AccessTokenPayload {
  sub: string;
  email: string;
  role: UserRole;
  type: 'access';
}

interface RefreshTokenPayload {
  sub: string;
  jti: string;
  type: 'refresh';
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  /** Lifetime of the access token, in seconds. */
  expiresIn: number;
}

const hashToken = (token: string): string => createHash('sha256').update(token).digest('hex');

const invalidRefreshToken = () => new UnauthorizedException('Invalid or expired refresh token.');

/**
 * Access tokens: short-lived JWTs signed with JWT_ACCESS_SECRET, checked by JwtAuthGuard.
 * Refresh tokens: JWTs signed with JWT_REFRESH_SECRET, also stored (as a SHA-256 hash) in RefreshToken
 * so they can be revoked. Every refresh revokes the used token and issues a new one (rotation).
 */
@Injectable()
export class TokensService {
  constructor(
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
  ) {}

  async issueTokens(user: Pick<User, 'id' | 'email' | 'role'>): Promise<TokenPair> {
    const payload: AccessTokenPayload = { sub: user.id, email: user.email, role: user.role, type: 'access' };
    const accessToken = await this.jwt.signAsync(payload, {
      secret: this.accessSecret,
      expiresIn: ACCESS_TOKEN_TTL_SECONDS,
    });
    const refreshToken = await this.createRefreshToken(user.id);
    return { accessToken, refreshToken, expiresIn: ACCESS_TOKEN_TTL_SECONDS };
  }

  async verifyAccessToken(token: string): Promise<AuthUser> {
    let payload: AccessTokenPayload;
    try {
      payload = await this.jwt.verifyAsync<AccessTokenPayload>(token, { secret: this.accessSecret });
    } catch {
      throw new UnauthorizedException('Invalid or expired access token.');
    }
    if (payload.type !== 'access') {
      throw new UnauthorizedException('Invalid or expired access token.');
    }
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        email: true,
        role: true,
        bannedAt: true,
      },
    });

    if (!user || user.bannedAt) {
      throw new UnauthorizedException('Invalid or expired access token.');
    }

    return { id: user.id, email: user.email, role: user.role };
  }

  /**
   * Checks a refresh token and revokes it, so it can be used only once.
   * Returns the id of its user. Reusing an already revoked token revokes all tokens of that user,
   * because it means the token was probably stolen.
   */
  async consumeRefreshToken(token: string): Promise<string> {
    let payload: RefreshTokenPayload;
    try {
      payload = await this.jwt.verifyAsync<RefreshTokenPayload>(token, { secret: this.refreshSecret });
    } catch {
      throw invalidRefreshToken();
    }
    if (payload.type !== 'refresh') throw invalidRefreshToken();

    const stored = await this.prisma.refreshToken.findUnique({ where: { tokenHash: hashToken(token) } });
    if (!stored || stored.userId !== payload.sub || stored.expiresAt <= new Date()) {
      throw invalidRefreshToken();
    }
    if (stored.revokedAt) {
      await this.revokeAllForUser(stored.userId);
      throw invalidRefreshToken();
    }

    // Conditional update, so two simultaneous refreshes with the same token cannot both succeed.
    const { count } = await this.prisma.refreshToken.updateMany({
      where: { id: stored.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    if (count === 0) throw invalidRefreshToken();

    return stored.userId;
  }

  /** Logout: revokes one refresh token. Unknown or already revoked tokens are ignored. */
  async revokeRefreshToken(token: string): Promise<void> {
    await this.prisma.refreshToken.updateMany({
      where: { tokenHash: hashToken(token), revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async revokeAllForUser(userId: string): Promise<void> {
    await this.prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  private async createRefreshToken(userId: string): Promise<string> {
    const id = randomUUID();
    const payload: RefreshTokenPayload = { sub: userId, jti: id, type: 'refresh' };
    const token = await this.jwt.signAsync(payload, {
      secret: this.refreshSecret,
      expiresIn: REFRESH_TOKEN_TTL_SECONDS,
    });

    await this.prisma.refreshToken.create({
      data: {
        id,
        userId,
        tokenHash: hashToken(token),
        expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_SECONDS * 1000),
      },
    });
    return token;
  }

  private get accessSecret(): string {
    return this.config.getOrThrow<string>('JWT_ACCESS_SECRET');
  }

  private get refreshSecret(): string {
    return this.config.getOrThrow<string>('JWT_REFRESH_SECRET');
  }
}
