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