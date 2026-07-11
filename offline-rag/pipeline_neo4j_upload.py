"""
offline-rag/pipeline_neo4j_upload.py
=====================================
One-time local pipeline: chunks docs, generates embeddings via Ollama
(qwen3-embedding), uploads to Neo4j AuraDB, and writes embedded_chunks.json.

Run: python offline-rag/pipeline_neo4j_upload.py
"""

import json
import os
import sys
from pathlib import Path

# Ensure Python uses certifi's CA bundle (fixes SSL on Windows for neo4j+s:// Aura)
try:
    import certifi
    os.environ.setdefault("SSL_CERT_FILE", certifi.where())
except ImportError:
    pass

PROJECT_ROOT = Path(__file__).parent.parent

try:
    from dotenv import load_dotenv
    load_dotenv(PROJECT_ROOT / ".env")
except ImportError:
    pass

NEO4J_URI = os.environ.get("NEO4J_URI", "")
NEO4J_USER = os.environ.get("NEO4J_USER", "neo4j")
NEO4J_PASSWORD = os.environ.get("NEO4J_PASSWORD", "")

GEMINI_API_KEY = os.environ.get("GEMINI_API_KEY", "")

OLLAMA_URL = os.environ.get("OLLAMA_URL", "http://localhost:11434")
EMBED_MODEL = "qwen3-embedding:0.6b"

DOCS_DIR = Path(__file__).parent / "docs"
OUTPUT_FILE = PROJECT_ROOT / "backend" / "src" / "data" / "embedded_chunks.json"

EMBEDDING_DIM = 3072


def get_gemini_embedding(text: str) -> list[float] | None:
    """Get embedding via Gemini REST API. Returns None on failure."""
    if not GEMINI_API_KEY or GEMINI_API_KEY == "your_gemini_api_key_here":
        print("  [Gemini] No valid API key, skipping.")
        return None
    import httpx
    try:
        resp = httpx.post(
            f"https://generativelanguage.googleapis.com/v1beta/models/gemini-embedding-001:embedContent?key={GEMINI_API_KEY}",
            json={
                "model": "models/gemini-embedding-001",
                "content": {"parts": [{"text": text}]}
            },
            timeout=30,
        )
        if resp.status_code == 200:
            data = resp.json()
            values = data.get("embedding", {}).get("values")
            if values and len(values) == EMBEDDING_DIM:
                return values
        print(f"  [Gemini] Unexpected response: {resp.status_code} — {resp.text[:120]}")
    except Exception as e:
        print(f"  [Gemini] Error: {e}")
    return None


def get_ollama_embedding(text: str) -> list[float] | None:
    """Get embedding via Ollama HTTP API. Returns None on failure."""
    import httpx
    try:
        resp = httpx.post(
            f"{OLLAMA_URL}/api/embed",
            json={"model": EMBED_MODEL, "input": [text]},
            timeout=30,
        )
        if resp.status_code == 200:
            data = resp.json()
            embeddings = data.get("embeddings", [])
            if embeddings:
                return embeddings[0]
    except Exception as e:
        print(f"  [Ollama] Error: {e}")
    return None


def get_mock_embedding(text: str) -> list[float]:
    """Deterministic pseudo-random unit vector (same algo as JS fallback)."""
    h = 0
    for ch in text:
        h = ord(ch) + ((h << 5) - h)
    vec = []
    seed = h
    for _ in range(EMBEDDING_DIM):
        seed = (seed * 9301 + 49297) % 233280
        vec.append(seed / 233280 - 0.5)
    mag = sum(v * v for v in vec) ** 0.5
    return [v / (mag or 1) for v in vec]


def chunk_docs() -> list[dict]:
    """Read offline-rag/docs/*.md and return list of chunks."""
    chunks = []
    chunk_id = 1
    for md_file in sorted(DOCS_DIR.glob("*.md")):
        print(f"  Reading: {md_file.name}")
        content = md_file.read_text(encoding="utf-8")
        paragraphs = content.split("\n\n")
        current_header = ""
        for para in paragraphs:
            trimmed = para.strip()
            if not trimmed:
                continue
            if trimmed.startswith("#"):
                current_header = trimmed.lstrip("#").strip()
                continue
            chunk_text = f"[Topic: {current_header}] {trimmed}" if current_header else trimmed
            chunks.append({
                "id": f"chunk-{chunk_id}",
                "source": md_file.name,
                "text": chunk_text,
            })
            chunk_id += 1
    return chunks


def upload_to_neo4j(chunks: list[dict]) -> bool:
    """Upload chunks + vector index to Neo4j."""
    if not NEO4J_URI or not NEO4J_PASSWORD:
        print("[Neo4j] Credentials missing, skipping upload.")
        return False

    from neo4j import GraphDatabase
    driver = GraphDatabase.driver(NEO4J_URI, auth=(NEO4J_USER, NEO4J_PASSWORD))

    try:
        with driver.session() as session:
            session.run(
                "CREATE VECTOR INDEX chunk_embeddings IF NOT EXISTS "
                "FOR (c:Chunk) ON (c.vector) "
                "OPTIONS {indexConfig: {`vector.dimensions`: $dim, `vector.similarity_function`: 'cosine'}}",
                dim=EMBEDDING_DIM,
            )
            print("[Neo4j] Vector index ensured.")

            count = 0
            for ch in chunks:
                vector = ch.get("vector")
                if not vector:
                    continue
                session.run(
                    "MERGE (c:Chunk {id: $id}) SET c.text = $text, c.source = $source, c.vector = $vector",
                    id=ch["id"], text=ch["text"], source=ch["source"], vector=vector,
                )
                count += 1
            print(f"[Neo4j] {count} chunks uploaded successfully.")
        return True
    except Exception as e:
        print(f"[Neo4j] Upload failed: {e}")
        return False
    finally:
        driver.close()
        print("[Neo4j] Connection closed.")


def save_fallback(chunks: list[dict]):
    """Save embedded chunks to backend/src/data/embedded_chunks.json."""
    OUTPUT_FILE.parent.mkdir(parents=True, exist_ok=True)
    data = [
        {"id": c["id"], "source": c["source"], "text": c["text"], "vector": c["vector"]}
        for c in chunks
    ]
    OUTPUT_FILE.write_text(json.dumps(data, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"[Fallback] Saved {len(data)} chunks to {OUTPUT_FILE}")


def main():
    print("=" * 60)
    print("Smart Stadium AI — Neo4j Pipeline")
    print(f"  Docs dir:    {DOCS_DIR}")
    print(f"  Embeddings:  Gemini gemini-embedding-001 (primary) -> Ollama {EMBED_MODEL} -> mock")
    print(f"  Neo4j URI:   {NEO4J_URI or '(not set)'}")
    print("=" * 60)

    # Step 1: Chunk docs
    print("\n[1/3] Chunking documents...")
    chunks = chunk_docs()
    print(f"  Created {len(chunks)} chunks.")

    # Step 2: Generate embeddings via Gemini (fallback to Ollama, then mock)
    print(f"\n[2/3] Generating embeddings...")
    source_map = {True: None}  # track which source succeeded
    for i, ch in enumerate(chunks):
        vec = get_gemini_embedding(ch["text"])
        if vec:
            ch["vector"] = vec
            if i == 0:
                print("  [Gemini] Embedding via Gemini API")
            continue
        if i == 0:
            print("  [Gemini] Failed, trying Ollama...")
        vec = get_ollama_embedding(ch["text"])
        if vec:
            ch["vector"] = vec
            if i == 0:
                print("  [Ollama] Embedding via Ollama")
            continue
        if i == 0:
            print("  [Ollama] Failed, falling back to deterministic mock embeddings.")
        ch["vector"] = get_mock_embedding(ch["text"])
    print(f"  {len(chunks)} chunks embedded.")

    # Always save the fallback file (before Neo4j, so we have it even on failure)
    save_fallback(chunks)

    # Step 3: Upload to Neo4j
    print(f"\n[3/3] Uploading to Neo4j...")
    neo4j_ok = upload_to_neo4j(chunks)

    print("\n" + "=" * 60)
    print("Pipeline complete!")
    print(f"  Neo4j upload: {'SUCCESS' if neo4j_ok else 'SKIPPED/FAILED'}")
    print(f"  Fallback file: {OUTPUT_FILE}")
    print("=" * 60)


if __name__ == "__main__":
    main()
