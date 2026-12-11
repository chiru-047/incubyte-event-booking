# Event Booking

A full-stack event ticket booking system. Visitors register and log in, search upcoming events, book tickets, and cancel bookings. Admins manage events and open more seats. The backend is built test-first (TDD) with a layered architecture, and booking is safe under concurrent requests: seats can never be oversold.

## Contents

- [Tech stack](#tech-stack)
- [Features](#features)
- [Getting started](#getting-started)
- [Project structure](#project-structure)
- [API overview](#api-overview)
- [How seat locking works](#how-seat-locking-works)
- [How TDD was followed](#how-tdd-was-followed)
- [Test report](#test-report)
- [Screenshots](#screenshots)
- [My AI usage](#my-ai-usage)
- [Known limitations](#known-limitations)

## Tech stack

| Area | Technology |
|---|---|
| Backend | Node.js, TypeScript, Express 5 |
| Database | SQLite through Prisma 6 (no database server to install) |
| Validation and auth | zod, bcryptjs, JSON Web Tokens |
| Backend tests | Jest, ts-jest, Supertest (against a real SQLite test database) |
| Frontend | React 19, TypeScript, Vite, Tailwind CSS v4, React Router |
| Frontend tests | Vitest, React Testing Library, user-event |
| CI | GitHub Actions: typecheck, lint, test and build for both apps |

## Features

- **Accounts:** register and log in (JWT). Roles are `USER` and `ADMIN`.
- **Events dashboard:** upcoming events only, with search by name, venue, category, date range and price range (filters combine). Prices are stored and sent as whole cents.
- **Booking:** choose a number of tickets in a dialog. The Book button is disabled when an event is sold out or has started. The price is saved on the booking, so later price changes never alter it.
- **My bookings:** your bookings, newest first. Cancel is offered only while a booking is confirmed and the event has not started. Cancelling returns the seats.
- **Admin:** create, edit and delete events, and add seats. An event with confirmed bookings cannot be deleted.
- **Quality of life:** form validation, loading, empty and error states, an expired-session notice, and a responsive layout.

## Getting started

**You need:** Node.js 20 or newer (CI uses 22) and npm. No database server is required.

### 1. Backend (http://localhost:4000)

```bash
cd backend
npm install
npx prisma generate            # npm 11 skips install scripts, so generate the client explicitly
cp .env.example .env           # Windows cmd: copy .env.example .env
npx prisma migrate dev         # creates prisma/dev.db and applies the migration
npm run db:seed                # demo accounts and sample events (safe to run again)
npm run dev                    # starts the API with auto-reload
```

Check it is up: <http://localhost:4000/health> returns `{"status":"ok"}`.

### 2. Frontend (http://localhost:5173)

Open a second terminal:

```bash
cd frontend
npm install
cp .env.example .env           # Windows cmd: copy .env.example .env
npm run dev
```

Open <http://localhost:5173> and sign in with a demo account.

### Demo credentials

Created by `npm run db:seed`:

| Role | Email | Password |
|---|---|---|
| Admin | `admin@example.com` | `Admin123!` |
| User | `user@example.com` | `User1234!` |

The seed also creates six upcoming events across all four categories (one has only 5 seats, handy for trying the sold-out case), one past event that listings hide, and one booking for the demo user. Event dates are counted from the day you seed.

To wipe the **development** database and start again, run `npm run db:reset` in `backend/`. It deletes all data in `prisma/dev.db`, so never point it at anything else.

### Configuration

Backend `.env` (see `backend/.env.example`):

| Variable | Default / example | Purpose |
|---|---|---|
| `PORT` | `4000` | API port |
| `DATABASE_URL` | `file:./dev.db` | SQLite file, relative to `backend/prisma/` |
| `JWT_SECRET` | `change-me` | Signing key. **Required**; change it outside local use |
| `JWT_EXPIRES_IN` | `1d` | Token lifetime |
| `CORS_ORIGINS` | `http://localhost:5173` | Comma-separated browser origins allowed to call the API |

Frontend `.env`: `VITE_API_URL` (default `http://localhost:4000`).

### Useful scripts

| Where | Command | What it does |
|---|---|---|
| `backend` | `npm test` | Runs the Jest suite (builds a fresh `prisma/test.db` itself) |
| `backend` | `npm run typecheck` / `npm run build` | Type check / compile to `dist/` |
| `backend` | `npm run db:seed` / `npm run db:reset` | Seed demo data / reset the dev database |
| `frontend` | `npm test` | Runs the Vitest suite |
| `frontend` | `npm run lint` / `npm run build` | Lint / type check and production build |

## Project structure

```
.
├── backend/
│   ├── prisma/                 schema.prisma, migrations, seed.ts
│   ├── src/
│   │   ├── routes/             URL → middleware → controller wiring
│   │   ├── controllers/        read the request, call a service, send the response (no logic)
│   │   ├── services/           business rules (seat checks, ownership, pricing, conflicts)
│   │   ├── repositories/       the only code that talks to Prisma
│   │   ├── middlewares/        authenticate, requireRole, validation, error handling
│   │   ├── validators/         zod schemas for bodies and query strings
│   │   └── errors/, config/, lib/, types/
│   └── tests/                  integration tests, helpers, test DB setup
├── frontend/
│   ├── src/
│   │   ├── api/                fetch client (ApiError) and one module per resource
│   │   ├── auth/               session storage, AuthProvider, validation
│   │   ├── components/         ui/ (Button, Modal, fields…), events/, bookings/, admin/
│   │   ├── pages/              Login, Register, Events, Bookings, Admin
│   │   ├── routes/             RequireAuth, RequireAdmin, GuestOnly
│   │   └── lib/                formatting and pure helpers
│   └── tests/                  component and flow tests, helpers
├── docs/screenshots/           screenshots for this README
└── .github/workflows/ci.yml    backend and frontend jobs
```

Data model (Prisma): `User` (role), `Event` (unique `eventCode`, category, seats, `ticketPriceCents`) and `Booking` (quantity, `unitPriceCents` and `totalPriceCents` saved at booking time, status `CONFIRMED` or `CANCELLED`).

## API overview

Base URL `http://localhost:4000`. Send `Authorization: Bearer <token>` on everything except `/health` and `/api/auth/*`. Errors are JSON: `{ "message": "...", "errors": [{ "path", "message" }] }` (`errors` appears on validation failures).

| Method and path | Access | Purpose and notable responses |
|---|---|---|
| `GET /health` | public | Liveness check |
| `POST /api/auth/register` | public | `{ name, email, password }` → 201 `{ user }`; 409 duplicate email |
| `POST /api/auth/login` | public | `{ email, password }` → 200 `{ token, user }`; 401 for a wrong password or unknown email (same response for both) |
| `GET /api/events` | user | Upcoming events, soonest first |
| `GET /api/events/search` | user | Same, filtered by `title`, `venue`, `category`, `from`, `to`, `minPriceCents`, `maxPriceCents`. All filters must match. 400 for invalid values |
| `POST /api/events` | admin | Create an event → 201; 409 duplicate `eventCode`; 400 invalid body |
| `PUT /api/events/:id` | admin | Partial update (not `totalSeats`) → 200; 404; 409 duplicate `eventCode` |
| `DELETE /api/events/:id` | admin | 204; 404; **409 if it has confirmed bookings** |
| `POST /api/events/:id/add-seats` | admin | `{ seats }` → adds to total and available seats; 400 unless a whole number ≥ 1 |
| `POST /api/events/:id/book` | user | `{ tickets }` → 201 `{ booking }`; 400 if not a whole number ≥ 1; 409 if too few seats left or the event has started; 404 |
| `GET /api/bookings/me` | user | Your bookings, newest first, with an event summary |
| `POST /api/bookings/:id/cancel` | owner | 200; 403 if not yours (admins too); 409 if already cancelled or the event has started; 404 |

Status code convention: `400` malformed input, `401` not logged in, `403` not allowed, `404` not found, `409` the request conflicts with current state.

## How seat locking works

The risk: two people book the last seat at the same moment. A "read the seats, check, then write" approach lets both succeed. Here the check and the change are **one conditional database update**, run inside a Prisma transaction (`backend/src/repositories/booking.repository.ts`):

1. `UPDATE Event SET availableSeats = availableSeats - n WHERE id = ? AND availableSeats >= n AND startsAt > now`. The database applies the condition and the change as one step.
2. If no row changed, the seats were gone, so the request gets a 409 and nothing is created.
3. Otherwise, in the same transaction, the current ticket price is read and the booking is created with `unitPriceCents` and `totalPriceCents` saved on it. If anything fails, the whole transaction rolls back.

The service also checks seats and start time first, purely to return clear messages (404 / 409). It is the atomic update that guarantees correctness.

The same idea is used elsewhere:

- **Cancel:** `UPDATE Booking SET status = 'CANCELLED' WHERE id = ? AND status = 'CONFIRMED'` and the seat refund happen in one transaction, so two simultaneous cancels cannot return the seats twice.
- **Delete event:** one `DELETE … WHERE NOT EXISTS (confirmed booking)` statement, so a booking made at the same instant cannot be deleted along with the event.

The Prisma client uses **one SQLite connection** (`connection_limit=1`, added automatically to `file:` URLs in `backend/src/lib/prisma.ts`). SQLite allows a single writer anyway, and with several pooled connections, concurrent write transactions waited on SQLite's lock inside Prisma's query engine. On a machine with few CPUs those waiters could use up the engine's threads and stall the transaction holding the lock, so most simultaneous bookings failed with a 500. Queuing requests in the pool avoids that.

A test fires 10 simultaneous requests for 5 seats and expects exactly 5 bookings, 5 conflicts and 0 seats left. The test suite runs the query engine with 2 threads (`backend/tests/setup/globalSetup.ts`), so this behaves the same on a laptop as on a small CI runner. I also checked that this test is meaningful: with the seat condition temporarily removed, all 10 requests succeeded and the test failed.

## How TDD was followed

Every feature went through the same loop, and the git history shows it:

1. **Red:** write the tests, run them, and confirm they fail for the right reason. Commit as `test: …`.
2. **Green:** write the simplest code that passes. Commit as `feat: …` (or `fix:`).
3. **Refactor:** tidy with the tests green. Commit as `refactor: …`.

```bash
git log --oneline      # look for test: → feat: pairs
```

Details that make the history trustworthy:

- Tests were run before each red commit, and failures were checked. For example, two "404 for an unknown event" tests initially passed only because the whole route was missing, so I tightened them to check for "event not found" before committing.
- When a bug appeared outside the tests (search treated `%` and `_` as wildcards), it got its own failing test commit before the fix commit.
- Backend tests are integration tests: real Express app, real SQLite test database rebuilt from the migrations, driven through Supertest. Frontend tests stub only `fetch`, so the real API client, login state and router run in every test.
- A few tests already pass in a red commit (for example "401 without a token" on a new route, which the router already enforces). They are kept as guards so that behaviour cannot be lost later.
- The frontend's first red commits fail with "module not found" because there was nothing to import yet. After that, they fail on assertions.

Architecture rules held throughout: controllers only translate HTTP to a service call and back; services hold business rules; repositories are the only place that uses Prisma; zod validates input at the edge.

## Test report

Run on 2026-12-12. Everything passes.

### Backend (Jest + Supertest)

```text
$ cd backend && npm test

Test Suites: 6 passed, 6 total
Tests:       81 passed, 81 total
Snapshots:   0 total
Time:        3.8 s
Ran all test suites.
```

| Suite | Tests | Covers |
|---|---|---|
| `tests/integration/health.test.ts` | 2 | Health endpoint |
| `tests/integration/auth.test.ts` | 6 | Register (hashed password, duplicate email), login (JWT, 401 for wrong password and unknown email) |
| `tests/integration/events.test.ts` | 21 | Admin-only create, update and delete; 401 and 403; duplicate event codes; upcoming-only listing; delete blocked by confirmed bookings |
| `tests/integration/events-search.test.ts` | 17 | Every filter and their combinations, past events excluded, `%` and `_` as plain text, 400 for bad input |
| `tests/integration/bookings.test.ts` | 32 | Booking rules and price snapshot, 10 simultaneous requests for 5 seats, add-seats, my bookings, cancelling |
| `tests/integration/cors.test.ts` | 3 | Allowed and blocked origins, preflight |

Also clean: `npm run typecheck` and `npm run build`.

### Frontend (Vitest + React Testing Library)

```text
$ cd frontend && npm test

 RUN  v5.1.2 frontend

 Test Files  7 passed (7)
      Tests  70 passed (70)
   Start at  23:29:50
   Duration  8.32s (tests 49%, environment 31%, import 9%, setup 9%, transform 2%)
```

| Suite | Tests | Covers |
|---|---|---|
| `tests/api/client.test.ts` | 6 | JSON requests, Bearer token, 204, `ApiError` with field errors, network failure |
| `tests/App.test.tsx` | 4 | Route protection, session restore, corrupted storage, logout |
| `tests/pages/LoginPage.test.tsx` | 8 | Validation, login, server and network errors, loading state, redirect |
| `tests/pages/RegisterPage.test.tsx` | 5 | Validation, register then auto-login, duplicate email, server field errors |
| `tests/pages/EventsPage.test.tsx` | 21 | Listing states, expired session, every filter, **disabled Book button (sold out, started)**, **booking dialog flow** |
| `tests/pages/BookingsPage.test.tsx` | 9 | Listing, **Cancel only when allowed**, **cancel flow**, errors |
| `tests/pages/AdminPage.test.tsx` | 17 | Admin-only access, create, edit, add seats, delete |

Also clean: `npm run lint` (no warnings) and `npm run build` (type check and production bundle).

### CI

`.github/workflows/ci.yml` runs the same commands on every push and pull request: backend (generate Prisma client, typecheck, test, build) and frontend (lint, test, build). Both jobs pass on GitHub Actions for the latest commit. The `test: add failing tests …` commits fail by design, so a pipeline run on one of those exact commits is red until the matching `feat:` commit lands.

## Screenshots

Add the images to [`docs/screenshots/`](docs/screenshots/) using these names and they will show up here.

| Screen | File |
|---|---|
| Login | `docs/screenshots/login.png` |
| Register | `docs/screenshots/register.png` |
| Events dashboard with filters | `docs/screenshots/events-dashboard.png` |
| Booking dialog | `docs/screenshots/booking-dialog.png` |
| Sold-out and started events (disabled Book button) | `docs/screenshots/events-disabled-book.png` |
| My bookings | `docs/screenshots/my-bookings.png` |
| Admin: manage events | `docs/screenshots/admin-events.png` |
| Admin: event form | `docs/screenshots/admin-event-form.png` |
| Mobile layout | `docs/screenshots/mobile.png` |

![Login](docs/screenshots/login.png)
![Events dashboard](docs/screenshots/events-dashboard.png)
![Booking dialog](docs/screenshots/booking-dialog.png)
![My bookings](docs/screenshots/my-bookings.png)
![Admin](docs/screenshots/admin-events.png)

## My AI usage

I built this project with AI assistance, and I want to be clear about how.

**Tool**

I used **Claude Code** (in the terminal, inside this repository) for the whole build: planning the structure, writing tests, writing code, running the test suites, and making the commits. Every commit it made carries `Co-authored-by: Claude <noreply@anthropic.com>`, so the history shows exactly where it helped. The full conversation is exported in [`prompts/claude-code-session.txt`](prompts/claude-code-session.txt).

**How I used it to keep TDD strict**

I set the rules at the start and kept them for the whole project: write failing tests first and commit them, then write the code that makes them pass, and commit again. For each feature I described the behaviour and business rules (for example "tickets must be a whole number from 1 up to the seats left, and nothing changes if the request is invalid"). Claude Code turned that into tests, ran them to prove they fail, and I had it commit that state before any implementation existed. Only then did it write the code. I kept going through that loop for auth, events, search, bookings, CORS, and every frontend page, which is why the log reads as `test:` then `feat:` pairs.

**How I used it to keep the architecture clean**

I asked for controllers to stay thin and for logic to live in a service layer with a repository layer under it. Claude Code applied that consistently, and used refactor passes (with the tests as a safety net) to remove duplication, such as shared request types, a shared `Modal` and `ConfirmDialog`, and moving helper functions out of component files.

**Decisions I made myself**

What to build and how it should behave: the stack, the layering, strict TDD, the exact API routes, the business rules, adding event categories to the schema, whole-cent prices instead of floats, saving the price on each booking, refusing to delete events that have confirmed bookings, and which things to skip for now (I deliberately postponed dedicated tests for some auth edge cases to keep pace).

**Where checking mattered**

AI-written code and tests look convincing even when they are subtly wrong, so I treated its output as something to verify:

- Two tests passed before the code existed (a missing route returns 404, which matched what they expected). They were tightened before committing so they could really fail.
- A manual check found that Prisma does not escape `%` and `_` in SQLite text searches, so searching for `%` matched every event. No test had caught it, so it got its own failing test and fix.
- The concurrency test was mutation-checked by removing the seat condition and confirming the test then failed.
- The CORS tests revealed that browser preflight requests were being rejected with 401 before CORS ran, which would have broken the frontend.
- GitHub Actions caught a real bug that never appeared on my 24-core machine: under 10 simultaneous bookings only one succeeded on the 2-CPU runner. The CI logs were not visible to the AI, so the failing test was changed to report the server's errors, the problem was reproduced locally by limiting the database engine's threads, and only then fixed.
- Dependency choices were checked against what was actually published (for example Prisma 6 was pinned because the newest tag was a release candidate).
- Destructive database commands stay with me: Prisma's safety check refused to let the AI run a database reset, so `npm run db:reset` is something I run myself.

**Reflection**

The biggest gain was speed on the repetitive parts: scaffolding, test setup, form and dialog boilerplate, and wiring layers together, which left more of my time for deciding behaviour. It also held the process steady. Writing the failing test and committing it before the code is easy to drop when you are in a hurry, and having a collaborator that did it every time kept the history honest. The tests became the specification, so when I asked for changes I could see immediately what broke.

The cost is that you have to stay the reviewer. The mistakes above were plausible, not obvious, and found only because I kept asking "does this test really fail, and can I break it on purpose?". If I did this again I would add the skipped auth edge-case tests earlier, and look at every screen in a browser as I went, not only through tests. My takeaway is that AI works best as a fast, disciplined pair programmer when a human sets the rules, owns the decisions, and checks the results.

## Known limitations

- Auth input validation (400 responses), malformed JSON and the unknown-route 404 have no dedicated tests yet.
- The admin page lists upcoming events only; there is no endpoint to list past events.
- Events that have started keep their confirmed bookings; there is no "completed" status.
- The JWT is kept in `localStorage` (simple, but exposed to XSS), and tokens cannot be revoked before they expire.
- Prices are shown in INR; the currency is two constants in `frontend/src/lib/format.ts`.
- There is no payment step, email, or rate limiting.
- SQLite is used for easy local setup. The seat-locking design relies on a single conditional update, which also works on PostgreSQL or MySQL, but it has only been tested on SQLite.
