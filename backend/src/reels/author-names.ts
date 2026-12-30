import { PrismaService } from '../database/prisma.service';

/** Public handle of each author: the part of their email before the @. Unknown ids are left out. */
export async function authorNames(prisma: PrismaService, ids: string[]): Promise<Map<string, string>> {
  const users = await prisma.user.findMany({
    where: { id: { in: [...new Set(ids)] } },
    select: { id: true, email: true },
  });
  return new Map(users.map((user) => [user.id, user.email.split('@')[0]]));
}
