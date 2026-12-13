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

## My AI Usage

ChatGPT has been used to understand the assessment
requirements, evaluate the technology stack and
prepare the initial development guidelines.

OpenAI Codex assisted with the backend implementation and tests. For event
management, it tested each route's authorization with Supertest and verified
event persistence, search boundaries, code conflicts and seat limits using
temporary SQLite database files.

This section will be updated throughout development
to reflect actual AI assistance and verification.
