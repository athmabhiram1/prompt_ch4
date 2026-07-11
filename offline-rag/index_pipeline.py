"""
offline-rag/index_pipeline.py
==============================
One-time, local, dev-only pipeline.
NOT deployed. NOT run on the server.

Reads source documents from offline-rag/docs/, uses LightRAG + local Ollama
for entity/relationship extraction (no token cost), and Gemini text-embedding-004
for vector generation (same embedding space as production), then writes the
resulting knowledge graph + vector index directly to Neo4j AuraDB Free.

Re-run this only if the source docs change.

Requirements (dev machine only):
  pip install lightrag-hku ollama google-genai neo4j python-dotenv

Environment variables (from .env in project root):
  GEMINI_API_KEY
  NEO4J_URI
  NEO4J_USER
  NEO4J_PASSWORD

Usage:
  python offline-rag/index_pipeline.py

See offline-rag/README.md for the full setup guide.
"""

import asyncio
import os
import sys
from pathlib import Path

# ---------------------------------------------------------------------------
# Dependency check — give a clear message before any import fails
# ---------------------------------------------------------------------------
REQUIRED = {
    "lightrag": "lightrag-hku",
    "google.genai": "google-genai",
    "neo4j": "neo4j",
    "dotenv": "python-dotenv",
}

missing = []
for module, pkg in REQUIRED.items():
    try:
        __import__(module)
    except ImportError:
        missing.append(pkg)

if missing:
    sys.exit(
        f"Missing dependencies: {', '.join(missing)}\n"
        f"Run: pip install {' '.join(missing)}"
    )

# ---------------------------------------------------------------------------
# Imports — only after dependency check passes
# ---------------------------------------------------------------------------
from dotenv import load_dotenv

# Load .env from the project root (parent of offline-rag/)
PROJECT_ROOT = Path(__file__).parent.parent
load_dotenv(PROJECT_ROOT / ".env")

import google.genai as genai
from google.genai import types as genai_types
from neo4j import GraphDatabase

# LightRAG — confirm import shape; adjust if API changes across releases
try:
    from lightrag import LightRAG, QueryParam
    from lightrag.llm.ollama import ollama_model_complete, ollama_embed
    from lightrag.utils import EmbeddingFunc
    LIGHTRAG_AVAILABLE = True
except ImportError:
    LIGHTRAG_AVAILABLE = False

# ---------------------------------------------------------------------------
# Configuration
# ---------------------------------------------------------------------------
GEMINI_API_KEY = os.environ.get("GEMINI_API_KEY", "")
NEO4J_URI = os.environ.get("NEO4J_URI", "")
NEO4J_USER = os.environ.get("NEO4J_USER", "neo4j")
NEO4J_PASSWORD = os.environ.get("NEO4J_PASSWORD", "")

DOCS_DIR = Path(__file__).parent / "docs"
LIGHTRAG_WORKING_DIR = Path(__file__).parent / ".lightrag_working"  # gitignored
OLLAMA_MODEL = "llama3.2"  # adjust to whichever model you have pulled
EMBEDDING_MODEL = "text-embedding-004"
EMBEDDING_DIM = 768

# ---------------------------------------------------------------------------
# Validation
# ---------------------------------------------------------------------------
def validate_config() -> None:
    """Validate required environment variables before running the pipeline."""
    errors = []
    if not GEMINI_API_KEY or GEMINI_API_KEY == "your_gemini_api_key_here":
        errors.append("GEMINI_API_KEY is not set")
    if not NEO4J_URI or NEO4J_URI == "your_neo4j_uri_here":
        errors.append("NEO4J_URI is not set")
    if not NEO4J_PASSWORD or NEO4J_PASSWORD == "your_neo4j_password_here":
        errors.append("NEO4J_PASSWORD is not set")
    if errors:
        sys.exit("Configuration errors:\n  " + "\n  ".join(errors))


# ---------------------------------------------------------------------------
# Gemini embedding function — used by LightRAG for vector generation
# ---------------------------------------------------------------------------
def make_gemini_embed_func() -> "EmbeddingFunc":
    """
    Returns a LightRAG-compatible embedding function backed by Gemini text-embedding-004.
    This guarantees the same embedding space in production (where Ollama is not running).
    """
    gemini_client = genai.Client(api_key=GEMINI_API_KEY)

    async def gemini_embedding(texts: list[str]) -> list[list[float]]:
        results = []
        for text in texts:
            response = gemini_client.models.embed_content(
                model=EMBEDDING_MODEL,
                contents=text,
            )
            # @google/genai SDK: embeddings[0].values
            vector = response.embeddings[0].values if response.embeddings else []
            results.append(vector)
        return results

    return EmbeddingFunc(
        embedding_dim=EMBEDDING_DIM,
        max_token_size=8192,
        func=gemini_embedding,
    )


# ---------------------------------------------------------------------------
# Neo4j upload — writes extracted entities and chunk vectors to AuraDB
# ---------------------------------------------------------------------------
def upload_to_neo4j(rag: "LightRAG") -> None:
    """
    Reads the LightRAG working directory and uploads extracted entities,
    relationships, and embedded chunks to Neo4j AuraDB.

    Creates:
      - (:Entity {name, type, description}) nodes
      - [:RELATED_TO] relationships between entities
      - (:Chunk {text, source}) nodes with 768-dim vector property
      - VECTOR INDEX 'chunk_embeddings' ON :Chunk(vector)
    """
    print("\n[Neo4j] Connecting to AuraDB...")
    driver = GraphDatabase.driver(NEO4J_URI, auth=(NEO4J_USER, NEO4J_PASSWORD))

    with driver.session() as session:
        # Ensure vector index exists (idempotent)
        session.run(
            """
            CREATE VECTOR INDEX chunk_embeddings IF NOT EXISTS
            FOR (c:Chunk) ON (c.vector)
            OPTIONS {indexConfig: {`vector.dimensions`: 768, `vector.similarity_function`: 'cosine'}}
            """
        )
        print("[Neo4j] Vector index ensured.")

        # Upload chunks from LightRAG's chunk store
        chunks_dir = LIGHTRAG_WORKING_DIR / "chunks"
        if not chunks_dir.exists():
            print("[Neo4j] No chunks directory found in working dir — skipping chunk upload.")
        else:
            import json

            chunk_files = list(chunks_dir.glob("*.json"))
            print(f"[Neo4j] Uploading {len(chunk_files)} chunks...")
            for chunk_path in chunk_files:
                chunk = json.loads(chunk_path.read_text(encoding="utf-8"))
                chunk_text = chunk.get("content", "")
                chunk_source = chunk.get("file_path", chunk_path.stem)
                chunk_vector = chunk.get("embedding", [])
                if not chunk_vector:
                    print(f"  [skip] {chunk_path.name} — no embedding")
                    continue
                session.run(
                    """
                    MERGE (c:Chunk {id: $id})
                    SET c.text = $text, c.source = $source, c.vector = $vector
                    """,
                    id=chunk_path.stem,
                    text=chunk_text,
                    source=chunk_source,
                    vector=chunk_vector,
                )
            print(f"[Neo4j] {len(chunk_files)} chunks uploaded.")

        # Upload entities from LightRAG's entity store
        entities_file = LIGHTRAG_WORKING_DIR / "graph_chunk_entity_relation.graphml"
        if not entities_file.exists():
            print("[Neo4j] No graphml file found — entity graph upload skipped.")
        else:
            print("[Neo4j] Uploading entity graph...")
            import xml.etree.ElementTree as ET

            tree = ET.parse(entities_file)
            root = tree.getroot()
            ns = {"g": "http://graphml.graphdrawing.org/graphml"}
            nodes_uploaded = 0
            edges_uploaded = 0

            for node in root.findall(".//g:node", ns):
                node_id = node.get("id", "")
                session.run(
                    "MERGE (e:Entity {id: $id}) SET e.name = $name",
                    id=node_id,
                    name=node_id,
                )
                nodes_uploaded += 1

            for edge in root.findall(".//g:edge", ns):
                src = edge.get("source", "")
                tgt = edge.get("target", "")
                session.run(
                    """
                    MATCH (a:Entity {id: $src}), (b:Entity {id: $tgt})
                    MERGE (a)-[:RELATED_TO]->(b)
                    """,
                    src=src,
                    tgt=tgt,
                )
                edges_uploaded += 1

            print(f"[Neo4j] {nodes_uploaded} entity nodes, {edges_uploaded} relationships uploaded.")

    driver.close()
    print("[Neo4j] Done. Connection closed.")


# ---------------------------------------------------------------------------
# Main pipeline
# ---------------------------------------------------------------------------
async def main() -> None:
    """Entry point for the offline knowledge graph indexing pipeline."""
    validate_config()

    if not LIGHTRAG_AVAILABLE:
        sys.exit(
            "lightrag-hku is not installed. Run: pip install lightrag-hku\n"
            "Also ensure Ollama is running locally with: ollama serve"
        )

    LIGHTRAG_WORKING_DIR.mkdir(parents=True, exist_ok=True)

    print(f"[Pipeline] Loading source documents from: {DOCS_DIR}")
    doc_files = sorted(DOCS_DIR.glob("*.md"))
    if not doc_files:
        sys.exit(f"No .md files found in {DOCS_DIR}")
    print(f"[Pipeline] Found {len(doc_files)} documents: {[f.name for f in doc_files]}")

    print(f"[Pipeline] Initializing LightRAG (Ollama={OLLAMA_MODEL}, Embedding=Gemini/{EMBEDDING_MODEL})")
    rag = LightRAG(
        working_dir=str(LIGHTRAG_WORKING_DIR),
        llm_model_func=ollama_model_complete,
        llm_model_name=OLLAMA_MODEL,
        llm_model_max_async=2,  # Conservative — avoid overwhelming Ollama
        llm_model_max_token_size=8192,
        embedding_func=make_gemini_embed_func(),
    )

    print("[Pipeline] Inserting documents into LightRAG (entity/relationship extraction via Ollama)...")
    for doc_path in doc_files:
        content = doc_path.read_text(encoding="utf-8")
        print(f"  Inserting: {doc_path.name} ({len(content)} chars)")
        await rag.ainsert(content)

    print("[Pipeline] Extraction complete. Uploading to Neo4j AuraDB...")
    upload_to_neo4j(rag)

    print("\n[Pipeline] Done! Knowledge graph is live in Neo4j AuraDB.")
    print("  - Run a test query: MATCH (c:Chunk) RETURN c.text LIMIT 5")
    print("  - Update context.md with: pipeline run date, chunk count, embedding model used.")


if __name__ == "__main__":
    asyncio.run(main())
