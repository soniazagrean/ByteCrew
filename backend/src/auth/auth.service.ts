import { ConflictException, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { Prisma, User } from '@prisma/client';
import { compare, hash } from 'bcryptjs';
import { AuthUser } from '../common/decorators/current-user.decorator';
import { PrismaService } from '../database/prisma.service';
import { toUserResponse, UserResponseDto } from '../users/dto/user-response.dto';
import { BCRYPT_ROUNDS } from './auth.constants';
import { AuthResponseDto } from './dto/auth-response.dto';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { TokensService } from './tokens.service';

const INVALID_CREDENTIALS = 'Invalid email or password.';

@Injectable()
export class AuthService {
  /** Compared against when the email is unknown, so a login takes as long whether or not the account exists. */
  private readonly dummyHash = hash('timing-safe-dummy-password', BCRYPT_ROUNDS);

  constructor(
    private readonly prisma: PrismaService,
    private readonly tokens: TokensService,
  ) {}

  async register(dto: RegisterDto): Promise<AuthResponseDto> {
    const passwordHash = await hash(dto.password, BCRYPT_ROUNDS);

    let user: User;
    try {
      user = await this.prisma.user.create({
        data: {
          email: dto.email,
          passwordHash,
          studyYear: dto.studyYear ?? null,
          specialization: dto.specialization ?? null,
        },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('An account with this email already exists.');
      }
      throw error;
    }

    return this.authResponse(user);
  }

  async login(dto: LoginDto): Promise<AuthResponseDto> {
    const user = await this.prisma.user.findUnique({ where: { email: dto.email } });
    const passwordMatches = await compare(dto.password, user?.passwordHash ?? (await this.dummyHash));
    if (!user || !passwordMatches) {
      throw new UnauthorizedException(INVALID_CREDENTIALS);
    }
    if (user.bannedAt) {
      throw new ForbiddenException('This account has been banned.');
    }
    return this.authResponse(user);
  }

  async refresh(refreshToken: string): Promise<AuthResponseDto> {
    const userId = await this.tokens.consumeRefreshToken(refreshToken);
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user || user.bannedAt) {
      throw new UnauthorizedException('Invalid or expired refresh token.');
    }
    return this.authResponse(user);
  }

  logout(refreshToken: string): Promise<void> {
    return this.tokens.revokeRefreshToken(refreshToken);
  }

  async me(authUser: AuthUser): Promise<UserResponseDto> {
    const user = await this.prisma.user.findUnique({ where: { id: authUser.id } });
    if (!user) {
      throw new UnauthorizedException();
    }
    return toUserResponse(user);
  }

  private async authResponse(user: User): Promise<AuthResponseDto> {
    const tokens = await this.tokens.issueTokens(user);
    return { user: toUserResponse(user), ...tokens };
  }
}
