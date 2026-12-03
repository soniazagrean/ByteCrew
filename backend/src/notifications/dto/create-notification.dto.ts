import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { NotificationType, Prisma } from '@prisma/client';
import {
    IsEnum,
    IsObject,
    IsOptional,
    IsString,
    MaxLength,
    MinLength,
} from 'class-validator';

export class CreateNotificationDto {
    @ApiProperty()
    @IsString()
    userId!: string;

    @ApiProperty({ enum: NotificationType })
    @IsEnum(NotificationType)
    type!: NotificationType;

    @ApiProperty()
    @IsString()
    @MinLength(1)
    @MaxLength(160)
    title!: string;

    @ApiProperty()
    @IsString()
    @MinLength(1)
    @MaxLength(1000)
    body!: string;

    @ApiPropertyOptional({ example: 'event' })
    @IsOptional()
    @IsString()
    @MaxLength(64)
    entityType?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    entityId?: string;

    @ApiPropertyOptional({ type: Object })
    @IsOptional()
    @IsObject()
    metadata?: Prisma.InputJsonValue;
}