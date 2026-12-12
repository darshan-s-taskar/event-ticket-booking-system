# Event Ticket Booking System — Development Instructions

## Project Context

This is an Incubyte take-home assessment.

The goal is to demonstrate software craftsmanship, genuine Test-Driven Development, SOLID principles, clean code, incremental development and transparent AI assistance.

The original assessment requirements are the single source of truth.

Our development target is 8–10 hours. Never compromise mandatory requirements to meet the time target.

## Technology Stack

- Node.js
- TypeScript
- Express
- Persistent SQLite
- JWT authentication
- Secure password hashing using Node.js crypto
- React
- HTML5
- CSS3
- Tailwind CSS
- Vite
- Vitest
- Supertest
- React Testing Library
- Git

Use only necessary supporting dependencies.

Do not introduce Prisma, Redux, Axios, Docker, Next.js, microservices, external authentication services or unnecessary frameworks.

Do not add functionality outside the assessment.

## Mandatory TDD Workflow

Follow genuine Red-Green-Refactor development.

For each small behavior:

### RED

1. Identify the expected behavior.
2. Write a meaningful failing test.
3. Execute the test.
4. Verify that it fails for the intended reason.
5. Create a genuine RED commit.

### GREEN

1. Implement the minimum code required to pass the test.
2. Execute the new test and relevant regression tests.
3. Verify that they pass.
4. Create a genuine GREEN commit.

### REFACTOR

1. Review naming, duplication, responsibilities and complexity.
2. Refactor only when there is a meaningful improvement.
3. Preserve observable behavior.
4. Execute the tests again.
5. Commit the refactoring if changes were made.

Never implement functionality before its corresponding test.

Never write all tests after completing implementation.

Never fabricate test results, commits or timestamps.

Do not weaken tests merely to make them pass.

Use parameterized tests for closely related input-validation cases.

## Clean Code and SOLID

- Prefer simple, readable solutions.
- Use meaningful names.
- Keep functions focused.
- Separate HTTP handling, business logic and database operations.
- Apply SOLID principles pragmatically.
- Follow DRY, KISS and YAGNI.
- Avoid unnecessary interfaces, classes, factories and abstractions.
- Use strict TypeScript.
- Avoid unnecessary use of any.
- Explain important design decisions.
- Write comments to explain why, not obvious code.

Organize backend code around authentication, events and bookings.

Introduce additional modules only when needed.

## Required API Endpoints

Public:

- POST /api/auth/register
- POST /api/auth/login

Authenticated:

- GET /api/events
- GET /api/events/search
- POST /api/events/:id/book
- GET /api/bookings/me

Admin only:

- POST /api/events
- PUT /api/events/:id
- DELETE /api/events/:id
- POST /api/events/:id/add-seats

Booking owner only:

- POST /api/bookings/:id/cancel

Preserve the exact required HTTP methods and endpoint paths.

All protected endpoints must enforce JWT authentication on the backend.

Admin endpoints must enforce server-side authorization.

Public registration must never grant admin privileges.

Administrators cannot cancel another user's booking.

## Mandatory Business Rules

1. Every event must have a unique ID, unique event code, name, venue, category, date and time, ticket price and available seats.

2. Duplicate event codes must be rejected during both creation and updating.

3. Event search must support name, venue, category, date range and price range.

4. Ticket quantities must be whole numbers of at least one and must not exceed available seats.

5. Invalid booking requests must return clear errors without changing seats.

6. Past events and events that have already started cannot be booked.

7. Every successful booking must persist the user, event, ticket quantity, total price at booking time, booking timestamp and confirmed status.

8. Historical booking prices must not change when event prices change.

9. Only the booking owner can cancel a booking, and only before the event starts.

10. Cancellation changes the booking status to cancelled and restores its seats.

11. A booking cannot be cancelled twice.

12. Booking creation and seat deduction must be atomic. Cancellation and seat restoration must also be atomic.

13. Prevent concurrent booking requests from overselling seats and concurrent cancellations from restoring seats twice.

## Frontend Requirements

Use React, HTML5, CSS3 and Tailwind CSS.

Implement:

- Registration and login forms.
- Upcoming events dashboard.
- Event search and filtering.
- Ticket quantity selection and booking.
- Disabled booking for sold-out or started events.
- My Bookings page.
- Cancellation for eligible bookings.
- Admin forms to create, update and delete events.
- Admin functionality to add seats.

Provide responsive, accessible interfaces with loading, empty, success and error states.

Frontend validation never replaces backend validation.

## Database and Security

- Use persistent file-based SQLite storage.
- Use isolated temporary database files for integration tests.
- Use parameterized SQL statements.
- Enforce database constraints.
- Use secure salted password hashing.
- Never store plaintext passwords.
- Never hardcode credentials or JWT secrets.
- Store monetary values consistently without floating-point calculation errors.
- Use deterministic time-dependent tests.
- Prevent unauthorized access and privilege escalation.

Document reasonable assumptions for requirements that are not explicitly defined.

## Git Workflow

Use small, descriptive commits that narrate the actual development process.

Use meaningful prefixes:

- chore:
- test:
- feat:
- fix:
- refactor:
- docs:

Local commits are permitted only within a milestone explicitly approved by me.

Never push, amend, squash, rebase or rewrite Git history without my explicit approval.

Every AI-assisted commit must contain the assessment's required AI co-author trailer.

Leave two empty lines before the trailer, preserving the required commit message formatting.

Co-authored-by: OpenAI Codex <AI@users.noreply.github.com>

If ChatGPT also contributed, include:

Co-authored-by: ChatGPT <AI@users.noreply.github.com>

Never fabricate development history.

## AI Transparency

Preserve all assessment-related AI conversations in their original saved or exported format.

The root prompts/ folder is mandatory.

Do not summarize, convert or edit conversation histories except for privacy redactions permitted by the assessment.

Never conceal AI contributions.

Do not modify archived conversation histories.

The README must contain a detailed section titled "My AI Usage" describing actual AI assistance, verification and personal reflection.

## Mandatory Deliverables

- Fresh Git repository.
- Complete working application.
- Comprehensive README.md.
- Backend and frontend setup instructions.
- Actual application screenshots.
- My AI Usage section.
- Actual automated test execution report.
- Complete original AI conversation histories.
- Public GitHub repository link or verified Git bundle.

Coverage reports are recommended.

Deployment is optional and must not delay mandatory deliverables.

## Execution Rules

Work on one approved milestone at a time.

Before beginning:

- State the milestone scope.
- Identify its acceptance criteria.
- Explain necessary dependencies and assumptions.

During development:

- Execute genuine TDD cycles.
- Record actual test results.
- Make incremental AI-co-authored commits within approved scope.

After each milestone:

- Summarize implemented behaviors.
- Report actual test results.
- List commits created.
- Explain important design decisions.
- Identify unresolved issues.
- Stop before starting the next milestone.

Do not implement the entire project in one operation.

Never claim that an unverified requirement has been completed.

Do not copy code or documentation from another assessment repository.