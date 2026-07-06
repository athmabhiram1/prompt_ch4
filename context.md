# Context.md — Living project memory

> Read this file fully before doing any work. Update it after every task you complete, before committing. This is the only way state survives across sessions/context resets — treat it as more reliable than your own memory of the conversation.

---

## Project identity

- **Name:** Smart Stadium AI Assistant (working title — pick a final name and update this line)
- **Challenge:** Challenge 4 — Smart Stadiums & Tournament Operations, FIFA World Cup 2026
- **Core idea:** One conversational AI concierge for fans/volunteers/staff. The user talks naturally; Gemini decides which domain function(s) to call (navigation, crowd management, transport, accessibility, multilingual Q&A) and composes one answer — not five separate features bolted together.
- **Scope of current phase:** Backend only. Frontend is React + Vite (explicitly not Next.js) and comes later.

## Hard constraints (do not violate)
- Public GitHub repo, single branch (`main`), total repo size < 10MB.
- One evaluation attempt — no room for a broken build. Every ctx7 lookup and test exists to prevent that.
- No secrets ever committed. `.env` stays local/host-only.

## Decisions made so far
- Backend: Node.js + Express (not Fastify/NestJS — keep it simple and legible for graders).
- AI: Gemini 2.0 Flash via `@google/genai`, using function calling / tool declarations, not a single giant prompt.
- Data: mock JSON by default (`src/data/*.json`), with a `USE_LIVE_DATA` env flag reserved for future real API wiring (e.g. OpenStreetMap for the map layer, done in the frontend phase). This mock-first choice is a documented assumption, not a shortcut to apologize for.
- Test runner: Vitest (v4.1.10) — ESM-native, fast. Uses `globals: true` for convenience.
- Test tool: supertest for in-process HTTP assertions against the Express app (no server spin-up needed).
- Linting: ESLint with `@eslint/js` recommended config + flat config format.
- Formatting: Prettier with semicolons disabled, single quotes, trailing commas.
- Logging: Pino + pino-http middleware.
- Validation: Zod for request body validation (middleware pattern).

## Assumptions (call these out explicitly in the README too)
- Crowd density is simulated (time-varying mock feed), not real IoT sensor data — normal and expected for a hackathon submission.
- Venue/gate/shuttle data is representative, not the actual official FIFA 2026 venue data (which isn't public yet).
- Frontend origin for CORS is a placeholder env var until the frontend phase sets a real deployed URL.

## Current status
- [x] Task 1 — Repo & tooling setup
- [x] Task 2 — Core server skeleton
- [x] Task 3 — Security middleware
- [x] Task 4 — Gemini integration service
- [x] Task 5 — Domain function modules
- [x] Task 6 — Routes
- [x] Task 7 — Testing
- [x] Task 8 — Accessibility & i18n readiness
- [x] Task 9 — Docs & polish
- [ ] Task 10 — Deploy & submission checklist

## API contract

### `POST /api/chat`
Request: `{ "message": string, "language"?: string, "sessionId"?: string }`
Response: `{ "reply": string, "toolsUsed": string[] }`
Errors: `400 INVALID_INPUT`, `429 RATE_LIMITED`, `500 UPSTREAM_ERROR`

### `GET /api/health`
Response: `{ "status": "ok", "uptime": number, "version": string }`

### `GET /api/venues`
Response: `{ venues: [...], routes: [...] }`

### `GET /api/gates/:id`
Response: `{ id, name, zone, open, entryType }`
Errors: `404 NOT_FOUND`

### `GET /api/transport/:stop`
Response: `{ id, name, nextDepartures: [...] }`
Errors: `404 NOT_FOUND`

## File map

```
root/
  package.json            — ESM, scripts for start/dev/test
  vitest.config.js        — Vitest configuration
  eslint.config.js        — ESLint flat config
  .prettierrc             — Prettier config
  .editorconfig           — Editor config
  .gitignore              — node_modules, .env, etc
  .env.example            — Env var template
  README.md               — Setup & usage docs
  backend/
    src/
      server.js           — Entry point, binds port
      app.js              — Express app factory (no listen())
      routes/
        health.js         — GET /api/health
        chat.js           — POST /api/chat
        venues.js          — GET /api/venues
        gates.js           — GET /api/gates/:id
        transport.js       — GET /api/transport/:stop
      services/
        gemini.js         — Gemini function-calling wrapper
        functions/
          index.js        — Registry of all tool declarations + handlers
          navigation.js   — Seat/gate/parking routing
          crowd.js        — Simulated crowd density
          transport.js    — Shuttle/metro schedule
          accessibility.js — Accessibility features
          translate.js    — Multilingual via Gemini
      middleware/
        security.js       — Helmet, CORS, rate limiting
        validate.js       — Zod validation middleware factory
        errorHandler.js   — Unified JSON error responses
      data/
        venues.json       — Venue graph + routes
        gates.json        — Gate list
        crowd_feed.json   — Simulated crowd density feed
        shuttles.json     — Shuttle/metro schedules
        accessibility_pois.json — Accessibility points of interest
      utils/
        logger.js         — Pino + pino-http setup
  tests/
    health.test.js        — Health endpoint test
    chat.test.js          — Chat endpoint tests (mocked Gemini)
    data-routes.test.js   — Venue/gate/transport tests
    functions.test.js     — Unit tests for domain functions
```

## Known issues / open questions
- Gemini `@google/genai` SDK function calling requires `functionCalls` property access on the response object (not `response.functionCall`). Confirmed via ctx7 docs.
- Vitest v4.1.10 uses `vi.mock(import('./module'))` syntax for auto-mocking. The tests use this pattern.
- Express 5.x auto-handles async route errors, so try/catch wrapping may not be needed. Keep explicit try/catch for clarity/safety.
- pino-http logs to stdout by default; in production should be configured with a transport.
- The `translate.js` function uses Gemini itself for translation — this means the Gemini API key is required for translation but not for the rest (other functions use mock data). Documented as a tradeoff.

## Changelog

- `2026-07-06` — Tasks 1-9 complete: full backend scaffold, Express server, security middleware, Gemini integration, 5 domain functions, mock data, 23 passing tests, docs.
- `YYYY-MM-DD` — project initialized, plan.md and context.md created
