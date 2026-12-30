import { EventApprovalStatus } from '@prisma/client';
import { IsIn } from 'class-validator';

export class ReviewEventDto {
    @IsIn([
        EventApprovalStatus.APPROVED,
        EventApprovalStatus.REJECTED,
    ])
    status!: typeof EventApprovalStatus.APPROVED
        | typeof EventApprovalStatus.REJECTED;
}
