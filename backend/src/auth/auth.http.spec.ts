import { Controller, Get, INestApplication, UseGuards } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { compare } from 'bcryptjs';
import * as request from 'supertest';
import { AuthUser, CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { PrismaService } from '../database/prisma.service';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { AuthTokensService } from './auth-tokens.service';
import { createFakePrisma, FakePrisma } from './testing/fake-prisma';
import { TokensService } from './tokens.service';

const SECRETS: Record<string, string> = {
  JWT_ACCESS_SECRET: 'test-access-secret-0123456789-abcdef',
  JWT_REFRESH_SECRET: 'test-refresh-secret-0123456789-abcdef',
};

/** A route of another module, protected the way colleagues will protect theirs. */
@Controller('demo')
class DemoController {
  @Get('private')
  @UseGuards(JwtAuthGuard)
  whoAmI(@CurrentUser() user: AuthUser) {
    return user;
  }

  @Get('forgot-guard')
  forgotGuard(@CurrentUser() user: AuthUser) {
    return user;
  }
}

describe('Auth (HTTP)', () => {
  let app: INestApplication;
  let prisma: FakePrisma;
  let jwt: JwtService;

  const http = () => request(app.getHttpServer());
  const student = { email: 'ana.pop@stud.ubbcluj.ro', password: 'parola-sigura-1' };
  const register = (body: object = student) => http().post('/auth/register').send(body);
  const login = (body: object = student) => http().post('/auth/login').send(body);

  beforeEach(async () => {
    prisma = createFakePrisma();
    const moduleRef = await Test.createTestingModule({
      imports: [JwtModule.register({})],
      controllers: [AuthController, DemoController],
      providers: [
        AuthService,
        TokensService,
        {
          provide: AuthTokensService,
          useValue: {
            verifyEmail: jest.fn(),
            requestPasswordReset: jest.fn(),
            resetPassword: jest.fn(),
            sendEmailVerification: jest.fn(),
          },
        },
        { provide: PrismaService, useValue: prisma },
        { provide: ConfigService, useValue: { getOrThrow: (key: string) => SECRETS[key] } },
      ],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    jwt = moduleRef.get(JwtService);
  });

  afterEach(() => app.close());

  describe('POST /auth/register', () => {
    it('201: creates a student and returns tokens, never the password hash', async () => {
      const res = await register({ ...student, studyYear: 2, specialization: 'Informatică (Română)' }).expect(201);

      expect(res.body).toEqual({
        user: {
          id: expect.any(String),
          email: student.email,
          role: 'student',
          faculty: null,
          studyYear: 2,
          specialization: 'Informatică (Română)',
          emailVerified: false,
          createdAt: expect.any(String),
        },
        accessToken: expect.any(String),
        refreshToken: expect.any(String),
        expiresIn: 900,
      });
      expect(JSON.stringify(res.body)).not.toContain('passwordHash');
    });

    it('stores a bcrypt hash, not the password', async () => {
      await register().expect(201);

      const stored = prisma.users[0].passwordHash;
      expect(stored).not.toContain(student.password);
      await expect(compare(student.password, stored)).resolves.toBe(true);
    });

    it('saves the email trimmed and in lower case', async () => {
      const res = await register({ ...student, email: '  Ana.Pop@STUD.UBBCLUJ.RO ' }).expect(201);
      expect(res.body.user.email).toBe('ana.pop@stud.ubbcluj.ro');
    });

    it('ignores a role sent by the client: new accounts are always students', async () => {
      const res = await register({ ...student, role: 'admin' }).expect(201);
      expect(res.body.user.role).toBe('student');
      expect(prisma.users[0].role).toBe('student');
    });

    it('409 for an email that is already registered, whatever its case', async () => {
      await register().expect(201);
      const res = await register({ ...student, email: 'ANA.POP@stud.ubbcluj.ro' }).expect(409);
      expect(res.body.message).toBe('An account with this email already exists.');
    });

    it.each([
      ['a non-student email', { email: 'ana@gmail.com' }],
      ['a staff email', { email: 'ana@ubbcluj.ro' }],
      ['a look-alike domain', { email: 'ana@stud.ubbcluj.ro.evil.com' }],
      ['an invalid email', { email: 'not-an-email' }],
      ['a short password', { password: 'short1' }],
      ['a password over 72 characters', { password: 'x'.repeat(73) }],
      ['a study year of 0', { studyYear: 0 }],
      ['a study year as text', { studyYear: '2' }],
    ])('400 for %s', async (_case, change) => {
      await register({ ...student, ...change }).expect(400);
      expect(prisma.users).toHaveLength(0);
    });

    it('400 with a clear message for a non-student email', async () => {
      const res = await register({ ...student, email: 'ana@gmail.com' }).expect(400);
      expect(res.body.message).toContain('Use your student email (@stud.ubbcluj.ro).');
    });

    it('400 when email or password is missing', async () => {
      await register({ password: student.password }).expect(400);
      await register({ email: student.email }).expect(400);
    });
  });

  describe('POST /auth/login', () => {
    beforeEach(async () => {
      await register().expect(201);
    });

    it('200 with tokens for the right password, email in any case', async () => {
      const res = await login({ ...student, email: 'Ana.Pop@Stud.UbbCluj.ro' }).expect(200);
      expect(res.body).toMatchObject({ user: { email: student.email }, accessToken: expect.any(String) });
    });

    it('401 with the same message for a wrong password and an unknown email', async () => {
      const wrongPassword = await login({ ...student, password: 'wrong-password' }).expect(401);
      const unknownEmail = await login({ ...student, email: 'nobody@stud.ubbcluj.ro' }).expect(401);

      expect(wrongPassword.body.message).toBe('Invalid email or password.');
      expect(unknownEmail.body.message).toBe('Invalid email or password.');
    });

    it('400 when the password is missing', async () => {
      await login({ email: student.email }).expect(400);
    });
  });

  describe('protected routes (JwtAuthGuard + @CurrentUser)', () => {
    let accessToken: string;
    let refreshToken: string;
    let userId: string;

    beforeEach(async () => {
      const res = await register().expect(201);
      ({ accessToken, refreshToken } = res.body);
      userId = res.body.user.id;
    });

    it('GET /auth/me returns the logged-in user', async () => {
      const res = await http().get('/auth/me').set('Authorization', `Bearer ${accessToken}`).expect(200);
      expect(res.body).toMatchObject({ id: userId, email: student.email, role: 'student' });
    });

    it('gives other modules { id, email, role }', async () => {
      const res = await http().get('/demo/private').set('Authorization', `Bearer ${accessToken}`).expect(200);
      expect(res.body).toEqual({ id: userId, email: student.email, role: 'student' });
    });

    it('401 without a token', async () => {
      const res = await http().get('/demo/private').expect(401);
      expect(res.body.message).toBe('Missing access token.');
    });

    it.each([
      ['a malformed header', () => accessToken],
      ['a garbage token', () => 'Bearer not.a.jwt'],
      ['a refresh token used as access token', () => `Bearer ${refreshToken}`],
    ])('401 for %s', async (_case, header) => {
      await http().get('/demo/private').set('Authorization', header()).expect(401);
    });

    it('401 for a token signed with another secret', async () => {
      const forged = await jwt.signAsync(
        { sub: userId, email: student.email, role: 'admin', type: 'access' },
        { secret: 'attacker-secret-0123456789-abcdefgh' },
      );
      await http().get('/demo/private').set('Authorization', `Bearer ${forged}`).expect(401);
    });

    it('401 for an expired token', async () => {
      const expired = await jwt.signAsync(
        { sub: userId, email: student.email, role: 'student', type: 'access' },
        { secret: SECRETS.JWT_ACCESS_SECRET, expiresIn: -10 },
      );
      await http().get('/demo/private').set('Authorization', `Bearer ${expired}`).expect(401);
    });

    it('401 when a route uses @CurrentUser() but forgot the guard', async () => {
      await http().get('/demo/forgot-guard').set('Authorization', `Bearer ${accessToken}`).expect(401);
    });
  });

  describe('POST /auth/refresh and /auth/logout', () => {
    let refreshToken: string;

    beforeEach(async () => {
      refreshToken = (await register().expect(201)).body.refreshToken;
    });

    const refresh = (token: string) => http().post('/auth/refresh').send({ refreshToken: token });

    it('200 with new tokens; the used refresh token stops working', async () => {
      const res = await refresh(refreshToken).expect(200);

      expect(res.body.refreshToken).not.toBe(refreshToken);
      await http().get('/auth/me').set('Authorization', `Bearer ${res.body.accessToken}`).expect(200);
      await refresh(refreshToken).expect(401);
    });

    it('reusing a revoked refresh token logs the user out everywhere', async () => {
      const rotated = (await refresh(refreshToken).expect(200)).body.refreshToken;

      await refresh(refreshToken).expect(401); // replay of the old token, e.g. a stolen one
      await refresh(rotated).expect(401); // so the new one is revoked as well
    });

    it.each([
      ['a garbage token', 'not.a.jwt'],
      ['an empty token', ''],
    ])('401/400 for %s', async (_case, token) => {
      const res = await refresh(token);
      expect([400, 401]).toContain(res.status);
    });

    it('401 for an access token used as refresh token', async () => {
      const accessToken = (await login().expect(200)).body.accessToken;
      await refresh(accessToken).expect(401);
    });

    it('logout: 204, then the refresh token is rejected', async () => {
      await http().post('/auth/logout').send({ refreshToken }).expect(204);
      await refresh(refreshToken).expect(401);
    });

    it('logout with an unknown token is still 204', async () => {
      await http().post('/auth/logout').send({ refreshToken: 'unknown' }).expect(204);
    });

    it('logout on one device keeps the other device logged in', async () => {
      const otherDevice = (await login().expect(200)).body.refreshToken;

      await http().post('/auth/logout').send({ refreshToken }).expect(204);
      await refresh(otherDevice).expect(200);
    });
  });
});
