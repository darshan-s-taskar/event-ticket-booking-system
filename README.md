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
- Frontend: React, TypeScript, Vite, HTML5, CSS3, Tailwind CSS
- Authentication: JWT
- Testing: Vitest, Supertest, React Testing Library

## Project Status

The backend and the Frontrow customer application are available. Admin event
management currently uses the API. The admin interface is planned for M6.

## Run locally

Use Node.js 24.12 or later in the 24.x series and npm. The backend uses
Node's built-in SQLite module, which may print an experimental warning.
Start each terminal at the repository root.

### Backend

Run `cd backend` and `npm ci`. For a new setup, copy `.env.example` to
`.env` in that directory. Set `JWT_SECRET` to a private random value of at
least 32 bytes. Keep the file out of Git. Start the API with `npm run dev`
on port 3000. By default it creates `backend/data/tickets.sqlite`.

An empty database has no events. To add one, run `npm run create-admin`
from `backend` in another terminal. Enter credentials at the hidden prompts.
Use that account with `POST /api/auth/login` in an API client and use its
bearer token with `POST /api/events` as described below. Choose a future
start time. Public registration always creates a regular user.

### Customer application

```sh
cd frontend
npm ci
npm run dev
```

Open the local URL printed by Vite, normally `http://localhost:5173`. The
development server proxies `/api` to `http://127.0.0.1:3000`. The production
build in `frontend/dist` expects the API on the same origin under `/api`.

From either `frontend` or `backend`, run `npm test`, `npm run typecheck`
and `npm run build` to check that project. Frontend tests use Vitest,
React Testing Library, jsdom and mocked fetch responses.

## Using Frontrow

- Create an account with an email address and a nonblank password of 8–128
  characters, then sign in. Registration and login send `email` and `password`
  to `POST /api/auth/register` and `POST /api/auth/login` respectively.
  The app keeps the JWT in memory and attaches it to protected fetch requests.
  **Refreshing the page requires signing in again.** Logging out or receiving
  a protected `401` clears the session. The app writes neither passwords nor
  tokens to browser storage.
- Search upcoming events by name. Open **Filters** to combine venue, exact
  category, dates and INR prices. Choose **Search** to apply them or **Reset**
  to clear them. Dates use the browser's local timezone. The first and last
  instants of the selected local days are sent as inclusive UTC timestamps.
- Choose **Book**, enter a whole ticket count and review the estimated total.
  The app formats the API's two-decimal INR strings with Indian digit grouping
  and calculates estimates in integer paise. The server determines the actual
  total and availability at confirmation. Sold-out and started events disable
  booking. The local clock controls the display, and the server checks the cutoff.
- **My bookings** shows the signed-in customer's confirmed and cancelled tickets.
  To cancel a confirmed booking before the event starts, choose **Cancel booking**
  and confirm the full cancellation. Each page requests fresh data when opened.
  Submissions lock the controls while pending and reload the current list,
  including after a conflict. If a response is lost, check history before retrying.

### Customer screenshots

These Chrome captures use sample events in a temporary SQLite database.

![Upcoming events with local times, prices and availability](docs/screenshots/events.jpg)

[Sign in](docs/screenshots/auth.jpg) · [Filters and ticket review](docs/screenshots/order.jpg) ·
[Mobile events](docs/screenshots/phone-events.jpg) · [Mobile cancellation](docs/screenshots/cancel.jpg)

The sign-in page uses a [concert photograph by Joshua Hoehne on Unsplash](https://unsplash.com/photos/concert-crowd-with-hands-raised-under-stage-lights-oqT3wEEu3ds).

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

For M5, ChatGPT contributed to frontend stack selection and planning.
OpenAI Codex set up Vite and React, wrote interaction tests before the
customer features, implemented the UI and integrated the existing API.
One conflict test exposed a stale quantity form after the last seat sold.
Codex reset the form when reloading inventory and verified the fix.
Codex also ran headless Chrome through Vite against Express and temporary
SQLite databases, captured the screens above and checked booking, cancellation,
session loss, conflicts and responsive widths. These were automated checks.
