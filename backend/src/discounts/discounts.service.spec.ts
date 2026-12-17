import { NotFoundException } from '@nestjs/common';
import { DiscountCategory } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { DiscountsService } from './discounts.service';

describe('DiscountsService', () => {
  const mockPrisma = {
    discount: {
      findMany: jest.fn(),
      count: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
  };

  let service: DiscountsService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new DiscountsService(mockPrisma as unknown as PrismaService);
  });

  it('filters active discounts by category and search term', async () => {
    mockPrisma.discount.findMany.mockResolvedValue([]);
    mockPrisma.discount.count.mockResolvedValue(0);

    const result = await service.findAll({
      category: DiscountCategory.FOOD,
      search: 'coffee',
      page: 1,
      limit: 10,
    });

    expect(result).toEqual({ items: [], total: 0, page: 1, limit: 10 });
    expect(mockPrisma.discount.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            category: DiscountCategory.FOOD,
            expiresAt: { gt: expect.any(Date) },
            OR: expect.arrayContaining([
              { title: { contains: 'coffee', mode: 'insensitive' } },
              { partner: { contains: 'coffee', mode: 'insensitive' } },
            ]),
          }),
          skip: 0,
          take: 10,
        }),
    );
  });

  it('creates a trimmed discount', async () => {
    const created = {
      id: 'd1',
      title: '15% off laptops',
      partner: 'TechStore',
      category: DiscountCategory.TECH,
      percentage: 15,
      promoCode: 'UNI15',
      location: 'Online',
      expiresAt: new Date('2027-01-01T00:00:00.000Z'),
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    mockPrisma.discount.create.mockResolvedValue(created);

    const result = await service.create({
      title: ' 15% off laptops ',
      partner: ' TechStore ',
      category: DiscountCategory.TECH,
      percentage: 15,
      promoCode: ' UNI15 ',
      location: ' Online ',
      expiresAt: '2027-01-01T00:00:00.000Z',
    });

    expect(result).toEqual(created);
  });

  it('throws NotFoundException when updating or deleting a missing discount', async () => {
    mockPrisma.discount.findUnique.mockResolvedValue(null);
    await expect(service.update('missing', { percentage: 10 })).rejects.toThrow(
        NotFoundException,
    );
    await expect(service.remove('missing')).rejects.toThrow(NotFoundException);
  });
});