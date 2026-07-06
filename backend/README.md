# Smart Stadium AI Assistant — Backend

FIFA World Cup 2026 Challenge 4: Smart Stadiums & Tournament Operations

A conversational AI concierge that helps fans, volunteers, and staff with navigation, crowd management, transport, accessibility, and multilingual Q&A — all through one Gemini-powered chat endpoint.

## Tech Stack

- **Runtime:** Node.js (ESM)
- **Framework:** Express 5.x
- **AI:** Gemini 2.0 Flash via `@google/genai` (function calling)
- **Validation:** Zod
- **Logging:** Pino + pino-http
- **Security:** Helmet, CORS, express-rate-limit
- **Test:** Vitest + supertest

## Setup

```bash
cp .env.example .env
# Edit .env — set GEMINI_API_KEY to your Gemini API key
npm install
npm run dev
```

The server starts on `http://localhost:3001` by default.

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `GEMINI_API_KEY` | — | Gemini API key (get one at https://aistudio.google.com/app/apikey) |
| `PORT` | `3001` | Server port |
| `FRONTEND_ORIGIN` | `http://localhost:5173` | Allowed CORS origin |
| `USE_LIVE_DATA` | `false` | Set to `true` to use live APIs instead of mock data |
| `LOG_LEVEL` | `info` | Pino log level |

## API Contract

### `GET /api/health`
```json
{ "status": "ok", "uptime": 123.45, "version": "1.0.0" }
```

### `POST /api/chat`
Request:
```json
{ "message": "Where is Gate A?", "language": "es", "sessionId": "abc-123" }
```
Response:
```json
{ "reply": "Gate A is located...", "toolsUsed": ["getNavigation"] }
```
Errors: `400 INVALID_INPUT`, `429 RATE_LIMITED`, `500 UPSTREAM_ERROR`

### `GET /api/venues`
Returns venue data and route map.

### `GET /api/gates/:id`
Returns gate details by ID. Errors: `404 NOT_FOUND`

### `GET /api/transport/:stop`
Returns shuttle/metro schedule for a stop. Errors: `404 NOT_FOUND`

## Domain Functions (wired into Gemini)

| Function | Description | Data Source |
|----------|-------------|-------------|
| `getNavigation` | Seat/gate/parking directions | Mock venue graph |
| `getCrowdDensity` | Gate crowd levels + alternate suggestions | Mock crowd feed |
| `getTransportSchedule` | Shuttle/metro next departures | Mock schedule |
| `getAccessibilityInfo` | Wheelchair routes, sensory zones, assistive services | Mock POI data |
| `translateText` | Multilingual text translation | Gemini itself |

## Testing

```bash
# Unit + API tests
npm test

# API tests using Playwright (requires server running)
npm run test:api
```

## Assumptions

- Crowd density is simulated (time-varying mock feed), not real IoT sensor data — expected for a hackathon submission.
- Venue/gate/shuttle data is representative, not actual official FIFA 2026 venue data (which isn't public yet).
- Frontend origin for CORS is a placeholder env var until the frontend phase sets a real deployed URL.
- The `translateText` function uses Gemini itself for translation, requiring the API key to be configured.
