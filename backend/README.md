# Smart Stadium AI Assistant — Backend

FIFA World Cup 2026 · Challenge 4: Smart Stadiums & Tournament Operations

A conversational AI concierge powered by Gemini function-calling. Fans, organizers, volunteers, and on-ground staff all use the same `/api/chat` endpoint — Gemini decides which tools to invoke based on the question.

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Runtime | Node.js (ESM modules) |
| Framework | Express 5.x |
| AI | Gemini 2.0 Flash via `@google/genai` (function calling) |
| Knowledge store | Neo4j AuraDB Free (primary) + in-memory cosine fallback |
| Validation | Zod |
| Logging | Pino + pino-http |
| Security | Helmet, CORS (origin-locked), express-rate-limit |
| Real-time | Server-Sent Events (`GET /api/events`) |
| Testing | Vitest + supertest |

---

## Setup

```bash
# 1. Copy env template and fill in your keys
cp .env.example .env

# 2. Install dependencies
npm install

# 3. Start the dev server (hot-reload)
npm run dev
```

Server listens on `http://localhost:3001` by default.

---

## Environment Variables

| Variable | Default | Required | Description |
|----------|---------|----------|-------------|
| `GEMINI_API_KEY` | — | **Yes** | Get one free at [aistudio.google.com](https://aistudio.google.com/app/apikey) |
| `NEO4J_URI` | — | No | AuraDB connection URI (`neo4j+s://...`). Falls back to in-memory if absent. |
| `NEO4J_USER` | `neo4j` | No | AuraDB username |
| `NEO4J_PASSWORD` | — | No | AuraDB password |
| `PORT` | `3001` | No | HTTP server port |
| `FRONTEND_ORIGIN` | `http://localhost:5173` | No | Allowed CORS origin |
| `GEMINI_MODEL` | `gemini-2.0-flash` | No | Override the Gemini model name |
| `LOG_LEVEL` | `info` | No | Pino log level (`trace`/`debug`/`info`/`warn`/`error`) |

---

## API Contract

### `GET /api/health`

```json
{ "status": "ok", "uptime": 123.45, "version": "1.0.0" }
```

---

### `POST /api/chat`

The primary endpoint. Accepts a natural-language message and returns a composed reply with a list of tools that were invoked.

**Request**
```json
{
  "message": "Where is Gate A at BMO Field?",
  "language": "es",
  "sessionId": "user-abc-123"
}
```

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `message` | string | Yes | 1–2000 chars |
| `language` | string | No | BCP-47 code (e.g. `es`, `fr`, `ar`). Passed through to Gemini; triggers `translateText` tool when response should be in another language. |
| `sessionId` | string | No | Used for in-memory LRU response caching to avoid repeat Gemini calls within a session. |

**Response `200`**
```json
{
  "reply": "Gate A está ubicado en el lado norte del estadio...",
  "toolsUsed": ["getNavigation"]
}
```

**Errors**

| Status | Code | Cause |
|--------|------|-------|
| `400` | `INVALID_INPUT` | Missing/invalid request body |
| `429` | `RATE_LIMITED` | >20 requests/min from same IP |
| `502` | `UPSTREAM_ERROR` | Gemini API unreachable after retry |

---

### `GET /api/venues`

Returns the 16 FIFA World Cup 2026 host stadiums with real facts.

```json
{
  "venues": [
    {
      "id": "toronto",
      "name": "BMO Field",
      "city": "Toronto",
      "country": "Canada",
      "capacity": 45736,
      "lat": 43.6333,
      "long": -79.4186,
      "elevation_m": 76
    }
  ]
}
```

---

### `GET /api/gates/:id`

Returns a specific gate's layout details.

```bash
GET /api/gates/toronto-gate-a
```

```json
{
  "venueId": "toronto",
  "id": "toronto-gate-a",
  "name": "Gate A",
  "accessible": true,
  "open": true,
  "zones": ["Section 101", "Section 102", "Section 103"]
}
```

**Errors:** `404 NOT_FOUND` if gate ID is unknown.

---

### `GET /api/transport/:stop`

Returns shuttle/metro departure schedules. Accepts either a venue ID (`toronto`) or a stop name (`Union Station`).

```json
{
  "stop": "toronto",
  "departures": [
    {
      "type": "metro",
      "route": "Line 1 Yonge-University",
      "stopName": "Union Station",
      "nextDepartures": ["14:15", "14:22", "14:29"],
      "frequency": "every 5-7 min",
      "destination": "BMO Field / Exhibition Station"
    }
  ]
}
```

**Errors:** `404 NOT_FOUND` if stop is unknown.

---

### `GET /api/live-scores`

Returns cached list of World Cup fixtures and active live scores.

```json
{
  "fixtures": [
    {
      "fixture": {
        "id": 1001,
        "date": "2026-07-08T14:14:12.000Z",
        "status": { "long": "In Progress", "short": "1H", "elapsed": 30 },
        "venue": { "name": "BMO Field", "city": "Toronto" }
      },
      "teams": {
        "home": { "name": "USA", "logo": "..." },
        "away": { "name": "England", "logo": "..." }
      },
      "goals": { "home": 1, "away": 0 },
      "score": {
        "halftime": { "home": null, "away": null },
        "fulltime": { "home": null, "away": null }
      }
    }
  ],
  "lastUpdated": "2026-07-08T14:14:42.000Z",
  "stale": false
}
```

---

### `GET /api/live-scores/:fixtureId/stats`

Returns detailed statistics and key event timeline for a match.

```json
{
  "fixtureId": 1001,
  "stats": [
    {
      "team": { "id": 1, "name": "USA" },
      "statistics": [
        { "type": "Ball Possession", "value": "52%" },
        { "type": "Total Shots", "value": 6 }
      ]
    }
  ],
  "events": [
    {
      "time": { "elapsed": 12 },
      "team": { "name": "USA" },
      "player": { "name": "Pulisic" },
      "type": "Goal",
      "detail": "Normal Goal"
    }
  ]
}
```

**Errors:** `400 INVALID_INPUT` if fixture ID is not numeric, or `404 NOT_FOUND` if fixture is not found.

---

### `GET /api/events`

Server-Sent Events stream. Sends real-time crowd density and transport delay updates every ~10 seconds.

```bash
curl -N http://localhost:3001/api/events
```

**Event payload**
```
event: crowd_transport_update
data: {
  "type": "crowd_transport_update",
  "timestamp": "2026-07-08T14:00:00.000Z",
  "data": [
    {
      "venueId": "toronto",
      "overallDensity": "medium",
      "totalAttendance": 28000,
      "transportDelayStatus": "normal",
      "gates": [
        { "id": "toronto-gate-a", "density": "high", "waitTime": "12 min" }
      ]
    }
  ]
}
```

---

## AI Tools (wired into Gemini)

| Tool | Trigger | Data Source |
|------|---------|-------------|
| `getNavigation` | "Where is Gate A / Section 201 / North Parking?" | `gates.json` (fictional indoor graph) |
| `getCrowdDensity` | "How busy is Gate B right now?" / "Predict crowd in 30 min" | `crowd_feed.json` + time-of-match simulator |
| `getTransportSchedule` | "Next shuttle to the stadium?" | `transport_mock.json` |
| `getAccessibilityInfo` | "Wheelchair route to Section 101?" | `gates.json` + `accessibility_pois.json` |
| `translateText` | "Responde en español" | Gemini itself |
| `search_knowledge_base` | "What's the re-entry policy?" / "Lost child protocol?" | Neo4j AuraDB (with in-memory fallback) |
| `get_live_score` | "What is the score of USA vs England?" / "Get match stats" | API-Football (with football-data.org and mock simulation fallback) |
| `getVenueStatus` | "Gate A staffing levels?" (staff/organizer queries) | Crowd simulator + mock staffing |
| `reportIncident` | "Medical emergency at Gate B" (staff queries) | In-memory log store |

**Guardrails:** Max 2 tool-call rounds per turn. Repeated queries within a session are served from an LRU cache (no repeat API calls).

---

## Knowledge Base (RAG Layer)

The `search_knowledge_base` tool is backed by:
1. **Primary:** Neo4j AuraDB Free — vector similarity search over Gemini-embedded chunks of source documents
2. **Fallback:** In-memory cosine-similarity scan over `backend/src/data/embedded_chunks.json` — used automatically if Neo4j is unreachable (cold-start, pause, or network error)

**Which path was used** is visible in logs (`[KnowledgeStore] Search completed via neo4j` vs `fallback`).

**Source documents** (in `offline-rag/docs/`): evacuation SOPs, accessibility guide, fan code of conduct, lost-child/medical protocol, incident reporting protocol, staff occupancy briefing.

See [`offline-rag/README.md`](../offline-rag/README.md) for how to populate Neo4j.

> **AuraDB cold-start note:** The free tier pauses after ~3 days of inactivity. The first query takes 5–30s to wake. The fallback path handles this gracefully.

---

## Testing

```bash
# All unit tests (no network calls)
npm test

# API integration tests (against running server)
npm run test:api
```

Tests cover:
- All domain function modules (navigation, crowd, transport, accessibility, staffOps)
- Gemini wrapper: 0-tool, 1-tool, 2-tool (cap enforcement), and LRU cache
- Knowledge store: Neo4j path and in-memory fallback
- All HTTP routes: correct status codes, response shapes, error cases
- SSE endpoint: handshake and `text/event-stream` content-type

---

## Assumptions

- **Crowd data** is time-varying mock simulation (pre-match influx, halftime surge, post-match egress), not real IoT sensor data — expected and normal for a hackathon.
- **Venue indoor layout** (gates, seating zones, accessible routes) is modeled/fictional — no public FIFA 2026 indoor layout data exists.
- **Transport schedules** are representative mock data, not live GTFS feeds.
- **Knowledge base source docs** are original writing — not copied from real FIFA or venue publications.
- **Frontend origin** CORS is locked to `FRONTEND_ORIGIN` env var; never `*`.
