import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { EventApprovalStatus, EventType } from '@prisma/client';

export class EventResponseDto {
    @ApiProperty()
    id!: string;

    @ApiProperty()
    title!: string;

    @ApiPropertyOptional({ nullable: true })
    description!: string | null;

    @ApiProperty({ enum: EventType })
    type!: EventType;

    @ApiProperty({ enum: EventApprovalStatus })
    status!: EventApprovalStatus;

    @ApiPropertyOptional({ nullable: true })
    organizer!: string | null;

    @ApiPropertyOptional({ nullable: true })
    location!: string | null;

    @ApiPropertyOptional({ nullable: true })
    registrationUrl!: string | null;

    @ApiProperty()
    startsAt!: Date;

    @ApiPropertyOptional({ nullable: true })
    endsAt!: Date | null;

    @ApiProperty()
    createdAt!: Date;

    @ApiProperty()
    updatedAt!: Date;
}

export class PaginatedEventsDto {
    @ApiProperty({ type: [EventResponseDto] })
    items!: EventResponseDto[];

    @ApiProperty()
    total!: number;

    @ApiProperty()
    page!: number;

    @ApiProperty()
    limit!: number;
}
