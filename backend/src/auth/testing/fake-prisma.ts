import { Prisma, RefreshToken, User } from '@prisma/client';
import { randomUUID } from 'crypto';

type TokenWhere = { id?: string; tokenHash?: string; userId?: string; revokedAt?: null };

/** In-memory stand-in for the parts of PrismaService that auth uses. Test-only. */
export function createFakePrisma() {
  const users: User[] = [];
  const refreshTokens: RefreshToken[] = [];

  const matches = (token: RefreshToken, where: TokenWhere) =>
    (where.id === undefined || token.id === where.id) &&
    (where.tokenHash === undefined || token.tokenHash === where.tokenHash) &&
    (where.userId === undefined || token.userId === where.userId) &&
    (where.revokedAt === undefined || token.revokedAt === where.revokedAt);

  return {
    users,
    refreshTokens,
    user: {
      async create({ data }: { data: Pick<User, 'email' | 'passwordHash'> & Partial<User> }): Promise<User> {
        if (users.some((u) => u.email === data.email)) {
          throw new Prisma.PrismaClientKnownRequestError('Unique constraint failed on the fields: (`email`)', {
            code: 'P2002',
            clientVersion: 'test',
          });
        }
        const now = new Date();
        const user: User = {
          id: randomUUID(),
          role: 'student',
          emailVerifiedAt: null,
          bannedAt: null,
          studyYear: null,
          specialization: null,
          createdAt: now,
          updatedAt: now,
          faculty: data.faculty ?? null,
          ...data,
        };
        users.push(user);
        return user;
      },
      async findUnique({ where }: { where: { id?: string; email?: string } }): Promise<User | null> {
        return users.find((u) => (where.id !== undefined ? u.id === where.id : u.email === where.email)) ?? null;
      },
    },
    refreshToken: {
      async create({ data }: { data: Omit<RefreshToken, 'revokedAt' | 'createdAt'> }): Promise<RefreshToken> {
        const token: RefreshToken = { ...data, revokedAt: null, createdAt: new Date() };
        refreshTokens.push(token);
        return token;
      },
      async findUnique({ where }: { where: { tokenHash: string } }): Promise<RefreshToken | null> {
        return refreshTokens.find((t) => t.tokenHash === where.tokenHash) ?? null;
      },
      async updateMany({ where, data }: { where: TokenWhere; data: { revokedAt: Date } }): Promise<{ count: number }> {
        const found = refreshTokens.filter((t) => matches(t, where));
        found.forEach((t) => (t.revokedAt = data.revokedAt));
        return { count: found.length };
      },
    },
  };
}

export type FakePrisma = ReturnType<typeof createFakePrisma>;
