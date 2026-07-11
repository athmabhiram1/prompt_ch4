# Plan.md — Smart Stadium AI Assistant (Backend Build, v2)

Vertical: FIFA World Cup 2026 — Smart Stadiums & Tournament Operations
Scope: **backend only**. Frontend (React + Vite) is a later phase.

## What changed from v1
- Added a **grounded knowledge layer** so the assistant answers venue policies, safety SOPs, and accessibility questions from real source documents instead of the model improvising — built with LightRAG + local Ollama **offline**, persisted in **Neo4j AuraDB Free**, queried at runtime by the Node backend directly (no Python/Ollama in production, no ongoing token cost).
- Swapped fictional-only venue data for a **mix**: real facts (16 actual host stadiums, coordinates, capacity, elevation) from a CC0 public dataset, combined with a fictional indoor gate/seating graph (since no public indoor layout data exists).

## What changed in v3 (after external review)
- **Priority tiers added.** Every task below is tagged `P0` (must work — a broken P0 fails the whole submission), `P1` (build if P0 is solid and tested), or `P2` (polish, do last, skip without guilt if time runs out).
- **Fallback knowledge store.** If Neo4j is unreachable (cold-start, pause, or gone entirely), `knowledgeStore.js` degrades to an in-memory cosine-similarity scan over a small committed `backend/src/data/embedded_chunks.json` (pre-embedded doc chunks, a few hundred KB) instead of failing outright.
- **Cost/loop guardrails on Gemini.** Max 2 tool-call rounds per turn, hard-enforced in code, plus a simple LRU cache for repeated queries within a session.
- **Persona coverage widened.** The problem statement names fans, organizers, volunteers, *and* on-ground staff — v1/v2 were fan-only. Added lightweight organizer/volunteer/staff tools and knowledge-base docs.
- **Real-time delivery.** Added a `GET /api/events` SSE endpoint so "real-time crowd/transport updates" is an actual mechanism, not just a claim.
- **Commit rule relaxed.** "One commit per task" → "one commit per tested, working, logical unit" — same discipline, less artificial pressure to commit half-finished work.
- **Neo4j query syntax corrected.** The Cypher 25 `SEARCH` clause is a subclause of `MATCH`, not a standalone statement — see Task 7. Confirm exact syntax via ctx7 regardless, since this is exactly the kind of detail that drifts across releases.

---

## 0. Rules the agent must follow for the entire build

1. **ctx7 before code.** Before writing code against any library, fetch its current docs via the `ctx7` MCP first. Minimum list: Express, `@google/genai` (Gemini SDK + embeddings endpoint), `neo4j-driver` (official Node driver, **not** a REST wrapper), `express-rate-limit`, `helmet`, `cors`, `zod`, `dotenv`, `pino`, Vitest, and — for the offline pipeline only — `lightrag-hku` (Python) and Ollama's Python/HTTP API. Never guess SDK shapes from memory, especially Gemini's embedding call and LightRAG's storage backend config, both of which change across versions.
2. **Read `context.md` first, every session.** Update it after every task, before committing.
3. **Commit per tested, working, logical unit** — not necessarily one per checklist item. If Task 1 naturally splits into "tooling" and "folder skeleton," that's two honest commits; don't force one giant or artificially incomplete commit just to match the checklist. Via the `github` MCP, descriptive message, pushed immediately. Single branch (`main`) only.
4. **Repo under 10MB.** The offline RAG pipeline (`offline-rag/`) is dev tooling — it produces data that lives in Neo4j Aura, not in the repo. Never commit downloaded Ollama models, LightRAG's local working directory, or the raw Kaggle dataset zip — commit only the small derived JSON/CSV you actually need (see Task 2).
5. **`playwright` MCP** = API-level testing (hit your running server's endpoints, assert on responses). No frontend yet, so no browser UI testing.
6. Code quality bar: JSDoc on every exported function, files under ~150 lines, consistent naming, no dead/commented-out code, ESLint + Prettier clean before every commit.
7. **Never commit secrets** — not the Gemini API key, not the Neo4j Aura connection URI/password. All four (`GEMINI_API_KEY`, `NEO4J_URI`, `NEO4J_USER`, `NEO4J_PASSWORD`) go in `.env`, listed as placeholders in `.env.example`.

---

## Priority tiers (build in this order if time is short)
- **P0 — must work:** Tasks 1, 2, 3, 4, 5, 8, 9. This alone is a solid, working, secure assistant with 4+ real tools.
- **P1 — build if P0 is solid and tested:** Tasks 6, 7 (knowledge/RAG layer), 10 (testing), 14 (persona coverage), 15 (SSE).
- **P2 — polish, last, skip without guilt if short on time:** Tasks 11, 12, 13 (i18n polish, docs, deploy still happen — just don't gold-plate them), 16 (multimodal, optional).

## 1. Repo & tooling setup — P0
- [ ] `github` MCP: create the public repo, clone, confirm empty except README/LICENSE/.gitignore.
- [ ] `npm init -y`, `type: module`.
- [ ] ctx7: current ESLint flat-config + Prettier docs. Add both + `.editorconfig`.
- [ ] `.env.example` with `GEMINI_API_KEY=`, `NEO4J_URI=`, `NEO4J_USER=`, `NEO4J_PASSWORD=`, `FRONTEND_ORIGIN=`. Add `.env` to `.gitignore`.
- [ ] Folder skeleton:
  ```
  backend/
    src/
      routes/
      services/
        functions/       (navigation, crowd, transport, accessibility, knowledgeSearch)
      middleware/
      data/               (small real+mock JSON, see Task 2)
      utils/
    tests/
  offline-rag/            (dev-only, not deployed, documented in its own README)
    docs/                 (the source policy/SOP/accessibility/FAQ documents)
    index_pipeline.py     (LightRAG + Ollama → exports to Neo4j)
  ```
- [ ] Update `context.md` → commit "chore: repo scaffold + tooling" → push.

## 2. Real + mock venue data (do this before anything else touches "data") — P0
- [ ] Pull the real, free, CC0 FIFA World Cup 2026 dataset (16 host stadiums: name, city, country, capacity, lat/long, elevation). Source: `mominullptr/FIFA-World-Cup-2026-Dataset` (Kaggle, CC0-1.0) — verify current link/license via web search at build time, since Kaggle dataset URLs and versions can change.
- [ ] Extract **only** the `venues` fields you need into `backend/src/data/venues_real.json` (name, city, country, capacity, lat, long, elevation_m). Do not commit the full Kaggle CSV bundle (match stats, players, xG — irrelevant and bulky); keep this file under ~20KB.
- [ ] Attribute the source and license in the README (CC0 means no attribution is legally required, but note it anyway for transparency and for the "problem statement alignment" reviewer).
- [ ] Build the **fictional** indoor layer per venue in `backend/src/data/gates.json`: gates, seating zones, parking lots, an accessible-route graph — this part has no public dataset, so it's clearly documented as a modeled/fictional layer in `context.md`.
- [ ] Build `backend/src/data/transport_mock.json` (shuttle/metro schedules) and `backend/src/data/crowd_feed.json` (starting density values a small script will vary over time — see Task 5).
- [ ] Update `context.md` (log the dataset source + license + what was extracted) → commit "data: real venue facts + fictional indoor/transport/crowd mock data" → push.

## 3. Core server skeleton — P0
- [ ] ctx7: current Express 5.x + `pino`/`pino-http` docs.
- [ ] `src/app.js` (Express app factory, no `listen()`) + `src/server.js` (entry, binds port) — kept separate so tests import `app` directly.
- [ ] `GET /api/health` → `{status, uptime, version}`.
- [ ] Centralized error middleware → `{error: {code, message}}` shape everywhere.
- [ ] Update `context.md` → commit "feat: server skeleton + health check" → push.

## 4. Security middleware — P0
- [ ] ctx7: current `helmet`, `cors`, `express-rate-limit`, `zod` docs.
- [ ] `helmet()` with a sane CSP; `cors()` restricted to `FRONTEND_ORIGIN` env var, never `*`.
- [ ] Rate limit `/api/chat` (e.g. 20 req/min/IP) → `429` with the standard error shape.
- [ ] `zod`-based `validate(schema)` middleware, used on every route; reject non-JSON bodies and oversized payloads.
- [ ] Update `context.md` → commit "feat: security middleware" → push.

## 5. Domain function modules (mock + real, one file each) — P0
- [ ] `services/functions/navigation.js` — seat/gate/parking routing over `gates.json`, uses `venues_real.json` for the outer venue context.
- [ ] `services/functions/crowd.js` — reads `crowd_feed.json`; a tiny scheduler (`setInterval` or a route-triggered recompute) nudges density values realistically by time-of-day so it feels live without needing real sensors. **(P0 baseline: current density per gate. P1 enhancement, only after P0 works end-to-end:** model pre-match influx / halftime shift / post-match egress waves relative to kickoff time, and add a `predict_crowd(gate, minutesAhead)` function so the assistant can say "Gate A will hit capacity in ~15 min, use Gate B" — still mock data, but the *behavior* reads as genuinely predictive rather than a static number.)
- [ ] `services/functions/transport.js` — next-departure lookups from `transport_mock.json`.
- [ ] `services/functions/accessibility.js` — wheelchair-route + sensory-friendly-zone lookup over `gates.json`.
- [ ] Each exports a pure function + a JSON-schema tool declaration for Gemini function calling.
- [ ] Update `context.md` → commit "feat: domain function modules over real+mock data" → push.

## 6. Knowledge layer — offline build (Python, dev machine, one-time, never deployed) — P1
- [ ] ctx7: current `lightrag-hku` docs (storage backend config specifically — confirm whether Neo4j can serve as **both** the graph store and the vector store via its native vector index, or whether you need a separate vector backend; this detail changes across LightRAG releases, so verify rather than assume).
- [ ] ctx7: Ollama's local API docs (model pull, generate/embed endpoints).
- [ ] Write 4–6 short source documents in `offline-rag/docs/` (Markdown): venue safety/evacuation SOPs, accessibility guide, code-of-conduct/FAQ, lost-child/medical-emergency protocol. Keep these realistic but originally written by you — do not copy real FIFA/venue text verbatim.
- [ ] `offline-rag/index_pipeline.py`: runs LightRAG with Ollama as the **LLM** (entity/relationship extraction — the expensive part, done locally so it costs no API tokens) and configures the **vector/graph storage to point at your Neo4j AuraDB instance** so the output lands directly in the cloud graph, not just on disk.
- [ ] For embeddings specifically: use **Gemini's `text-embedding-004`** (or current equivalent — confirm via ctx7) rather than an Ollama embedding model, even during offline indexing. Reason: this guarantees the exact same embedding space is available at query time in production (where Ollama won't be running), for the cost of a handful of embedding calls on a small doc set — negligible compared to the extraction step.
- [ ] Run the pipeline once locally. Confirm in Neo4j's browser console that nodes/relationships/vectors exist.
- [ ] Write `offline-rag/README.md` explaining this is a one-time, local, non-deployed step, and exactly how to re-run it if the source docs change.
- [ ] Update `context.md` (log: pipeline run date, node/relationship counts, embedding model used) → commit "feat: offline LightRAG+Ollama knowledge graph build → Neo4j" → push. (This commit touches `offline-rag/` only — no large artifacts, just the scripts and docs.)

## 7. Knowledge layer — runtime query (Node, deployed, the part graders actually run) — P1
- [ ] ctx7: current `neo4j-driver` (official JS driver) docs. Vector query syntax has changed recently — as of Neo4j 2026.01+ the preferred approach is the Cypher **`SEARCH`** clause used *inside* `MATCH`, not a standalone statement:
  ```cypher
  MATCH (chunk:Chunk)
  SEARCH chunk IN (VECTOR INDEX 'chunk_embeddings' FOR $embedding LIMIT $topK)
  SCORE AS score
  MATCH (chunk)-[:MENTIONS]->(entity)
  RETURN chunk.text, entity.name, score
  ```
  The older `CALL db.index.vector.queryNodes(...)` procedure still works and is a safe fallback if your Aura instance is on an older version — confirm which your instance actually supports via ctx7/the Neo4j docs before committing to one, since this exact detail is easy to get wrong from memory (verify, don't guess).
- [ ] `services/knowledgeStore.js`: a thin wrapper around `neo4j-driver` — opens one driver instance (reused across requests, not per-request), exposes `searchKnowledge(queryText, topK)`.
- [ ] `searchKnowledge` embeds `queryText` via the same Gemini embedding endpoint used offline, then runs the Cypher query above to return the top few relevant chunks/entities.
- [ ] **Fallback path (do this — it's cheap and it's the single best robustness/code-quality win in this whole layer):** during the offline pipeline (Task 6), also export the final embedded chunks to a small `backend/src/data/embedded_chunks.json` (text + vector, a few hundred KB max) and commit it. If the Neo4j call times out or errors, `searchKnowledge` falls back to an in-memory cosine-similarity scan over this file instead of failing the whole turn. Log which path was used (`neo4j` vs `fallback`) so it's visible in tests and demos.
- [ ] Wrap this as a Gemini tool declaration: `search_knowledge_base(query)` — added alongside the Task 5 domain functions so Gemini can call it naturally mid-conversation ("what's the policy on re-entry?" → tool call → grounded answer).
- [ ] Document the Aura free-tier cold-start/pause behavior plainly in the README rather than treating it as a hidden risk — the fallback above means it degrades gracefully instead of breaking the demo.
- [ ] Update `context.md` → commit "feat: runtime Neo4j-backed knowledge search + in-memory fallback" → push.

## 8. Gemini integration service — P0
- [ ] ctx7: current `@google/genai` Node SDK docs. Default to the classic `ai.models.generateContent({..., config: {tools}})` + `response.functionCalls` pattern — it's the most documented, most stable path. (Google also has a newer "Interactions" API (`client.interactions.create()` / `interaction.steps`) — it exists and works, but has less community precedent; only use it if you specifically want it, and confirm its exact shape via ctx7 either way, since both APIs have evolved recently.)
- [ ] `services/gemini.js`: `runAssistantTurn(userMessage, context)` — sends system prompt + all tool declarations (navigation, crowd, transport, accessibility, `search_knowledge_base`, and the Task 14 persona tools), executes whatever Gemini calls, returns the composed reply + which tools were used. Timeout + single retry on transient errors.
- [ ] **Guardrails (do not skip):** hard-cap tool-call rounds at 2 per turn — if Gemini tries a third round, force a final answer from whatever's been gathered instead of looping. Add a simple `lru-cache`-backed cache keyed on `(sessionId, normalizedMessage)` so identical repeated queries in a session don't re-hit the API. Both exist specifically to protect your API quota and latency if an evaluator stress-tests the endpoint.
- [ ] Update `context.md` → commit "feat: gemini function-calling wrapper + guardrails" → push.

## 9. Routes — P0
- [ ] `POST /api/chat` — `{message, language?, sessionId?}` → `{reply, toolsUsed}`.
- [ ] `GET /api/venues`, `GET /api/gates/:id`, `GET /api/transport/:stop` — cheap direct lookups that bypass the LLM entirely.
- [ ] All routes through the Task 4 middleware.
- [ ] Update `context.md` → commit "feat: chat + data routes" → push.

## 10. Testing — P1
- [ ] ctx7: current Vitest docs.
- [ ] Unit tests for every function in `services/functions/*` against mock/real data — no network calls.
- [ ] Unit test for `gemini.js` and `knowledgeStore.js` with **mocked** SDK/driver responses — never hit real Gemini or real Neo4j in CI.
- [ ] `playwright` MCP: API tests against `/api/health`, `/api/chat`, data routes, `/api/events` — status codes, response shape, error cases (400, 429, and the Neo4j-unreachable → in-memory fallback path specifically — this is worth its own test since it's your key robustness feature).
- [ ] Unit test the tool-call round cap (Task 8 guardrail) — assert a forced final answer on a mocked 3-round scenario, don't just trust it works.
- [ ] Unit test the Task 14 persona tools (`getVenueStatus`, `reportIncident`) same as any other function module.
- [ ] `npm test` + `npm run test:api` scripts, documented in the README.
- [ ] Update `context.md` → commit "test: unit + API test coverage" → push.

## 11. Accessibility & i18n readiness (backend side) — P2
- [ ] Stable error `code` + human-readable `message` on every error response.
- [ ] Respect `Accept-Language` header or `language` field, pass through to Gemini and reflect it in `toolsUsed`/logs.
- [ ] Update `context.md` → commit "feat: accessible/i18n-ready API contract" → push.

## 12. Docs & polish — P2
- [ ] `backend/README.md`: setup, env vars (including the Neo4j Aura free-tier signup steps), how to run, how to test, full API contract, and a clear note that `offline-rag/` is a one-time local step, not part of the deployed service.
- [ ] `npm audit`, ESLint/Prettier final pass, no file over ~150 lines.
- [ ] Update `context.md` → commit "docs: backend README + final polish" → push.

## 14. Persona coverage — organizers, volunteers, on-ground staff — P1
The problem statement names four personas: fans, organizers, volunteers, staff. Everything above is fan-facing — this task closes that gap without much new infrastructure, since it reuses the same tool-calling and knowledge-search machinery.
- [ ] Add 2 more source documents to `offline-rag/docs/`: an incident-reporting protocol and a staffing/occupancy-vs-fire-code briefing — indexed the same way as the fan-facing docs (Task 6).
- [ ] Add `services/functions/staffOps.js` with two small functions: `getVenueStatus(venueId)` (occupancy per gate vs. capacity, understaffed gates from mock data) and `reportIncident(gateId, type, notes)` (writes to an in-memory/log store — no real dispatch needed for a demo, just show the data flow exists).
- [ ] Register both as Gemini tools alongside the fan-facing ones — the same `/api/chat` endpoint now serves any persona; which tools get called depends on what's asked, which is exactly the "logical decision making based on user context" the evaluation is looking for.
- [ ] Update `context.md` → commit "feat: organizer/volunteer/staff tools + knowledge docs" → push.

## 15. Real-time delivery (SSE) — P1
- [ ] `GET /api/events` — Server-Sent Events endpoint streaming crowd-density and transport-delay updates as they change (reuse the Task 5 scheduler that already recomputes mock values; push a message each time it ticks instead of only serving on-demand).
- [ ] Document the event payload shape in the README so it can be tested with `curl -N` even with no frontend yet.
- [ ] Update `context.md` → commit "feat: SSE endpoint for real-time crowd/transport updates" → push.

## 16. Multimodal input (optional, P2 — only if everything above is done and tested)
- [ ] Accept a base64 image on `POST /api/chat` (e.g. a ticket stub or stadium map screenshot) and pass it to Gemini alongside the text — it can read seat numbers or map landmarks directly. If you don't get to this, note it as a documented "future phase" in the README rather than leaving it unmentioned.

## 13. Deploy & submission checklist — P2
- [ ] Create the Neo4j AuraDB Free instance (cloud, always-on within free-tier limits), note the URI.
- [ ] Deploy the Node backend to Render/Railway free tier; set all four env vars there.
- [ ] `github` MCP: confirm public, single branch, repo size under 10MB, `.env` never in git history.
- [ ] Update `context.md` final status → commit "chore: deploy + submission checklist" → push.

---

## Why this is "best and easy to deploy"
Only **one service** is deployed (Node/Express) — Python, LightRAG, and Ollama exist only on your machine, once, to populate Neo4j. Neo4j AuraDB Free gives you the "database with a deployed link" you wanted. No ongoing per-query token spend beyond one small Gemini embedding call per user message, and the expensive part (graph extraction) already happened for free, locally, before you ever deployed anything.