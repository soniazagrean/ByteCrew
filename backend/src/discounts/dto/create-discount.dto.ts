import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { DiscountCategory } from '@prisma/client';
import {
    IsDateString,
    IsEnum,
    IsInt,
    IsOptional,
    IsString,
    Max,
    MaxLength,
    Min,
    MinLength,
} from 'class-validator';

export class CreateDiscountDto {
    @ApiProperty({ example: '20% off student menu' })
    @IsString()
    @MinLength(2)
    @MaxLength(150)
    title!: string;

    @ApiProperty({ example: 'Campus Coffee' })
    @IsString()
    @MinLength(2)
    @MaxLength(120)
    partner!: string;

    @ApiProperty({ enum: DiscountCategory, example: DiscountCategory.FOOD })
    @IsEnum(DiscountCategory)
    category!: DiscountCategory;

    @ApiProperty({ minimum: 1, maximum: 100, example: 20 })
    @IsInt()
    @Min(1)
    @Max(100)
    percentage!: number;

    @ApiPropertyOptional({ example: 'STUDENT20' })
    @IsOptional()
    @IsString()
    @MaxLength(64)
    promoCode?: string;

    @ApiPropertyOptional({ example: 'Cluj-Napoca, Str. Universitatii 5' })
    @IsOptional()
    @IsString()
    @MaxLength(200)
    location?: string;

    @ApiProperty({ example: '2027-06-30T23:59:59.000Z' })
    @IsDateString()
    expiresAt!: string;
}