import { BadRequestException, Injectable } from '@nestjs/common';
import { AuthTokenType } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../database/prisma.service';
import { EmailService } from '../integrations/email/email.service';
import {
  generateVerificationToken,
  hashVerificationToken,
} from '../integrations/email/verification-token.util';

const EMAIL_VERIFICATION_TTL_HOURS = 24;
const PASSWORD_RESET_TTL_HOURS = 1;
const BCRYPT_ROUNDS = 10;

@Injectable()
export class AuthTokensService {
  private readonly frontendUrl: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly emailService: EmailService,
  ) {
    this.frontendUrl =
      process.env.FRONTEND_URL?.replace(/\/$/, '') ?? 'http://localhost:5173';
  }

  async sendEmailVerification(userId: string, email: string): Promise<void> {
    const { rawToken, tokenHash, expiresAt } = generateVerificationToken(
      EMAIL_VERIFICATION_TTL_HOURS,
    );

    await this.prisma.authToken.updateMany({
      where: {
        userId,
        type: AuthTokenType.EMAIL_VERIFICATION,
        usedAt: null,
      },
      data: { usedAt: new Date() },
    });

    await this.prisma.authToken.create({
      data: {
        userId,
        type: AuthTokenType.EMAIL_VERIFICATION,
        tokenHash,
        expiresAt,
      },
    });

    const verifyUrl = `${this.frontendUrl}/verify-email?token=${encodeURIComponent(rawToken)}`;
    await this.emailService.sendVerificationEmail(email, verifyUrl);
  }

  async verifyEmail(rawToken: string): Promise<{ message: string }> {
    const record = await this.consumeValidToken(
      rawToken,
      AuthTokenType.EMAIL_VERIFICATION,
    );

    await this.prisma.user.update({
      where: { id: record.userId },
      data: { emailVerifiedAt: new Date() },
    });

    return { message: 'Email verified successfully.' };
  }

  async requestPasswordReset(email: string): Promise<{ message: string }> {
    const normalizedEmail = email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
      select: { id: true, email: true, bannedAt: true },
    });

    // Răspuns generic ca să nu expunem dacă emailul există în DB
    const genericResponse = {
      message: 'If an account exists for that email, a reset link has been sent.',
    };

    if (!user || user.bannedAt) {
      return genericResponse;
    }

    const { rawToken, tokenHash, expiresAt } = generateVerificationToken(
      PASSWORD_RESET_TTL_HOURS,
    );

    await this.prisma.authToken.updateMany({
      where: {
        userId: user.id,
        type: AuthTokenType.PASSWORD_RESET,
        usedAt: null,
      },
      data: { usedAt: new Date() },
    });

    await this.prisma.authToken.create({
      data: {
        userId: user.id,
        type: AuthTokenType.PASSWORD_RESET,
        tokenHash,
        expiresAt,
      },
    });

    const resetUrl = `${this.frontendUrl}/reset-password?token=${encodeURIComponent(rawToken)}`;
    await this.emailService.send({
      to: user.email,
      subject: 'Reset your CampusPulse password',
      text: `Reset your password using this link (expires in ${PASSWORD_RESET_TTL_HOURS} hour): ${resetUrl}`,
      html: `<p>Click below to reset your password (expires in ${PASSWORD_RESET_TTL_HOURS} hour):</p><p><a href="${resetUrl}">Reset password</a></p>`,
    });

    return genericResponse;
  }

  async resetPassword(
    rawToken: string,
    newPassword: string,
  ): Promise<{ message: string }> {
    const record = await this.consumeValidToken(
      rawToken,
      AuthTokenType.PASSWORD_RESET,
    );

    const passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);

    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: record.userId },
        data: { passwordHash },
      }),
      // Revocă toate refresh token-urile active după schimbarea parolei
      this.prisma.refreshToken.updateMany({
        where: { userId: record.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);

    return { message: 'Password reset successfully.' };
  }

  private async consumeValidToken(rawToken: string, type: AuthTokenType) {
    const tokenHash = hashVerificationToken(rawToken);
    const record = await this.prisma.authToken.findUnique({
      where: { tokenHash },
    });

    if (!record || record.type !== type) {
      throw new BadRequestException('Invalid token.');
    }
    if (record.usedAt) {
      throw new BadRequestException('Token has already been used.');
    }
    if (record.expiresAt.getTime() < Date.now()) {
      throw new BadRequestException('Token has expired.');
    }

    await this.prisma.authToken.update({
      where: { id: record.id },
      data: { usedAt: new Date() },
    });

    return record;
  }
}
