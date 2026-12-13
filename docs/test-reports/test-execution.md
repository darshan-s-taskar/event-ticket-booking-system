# Test Execution Report

The official Vitest HTML reporter ran both complete suites on **13 December 2026 (IST)** from a fresh checkout of `01a7301`. The runs used Windows x64 build 26300, Node.js 24.12.0, npm 11.6.2, TypeScript 5.9.3, SQLite 3.50.4, Vitest 4.1.12 and matching UI and V8 providers. Chrome 158.0.8127.109 rendered the reports.

| Suite | Start (IST) | Files | Passed | Failed | Skipped | CLI duration | Report |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- |
| Backend | 19:37:19 | 8 | 152 | 0 | 0 | 6.55 s | [HTML](backend/execution/index.html) |
| Frontend | 19:37:28 | 6 | 34 | 0 | 0 | 26.89 s | [HTML](frontend/execution/index.html) |
| Combined | | 14 | 186 | 0 | 0 | | |

The results match the earlier verified M7 counts. Wall-clock timing varies by
run, and this run also collected coverage. The HTML lists actual file and
case timings. Its dashboard's “Time” field showed 3 ms and 5 ms, so use the
CLI durations above for total elapsed test time.

## Reproduce and open the reports

From the root of a disposable checkout, run these PowerShell commands. Both
report types are generated in the same test run for each project.

```powershell
foreach ($suite in 'backend', 'frontend') {
  Push-Location $suite
  try {
    npm.cmd ci
    if ($LASTEXITCODE) { throw 'npm ci failed' }
    npm.cmd install --no-save --ignore-scripts --no-fund @vitest/ui@4.1.12 @vitest/coverage-v8@4.1.12
    if ($LASTEXITCODE) { throw 'Report tooling install failed' }
    $pattern = if ($suite -eq 'backend') { 'src/**/*.ts' } else { 'src/**/*.{ts,tsx}' }
    $report = "../docs/test-reports/$suite"
    npm.cmd test -- --reporter=default --reporter=html "--outputFile=$report/execution/index.html" --coverage --coverage.provider=v8 "--coverage.include=$pattern" --coverage.reporter=html --coverage.reporter=json-summary --coverage.reporter=text-summary "--coverage.reportsDirectory=$report/coverage"
    if ($LASTEXITCODE) { throw "$suite reporting run failed" }
  } finally {
    Pop-Location
  }
}
```

Preview the reports from the repository root using Python 3.

```sh
python -m http.server 8000 --bind 127.0.0.1 --directory docs/test-reports
```

Open `http://127.0.0.1:8000/`, then choose `backend` or `frontend` and
`execution` or `coverage`. Keep each generated folder intact. The execution
reports fetch a metadata asset over HTTP and include an integrated copy of
coverage. The standalone coverage reports provide direct file-level links.
Chrome opened all four final report pages and drilled down to coverage source.

The committed report metadata uses `/frontrow` in place of the temporary
checkout's absolute path. Checks confirmed the test data and numerical
coverage results were preserved. The output includes test source and
annotated production source. Review newly generated data before sharing it.

## What the suites verify

| Requirement | Implementation | Test evidence |
| --- | --- | --- |
| Registration, login and JWT protection | `backend/src/auth`, `backend/src/middleware` | `auth.test.ts`, `middleware.test.ts` and production route tests cover credentials, expired and tampered tokens, all nine protected routes and the four admin-only actions. |
| Durable events and unique codes | `backend/src/database`, `backend/src/events` | `database.test.ts`, `events.test.ts` cover reopening SQLite, normalized code uniqueness on create and update, upcoming searches and safe inventory changes. |
| Whole ticket counts within stock and no past bookings | `backend/src/bookings/booking.service.ts` | `bookings.test.ts` covers invalid and excessive tickets, unchanged inventory on error and the exact event start boundary. |
| Durable bookings with fixed totals | `backend/src/bookings/booking.repository.ts` | `bookings.test.ts`, `database.test.ts` verify ownership, quantity, historical totals, time and status. |
| One-time cancellation by the owner before the start | `backend/src/bookings` | `bookings.test.ts` covers restoration, repeated cancellation, unauthorized admins, competing writes and rollback. |
| Complete customer SPA and admin view | `frontend/src` | `auth.test.tsx`, `events.test.tsx`, `search.test.tsx`, `book.test.tsx`, `history.test.tsx` and `admin.test.tsx` cover both roles, customer workflows and all four management actions. |

## Clean install, builds and browser smoke

Both reporting suites installed from their lockfiles with `npm ci` before
the temporary reporter installation. The M7 clean-clone checks exercised
the identical application and test files. In each project, `npm run typecheck`
and `npm run build` passed. Headless Chrome through the Vite proxy and actual
Express server verified an empty SQLite database, local admin provisioning,
all 11 routes, both roles, search, booking, cancellation, seat restoration
and deletion safeguards. That smoke run is separate from the 186 Vitest tests.
See the [preserved terminal evidence](verification.log).

## Red-Green-Refactor evidence

- Event updates preserved inventory and enforced unique codes (`27fe6fc`
  RED, `bb73928` GREEN, `95c449c` shared event ID validation).
- Customer cancellation tests preceded the feature (`f62fa59` RED,
  `b4d7746` GREEN, `517e429` consolidated submission handling).
- A daylight-saving gap caused an unintended submit (`8124b39` RED).
  The event editor rejects the invalid local time (`6854050` GREEN).
- The first M7 frontend run had 32 passes and one search timeout. Both search
  cases passed in isolation. Commit `731131e` switched repeated credential
  setup to paste interactions. The five-second timeout and assertions stayed
  in place. The reporting run passed all 34 tests.
