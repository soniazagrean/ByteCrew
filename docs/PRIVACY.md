# Personal Data Export and Account Deletion - BYT-63

## Endpoints

| Method | Path | Access |
| --- | --- | --- |
| GET | /users/me/export | Authenticated |
| DELETE | /users/me | Authenticated |

Both endpoints operate exclusively on the authenticated account.

## Data export

GET /users/me/export returns a JSON file containing the current
user profile, preferences, financial records, GPA records,
documents, conversations, interactions, notifications, bookmarks,
event submissions and RSVPs.

The export excludes password hashes, JWTs and refresh token hashes.

The response uses Cache-Control: no-store and an attachment
filename of bytecrew-data.json.

The export includes database records and metadata, not media binaries.

## Account deletion

DELETE /users/me requires a JSON body containing the current password.

A successful deletion returns HTTP 204.

Missing or invalid request fields return HTTP 400.
An incorrect password or invalid authentication returns HTTP 401.
Concurrent transaction conflicts return HTTP 409.

The database operations execute in a serializable transaction.

Personal relational records are removed through cascading deletes.
Chat conversations and reel interactions using scalar user IDs
are explicitly removed.

## Shared content

Shared academic documents and approved events are retained,
but their references to the deleted user are set to null.

Pending and rejected event submissions are removed.

Report counters are recalculated using remaining open reports.
Hidden content is not automatically restored.

## Cloud storage

Owned reels are removed from the database, and their video keys
are recorded in the PendingVideoDeletion table in the same transaction.

A background service processes pending deletions through Cloudinary.

Failed deletions remain queued for periodic retry.
Videos still referenced by another reel are not deleted.

## Authentication

Access token verification checks that the associated account
still exists and is not banned. The current role is retrieved
from the database rather than relying on stale token claims.

Refresh tokens associated with a deleted account are removed
through cascading deletion.

## Frontend

The existing Settings page supports downloading personal data
and confirming account deletion with the current password.

Local demonstration accounts retain their local-only deletion flow.

Failed HTTP requests no longer result in a false deletion success.

## Testing

- Backend and frontend build, lint and typecheck passed.
- 63 automated backend test suites passed.
- 541 automated tests passed.
- 12 new automated tests added for this ticket.
- 48 manual HTTP and PostgreSQL checks passed.
- Verified isolation between two test accounts.
- Verified that deleted accounts cannot reuse access or refresh tokens.
- Verified preservation of shared resources and another user's records.
- Cloudinary cleanup and retry behavior tested using mocks.

## Limitations

This feature provides technical privacy controls rather than
a certification of complete GDPR compliance.

Shared document and event content may still contain personal
information even after the profile reference is removed.

Externally hosted receipt images are not managed by the
Cloudinary cleanup service.

Notifications already delivered to other users are not erased.

Models using scalar user identifiers do not yet have foreign-key
protection against every possible concurrent orphan-record scenario.

Cloud video cleanup requires a running backend and valid storage
configuration. Real Cloudinary video deletion was not tested
as part of the manual integration checks.
