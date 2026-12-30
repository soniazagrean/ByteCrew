import { EventType } from '@prisma/client';
import { Transform } from 'class-transformer';
import {
    IsDateString,
    IsEnum,
    IsNotEmpty,
    IsOptional,
    IsString,
    IsUrl,
    MaxLength,
    MinLength,
} from 'class-validator';

export class CreateEventDto {
    @Transform(({ value }) =>
        typeof value === 'string' ? value.trim() : value,
    )
    @IsString()
    @IsNotEmpty()
    @MinLength(3)
    @MaxLength(150)
    title!: string;

    @IsOptional()
    @IsString()
    @MaxLength(2000)
    description?: string;

    @IsEnum(EventType)
    type!: EventType;

    @IsOptional()
    @IsString()
    @MaxLength(150)
    organizer?: string;

    @IsOptional()
    @IsString()
    @MaxLength(250)
    location?: string;

    @IsOptional()
    @IsUrl({
        protocols: ['http', 'https'],
        require_protocol: true,
    })
    @MaxLength(2048)
    registrationUrl?: string;

    @IsDateString({ strict: true })
    startsAt!: string;

    @IsOptional()
    @IsDateString({ strict: true })
    endsAt?: string;
}
