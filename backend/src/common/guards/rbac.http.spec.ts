import { Controller, Get, INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { UserRole } from '@prisma/client';
import * as request from 'supertest';
import { AdminModule } from '../../admin/admin.module';
import { AuthModule } from '../../auth/auth.module';
import { TokensService } from '../../auth/tokens.service';
import { DatabaseModule } from '../../database/database.module';
import { PrismaService } from '../../database/prisma.service';
import { Auth } from '../decorators/auth.decorator';
import { AuthUser, CurrentUser } from '../decorators/current-user.decorator';
import { AllExceptionsFilter } from '../filters/http-exception.filter';

@Controller('test-rbac')
class TestRbacController {
  @Get('student-or-admin')
  @Auth(UserRole.student, UserRole.admin)
  anyAuthenticated(@CurrentUser() user: AuthUser) {
    return { id: user.id, role: user.role };
  }

  @Get('admin-only')
  @Auth(UserRole.admin)
  adminOnly(@CurrentUser() user: AuthUser) {
    return { id: user.id, role: user.role };
  }
}

describe('RBAC Route Guards (HTTP)', () => {
  let app: INestApplication;
  let tokensService: TokensService;

  beforeAll(async () => {
    process.env.DATABASE_URL = 'postgresql://app:app@localhost:5433/studentapp';
    process.env.JWT_ACCESS_SECRET = 'test_access_secret_at_least_32_chars_long';
    process.env.JWT_REFRESH_SECRET = 'test_refresh_secret_at_least_32_chars_long';

    const moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }),
        DatabaseModule,
        AuthModule,
        AdminModule,
      ],
      controllers: [TestRbacController],
    })
      .overrideProvider(PrismaService)
      .useValue({
        user: {
          findUnique: jest.fn(({ where }: { where: { id: string } }) => {
            if (where.id === 'student-uuid-1' || where.id === 'admin-uuid-1') {
              const role = where.id === 'admin-uuid-1'
                ? UserRole.admin
                : UserRole.student;

              return Promise.resolve({
                id: where.id,
                email: `${role}@stud.ubbcluj.ro`,
                role,
                bannedAt: null,
              });
            }
            return Promise.resolve(null);
          }),
        },
        refreshToken: {
          create: jest.fn().mockResolvedValue({}),
        },
      })
      .compile();

    app = moduleRef.createNestApplication();
    app.useGlobalFilters(new AllExceptionsFilter());
    await app.init();

    tokensService = moduleRef.get(TokensService);
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  async function issueTokenForRole(role: UserRole): Promise<string> {
    const tokens = await tokensService.issueTokens({
      id: `${role}-uuid-1`,
      email: `${role}@stud.ubbcluj.ro`,
      role,
    });
    return tokens.accessToken;
  }

  it('401: blocks unauthenticated requests to guarded routes', async () => {
    await request(app.getHttpServer()).get('/admin/access-check').expect(401);
    await request(app.getHttpServer()).get('/test-rbac/student-or-admin').expect(401);
  });

  it('401: rejects a valid token belonging to a deleted account', async () => {
    const tokens = await tokensService.issueTokens({
      id: 'deleted-user',
      email: 'deleted@stud.ubbcluj.ro',
      role: UserRole.student,
    });

    await request(app.getHttpServer())
      .get('/test-rbac/student-or-admin')
      .set('Authorization', `Bearer ${tokens.accessToken}`)
      .expect(401);
  });

  it('403: uses the current database role instead of stale token claims', async () => {
    const tokens = await tokensService.issueTokens({
      id: 'student-uuid-1',
      email: 'student@stud.ubbcluj.ro',
      role: UserRole.admin,
    });

    await request(app.getHttpServer())
      .get('/test-rbac/admin-only')
      .set('Authorization', `Bearer ${tokens.accessToken}`)
      .expect(403);
  });

  it('403: blocks a student from accessing admin-only routes', async () => {
    const studentToken = await issueTokenForRole(UserRole.student);

    await request(app.getHttpServer())
      .get('/admin/access-check')
      .set('Authorization', `Bearer ${studentToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .get('/test-rbac/admin-only')
      .set('Authorization', `Bearer ${studentToken}`)
      .expect(403);
  });

  it('200: allows a student on routes marked with @Auth(student, admin)', async () => {
    const studentToken = await issueTokenForRole(UserRole.student);

    const res = await request(app.getHttpServer())
      .get('/test-rbac/student-or-admin')
      .set('Authorization', `Bearer ${studentToken}`)
      .expect(200);

    expect(res.body).toEqual({ id: 'student-uuid-1', role: 'student' });
  });

  it('200: allows an admin on admin-only routes', async () => {
    const adminToken = await issueTokenForRole(UserRole.admin);

    const res = await request(app.getHttpServer())
      .get('/admin/access-check')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(res.body).toEqual({
      ok: true,
      adminId: 'admin-uuid-1',
      role: 'admin',
    });
  });
});