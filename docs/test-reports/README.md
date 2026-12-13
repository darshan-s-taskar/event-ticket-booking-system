# Frontrow verification report

**13 December 2026, IST · Application and test revision `6854050`**

Both standard runs passed all 186 tests. The backend and frontend passed strict TypeScript checks and production builds. Chrome exercised both roles and all 11 API routes against a fresh SQLite database. These are local verification results. Release still requires the original AI histories, candidate reflection and approval to publish.

[Requirement traceability](traceability.md) · [Selected terminal output](verification.log) · [Project setup](../../README.md)

## Environment and clean installation

Windows x64 (build 26300), Git 2.52.0.windows.1, Node.js 24.12.0, npm 11.6.2, SQLite 3.50.4 through `node:sqlite`, TypeScript 5.9.3 and Vitest 4.1.12. The backend used Express 5.3.0, jsonwebtoken 9.0.3 and Supertest 7.3.2. The frontend used React 19.3.1, Vite 8.4.2, Tailwind CSS 4.3.5, React Testing Library 16.3.3 and jsdom 28.1.0. Node printed its experimental SQLite warning.

Two independent local clones were created with `git clone --no-local <repository> <empty-directory>`. Both started without installed packages, a database or a private environment file. The first was used for baseline diagnosis and coverage. The second checked the corrected revision from its committed lockfiles, without the coverage provider. Neither depended on the original working copy's modules or database.

From each project directory run the following commands. On Windows this verification invoked npm as `npm.cmd`.

```sh
npm ci
npm audit
npm test
npm test
npm run typecheck
npm run build
```

Both projects installed cleanly and passed npm audit. All 63 tracked backend and frontend files matched both verification copies after accounting for Windows text line endings. npm reported 0 known vulnerabilities for each dependency tree on this date. No forced upgrades were used. An audit only checks advisories available at the time.

## Standard automated tests

The runs were interleaved by project. Durations are Vitest's wall-clock figures, including setup.

| Suite | Start (IST) | Files | Passed | Failed | Skipped | Duration |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Backend 1 | 18:55:35 | 8 | 152 | 0 | 0 | 6.00 s |
| Frontend 1 | 18:55:44 | 6 | 34 | 0 | 0 | 23.65 s |
| Backend 2 | 18:56:11 | 8 | 152 | 0 | 0 | 5.54 s |
| Frontend 2 | 18:56:33 | 6 | 34 | 0 | 0 | 22.61 s |

Backend tests use Supertest, temporary database files, controlled clocks, subprocesses and independent worker connections. The standard four-worker setting was retained. Frontend component and integration tests render the React app in jsdom and replace fetch with controlled responses. Browser checks below are additional evidence and are excluded from Vitest totals.

| Check | Backend | Frontend |
| --- | --- | --- |
| Strict TypeScript | `tsc --noEmit` passed | `tsc --noEmit` passed |
| Production build | `tsc -p tsconfig.build.json` passed | `vite build` passed, 30 modules |
| Output | Compiled server under `backend/dist` | HTML 0.42 kB, CSS 15.38 kB, JS 241.19 kB |

The generated CSS contained the Tailwind utilities used for grid layout, spacing, full-width controls and visually hidden labels.

## V8 coverage

The matching provider was installed only in the disposable measurement clone. The final backend and frontend sources and tests were measured after their respective M7 changes. All 17 backend TypeScript files and all 16 frontend TS/TSX files were included. CSS, tests and generated assets are outside the TypeScript metrics. No production entry points or CLI files were excluded.

| Project | Statements | Branches | Functions | Lines | Coverage run |
| --- | ---: | ---: | ---: | ---: | --- |
| Backend | 89.52% (393/439) | 89.89% (267/297) | 93.82% (76/81) | 90.31% (345/382) | 152 passed, 5.45 s |
| Frontend | 98.13% (316/322) | 95.42% (271/284) | 98.93% (93/94) | 99.31% (291/293) | 34 passed, 26.32 s |

To repeat in a disposable checkout, run the provider installation after `npm ci` in **each** directory. Run the matching coverage command there.

```sh
npm install --no-save --ignore-scripts --no-fund @vitest/coverage-v8@4.1.12

# In backend
npm test -- --coverage --coverage.provider=v8 --coverage.include="src/**/*.ts" --coverage.reporter=text --coverage.reporter=json-summary

# In frontend
npm test -- --coverage --coverage.provider=v8 --coverage.include="src/**/*.{ts,tsx}" --coverage.reporter=text --coverage.reporter=json-summary
```

Vitest does not credit the separate server or provisioning processes in this measurement. Both entry points show zero in the coverage report even though startup and CLI behavior were exercised separately. The browser mounts `main.tsx` while the component tests render App directly. Other gaps include uncommon database errors, crypto errors and aborted frontend requests. Coverage measures execution and cannot prove correctness.

## Failures, fixes and TDD evidence

- At baseline `6f9a0e6`, the backend passed 150/150 in 6.63 s. The frontend passed 32/33 in 45.91 s. The combined-search test exceeded its 5 s timeout. Both search tests passed in isolation in 8.95 s total. In `731131e` the shared setup began pasting fixture credentials through user-event. No timeout or assertion was weakened.
- Initial backend coverage showed untested guards for a seat write that affects zero rows. In `cd9cefb`, two tests used temporary SQLite triggers to skip a deduction or restoration. Both passed against existing safeguards. They assert unchanged inventory, unchanged booking records and no open transaction. This was added regression coverage, not a fabricated RED cycle.
- The targeted command `npm test -- tests/admin.test.tsx -t daylight-saving` failed at 18:50:58 in 4.98 s. A nonexistent New York start at 02:30 on 10 March 2030 rolled forward to 03:30. The test observed five fetch calls instead of three because the app submitted and reloaded. RED `8124b39` captured this. GREEN `6854050` checks local calendar minutes before UTC conversion. All 34 frontend tests passed under coverage and on both clean runs.

Selected earlier sequences can be inspected with `git show <hash>` and `git log --reverse --oneline`.

| Behavior | Test first | Implementation | Later cleanup |
| --- | --- | --- | --- |
| Registration with salted hashes | `06450d3` | `add4eac` | `9091302` shared auth validation |
| Inventory-preserving event updates | `27fe6fc` | `bb73928` | `95c449c` shared event ID checks |
| Owner-only cancellation | `bfafe30` | `941e415` | `1748e68` shared ID and price helpers |
| Customer cancellation | `f62fa59` | `b4d7746` | `517e429` shared pending and refresh behavior |
| Admin edit | `2163780` | `614099b` | `d3e0ee6` separated ticket controls |

## Integrated browser smoke verification

A one-off automated Playwright session used installed headless Chrome 158.0.8127.109 and the actual development servers. The browser harness was external to the repository. It added no runtime dependency. The following steps also serve as a manual reproduction checklist.

1. In the clean clone, generate a private random signing secret in a new backend `.env` from the example. Run `npm run dev` in the backend. An unauthenticated GET at `http://127.0.0.1:3000/api/events` returned 401. SQLite initially contained zero users, bookings and events.
2. Run `npm run create-admin` in the backend, providing a new account through stdin. Run `npm run dev -- --strictPort` in the frontend. `http://localhost:5173` returned 200. All browser requests used Vite's real API proxy.
3. Sign in as admin. Open New event with the keyboard and check title focus. Create an event with three seats and ₹1,250.10 tickets. Verify local-to-UTC conversion. Edit the title and check three seats remain. Add two seats. Dismiss deletion and verify five seats.
4. Register and sign in as a customer. Verify management navigation is absent. Apply name, venue, category and both date and price bounds. Book two tickets, check three seats and verify the stored 250020 paise total. Open history, cancel and check five seats and persisted cancelled status.
5. Sign back in as admin. Deleting the referenced event returned 409. Create an unreferenced free event with zero seats, confirm deletion and verify 204. Refresh returned to login. Application web storage was empty.
6. Chrome observed no page exceptions. Layout checks passed at selected widths of 1366, 768 and 375 CSS pixels. Earlier M6 Chrome checks covered additional widths, duplicate codes, overflow, access revocation and deletion with confirmed bookings.

This smoke test verified development hosting. Production builds were compiled without testing a deployed reverse proxy, hosting environment, other browsers, physical devices or assistive technology.
