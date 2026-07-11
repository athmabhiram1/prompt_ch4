# offline-rag — Offline Knowledge Graph Build Pipeline

> **This directory is dev tooling only. It is NOT deployed. A grader running the backend never needs anything here.**

The pipeline runs once on your local machine to populate Neo4j AuraDB with a knowledge graph extracted from the documents in `docs/`. After that, only the deployed Node.js backend (`backend/`) ever talks to Neo4j.

---

## Architecture

```
offline-rag/docs/     →  LightRAG + Ollama (entity/relation extraction, local, free)
                      →  Gemini text-embedding-004 (vector generation, same space as prod)
                      →  Neo4j AuraDB Free (cloud, persisted, queried by Node backend)
```

**Why Gemini for embeddings instead of Ollama?**  
Production has no Ollama. Using Gemini's `text-embedding-004` for both indexing and query-time lookup guarantees the same embedding space end-to-end. The cost is negligible — a handful of API calls on a small document set.

---

## One-time Setup

### 1. Python environment (dev machine only)

```bash
# Create a virtual env inside offline-rag/ (gitignored)
python -m venv offline-rag/.venv
source offline-rag/.venv/bin/activate      # Windows: .venv\Scripts\activate

pip install lightrag-hku google-genai neo4j python-dotenv
```

### 2. Local Ollama (entity extraction only — not needed in production)

```bash
# Install Ollama from https://ollama.com/download
ollama pull llama3.2          # or another model you prefer
ollama serve                  # runs at http://localhost:11434
```

### 3. Neo4j AuraDB Free instance

1. Sign up at [https://neo4j.com/cloud/aura-free/](https://neo4j.com/cloud/aura-free/)
2. Create a new **AuraDB Free** instance (the free tier is always-on within limits)
3. Copy the **Connection URI** (`neo4j+s://...`), **Username** (`neo4j`), and **Password**
4. Put them in your `.env`:
   ```
   NEO4J_URI=neo4j+s://xxxxxxxx.databases.neo4j.io
   NEO4J_USER=neo4j
   NEO4J_PASSWORD=your-password-here
   ```

> **Free-tier cold-start note:** AuraDB Free instances pause after ~3 days of inactivity. The first query after waking takes 5–30 seconds. The Node backend handles this gracefully — it falls back to the in-memory `embedded_chunks.json` if Neo4j times out, then retries Neo4j on the next request.

---

## Running the Pipeline

```bash
# From the project root
source offline-rag/.venv/bin/activate
python offline-rag/index_pipeline.py
```

What it does:
1. Reads all `.md` files from `offline-rag/docs/`
2. Uses LightRAG + Ollama (`llama3.2`) to extract entities and relationships
3. Uses Gemini `text-embedding-004` to embed every chunk
4. Uploads chunk nodes, entity nodes, relationships, and the vector index to Neo4j AuraDB

Typical runtime: **5–20 minutes** depending on Ollama model size and hardware.

---

## Source Documents (`docs/`)

| File | Topic |
|------|-------|
| `evacuation_sop.md` | Stadium evacuation and emergency exits |
| `accessibility_guide.md` | Wheelchair routes, sensory-friendly zones, assistive services |
| `code_of_conduct.md` | Fan code of conduct, prohibited items, re-entry rules |
| `lost_child_medical.md` | Lost child protocol, medical emergency response |
| `incident_reporting.md` | Staff incident classification and reporting procedure |
| `staff_occupancy_briefing.md` | Gate occupancy vs. fire code thresholds for organizers |

These documents are original writing for this project and are not copied from any real FIFA or venue publication.

---

## Re-running the Pipeline

If you add or update source documents:

```bash
# Delete the LightRAG working cache (forces full re-extraction)
rm -rf offline-rag/.lightrag_working/

# Re-run
python offline-rag/index_pipeline.py
```

After re-running, also re-run `build_fallback_db.js` to keep the committed fallback in sync:

```bash
node offline-rag/build_fallback_db.js
```

Then commit both the updated `index_pipeline.py` (if changed) and `backend/src/data/embedded_chunks.json`.

---

## What Is NOT in This Directory

- Ollama model weights (never committed — too large)
- The `.lightrag_working/` cache (gitignored — local extraction output)
- The raw Kaggle dataset zip (venue facts are already extracted to `backend/src/data/venues_real.json`)

---

## `.gitignore` entries for this directory

```
offline-rag/.venv/
offline-rag/.lightrag_working/
```
