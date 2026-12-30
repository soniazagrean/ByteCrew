export type EventTypeValue =
    | 'EVENT'
    | 'HACKATHON'
    | 'SOCIAL_GATHERING'
    | 'WORKSHOP'
    | 'CONFERENCE';

export type EventApprovalStatus =
    | 'PENDING'
    | 'APPROVED'
    | 'REJECTED';

export type RsvpStatus =
    | 'GOING'
    | 'INTERESTED'
    | 'NOT_GOING';

export interface CampusEvent {
    id: string;
    title: string;
    description: string | null;
    type: EventTypeValue;
    organizer: string | null;
    location: string | null;
    registrationUrl: string | null;
    startsAt: string;
    endsAt: string | null;
    status: EventApprovalStatus;
    createdAt?: string;
    updatedAt?: string;
}

export interface PaginatedEventsResponse {
    items: CampusEvent[];
    total: number;
    page: number;
    limit: number;
}

export interface EventQueryParams {
    type?: EventTypeValue;
    from?: string;
    to?: string;
    search?: string;
    page?: number;
    limit?: number;
}

export interface CreateEventRequest {
    title: string;
    description?: string;
    type: EventTypeValue;
    organizer?: string;
    location?: string;
    registrationUrl?: string;
    startsAt: string;
    endsAt?: string;
}

export interface ReviewEventRequest {
    status: 'APPROVED' | 'REJECTED';
}

export interface AdminEventSubmission extends CampusEvent {
    submittedById: string | null;
    reviewedById: string | null;
    reviewedAt: string | null;
}

export interface SetRsvpRequest {
    status: RsvpStatus;
}

export interface EventRsvp {
    eventId: string;
    userId: string;
    status: RsvpStatus;
    createdAt: string;
    updatedAt: string;
}

export interface EventRsvpSummary {
    eventId: string;
    counts: Record<RsvpStatus, number>;
    myStatus: RsvpStatus | null;
}
