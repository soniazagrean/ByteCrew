import { RsvpStatus } from '@prisma/client';
import { IsEnum } from 'class-validator';

export class RsvpDto {
    @IsEnum(RsvpStatus)
    status!: RsvpStatus;
}
