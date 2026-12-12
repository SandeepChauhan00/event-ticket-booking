# Event Ticket Booking System

A full-stack event ticket booking application built test-first for the Incubyte
Software Craftsperson Apprenticeship kata.

**Backend:** Node.js + Express + SQLite (better-sqlite3, WAL mode)
**Frontend:** React + Tailwind CSS (Vite)
**Tests:** Jest + Supertest — 25 tests

## Quick start for reviewers

Prerequisite: Node.js 26.8.2 (see `.nvmrc`).

```bash
# Backend (terminal 1)
cd backend
cp .env.example .env        # set JWT_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD
npm install
npm run seed:admin          # creates the admin from your .env values
npm run seed:events         # optional demo events
npm start                   # API (npm run dev also works) on http://localhost:5000

# Frontend (terminal 2)
cd frontend
npm install
npm run dev                 # app on http://localhost:5173

# Tests
cd backend
npm test                    # 25 tests
npm run test:coverage       # coverage report
```

Sign in with the admin credentials you set in `backend/.env`, or register a
normal user account from the UI. The admin sees an extra **Admin** tab to
create, update, delete events and add seats.

## Screenshots

![Login](docs/screenshots/login.png)
![Events and search](docs/screenshots/events.jpg)
![My bookings](docs/screenshots/my-bookings.jpg)
![Admin panel](docs/screenshots/admin.jpg)
![Add event](docs/screenshots/admin-create.jpg)

## What it does

- Register / login with JWT (bcrypt password hashing, rate-limited auth routes)
- Admin-only event create, update, delete, add-seats (`seed:admin`, never public role escalation)
- Upcoming events list (soonest first) and search by name, venue, category,
  date range and price range — combined filters use AND
- Book tickets, view my bookings, cancel my booking
- Money is stored as integer paise (₹199.99 = 19999). Timestamps are UTC ISO strings.

## Business rules and where they are tested

| Rule | Implementation | Test |
| --- | --- | --- |
| Unique event code | DB `UNIQUE(code)` constraint, clean 409 on create and update | `auth.login-events.test.js`, `events.search-update.test.js` |
| Valid ticket count | Positive whole number only; invalid input changes nothing; accurate "Only N seats available" error | `bookings.test.js` |
| No booking past events | `start_time > now` inside the atomic booking update | `bookings.test.js` |
| Booking record | User, event, tickets, total price snapshot, timestamp, status stored at booking time | `bookings.test.js` (price snapshot survives admin price edit) |
| Cancellation | Owner only, before start only, seats returned exactly once via atomic `confirmed -> cancelled` transition | `bookings.test.js` |

### Concurrency: two users cannot book the last seat

Booking is one conditional update inside a transaction:

```sql
UPDATE events SET seats_available = seats_available - ?
WHERE id = ? AND seats_available >= ? AND start_time > ?
```

If no row changes, the booking is rejected. The booking insert runs in the
same transaction, so a failed insert rolls the seat decrement back.
A test fires 20 parallel booking requests at an event with 5 seats and asserts
exactly 5 succeed, 15 are rejected, and seats end at exactly 0.
Another test proves booking event A's last seat leaves event B untouched.

### Design decisions

- **SQLite + WAL + busy_timeout:** a real file database with zero setup for a
  3-day kata. WAL lets readers and one writer work concurrently; the
  conditional update + transaction is what actually protects the last seat.
- **Detail edits cannot change seats:** `PUT /api/events/:id` deliberately
  ignores `seats_available`, so a stale admin form cannot restore seats that
  users just booked. Only booking, cancellation and add-seats change the balance.
- **Delete rule:** an event with any booking history cannot be deleted (409),
  so My Bookings history never points at a missing event.
- **Admin creation:** `npm run seed:admin` from environment variables.
  Public registration rejects any `role` field. Seeding never promotes an
  existing regular user.
- **Layered backend:** routes -> controllers -> services -> repositories.
  Business rules live in services; SQL lives in repositories.

## API

| Method | Route | Access | Purpose |
| --- | --- | --- | --- |
| POST | `/api/auth/register` | public | Register |
| POST | `/api/auth/login` | public | Login, returns JWT |
| GET | `/api/events` | user | Upcoming events, soonest first |
| GET | `/api/events/search` | user | Search: `name`, `venue`, `category`, `from`, `to`, `min_price`, `max_price` (paise) |
| POST | `/api/events` | admin | Create event |
| PUT | `/api/events/:id` | admin | Update event details |
| DELETE | `/api/events/:id` | admin | Delete event (blocked by booking history) |
| POST | `/api/events/:id/add-seats` | admin | Add seats |
| POST | `/api/events/:id/book` | user | Book tickets `{ "tickets": 2 }` |
| GET | `/api/bookings/me` | user | My bookings |
| POST | `/api/bookings/:id/cancel` | owner | Cancel booking |

Errors use one format: `{ "success": false, "error": { "code": "...", "message": "..." } }`.
401 means not logged in; 403 means logged in without permission.

## Test report

```
Test Suites: 6 passed, 6 total
Tests:       25 passed, 25 total
Coverage:    91.87% statements, 80.11% branches, 97.10% functions, 98.29% lines
```

Run `npm run test:coverage` in `backend/` to reproduce. Tests were written
before the implementation for each slice; the Git history shows the
Red -> Green sequence per feature (for example the failing booking tests
commit followed by the atomic booking implementation commit).

## My AI Usage


- **Tools used:** Muse (planning, test design, implementation pairing, review of suggestions from other AI tools).
- **How I used them:** spec-first planning, writing failing tests before implementation,
  checking business-rule edge cases, and reviewing external AI suggestions against the brief.
  Suggestions I checked and rejected included WebSockets for real-time seats and JWT refresh
  tokens, because the brief does not require them and they added risk in three days.
- **Reflection:** Node.js was the first technology I learned, and I am comfortable building with it, so I chose it for this assessment. I directed the AI according to my own strategy and reviewed its output against the brief. I questioned suggestions from ChatGPT rather than accepting them directly, verified the security-sensitive parts myself, and pushed code from my own machine. I learned that AI is most useful when you already understand the syntax and have built similar systems before, because then you can judge whether its suggestions are correct. I also tested the final project myself.
- Full, unedited AI chat history is in [`prompts/`](prompts/).
  Commits that used AI carry a `Co-authored-by` trailer.
