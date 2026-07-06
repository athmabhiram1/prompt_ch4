# Plan.md — Smart Stadium AI Assistant (Backend Build)

Vertical: FIFA World Cup 2026 — Smart Stadiums & Tournament Operations
Scope of this plan: **backend only**. Frontend (React + Vite, not Next.js) is a separate later phase — do not scaffold it now.

---

## 0. Rules the agent must follow for the entire build

1. **Before writing any code that touches a library or API you haven't already fetched docs for in this session**, call the `ctx7` (Context7) MCP to pull the current documentation for that exact library/version. Do this for at minimum: Express, `@google/genai` (Gemini SDK), `express-rate-limit`, `helmet`, `cors`, `zod`, `dotenv`, `pino`, the test runner (Vitest or Jest — pick one and fetch its docs), and `supertest`/Playwright's API testing module. Never write Gemini function-calling code from memory — the SDK shape changes often; always confirm via ctx7 first.
2. **Read `context.md` at the start of every work session**, before touching any file. It is the single source of truth for what already exists, what was decided, and what's next.
3. **After finishing each numbered task below**, update `context.md` (status, decisions, assumptions, next step) and commit + push using the `github` MCP, one small commit per task, with a real descriptive message. Never batch multiple tasks into one commit.
4. **Single branch only** — everything goes to `main`. Never create feature branches.
5. Keep the repo under 10MB — no `node_modules` committed, no binary test fixtures, `.gitignore` set up in Task 1 before the first commit.
6. Use the `playwright` MCP for **API-level testing** (hitting your own running server's endpoints and asserting on responses) — not for browser UI testing, since there's no frontend yet.
7. Code quality bar: every exported function has a one-line JSDoc comment, no file over ~150 lines (split it if it grows past that), consistent naming (`camelCase` for functions/vars, `PascalCase` for classes), no commented-out code left behind, ESLint + Prettier clean before every commit.

---

## 1. Repo & tooling setup
- [ ] `github` MCP: create the public repo, clone it, confirm it's empty except README/LICENSE/.gitignore.
- [ ] `npm init -y`, add `type: module`.
- [ ] ctx7: fetch latest ESLint flat-config + Prettier setup docs. Add both, plus a `.editorconfig`.
- [ ] Create `.env.example` (no real keys) and add `.env` to `.gitignore`.
- [ ] Create folder skeleton:
  ```
  backend/
    src/
      routes/
      services/
        functions/
      middleware/
      data/
      utils/
    tests/
  ```
- [ ] Update `context.md` → commit "chore: repo scaffold + tooling" → push.

## 2. Core server skeleton
- [ ] ctx7: fetch current Express (5.x) + `pino`/`pino-http` docs.
- [ ] Build `src/server.js` (entry) and `src/app.js` (Express app factory — keep these separate so tests can import `app` without binding a port).
- [ ] Add `GET /api/health` returning `{status, uptime, version}`.
- [ ] Add centralized error-handling middleware (consistent JSON error shape: `{error: {code, message}}`).
- [ ] Update `context.md` → commit "feat: server skeleton + health check" → push.

## 3. Security middleware
- [ ] ctx7: fetch current `helmet`, `cors`, `express-rate-limit`, `zod` docs.
- [ ] Add `helmet()` with a sane CSP.
- [ ] Add `cors()` restricted to the (future) frontend origin via env var, not `*`.
- [ ] Add rate limiting on `/api/chat` (e.g. 20 req/min/IP) — return `429` with a clear error body.
- [ ] Add a `zod`-based request validation middleware factory (`validate(schema)`), used on every route.
- [ ] Add basic body-size limits and reject non-JSON content types on POST routes.
- [ ] Update `context.md` → commit "feat: security middleware (helmet, cors, rate limit, validation)" → push.

## 4. Gemini integration service
- [ ] ctx7: fetch the **current** `@google/genai` Node SDK docs — confirm the exact function-calling / tool-declaration syntax for the version available today, since this changes across SDK versions.
- [ ] Build `src/services/gemini.js`: a thin wrapper exposing `runAssistantTurn(userMessage, context)` that:
  - Sends the system prompt + tool declarations
  - Executes any function calls Gemini requests against `services/functions/*`
  - Returns the final composed text (and which functions were invoked, for logging/testing)
  - Has a timeout + retry-once-on-transient-error policy
- [ ] Keep the API key server-side only, read from `process.env.GEMINI_API_KEY`, never logged.
- [ ] Update `context.md` → commit "feat: gemini function-calling wrapper" → push.

## 5. Domain function modules (mock-first, one file each)
- [ ] `services/functions/navigation.js` — seat/gate/parking routing over a mock venue graph
- [ ] `services/functions/crowd.js` — reads a simulated crowd-density feed, returns density + suggested alternate gate
- [ ] `services/functions/transport.js` — shuttle/metro next-departure lookup from mock schedule
- [ ] `services/functions/accessibility.js` — wheelchair-accessible route + sensory-friendly zone lookup
- [ ] `services/functions/translate.js` — passes free text through Gemini for translation/answering in the requested language
- [ ] Matching mock data files in `src/data/`: `venues.json`, `gates.json`, `crowd_feed.json`, `shuttles.json`, `accessibility_pois.json`. Keep these realistic but small (<200KB total).
- [ ] Each function module exports a pure function + a JSON-schema-shaped tool declaration for Gemini.
- [ ] Update `context.md` → commit "feat: domain function modules + mock data" → push.

## 6. Routes
- [ ] `POST /api/chat` — body `{message, language?, sessionId?}` → runs the Gemini turn, returns `{reply, toolsUsed}`.
- [ ] `GET /api/venues`, `GET /api/gates/:id`, `GET /api/transport/:stop` — thin passthroughs for the frontend to hit directly without going through the LLM, for cheaper/faster common lookups.
- [ ] Wire everything through the validation + rate-limit middleware from Task 3.
- [ ] Update `context.md` → commit "feat: chat + data routes" → push.

## 7. Testing
- [ ] ctx7: fetch current docs for your chosen test runner (Vitest recommended — faster, ESM-native) and its assertion/mocking API.
- [ ] Unit tests for every function in `services/functions/*` using mock data — no network calls.
- [ ] Unit test for `gemini.js` with a **mocked** SDK response (never call the real API in tests).
- [ ] `playwright` MCP: write API tests that start the app in-process (or against a local test server) and assert on `/api/health`, `/api/chat`, and the data routes — status codes, response shape, error cases (bad input → 400, rate limit → 429).
- [ ] Add `npm test` and `npm run test:api` scripts; document both in the README.
- [ ] Update `context.md` → commit "test: unit + API test coverage" → push.

## 8. Accessibility & i18n readiness (backend side)
- [ ] Every error response has a stable `code` (e.g. `INVALID_INPUT`, `RATE_LIMITED`) plus a human-readable `message` — this lets the frontend render accessible, translatable error states later.
- [ ] Respect an `Accept-Language` header or `language` field on `/api/chat` and pass it through to Gemini.
- [ ] Update `context.md` → commit "feat: accessible/i18n-ready API contract" → push.

## 9. Docs & final polish
- [ ] Write `backend/README.md`: setup, env vars, how to run, how to test, API contract (routes + example request/response).
- [ ] `npm audit` — fix or document any findings.
- [ ] Final ESLint/Prettier pass, remove dead code, confirm no file exceeds ~150 lines.
- [ ] Update `context.md` → commit "docs: backend README + final polish" → push.

## 10. Deploy & submission checklist
- [ ] Deploy backend to Render/Railway free tier; set env vars there (never commit them).
- [ ] `github` MCP: confirm repo is public, single branch (`main`), size under 10MB.
- [ ] Confirm `.env` was never committed (check git history, not just current `.gitignore`).
- [ ] Update `context.md` with final status → commit "chore: deploy + submission checklist" → push.

---

## Reminder for the agent
Do not skip the `ctx7` lookups to save time — stale API syntax (especially for the Gemini SDK) is the most common source of broken builds in a one-shot submission. Confirm, then code.