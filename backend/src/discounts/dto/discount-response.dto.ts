import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { DiscountCategory } from '@prisma/client';

export class DiscountResponseDto {
    @ApiProperty()
    id!: string;

    @ApiProperty()
    title!: string;

    @ApiProperty()
    partner!: string;

    @ApiProperty({ enum: DiscountCategory })
    category!: DiscountCategory;

    @ApiProperty()
    percentage!: number;

    @ApiPropertyOptional({ nullable: true })
    promoCode!: string | null;

    @ApiPropertyOptional({ nullable: true })
    location!: string | null;

    @ApiProperty()
    expiresAt!: Date;

    @ApiProperty()
    createdAt!: Date;

    @ApiProperty()
    updatedAt!: Date;
}

export class PaginatedDiscountsDto {
    @ApiProperty({ type: [DiscountResponseDto] })
    items!: DiscountResponseDto[];

    @ApiProperty()
    total!: number;

    @ApiProperty()
    page!: number;

    @ApiProperty()
    limit!: number;
}