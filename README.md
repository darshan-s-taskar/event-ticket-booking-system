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

Frontrow supports customer bookings and administrator event management in
one React application. Express authorizes each request and stores accounts,
events and booking history in SQLite.

## Run locally

Use Node.js 24.12 or later in the 24.x series and npm. The backend uses
Node's built-in SQLite module, which may print an experimental warning.
Start each terminal at the repository root.

### Backend

Run `cd backend` and `npm ci`. For a new setup, copy `.env.example` to
`.env` in that directory. Set `JWT_SECRET` to a private random value of at
least 32 bytes. Keep the file out of Git. Start the API with `npm run dev`
on port 3000. By default it creates `backend/data/tickets.sqlite`.

An empty database has no events. Provision an administrator below to add
the first upcoming event.

### Frontrow application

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

## Administrator setup and workflows

In a separate local terminal, use the same backend configuration and database
as the running server. From the project root, run the following commands.

```sh
cd backend
npm run create-admin
```

Enter an unused email address and a nonblank password of 8–128 characters
at the hidden prompts. Keep credentials out of command arguments, screenshots
and Git. The command creates a new account using the backend's password
hashing. It cannot promote an existing account. Public registration always
creates a regular user.

Sign in through Frontrow. Administrators can use **Events** and **My bookings**
as customers and see a third tab, **Manage events**. The login response
controls navigation. The server checks the current database role on every
admin request. If access is revoked, a `403` closes management and keeps the
customer session. A protected `401` returns the user to sign-in.

- **New event** requires a title, unique code, category, venue, local start,
  INR price and initial available seats. The server assigns the ID. Zero is
  valid for price and initial availability. Choose a future start to make
  the event visible in the upcoming list.
- **Edit** starts with the existing details. Prices travel as decimal strings
  with up to two fractional digits. Start times use the browser's local
  timezone and are sent in UTC. An unchanged start preserves the original
  instant. Saving never sends a seat count. A duplicate code leaves the
  form open for correction.
- **Add seats** increases availability by a positive whole number. The server
  checks the inventory limit, including room for future cancellations.
- **Delete** asks for explicit confirmation. **Keep event** receives focus
  first. Both confirmed and cancelled booking records prevent deletion.

Management uses the same upcoming list and search filters as the customer
dashboard. Sold-out events are included. Past events have no listing endpoint.
Changes reload the current search, so an edited or newly created event may
fall outside the active filters. A missing event closes its form and refreshes
the list. While a request is pending the controls are locked. If the outcome
is uncertain, check the refreshed data before retrying.

### Administrator screenshots

![Manage upcoming events in Frontrow](docs/screenshots/admin-events.jpg)

[Create](docs/screenshots/admin-create.jpg) · [Edit on tablet](docs/screenshots/admin-edit.jpg) ·
[Mobile list](docs/screenshots/admin-mobile.jpg) · [Add seats](docs/screenshots/admin-seats.jpg) ·
[Delete confirmation](docs/screenshots/admin-delete.jpg) · [Booking conflict](docs/screenshots/admin-conflict.jpg)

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

For M6, OpenAI Codex wrote role and interaction tests, implemented the
administrator screens and reused Frontrow's API client and event search.
Codex ran Chrome against Express with isolated temporary SQLite databases.
The local provisioning command created a test administrator. A separate
customer booked and cancelled tickets so the deletion restriction could
be checked in both states. Reviewing tablet screenshots exposed a duplicate
code warning that stayed visible after correction. Codex reproduced it in
a failing test, fixed the feedback and repeated the browser checks.
