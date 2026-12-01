# Budget Tracker API

Implemented in BYT-36 and BYT-37.

## Authentication

All budget endpoints require an authenticated user.

Send the access token using:

Authorization: Bearer <accessToken>

The user ID is extracted from the JWT.
Clients must not provide a userId.

See AUTH.md for authentication details.

## Endpoints

| Method | Endpoint | Success |
|---|---|---|
| POST | /budget/expenses | 201 |
| GET | /budget/expenses?month=12&year=2026 | 200 |
| PATCH | /budget/expenses/:id | 200 |
| DELETE | /budget/expenses/:id | 204 |
| PUT | /budget/monthly | 200 |
| GET | /budget/monthly?month=12&year=2026 | 200 |

## Create expense

POST /budget/expenses

```json
{
  "amount": 25.50,
  "category": "Food",
  "date": "2026-12-01",
  "note": "Lunch",
  "receiptImageUrl": "https://example.com/receipt.jpg"
}
```

Required fields: amount, category, date.

Optional fields: note, receiptImageUrl.

## List expenses

GET /budget/expenses?month=12&year=2026

Returns the authenticated user's expenses for the selected
month, ordered by date and creation time, newest first.

## Update expense

PATCH /budget/expenses/:id

```json
{
  "amount": 50,
  "note": "Updated expense"
}
```

Only provided fields are updated.
Empty updates are rejected.

Optional fields can be cleared using null.

## Delete expense

DELETE /budget/expenses/:id

Returns HTTP 204 with no response body.

## Set monthly budget

PUT /budget/monthly

```json
{
  "month": 12,
  "year": 2026,
  "limitAmount": 1000
}
```

Creates or updates the budget for the selected month.

Only one budget per user, year and month is allowed.

## Get monthly budget summary

GET /budget/monthly?month=12&year=2026

Example response:

```json
{
  "year": 2026,
  "month": 12,
  "limitAmount": "1000.00",
  "spent": "125.50",
  "remaining": "874.50",
  "exceeded": false
}
```

Monetary values are serialized as strings to preserve
decimal precision.

If no monthly budget is configured, limitAmount and
remaining are null.

If spending exceeds the limit, remaining becomes negative
and exceeded becomes true.

## Validation

- Expense amount: positive, maximum two decimal places.
- Budget limit: non-negative, maximum two decimal places.
- Maximum monetary value: 9999999999.99.
- Category: non-empty, maximum 100 characters.
- Date: valid YYYY-MM-DD calendar date.
- Note: maximum 1000 characters.
- Receipt URL: optional HTTP/HTTPS URL, maximum 2048 characters.
- Month: integer between 1 and 12.
- Year: integer between 1900 and 9999.
- Unknown request fields are rejected.

## Error responses

- 400: Invalid request data or invalid expense ID.
- 401: Missing, invalid or expired access token.
- 404: Expense does not exist or belongs to another user.

All financial operations are scoped to the authenticated user.

## Testing

- 19 automated unit tests.
- Manual HTTP testing with local PostgreSQL.
- Expense creation, listing, updating and deletion.
- Monthly budget creation and updating.
- Budget calculations and exceeded-limit detection.
- Authentication and user data isolation.
- Invalid input rejection.

## Out of scope

Receipt OCR, advanced analytics and CSV export are handled
by separate tickets.