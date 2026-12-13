# Frontrow — Event Ticket Booking System

## Project Overview

Frontrow is a single-page application for the Incubyte TDD kata. Customers find
upcoming events, book tickets and manage their reservations. Administrators
manage events and inventory through the same application.

## Features

- Register and sign in. Search upcoming events by name, venue, category, date or price.
- Book available seats, view your booking history and cancel eligible reservations.
- Create, edit and delete events or add seats through the administrator view.
- Use the customer and administrator workflows on desktop or mobile.

## Technology Stack

| Layer | Tools |
| --- | --- |
| Frontend | React, TypeScript, Vite, HTML5, CSS3, Tailwind CSS |
| Backend | Node.js, TypeScript, Express, persistent SQLite via `node:sqlite` |
| Authentication | JWT and salted `crypto.scrypt` password hashing |
| Testing | Vitest, Supertest, React Testing Library, jsdom and Chrome smoke checks |

## Project Structure

| Directory | Contents |
| --- | --- |
| `backend/src` | Express routes, services, SQL repositories and SQLite setup |
| `frontend/src` | React views, forms and a shared fetch client |
| `backend/tests`, `frontend/tests` | API, persistence, concurrency and UI interaction tests |
| `docs/screenshots`, `docs/test-reports` | Application screenshots and test evidence |
| `prompts` | Original AI conversation exports after privacy review |

## Getting Started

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
database has **no users or events**. Use the [local admin command](#3-provision-an-administrator)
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

### 3. Provision an administrator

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

### Test and build

Run `npm test`, `npm run typecheck` and `npm run build` in each project.
After a backend build, `npm start` starts the compiled API. To host the
frontend build, serve `frontend/dist` and route same-origin `/api` requests
to Express. The verified local setup uses the Vite development proxy.

## API Endpoints

Send JSON request bodies and use `Authorization: Bearer <token>` on protected
routes. Errors return an `error` message. Registration always creates a
regular user.

| Endpoint | Access | Request or result |
| --- | --- | --- |
| `POST /api/auth/register` | Public | Send `email` and `password`. Creates a regular user (201). |
| `POST /api/auth/login` | Public | Send `email` and `password`. Returns `user` and `token`. |
| `GET /api/events` | Signed in | List upcoming events, including sold-out events. |
| `GET /api/events/search` | Signed in | Filter upcoming events by name, venue, category, date and price. |
| `POST /api/events` | Admin | Create an event with details and initial availability (201). |
| `PUT /api/events/:id` | Admin | Update event details while preserving availability. |
| `DELETE /api/events/:id` | Admin | Delete an unreferenced event (204). |
| `POST /api/events/:id/add-seats` | Admin | Send `{ "seats": 50 }` to increase availability. |
| `POST /api/events/:id/book` | Signed in | Send `{ "tickets": 2 }` to book tickets (201). |
| `GET /api/bookings/me` | Signed in | List your confirmed and cancelled bookings. |
| `POST /api/bookings/:id/cancel` | Booking owner | Cancel once before the event starts and restore the seats. |

Event creation accepts `eventCode`, `name`, `venue`, `category`,
`startsAt`, `ticketPrice` and `availableSeats`. Updates use the same fields
except `availableSeats`. Send an ISO 8601 timestamp with a timezone and a
decimal INR string such as `"1250.10"`. Search accepts `name`, `venue`,
`category`, `dateFrom`, `dateTo`, `minPrice` and `maxPrice` in combination.

## Application Screenshots

### Customer workflows

![Upcoming events with local times, prices and availability](docs/screenshots/events.jpg)

[Sign in](docs/screenshots/auth.jpg) · [Filters and ticket review](docs/screenshots/order.jpg) ·
[Mobile events](docs/screenshots/phone-events.jpg) · [Mobile cancellation](docs/screenshots/cancel.jpg)

The sign-in page uses a [concert photograph by Joshua Hoehne on Unsplash](https://unsplash.com/photos/concert-crowd-with-hands-raised-under-stage-lights-oqT3wEEu3ds)
under the [Unsplash License](https://unsplash.com/license).

### Administrator workflows

![Manage upcoming events in Frontrow](docs/screenshots/admin-events.jpg)

[Create](docs/screenshots/admin-create.jpg) · [Edit on tablet](docs/screenshots/admin-edit.jpg) ·
[Mobile list](docs/screenshots/admin-mobile.jpg) · [Add seats](docs/screenshots/admin-seats.jpg) ·
[Delete confirmation](docs/screenshots/admin-delete.jpg) · [Booking conflict](docs/screenshots/admin-conflict.jpg)

## Test Execution Report

Vitest runs the backend and frontend suites. The HTML reporter shows test
files, cases and individual timings. The durations below are the CLI's
wall-clock totals.

| Suite | Files | Passed | Failed | Skipped | Duration |
| --- | ---: | ---: | ---: | ---: | ---: |
| Backend | 8 | 152 | 0 | 0 | 6.55 s |
| Frontend | 6 | 34 | 0 | 0 | 26.89 s |
| **Combined** | **14** | **186** | **0** | **0** | |

**Success rate · 100% (186/186)**. See the [execution details and reproduction commands](docs/test-reports/test-execution.md).

[Backend HTML](docs/test-reports/backend/execution/index.html)

![backend Vitest execution report](docs/test-reports/screenshots/backend-execution.png)

[Frontend HTML](docs/test-reports/frontend/execution/index.html)

![frontend Vitest execution report](docs/test-reports/screenshots/frontend-execution.png)

## Test Coverage Report

Vitest's V8 provider records executed code and generates drill-down reports
for statements, branches, functions and lines.

| Metric | Backend | Frontend |
| --- | ---: | ---: |
| Statements | 89.52% | 98.13% |
| Branches | 89.89% | 95.42% |
| Functions | 93.82% | 98.93% |
| Lines | 90.31% | 99.31% |

See the [coverage counts and reproduction commands](docs/test-reports/test-coverage.md).

[Backend HTML](docs/test-reports/backend/coverage/index.html)

![backend Vitest coverage report](docs/test-reports/screenshots/backend-coverage.png)

[Frontend HTML](docs/test-reports/frontend/coverage/index.html)

![frontend Vitest coverage report](docs/test-reports/screenshots/frontend-coverage.png)

To open the interactive reports, run this from the repository root with Python 3
and visit `http://127.0.0.1:8000/`. Open the relevant project and report folder.

```sh
python -m http.server 8000 --bind 127.0.0.1 --directory docs/test-reports
```

## Implementation Notes

- The API verifies expiring JWTs and checks the current database role.
  Tokens stay in browser memory, so refreshing the page requires sign-in.
- Booking and cancellation update inventory and records in one SQLite
  transaction. Historical totals stay fixed in integer paise. Confirmed
  tickets reserve inventory capacity for later cancellations.
- Event management and search show upcoming events. Search ranges are
  inclusive. Event times display in the browser's timezone and use UTC in
  the API. The editor rejects a nonexistent local time during a clock change.
- Booking and cancellation close at the start time. Only the booking owner
  can cancel. Both confirmed and cancelled bookings prevent event deletion.

## My AI Usage

**ChatGPT** helped me interpret the assessment requirements, compare technology choices, plan the development workflow and review implementation decisions.

**OpenAI Codex** helped me implement and test the backend and frontend, debug issues, perform clean installations, conduct browser checks and generate screenshots and Vitest reports.

I reviewed each development milestone and verified changes through failing tests, regression tests and browser checks. AI-assisted commits include the required co-author trailers.

**Personal Reflection**

Using AI alongside TDD helped me understand the importance of writing meaningful tests, maintaining clean code and separating responsibilities. I learned how to handle edge cases involving authentication, booking transactions and concurrency.

AI helped me work more efficiently, but its suggestions still required careful review and verification. This experience reinforced the importance of understanding the implementation rather than blindly accepting generated code.

The original OpenAI Codex conversation history is included in `prompts/`, with permitted privacy redactions.
