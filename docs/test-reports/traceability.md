# Assessment traceability

Reviewed on 13 December 2026 against the original Incubyte Event Ticket Booking System assessment. See the [execution report](README.md) for run counts, coverage, versions and the browser procedure.

## Mandatory REST API

Paths in the implementation and test columns are relative to [backend/src](../../backend/src) and [backend/tests](../../backend/tests). The Express mounts are in [app.ts](../../backend/src/app.ts). Both protected routers call [authenticate.ts](../../backend/src/middleware/authenticate.ts) before their handlers. All four event mutations additionally call [requireAdmin.ts](../../backend/src/middleware/requireAdmin.ts).

| Endpoint | Access | Implementation | Automated evidence | Result |
| --- | --- | --- | --- | --- |
| POST /api/auth/register | Public, creates users only | auth/auth.routes.ts, auth/auth.service.ts | auth.test.ts, database.test.ts | Pass, 201, validation, role rejection and duplicate email |
| POST /api/auth/login | Public | auth/auth.routes.ts, auth/auth.service.ts | auth.test.ts | Pass, 200 with expiring JWT or generic 401 |
| POST /api/events | Admin | events/event.routes.ts, events/event.service.ts | events.test.ts | Pass, 201, 400, 401, 403 and duplicate 409 |
| GET /api/events | User or admin | events/event.routes.ts, events/event.repository.ts | events.test.ts | Pass, 401 or ordered upcoming list |
| GET /api/events/search | User or admin | events/event.service.ts, events/event.repository.ts | events.test.ts | Pass, 401, individual and combined filters, invalid bounds, empty results |
| PUT /api/events/:id | Admin | events/event.routes.ts, events/event.repository.ts | events.test.ts | Pass, 401/403, preserve inventory, code conflicts and missing events |
| DELETE /api/events/:id | Admin | events/event.routes.ts, events/event.repository.ts | events.test.ts, bookings.test.ts | Pass, 401/403, 204, 404 and reference conflicts |
| POST /api/events/:id/add-seats | Admin | events/event.service.ts, events/event.repository.ts | events.test.ts, bookings.test.ts | Pass, 401/403, exact increment, overflow and reserved capacity |
| POST /api/events/:id/book | User or admin | events/event.routes.ts, bookings/booking.routes.ts, bookings/booking.service.ts | bookings.test.ts | Pass, 401, exact ticket count, validation, availability and time |
| GET /api/bookings/me | User or admin, own records only | bookings/booking.routes.ts, bookings/booking.repository.ts | bookings.test.ts | Pass, 401, empty and private confirmed/cancelled history |
| POST /api/bookings/:id/cancel | Owner, including admin owners | bookings/booking.routes.ts, bookings/booking.service.ts | bookings.test.ts | Pass, 401, non-owner 403, missing 404, started/repeated 409 |

## Mandatory business rules

| Rule | Implementation | Evidence and result |
| --- | --- | --- |
| Unique event codes | events/event.service.ts normalizes input. database/database.ts enforces uniqueness. events/event.repository.ts handles conflicts. | events.test.ts passed for duplicate creation and update, retained own code and unchanged conflicting rows. |
| Positive whole tickets within stock | bookings/booking.service.ts checks shape, integer safety and stock under a write lock. | bookings.test.ts passed for invalid inputs, unavailable tickets, last seats and unchanged records after failure. |
| No booking after the start | bookings/booking.service.ts checks the injected clock inside the transaction. | bookings.test.ts passed immediately before, at and after the cutoff. |
| Complete, durable booking | database/database.ts and bookings/booking.repository.ts store user, event, quantity, paise total, UTC booking time and confirmed status. | database.test.ts and bookings.test.ts passed for persistence, free tickets, overflow, original prices and owner-scoped history. |
| Owner-only, one-time cancellation before start | bookings/booking.service.ts verifies ownership and time. bookings/booking.repository.ts conditionally changes confirmed status and restores seats. | bookings.test.ts passed across roles, exact time boundaries, repeats, restoration and cancelled history. |

## Storage, security and quality

| Requirement | Evidence | Result |
| --- | --- | --- |
| Node.js, strict TypeScript, Express and persistent database | backend/package.json, tsconfig.json, server.ts, database/database.ts, database.test.ts | Pass. Reopen tests use files. Events have server IDs, unique codes, names, venues, categories, starts, prices and availability. |
| Secure registration, login and current role | auth/password.ts, auth/auth.repository.ts, middleware/authenticate.ts, middleware/requireAdmin.ts | auth.test.ts, middleware.test.ts, config.test.ts and createAdmin.test.ts passed. Includes random salts, invalid/tampered/expired tokens, current identity, privilege checks and local provisioning. |
| Input handling and SQL | apiValues.ts, events/event.service.ts, repository modules | Reviewed bound parameters and fixed filter clauses. Validation and malformed JSON tests passed. |
| Transaction and concurrency safeguards | bookings/booking.repository.ts, bookings/booking.service.ts, events/event.repository.ts | bookings.test.ts and bookingWorker.ts passed with independent SQLite connections, lock contention, competing buyers/cancellers, forced failures and silently skipped writes. |
| Maintainability | routes, services, repositories and focused React components | Reviewed responsibilities, naming, shared validation and comments. Strict checks passed. This is a code review judgment, not a numeric SOLID score. |

## Mandatory single-page application

Source and test paths below are relative to [frontend/src](../../frontend/src) and [frontend/tests](../../frontend/tests).

| Requirement | Implementation | Evidence and result |
| --- | --- | --- |
| React, HTML5, CSS3 and Tailwind | ../index.html, main.tsx, App.tsx, index.css, ../vite.config.ts | Pass. Vite builds the Tailwind import and utilities used in Auth.tsx, Search.tsx and Results.tsx alongside custom CSS. |
| Registration, login and session recovery | Auth.tsx, App.tsx, api.ts | auth.test.ts, events.test.ts, admin.test.ts passed for credential handling, errors, logout, reload and protected 401. |
| Upcoming dashboard and search | Events.tsx, Search.tsx, Results.tsx, Ticket.tsx | events.test.ts and search.test.ts passed for ticket details, combined filters, date bounds, empty results, errors and retry. |
| Booking controls and eligibility | OrderForm.tsx, Events.tsx, Ticket.tsx, useTicketAction.tsx | events.test.ts and book.test.ts passed for sold-out and started events, quantity, exact totals, duplicates, conflicts and lost responses. |
| Personal bookings and cancellation | History.tsx, useTicketAction.tsx | history.test.ts passed for status, original totals, eligibility, confirmation, repeat clicks, conflicts and reload. |
| Admin forms and role-based access | AdminEvents.tsx, EventForm.tsx, SeatForm.tsx, App.tsx | admin.test.ts passed for role visibility, search, all four operations, invalid inputs, duplicate codes, daylight-saving gaps, inventory, conflicts, pending state and access changes. |
| Responsive presentation and accessible feedback | index.css, Brand.tsx, named fields, buttons, focus management and live messages | Component assertions and Chrome smoke checks passed. Screenshots are linked from the root README. No claim of a formal accessibility audit. |

## Process and delivery

| Classification | Requirement | Status |
| --- | --- | --- |
| Mandatory | Incremental Git history, tests before behavior, AI credit | Reviewed commit sequence, examples and trailer formatting in the [report](README.md). Git records file changes. Execution evidence comes from actual runs. |
| Mandatory | Fresh repository | Single root. Candidate confirmed receipt before the initial author date and creation specifically for this kata. |
| Mandatory | Overview, setup, screenshots and actual test report | [README](../../README.md), twelve application screenshots and this report. |
| Mandatory | AI disclosure and personal reflection | Contributions and verification documented in My AI Usage. Candidate reflection remains open at review time. |
| Mandatory | Original AI histories | Pending private review and complete exports, including this active Codex session and separate ChatGPT conversations. |
| Mandatory | Public repository link or Git bundle | Pending explicit release approval. No submission performed. |
| Recommended | Meaningful coverage measurement | V8 measured both suites including entry points. |
| Optional | Deployment | Outside this review. |
| Assumptions | INR decimal strings, inclusive search ranges, local display, upcoming-only management, memory-only sessions, protected deletion | Documented in the root README. These choices resolve details the assessment leaves open. |
