import { NotFoundException } from '@nestjs/common';
import { Prisma, Reel } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { CommentsModerationService } from './comments-moderation.service';

const AUTHOR = 'a1a1a1a1-0000-4000-8000-000000000001';
const STUDENT = 'b2b2b2b2-0000-4000-8000-000000000002';
const REEL_ID = 'r0000000-0000-4000-8000-000000000001';

function reel(): Reel {
  return {
    id: REEL_ID,
    authorId: AUTHOR,
    caption: null,
    videoKey: 'key',
    durationSeconds: 10,
    width: 720,
    height: 1280,
    sizeBytes: 1,
    originalSizeBytes: 1,
    status: 'visible',
    reportCount: 0,
    flaggedAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}

const reelDeleted = () => new Prisma.PrismaClientKnownRequestError('foreign key', { code: 'P2003', clientVersion: '5.22.0' });

describe('CommentsModerationService', () => {
  const prisma = {
    reel: { findFirst: jest.fn() },
    reelComment: { create: jest.fn() },
    reelReport: { create: jest.fn() },
    $transaction: jest.fn(),
  };
  const originalThreshold = process.env.REELS_REPORT_HIDE_THRESHOLD;

  beforeEach(() => {
    jest.clearAllMocks();
    delete process.env.REELS_REPORT_HIDE_THRESHOLD;
    prisma.reel.findFirst.mockResolvedValue(reel());
    prisma.$transaction.mockImplementation(async (work: (tx: typeof prisma) => Promise<unknown>) => work(prisma));
  });

  afterAll(() => {
    if (originalThreshold === undefined) delete process.env.REELS_REPORT_HIDE_THRESHOLD;
    else process.env.REELS_REPORT_HIDE_THRESHOLD = originalThreshold;
  });

  it('returns 404 when the reel is deleted while commenting', async () => {
    prisma.reelComment.create.mockRejectedValue(reelDeleted());

    await expect(
      new CommentsModerationService(prisma as unknown as PrismaService).addComment(REEL_ID, STUDENT, 'Hi'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('returns 404 when the reel is deleted while reporting', async () => {
    prisma.reelReport.create.mockRejectedValue(reelDeleted());

    await expect(
      new CommentsModerationService(prisma as unknown as PrismaService).report(REEL_ID, STUDENT, { reason: 'spam' }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it.each(['0', 'many', '2.5'])('rejects REELS_REPORT_HIDE_THRESHOLD=%s at startup', (value) => {
    process.env.REELS_REPORT_HIDE_THRESHOLD = value;

    expect(() => new CommentsModerationService(prisma as unknown as PrismaService)).toThrow('REELS_REPORT_HIDE_THRESHOLD');
  });
});
