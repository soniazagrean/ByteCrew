import { ApiPropertyOptional } from '@nestjs/swagger';
import { DiscountCategory } from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import {
    IsBoolean,
    IsEnum,
    IsInt,
    IsOptional,
    IsString,
    Max,
    MaxLength,
    Min,
} from 'class-validator';

export class DiscountQueryDto {
    @ApiPropertyOptional({ enum: DiscountCategory })
    @IsOptional()
    @IsEnum(DiscountCategory)
    category?: DiscountCategory;

    @ApiPropertyOptional({
        description: 'Case-insensitive search across title, partner, location, and promoCode',
    })
    @IsOptional()
    @IsString()
    @MaxLength(100)
    search?: string;

    @ApiPropertyOptional({ default: false })
    @IsOptional()
    @Transform(({ value }) => value === 'true' || value === true)
    @IsBoolean()
    includeExpired?: boolean = false;

    @ApiPropertyOptional({ default: 1, minimum: 1 })
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    page?: number = 1;

    @ApiPropertyOptional({ default: 20, minimum: 1, maximum: 100 })
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    @Max(100)
    limit?: number = 20;
}