# Frontrow · Event Ticket Booking System

Frontrow is a single-page event booking application for the Incubyte TDD kata.
Customers search upcoming events, reserve tickets and manage their bookings.
Administrators can also create and edit events, increase availability and
delete events that have no booking history.

[Verification report](docs/test-reports/README.md) · [Requirements and tests](docs/test-reports/traceability.md) · [Customer screenshots](#customer-screenshots) · [Admin screenshots](#administrator-screenshots) · [My AI Usage](#my-ai-usage)

## Architecture

- **Frontend** uses React, strict TypeScript, HTML5, CSS3, Tailwind CSS and Vite.
  React state holds the current session and view. A shared native fetch client
  sends authenticated requests to relative `/api` paths.
- **Backend** uses Node.js, strict TypeScript and Express. Routes handle HTTP,
  services validate inputs and enforce booking rules, and repositories execute
  parameterized SQL against a persistent SQLite file through `node:sqlite`.
  The Express app is separate from server startup so tests can supply a
  temporary database and deterministic clock.
- **Authentication** uses salted asynchronous `crypto.scrypt` and one-hour
  HS256 JWTs. Middleware verifies tokens and reads the user's current role
  from SQLite. Customer screens and admin controls share the same API.
- **Tests** use Vitest, Supertest, React Testing Library and jsdom. The report
  distinguishes automated tests from Chrome smoke checks.

## Run locally

Use Node.js **24.12 or later in the 24.x series** and npm. Verification used
Node 24.12.0 and npm 11.6.2. No separate SQLite installation is required.
Node may print an experimental SQLite warning. Start each terminal at the
repository root. In PowerShell, use `npm.cmd` if script execution is restricted.

### 1. Start the API

```sh
cd backend
npm ci
```

For a fresh checkout, the following command creates a private `.env` from
the tracked example with a random signing key. It refuses to overwrite an
existing file and does not print the key.

```sh
node -e "const fs=require('node:fs'); const key=require('node:crypto').randomBytes(48).toString('hex'); fs.writeFileSync('.env',fs.readFileSync('.env.example','utf8').replace('JWT_SECRET=','JWT_SECRET='+key),{flag:'wx',mode:0o600})"
npm run dev
```

| Variable | Purpose |
| --- | --- |
| `JWT_SECRET` | Required private signing key of at least 32 bytes. Keep it out of Git. |
| `PORT` | Defaults to 3000. The Vite development proxy expects this port. |
| `DATABASE_PATH` | Optional SQLite filename. Defaults to `backend/data/tickets.sqlite`. Use the same setting for provisioning and server startup. |

The API listens on `http://127.0.0.1:3000`. An unauthenticated request to
`/api/events` returns 401. Startup creates the database and its tables. A fresh
database has **no users or events**. Use the [local admin command](#administrator-setup-and-workflows)
to add the first account with management rights.

### 2. Start the frontend

```sh
cd frontend
npm ci
npm run dev
```

Open the URL printed by Vite, normally `http://localhost:5173`. Vite proxies
`/api` to `http://127.0.0.1:3000` during development. Sign in with the provisioned
account, choose **Manage events → New event**, set a future start and make
at least one seat available. Log out and create a regular account to try booking.

### 3. Test and build

Run these commands separately in `backend` and `frontend` after installation.

```sh
npm test
npm run typecheck
npm run build
```

See the [test report](docs/test-reports/README.md) for coverage commands,
environment versions and the browser checklist. After a backend build,
`npm start` runs the compiled API. Vite builds static files in `frontend/dist`.
A hosted frontend would need static-file serving and same-origin routing of
`/api` to Express. The backend does not serve the SPA. Local verification
covered development hosting and production compilation only.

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

The sign-in page uses a [concert photograph by Joshua Hoehne on Unsplash](https://unsplash.com/photos/concert-crowd-with-hands-raised-under-stage-lights-oqT3wEEu3ds)
under the [Unsplash License](https://unsplash.com/license).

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
  instant. The editor rejects local times skipped by a daylight-saving change.
  Saving never sends a seat count. A duplicate code leaves the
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

## Authentication API

Send JSON in request bodies. API errors use `{ "error": "..." }`. Send
`Authorization: Bearer <token>` to all nine protected endpoints. Missing,
invalid and expired tokens return 401. An authenticated account without
the required authorization receives 403.

| Public endpoint | Request and response |
| --- | --- |
| `POST /api/auth/register` | Only `email` and `password`. Returns 201 with `id`, normalized `email` and role `user`. Invalid input returns 400 and duplicate email returns 409. |
| `POST /api/auth/login` | Same fields. Returns 200 with `user` (ID, email and role) and `token`. Incorrect credentials return 401. |

## Events API

Creation, editing, deletion and seat additions require the current admin role.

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

The server uses the authenticated account for all three routes.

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

## Assumptions and limitations

- Sessions are in memory. Reloading requires another login. Account roles
  come from the backend and registration cannot grant admin privileges.
- Prices are INR. The booking total shown before confirmation is an estimate.
  The server checks current prices, inventory, eligibility and ownership.
- The application uses the browser's timezone. For a newly entered repeated
  hour during a clock change, JavaScript selects the earlier occurrence.
- Inventory refreshes on navigation, searches and submissions. There is no
  live subscription. An event can sell out after the list loads.
- Management selects upcoming events. Booking history retains past events.
  Event details may change, but historical booking totals remain fixed.
- This local assessment has not been deployed or independently audited.

## My AI Usage

**ChatGPT** helped interpret the assessment, evaluate the technology stack
and prepare the development guidelines. It also contributed to setup choices.

**OpenAI Codex** helped plan the milestones, generated implementation and
test code for the backend and frontend, debugged failures, made local
AI-attributed commits, prepared documentation and captured the application
screenshots. The candidate reviewed milestone reports and approved the next
scope. AI-generated code is acknowledged in the commit history.

### Verification and responsible use

- Backend checks used Supertest against actual Express routes, temporary
  SQLite files, injected clocks, forced write failures and independent worker
  connections. These checks exposed a seat-limit issue and a skipped insert
  that could have left inventory inconsistent.
- Frontend tests exercised credential forms, role visibility, search, booking
  and management controls. Reviewing browser captures exposed a stale
  duplicate-code warning. A regression test verified the correction.
- For M7, Codex compared the implementation with the assessment, checked the
  commit history and privacy risks, ran fresh installs, measured V8 coverage
  and repeated automated Chrome workflows with generated test accounts.
  It reproduced a daylight-saving scheduling error and added a failing test
  before fixing the editor. The [report](docs/test-reports/README.md)
  records failures as well as successful checks.
- Browser checks were automated. No real account credentials were needed.
  Original conversation exports belong in [prompts](prompts/) after privacy
  review. The active Codex session and separate ChatGPT exports still need
  final review before submission.

### Personal reflection

Pending the candidate's own account of how AI affected the work, which
suggestions needed correction and what the candidate learned.
