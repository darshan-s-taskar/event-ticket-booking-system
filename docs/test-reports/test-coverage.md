# Test Coverage Report

Vitest 4.1.12 measured this coverage with `@vitest/coverage-v8@4.1.12`
on **13 December 2026 (IST)**. The HTML includes drill-down pages with source
lines. The report footer credits Istanbul's HTML formatter. Measurements
come from V8.

| Metric | Backend | Frontend |
| --- | ---: | ---: |
| Statements | 89.52% (393/439) | 98.13% (316/322) |
| Branches | 89.89% (267/297) | 95.42% (271/284) |
| Functions | 93.82% (76/81) | 98.93% (93/94) |
| Lines | 90.31% (345/382) | 99.31% (291/293) |

[Backend HTML](backend/coverage/index.html) · [Frontend HTML](frontend/coverage/index.html)

All counts and percentages match M7. The backend includes all 17 files
matched by `src/**/*.ts`. The frontend includes all 16 files matched by
`src/**/*.{ts,tsx}`. See the [exact generation and preview commands](test-execution.md#reproduce-and-open-the-reports).

| Module | Statements | Branches | Functions | Lines |
| --- | ---: | ---: | ---: | ---: |
| Backend authentication | 97.29% | 94.73% | 100% | 100% |
| Backend bookings | 100% | 98.18% | 100% | 100% |
| Backend events | 97.17% | 95.48% | 100% | 98.69% |
| Backend middleware | 96.29% | 90% | 100% | 95.65% |
| Frontend admin management | 98.41% | 94.23% | 100% | 100% |
| Frontend event editor and search | 100% each | 100% each | 100% each | 100% each |

Backend startup and the admin command execute in subprocesses outside
Vitest's measured workers. Chrome exercises the frontend entry point,
while React component tests mount the app directly. These entry points
remain in the denominator. Other uncovered code includes rare SQLite and
cryptographic errors and branches for aborted frontend requests.
