import { Injectable, NotFoundException } from '@nestjs/common';
import { Discount, Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { CreateDiscountDto } from './dto/create-discount.dto';
import { DiscountQueryDto } from './dto/discount-query.dto';
import { PaginatedDiscountsDto } from './dto/discount-response.dto';
import { UpdateDiscountDto } from './dto/update-discount.dto';

@Injectable()
export class DiscountsService {
    constructor(private readonly prisma: PrismaService) {}

    async findAll(query: DiscountQueryDto): Promise<PaginatedDiscountsDto> {
        const page = query.page ?? 1;
        const limit = query.limit ?? 20;
        const skip = (page - 1) * limit;

        const where: Prisma.DiscountWhereInput = {};

        if (query.category) {
            where.category = query.category;
        }

        if (!query.includeExpired) {
            where.expiresAt = { gt: new Date() };
        }

        const search = query.search?.trim();
        if (search) {
            where.OR = [
                { title: { contains: search, mode: 'insensitive' } },
                { partner: { contains: search, mode: 'insensitive' } },
                { location: { contains: search, mode: 'insensitive' } },
                { promoCode: { contains: search, mode: 'insensitive' } },
            ];
        }

        const [items, total] = await Promise.all([
            this.prisma.discount.findMany({
                where,
                orderBy: [{ expiresAt: 'asc' }, { createdAt: 'desc' }],
                skip,
                take: limit,
            }),
            this.prisma.discount.count({ where }),
        ]);

        return { items, total, page, limit };
    }

    async findOne(id: string): Promise<Discount> {
        const discount = await this.prisma.discount.findUnique({ where: { id } });
        if (!discount) {
            throw new NotFoundException(`Discount ${id} not found`);
        }
        return discount;
    }

    async create(dto: CreateDiscountDto): Promise<Discount> {
        return this.prisma.discount.create({
            data: {
                title: dto.title.trim(),
                partner: dto.partner.trim(),
                category: dto.category,
                percentage: dto.percentage,
                promoCode: dto.promoCode?.trim() || null,
                location: dto.location?.trim() || null,
                expiresAt: new Date(dto.expiresAt),
            },
        });
    }

    async update(id: string, dto: UpdateDiscountDto): Promise<Discount> {
        await this.findOne(id);

        return this.prisma.discount.update({
            where: { id },
            data: {
                ...(dto.title !== undefined && { title: dto.title.trim() }),
                ...(dto.partner !== undefined && { partner: dto.partner.trim() }),
                ...(dto.category !== undefined && { category: dto.category }),
                ...(dto.percentage !== undefined && { percentage: dto.percentage }),
                ...(dto.promoCode !== undefined && {
                    promoCode: dto.promoCode?.trim() || null,
                }),
                ...(dto.location !== undefined && {
                    location: dto.location?.trim() || null,
                }),
                ...(dto.expiresAt !== undefined && {
                    expiresAt: new Date(dto.expiresAt),
                }),
            },
        });
    }

    async remove(id: string): Promise<void> {
        await this.findOne(id);
        await this.prisma.discount.delete({ where: { id } });
    }
}