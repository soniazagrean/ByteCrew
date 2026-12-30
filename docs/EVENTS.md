# Events API - BYT-18

## Overview

Authenticated users can submit campus events for administrator
approval and manage their RSVP status for approved events.

Existing events were marked APPROVED during the migration to
preserve compatibility with the public events board.

## Approval workflow

- PENDING: default status for new submissions.
- APPROVED: publicly accessible and eligible for RSVPs.
- REJECTED: not publicly accessible.

Only administrators can approve or reject pending events.
Repeated review attempts return HTTP 409.

The backend records the submitter, reviewer and review timestamp.
User identifiers are not exposed in public event responses.

## Endpoints

| Method | Path | Access |
| --- | --- | --- |
| GET | /events | Public |
| GET | /events/:id | Public |
| POST | /events | Authenticated |
| GET | /events/mine | Authenticated |
| GET | /events/submissions | Admin |
| PATCH | /events/:id/approval | Admin |
| PUT | /events/:id/rsvp | Authenticated |
| GET | /events/:id/rsvps | Authenticated |
| DELETE | /events/:id/rsvp | Authenticated |

Protected endpoints require an Authorization: Bearer token header.

## Event submission

Required fields:
- title
- type
- startsAt

Optional fields:
- description
- organizer
- location
- registrationUrl
- endsAt

Events must have valid dates and cannot start in the past
when submitted. New submissions require administrator approval.

## RSVP workflow

Supported RSVP statuses:
- GOING
- INTERESTED
- NOT_GOING

Each user can have only one RSVP per event.
Submitting a new status updates the existing RSVP.
Users can remove their own RSVP.
RSVP summaries include counts and the authenticated user's status.

Only approved upcoming events accept new or updated RSVPs.

## Database

The Prisma schema includes:
- EventApprovalStatus enum
- RsvpStatus enum
- EventRsvp model
- Event submitter and reviewer relations
- Composite primary key preventing duplicate RSVPs
- Indexes supporting event filtering

## Testing

- Prisma migration applied successfully.
- Backend build, typecheck and lint passed.
- 529 backend unit tests passed.
- 57 manual HTTP integration checks passed.
- PostgreSQL records and RSVP uniqueness verified.

## Scope

This ticket implements the database schema, backend endpoints
and shared frontend TypeScript contracts.

Event submission and RSVP user interfaces are outside its scope.
