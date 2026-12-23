# HelpDesk Lite

HelpDesk Lite is a small support ticket system built with the MERN stack (MongoDB, Express, React, Node.js). Customers raise tickets, an admin assigns them to agents, agents move them through a fixed status flow, and the admin tracks the workload on a dashboard.

Built for the Frigga Cloud Software Developer Intern take-home assessment.

---

## Features

**Customers**
- Register and log in
- Raise a ticket with a title, description, category and priority
- See only their own tickets, filter by status and priority
- Comment on their open tickets

**Agents**
- See only the tickets assigned to them
- Move a ticket one step forward: Open → In Progress → Resolved → Closed
- Change a ticket's priority
- Comment on their tickets

**Admin**
- See all tickets
- Assign or reassign tickets to agents
- Change status and priority on any ticket
- Dashboard: totals, counts by status and priority, unassigned tickets, open urgent tickets, average resolution time, and tickets resolved per agent
- Create agent accounts and view the agent list

**Rules enforced by the server**
- A ticket must be assigned before its status can change
- Status can only move one step forward; Closed is final
- Closed tickets cannot be reassigned, re-prioritised or commented on
- Tickets can only be assigned to users with the agent role
- Users who open a ticket they are not allowed to see get "Ticket not found" (404), so the API does not reveal that the ticket exists

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 19, React Router 7, Axios, Vite 8, plain CSS |
| Backend | Node.js, Express 5, express-validator 7 |
| Database | MongoDB (Atlas or local) with Mongoose 9 |
| Auth | JSON Web Tokens (jsonwebtoken, HS256, 1-day expiry), bcryptjs |
| Testing | Jest 30, Supertest, mongodb-memory-server (in-memory MongoDB) |
| Code quality | ESLint 10 with React Hooks rules |

Developed and tested with Node.js 24.10.0 and npm 11.6.0.

---

## Architecture

### Request flow

```
React (Vite, :5173)
  │  Axios adds "Authorization: Bearer <token>"; a 401 on an authenticated request logs the user out
  ▼
Express API (:8000)
  cors (only CLIENT_URL) → express.json (10 kb limit) → route
    → protect     verify JWT, load the user from the database
    → authorize   check the role, otherwise 403
    → validators  express-validator rules, otherwise 400 with per-field errors
    → controller  business rules, role-scoped queries
  ▼
Mongoose → MongoDB
  Errors at any step go to one error handler that returns { success: false, message, errors? }
```

### Two permission layers

1. **Route level:** `authorize(...roles)` blocks the wrong role with **403** (for example, a customer trying to change a ticket's status).
2. **Query level:** every ticket lookup goes through `findVisibleTicket`, which adds a role filter to the query. Admin sees everything, an agent sees tickets assigned to them, and a customer sees tickets they created. Anything outside that scope returns **404**.

### Data model

| Collection | Main fields |
|---|---|
| User | name, email (unique, lowercase), password (bcrypt hash, never returned), role: customer / agent / admin |
| Ticket | title, description, category, priority, status, createdBy, assignedTo, resolvedAt (set automatically when status becomes Resolved) |
| Comment | ticket, author, text, createdAt |

### Project structure

```
helpdesk-lite/
├── server/
│   ├── src/
│   │   ├── server.js            start-up: env check, DB connect, listen
│   │   ├── app.js               Express app, middleware order, routes
│   │   ├── config/db.js
│   │   ├── models/              User, Ticket, Comment
│   │   ├── routes/              auth, users, tickets, dashboard
│   │   ├── controllers/         request handlers and business rules
│   │   ├── validators/          express-validator rule sets
│   │   ├── middleware/          auth (protect, authorize), validate, errorHandler
│   │   └── utils/AppError.js
│   ├── scripts/seed.js          creates the admin and demo users
│   └── tests/                   Jest + Supertest suites
├── client/
│   └── src/
│       ├── api/client.js        Axios instance, token storage, 401 handling, error parsing
│       ├── context/             AuthContext and AuthProvider (session restore)
│       ├── components/          Navbar, route guards, badges, comments, ticket actions
│       ├── pages/               login, register, tickets, ticket detail, new ticket, dashboard, agents
│       └── utils/format.js      date formatting
├── docs/screenshots/
└── CODE0_LOG.md                 detailed log of the Code0 activities
```

### API reference

All routes are under `/api`. Protected routes need `Authorization: Bearer <token>`.

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/health` | Public | API and database status |
| POST | `/auth/register` | Public | Create a customer account |
| POST | `/auth/login` | Public | Log in, returns a token |
| GET | `/auth/me` | Logged in | Current user |
| GET | `/tickets` | Logged in | List visible tickets (`?status=` and `?priority=` filters) |
| POST | `/tickets` | Customer | Create a ticket |
| GET | `/tickets/:id` | Logged in | Ticket details (404 if not visible) |
| PATCH | `/tickets/:id/assign` | Admin | Assign to an agent |
| PATCH | `/tickets/:id/status` | Admin, agent | Move to the next status |
| PATCH | `/tickets/:id/priority` | Admin, agent | Change priority |
| GET | `/tickets/:id/comments` | Logged in | List comments (oldest first) |
| POST | `/tickets/:id/comments` | Logged in | Add a comment |
| GET | `/users/agents` | Admin | List agents |
| POST | `/users/agents` | Admin | Create an agent |
| GET | `/dashboard/stats` | Admin | Dashboard numbers |

---

## Setup and Installation

### Prerequisites

- Node.js and npm (tested with Node.js 24.10.0 and npm 11.6.0)
- A MongoDB database: a free MongoDB Atlas cluster, or MongoDB running locally
- Git

### 1. Clone the repository

```bash
git clone https://github.com/rajrahul1106/helpdesk-lite.git
cd helpdesk-lite
```

### 2. Set up the server

```bash
cd server
npm install
cp .env.example .env
```

Edit `server/.env`:

| Variable | What to set |
|---|---|
| `MONGO_URI` | Your connection string, including the database name. Atlas example: `mongodb+srv://<user>:<password>@<cluster>.mongodb.net/helpdesk-lite`. Local example: `mongodb://127.0.0.1:27017/helpdesk-lite` |
| `JWT_SECRET` | A long random value. Generate one with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | The admin account the seed script creates (password: at least 8 characters) |
| `PORT`, `CLIENT_URL`, `JWT_EXPIRES_IN`, `NODE_ENV` | The defaults work for local development |

If you use Atlas, add your current IP address under **Network Access**. If the server starts but never prints "Server running", this is the most common cause.

Create the demo accounts:

```bash
npm run seed
```

The seed script is safe to run more than once. It creates users only, not tickets.

### 3. Set up the client

```bash
cd ../client
npm install
cp .env.example .env
```

`client/.env` contains `VITE_API_URL=http://localhost:8000/api`, which points the frontend at the local API.

---

## How to Run

Use two terminals.

**Terminal 1: API**
```bash
cd server
npm run dev
```
The API runs at http://localhost:8000. Check http://localhost:8000/api/health.

**Terminal 2: frontend**
```bash
cd client
npm run dev
```
Open http://localhost:5173.

### Demo accounts

| Role | Email | Password |
|---|---|---|
| Admin | the `ADMIN_EMAIL` from `server/.env` (default `admin@example.com`) | the `ADMIN_PASSWORD` you set |
| Agent | `agent@example.com` | `Agent@2026` |
| Customer | `customer@example.com` | `Customer@2026` |

A fresh database has no tickets. To try the full flow: log in as the customer and raise a ticket, log in as the admin and assign it to Demo Agent, then log in as the agent and move it through the statuses.

### Tests, lint and build

```bash
cd server
npm test          # 42 tests in 4 suites, uses an in-memory MongoDB (no Atlas needed)

cd ../client
npm run lint
npm run build
```

---

## Testing

**Automated (server):** 42 Jest + Supertest tests run against an in-memory MongoDB.

| Suite | Tests | Covers |
|---|---|---|
| `auth.test.js` | 14 | Register (role in the body ignored, bcrypt hash, email trimmed and lowercased, duplicate email 409, per-field errors); login (same 401 message for a wrong password and an unknown email, NoSQL injection blocked); `/me` (missing, wrong-secret and expired tokens) |
| `tickets.test.js` | 18 | Create (client-sent status and owner ignored, customers only, field errors); role-scoped lists and filters; 404 for tickets outside a user's scope and 400 for invalid ids; assignment rules; one-step status flow with `resolvedAt`; Closed is final; priority changes |
| `comments.test.js` | 6 | Who can comment and thread order; author fields limited to id, name and role; 404 for users who cannot see the ticket; text validation; closed tickets are read-only; token required |
| `dashboard.test.js` | 4 | Every metric against a fixture with known resolve times, empty database, no password in the response, admin-only access |

To check that the tests catch real bugs, I broke the code on purpose: removing the login validation makes the injection test fail, and changing `$avg` to `$sum` in the dashboard makes the average test fail (12.5 instead of 4.2).

**Manual (frontend):** each step was tested in the browser with every role: login and session restore, an expired or invalid token mid-session, the backend going down, empty and error states, per-field validation messages, role-based redirects, the full ticket lifecycle, and dashboard numbers checked against a hand count.

---

## Screenshots

**Login**

![Login page](docs/screenshots/app-01-login.png)

**Customer ticket list with status and priority filters**

![Customer ticket list](docs/screenshots/app-02-customer-tickets.png)

**New ticket form with server validation messages**

![New ticket validation](docs/screenshots/app-03-new-ticket-validation.png)

**Ticket details and comments**

![Ticket details with comments](docs/screenshots/app-04-ticket-detail-comments.png)

**Agent actions: next status and priority**

![Agent actions](docs/screenshots/app-05-agent-actions.png)

**Admin assigning a ticket to an agent**

![Admin assign](docs/screenshots/app-06-admin-assign.png)

**Admin dashboard**

![Dashboard](docs/screenshots/app-07-dashboard.png)

**Agent management**

![Agents page](docs/screenshots/app-08-agents.png)

---

## AI Development Experience with Code0

I used the Code0 VS Code extension (the Code-Zero agent chat with the Sonnet model, and the Graph view) for five development activities across the project. I followed three rules in every session:

1. **Code0 read code and proposed code; I made every file edit myself.** I declined its file-edit requests and asked it to show code only.
2. **I reviewed every terminal command before approving it**, and allowed only read-only or localhost commands.
3. **I did not accept an answer until I had verified it myself**, with curl, an automated test, a hand calculation, or the library source code.

**What worked well:** Code0 read the relevant files before answering, so its code reused my existing helpers (`findVisibleTicket`, `AppError`, `NEXT_STATUS`) instead of inventing new ones. It caught a permission gap I had not specified, and it traced a Jest-only database failure to its root cause inside the MongoDB driver.

**Where it needed checking:** it mentioned bcrypt's 72-byte password limit without adding a rule, so I added one. It offered an experimental Node flag as an alternative fix that it had not tested, which I rejected. When its helper agent was blocked from running commands, it said so openly instead of presenting unverified results. Twice I accepted its code unchanged, but only after checking it against a written checklist.

Outside these five activities, I also used Claude (Anthropic) as a step-by-step planning and review assistant. I tested every part of the implementation and can explain each component.

The full log, with screenshots for each activity, is in [CODE0_LOG.md](CODE0_LOG.md).

### Code0 tasks

**1. Reviewing the server architecture and error handling** (Phase 1)
- **How Code0 helped:** confirmed the module graph and middleware order, then sent 8 kinds of bad requests to the app on temporary ports to find unhandled cases.
- **Found:** a start-up bug (on a busy port the server printed "Server running" without listening), a missing `res.headersSent` guard, and a crash when a duplicate-key error has no `keyValue`.
- **Verified:** reproduced the port bug with a second instance; after the fix it printed `EADDRINUSE` and exited. Re-ran the curl checks.
- **Outcome:** one real start-up bug and two error-handler edge cases fixed.

**2. Writing the authentication validation rules** (Phase 2)
- **Problem found first:** sending `{"email": {"$ne": null}}` to `/login` returned **200 and a valid token** without knowing any email (NoSQL injection).
- **How Code0 helped:** wrote express-validator rules with `isString()` before `trim()`, explaining that `trim()` would otherwise turn the object into a string and hide the attack.
- **My changes:** added `.toLowerCase()` to the email rules and a 72-character password maximum (bcrypt's limit), and kept the same email pattern as the model.
- **Verified:** the injection attempt went from 200 with a token to 400 "Email must be a string"; 18 auth checks pass.

**3. Debugging a test-only database connection failure** (Phase 2)
- **Problem:** all 14 tests failed after 104 seconds with "Missing required sub-document 'driver'", although the same code connected fine outside Jest.
- **How Code0 helped:** found that Jest blocks the MongoDB driver's dynamic `import('os')`, so the driver sends an empty handshake that MongoDB 8.3 rejects. It suggested passing `runtimeAdapters: { os }` in the test setup only.
- **Verified:** connected to the same in-memory MongoDB outside Jest, and read the driver source to confirm both the fallback and why the real error was hidden.
- **Outcome:** 14/14 tests pass in about 2.5 seconds instead of 0/14 in 104 seconds.

**4. Building ticket assignment, status and priority logic** (Phase 3)
- **How Code0 helped:** wrote the three controller functions using my helpers. The whole status rule is one comparison: `status !== NEXT_STATUS[ticket.status]`.
- **Caught beyond my spec:** customers could change the status and priority of their own tickets, because the visibility query allows customers to see them. It recommended `authorize('admin', 'agent')` on those routes.
- **Verified:** 22 curl checks over one ticket's full lifecycle, including the customer now getting 403.
- **Outcome:** a complete workflow with two permission layers (403 by role, 404 by visibility).

**5. Writing and verifying the dashboard aggregations** (Phase 4)
- **How Code0 helped:** wrote the aggregation queries, including a `$lookup` that projects only the agent's `name`. Aggregation skips the model's rules that hide passwords, so this projection is what keeps password hashes out of the response.
- **Verified three ways:** worked out every value by hand first; recomputed all metrics in plain JavaScript and compared them with `assert.deepStrictEqual` (7/7 match); added a test fixture with known resolve times (1.5 h, 2 h, 9 h) that fails if `$avg` is changed to `$sum`.
- **Outcome:** a dashboard endpoint verified by three independent methods.

---

## Security Notes

- Passwords are hashed with bcrypt and never returned by the API (`select: false`, a `toJSON` transform, and an explicit projection in aggregations).
- The JWT holds only the user id and is verified with `HS256` only. Every request reloads the user from the database, so a deleted user loses access immediately.
- The role is never read from the client: registration always creates a customer, and the agent form always creates an agent.
- Inputs are type-checked before use, which blocks NoSQL operator injection.
- Login returns the same message for a wrong email and a wrong password, so it does not reveal which emails are registered.
- CORS allows only `CLIENT_URL`, and request bodies are limited to 10 kb.

---

## Known Limitations

- **Token storage:** the JWT is kept in `localStorage`, which is simple but readable by any script on the page if an XSS bug existed. An httpOnly cookie would be the next step for production.
- **No password reset or email notifications.**
- **No pagination** on the ticket list; fine for a demo, not for thousands of tickets.
- **No rate limiting** on login.
- **No automated frontend tests:** the frontend was tested manually with every role (see Testing); the server has 42 automated tests.
- **Tickets and comments cannot be edited or deleted**, and admin accounts are created only by the seed script.
- **Production settings:** set `NODE_ENV=production` so internal error details are not sent to clients, and use a database user with only the permissions the app needs.
- `npm audit` reports moderate advisories in development dependencies only; `npm audit --omit=dev` reports none for the server.

---

## Author

Rahul Raj · [GitHub](https://github.com/rajrahul1106)
