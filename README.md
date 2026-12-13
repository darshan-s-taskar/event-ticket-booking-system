# Event Ticket Booking System

A full-stack Event Ticket Booking System developed
for the Incubyte TDD Kata assessment.

## Development Approach

- Test-Driven Development
- Red-Green-Refactor
- SOLID principles
- Clean code
- Incremental development
- Transparent AI-assisted development

## Technology Stack

- Backend: Node.js, TypeScript, Express
- Database: SQLite
- Frontend: React, HTML5, CSS3, Tailwind CSS
- Authentication: JWT
- Testing: Vitest, Supertest, React Testing Library

## Project Status

Under development.

## Events API

All event routes require an `Authorization: Bearer <token>` header. Event
creation, editing, deletion and seat additions require the current admin role.

| Endpoint | Request and result |
| --- | --- |
| `POST /api/events` | Send `eventCode`, `name`, `venue`, `category`, `startsAt`, `ticketPrice` and `availableSeats`. Returns the event with its ID and status `201`. |
| `GET /api/events` | Returns upcoming events in chronological order, including sold-out events. |
| `GET /api/events/search` | Returns upcoming events matching the supplied filters. |
| `PUT /api/events/:id` | Send the same event details as creation, omitting `availableSeats`. Returns the updated event. |
| `DELETE /api/events/:id` | Returns `204` for deletion or `409` when related records reference the event. |
| `POST /api/events/:id/add-seats` | Send `{ "seats": 50 }` with a positive whole number. Returns the event with updated availability. |

Event codes are trimmed and converted to uppercase. Creating or updating an
event with another event's code returns `409`. Keeping the current code on an
update is allowed. Events may be free or have zero available seats.

Send `startsAt` as an ISO 8601 timestamp with a timezone. Responses use UTC,
and an event is upcoming only if its start is later than the current time.
Send `ticketPrice` as an INR decimal string such as `"100.10"`. SQLite stores
integer paise, and responses use two decimal places.

Search accepts `name`, `venue`, `category`, `dateFrom`, `dateTo`, `minPrice` and
`maxPrice`. All supplied filters must match. Name and venue use case-insensitive
substring matching, and category uses case-insensitive equality. Bounds are
inclusive. Date-only bounds use whole UTC days, and timestamp bounds can express
a local calendar range using timezone offsets. Price bounds use decimal strings.

## Bookings API

Send `Authorization: Bearer <token>` on all three routes. The server uses the
authenticated account for every operation. Missing or invalid tokens return
`401`.

| Endpoint | Request and result |
| --- | --- |
| `POST /api/events/:id/book` | Send exactly `{ "tickets": 2 }` with a positive whole number. Returns the confirmed booking and `201`. |
| `GET /api/bookings/me` | Returns `200` with the caller's confirmed and cancelled bookings, newest first, or `[]`. Includes past events. |
| `POST /api/bookings/:id/cancel` | Use the booking ID. No request body is required. Returns the cancelled booking and `200`. |

Booking and cancellation responses have the following shape, shown here
for two tickets priced at INR 10.01 each.

```json
{
  "id": 1,
  "eventId": 1,
  "tickets": 2,
  "totalPrice": "20.02",
  "bookedAt": "2030-06-10T11:59:59.999Z",
  "status": "confirmed"
}
```

Each history item also includes an `event` object with the current `eventCode`,
`name`, `venue`, `category` and `startsAt`. The booking keeps its original UTC
timestamp and total in integer paise, even if an admin later edits the price.
The API formats that total as an INR decimal string.

An account may make multiple bookings. Each successful request creates a
separate record. Only its owner can cancel the entire booking once, including
when the owner is an admin. Booking and cancellation both require the current
time to be strictly before the event's current start time. Any booking history,
including cancelled records, prevents event deletion.

Invalid IDs and quantities return `400`, another user's cancellation request
returns `403`, and missing records return `404`. Conflicts return `409` for
insufficient seats, a started event, a repeated cancellation or a total beyond
the safe integer range. Adding seats also returns `409` if available seats plus
all confirmed tickets would exceed `Number.MAX_SAFE_INTEGER`. This reserves
space for every valid cancellation.

SQLite acquires a write lock with `BEGIN IMMEDIATE` before checking current
inventory or booking status. The booking and seat changes commit together.
SQLite waits up to two seconds for a competing writer. If the database stays
busy, the API returns `503` and the caller can retry.

## My AI Usage

ChatGPT has been used to understand the assessment
requirements, evaluate the technology stack and
prepare the initial development guidelines.

OpenAI Codex assisted with the backend implementation and tests. For event
management, it tested each route's authorization with Supertest and verified
event persistence, search boundaries, code conflicts and seat limits using
temporary SQLite database files.

For booking and cancellation, OpenAI Codex wrote endpoint tests, implemented
the SQLite transactions and ran the backend suite. Tests used a fixed clock
at the event start boundary, temporary SQLite triggers to force write failures,
and separate worker threads with independent database connections to exercise
competing requests. The tests exposed a seat-limit issue after admin additions
and a skipped insert that could leave seats deducted. Codex added checks for
both cases and verified that the failed requests preserve inventory.

This section will be updated throughout development
to reflect actual AI assistance and verification.
