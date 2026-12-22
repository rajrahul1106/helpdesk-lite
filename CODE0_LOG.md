# Code0 Usage Log

How I used the Code0 VS Code extension during development, what I verified
independently, and the outcome of each activity.

---

### 1. Reviewing server architecture and error handling

- **Phase:** 1 (Project setup)
- **Task:** Confirm the request flow, middleware order and error-handling coverage
  before building features on top of them.
- **How I used Code0:**
  - **Graph view:** confirmed the module dependency graph matched my design
    (`src → config`, `src → middleware → utils`, 4 nodes, 3 edges, no cycles).
  - **Chat (Code-Zero agent, Sonnet):** asked it to explain the flow from
    `server.js` to the error handler and find missed error cases. It read the
    source, then ran an inline script (I reviewed and approved the command: no file
    writes, no DB access, localhost only) that sent 8 kinds of bad requests to the
    app on temporary ports.
- **What Code0 found:**
  1. Middleware order is correct (cors → json → routes → notFound → errorHandler).
  2. Already handled: unknown route (404), bad JSON (400), body > 10kb (413),
     unsupported charset (415), bad URL encoding (400).
  3. Gaps: missing `res.headersSent` check; `Object.keys(err.keyValue)` crashes
     the handler if `keyValue` is absent; `req.body` is `undefined` in Express 5
     when no body is sent.
  4. Startup bug: Express 5 passes `listen` errors to the callback, so on a busy
     port the server printed "Server running" without actually listening.
- **What I verified independently:**
  - Reproduced the port bug by starting a second instance on port 8000. It falsely
    printed "Server running".
  - After the fix, the second instance printed `EADDRINUSE` and exited.
  - Re-ran my curl tests (200 / 404 / 400) to confirm nothing broke.
- **Accepted / deferred:**
  - Accepted and applied: listen-error callback, `headersSent` guard, `keyValue` fallback.
  - Deferred to Phase 2–3: `req.body || {}` in POST controllers (no POST routes yet).
  - Noted for deployment: set `NODE_ENV=production` so internal errors stay hidden.
- **Outcome:** Fixed one real startup bug and two error-handler edge cases.
  Commit: `fix: handle listen errors, guard headersSent and missing keyValue in error handler`
- **Screenshots:** `docs/screenshots/code0-01-graph-modules.png`,
  `code0-01-graph-files.png`, `code0-01-chat-gaps.png`, `code0-01-chat-startup.png`,
  `code0-01-bug-port.png`, `code0-01-fix-port.png`

---

### 2. Generating and reviewing authentication validation rules

- **Phase:** 2 (Authentication)
- **Task:** Write express-validator rules for `POST /api/auth/register` and
  `POST /api/auth/login` that match the User model and block NoSQL injection.
- **Problem found first:** Before adding rules, I tested the routes with curl.
  Sending `{"email": {"$ne": null}, "password": "secret123"}` to `/login` returned
  **200 and a valid token** for the first user in the database, without knowing any
  email. Root cause: the route trusted that `email` was a string, so MongoDB treated
  `$ne` as a query operator.
- **How I used Code0:** Chat (Code-Zero agent, Sonnet). Asked it to read
  `authRoutes.js` and `User.js` and write rules for both routes that reject non-string
  values, without editing files. It read the routes, model, middleware and controller
  before answering.
- **What Code0 produced:**
  - `isString()` before `trim()` on every field, with the reason: `trim()` would turn
    an object into the string `"[object Object]"` and hide the attack.
  - `.bail()` so each field returns one clear message.
  - The same email regex as the User model.
  - No trimming of passwords (spaces can be part of a password).
  - No length rule on the login password, so wrong passwords always get the
    same generic message.
  - It mentioned bcrypt's 72-byte limit but did not add a rule for it.
- **What I reviewed and changed:**
  - Added `.toLowerCase()` to both email chains, so login lookups do not depend on
    how Mongoose casts query values.
  - Added a 72-character maximum to the register password, because bcrypt ignores
    everything after 72 bytes.
  - Kept `matches(EMAIL_PATTERN)` instead of `isEmail()`, so the validator and the
    model agree on what a valid email is.
  - Confirmed there is no `normalizeEmail()` (it changes Gmail addresses), no
    `.escape()` (it would corrupt stored names), and no `role` rule (role is never
    accepted from the client).
- **What I verified independently (curl):**
  - NoSQL injection: **200 + token before → 400 "Email must be a string" after.**
  - Empty login body: 401 before → 400 naming both missing fields after.
  - Login with `"  Customer1@Example.COM "` → 200.
  - Register with `"  Second Customer "` / `Customer2@Example.com` → stored as
    `Second Customer` / `customer2@example.com`.
  - Password of 7 characters, 73 characters, or a number → 400 each.
  - Name containing only spaces → 400.
  - Regression: normal login still returns 200.
- **Outcome:** Closed a login bypass through NoSQL injection. All 18 auth checks pass.
  Commit: `feat: add register, login and /me with validation rules`
- **Screenshots:** `docs/screenshots/code0-02-rules-answer.png`,
  `code0-02-injection-fixed.png`

---

### 3. Debugging a test-only database connection failure

- **Phase:** 2 (Authentication, automated tests)
- **Problem:** `npm test` failed all 14 tests after 104 seconds. Every test stopped at
  `mongoose.connect()` in `tests/setup.js` with
  `MongooseServerSelectionError: Missing required sub-document 'driver' in the client
  metadata document`. The same code connected fine to Atlas and to the in-memory
  server outside Jest.
- **How I used Code0:** Chat (Code-Zero agent, Sonnet). I gave it the error and asked it
  to find the root cause and the smallest fix, with read-only commands only and no file
  edits. I reviewed each command before approving it. Its helper agent was blocked from
  running commands, and Code0 reported that openly instead of presenting the helper's
  work as done.
- **What Code0 found:**
  - Under Jest, the MongoDB driver's `await import('os')` is rejected
    (`ERR_VM_DYNAMIC_IMPORT_CALLBACK_MISSING_FLAG`), because Jest blocks dynamic
    imports unless Node runs with `--experimental-vm-modules`.
  - The driver swallows that error and sends an empty `client: {}` handshake, which
    MongoDB 8.3 rejects. Plain Node sends the full handshake, so Atlas and scripts work.
  - Versions: mongoose 9.13.6, mongodb driver 7.9.1, mongodb-memory-server 12.1.0,
    MongoDB binary 8.3.16.
  - Suggested fix: pass `runtimeAdapters: { os: require('os') }` to `mongoose.connect`
    in the test setup only.
- **What I verified independently:**
  - Connected to the same in-memory MongoDB 8.3.16 outside Jest: success. This confirms
    the problem is specific to Jest.
  - Read the driver source: `runtime_adapters.js` uses
    `options.runtimeAdapters?.os ?? (await import('os'))`, so passing `os` skips the
    blocked import; `mongo_client.js` uses `.then(undefined, squashError)` followed by
    `result ?? {}`, which explains why the real error was hidden.
- **Decision:**
  - Accepted the `runtimeAdapters` fix: one line, test code only, no effect on the app.
  - Rejected `NODE_OPTIONS=--experimental-vm-modules`: it enables an experimental Node
    feature for every test run, and Code0 had not tested it.
  - Added `serverSelectionTimeoutMS: 5000` myself, so a future connection failure in
    tests shows up in 5 seconds instead of 30.
  - Known risk: `runtimeAdapters` belongs to driver 7.x. If tests fail after a driver
    upgrade, this is the first place to check.
- **Outcome:** 14/14 tests pass in about 2.5 s (previously 0/14 in 104 s).
  I also checked that the tests catch real regressions: removing all validation from
  the login route makes the NoSQL injection test fail (200 instead of 400). Removing
  only `isString()` does not, because `trim()` turns the object into the string
  "[object Object]", which then fails the email pattern. The protection has more than
  one layer.
  Commit: `test: add Jest auth tests with in-memory MongoDB`
- **Screenshots:** `docs/screenshots/code0-03-debug-cause.png`,
  `code0-03-debug-fix.png`, `test-injection-guard-fails.png`

---

### 4. Building ticket assignment, status and priority logic

- **Phase:** 3 (Tickets)
- **Task:** Write the controller functions `assignTicket`, `updateStatus` and
  `updatePriority`, which hold most of the app's business rules.
- **How I used Code0:** Chat (Code-Zero agent, Sonnet). I gave it the full rule set
  (who may do what, one-step-forward status flow, ticket must be assigned before
  status changes, Closed is final, assignee must be an agent) and asked it to reuse
  the existing `findVisibleTicket`, `POPULATE`, `AppError` and `NEXT_STATUS`, showing
  code only without editing files. It read the controller, Ticket model and User
  model first.
- **What Code0 produced:**
  - All three functions load tickets through `findVisibleTicket` (role-scoped) and
    save with `.save()`, so the `pre('save')` hook sets `resolvedAt`.
  - The status rule is one comparison: `status !== NEXT_STATUS[ticket.status]`,
    which rejects skipping, going backwards, the same status, and any change to
    a Closed ticket.
  - Assignment looks up the target user and rejects anyone who is not an agent.
- **What Code0 caught beyond my spec:** `findVisibleTicket` also returns a customer's
  own tickets, so the controller alone would let customers change the status and
  priority of their own tickets. It recommended `authorize('admin', 'agent')` on
  those routes, plus validating `agentId` as an ObjectId.
- **What I reviewed:** Checked the code against a 10-point list: scoped lookup, no
  update queries that skip hooks, single transition rule, assignment check before
  status change, role check on the assignee, Closed checks, one body field per
  function, correct status codes, populated responses, and no features outside scope.
  All 10 passed. I accepted the code as written and applied both route
  recommendations.
- **What I verified independently (22 curl checks on one ticket's full lifecycle):**
  - Customer changing status of own ticket → **403** (the gap Code0 caught is closed).
  - Agent acting on an unassigned ticket, or one assigned to another agent → 404.
  - Admin changing status before assignment → 400.
  - Assigning to a customer, an invalid id or a non-existent user → 400.
  - Open → Resolved (skip), In Progress → Open (backwards), Closed → Open → 400.
  - Every forward step → 200; `resolvedAt` set on Resolved and kept on Closed.
  - Priority change and reassignment on a Closed ticket → 400.
  - The customer sees the final state: Closed, Urgent, assigned to Demo Agent.
  - Regression: all 14 auth tests still pass.
- **Outcome:** Ticket workflow complete with two permission layers: route role checks
  (403) and query-level visibility (404).
  Commit: `feat: add ticket assign, status and priority with transition rules`
- - **Screenshots:** `docs/screenshots/code0-04-permissions-verified.png`

---

### 5. Writing and verifying the dashboard aggregations

- **Phase:** 4 (Dashboard)
- **Task:** Build `GET /api/dashboard/stats` (admin only): ticket counts by status and
  priority, unassigned and open-urgent counts, average resolution time, and resolved
  tickets per agent.
- **How I used Code0:** Chat (Code-Zero agent, Sonnet). I gave it the exact response
  shape and the definition of each metric, and asked for simple separate queries run
  with `Promise.all`, zero-filled keys from the model's constants, and no user fields
  other than `_id` and `name`. Code only, no file edits.
- **What Code0 produced:**
  - A `countBy()` helper that starts every status and priority at 0, then fills in
    `$group` results, so all keys are always present.
  - Average resolution time with `$avg` of `$subtract: [resolvedAt, createdAt]`,
    converted from milliseconds to hours, rounded once at the end; `null` when
    nothing is resolved.
  - Resolved-per-agent with `$group` and a `$lookup` that projects **only `name`
    inside the lookup's own pipeline**. Aggregation bypasses the model's
    `select: false` and `toJSON` rules, so this projection is what keeps password
    hashes out of the response.
  - `User.collection.name` instead of a hardcoded collection name, and a tie-break
    sort by name for predictable order.
- **What I reviewed:** Checked it against a 10-point list (zero-fill, unit conversion,
  null handling, `$lookup` projection, collection name, resolved filter, rounding
  order, parallel queries, no user input in pipelines, response shape). All 10
  passed, and I accepted the code without changes.
- **What I verified independently:**
  - **Hand calculation first:** before running the endpoint, I listed the 3 tickets in
    the database and worked out every expected value by hand (total 3; Open 2, Closed 1;
    Medium/High/Urgent 1 each; unassigned 1; open urgent 0, because the only Urgent
    ticket is Closed; average 4.3 h; Demo Agent 1 resolved).
  - **API output matched the hand calculation** on all 7 metrics, including zero-filled
    keys.
  - **Plain-JavaScript cross-check:** a separate script recomputed every metric with
    ordinary `filter`/`reduce` loops (no aggregation) and compared it with the API using
    `assert.deepStrictEqual`: **7/7 MATCH**.
  - The response contains no `password` field; agent and customer get 403; no token
    gets 401.
  - Regression: all 32 existing tests still pass.
- - **Limitation noted and closed:** the real data has only one resolved ticket, which
  cannot tell a correct average from an incorrect one. The automated dashboard test
  inserts a fixture with resolve times of 1.5 h, 2 h and 9 h (true average 4.2,
  sum 12.5, median 2). I confirmed it catches a real mistake: temporarily changing
  `$avg` to `$sum` made the test fail with 12.5 instead of 4.2.
- **Outcome:** Dashboard endpoint complete and verified by three independent methods.
  Commit: `feat: add admin dashboard stats with aggregation`
- **Screenshots:** `docs/screenshots/code0-05-dashboard-answer.png`,
  `code0-05-crosscheck.png`