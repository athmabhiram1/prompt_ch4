import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import neo4j from 'neo4j-driver'
import { GoogleGenAI } from '@google/genai'
import { logger } from '../utils/logger.js'

const __dirname = fileURLToPath(new URL('.', import.meta.url))
const DATA_DIR = join(__dirname, '..', 'data')

const GEMINI_API_KEY = process.env.GEMINI_API_KEY
const NEO4J_URI = process.env.NEO4J_URI
const NEO4J_USER = process.env.NEO4J_USER || 'neo4j'
const NEO4J_PASSWORD = process.env.NEO4J_PASSWORD
const OLLAMA_URL = process.env.OLLAMA_URL || 'http://localhost:11434'

let aiClient = null
if (GEMINI_API_KEY && GEMINI_API_KEY !== 'your_gemini_api_key_here') {
  try {
    aiClient = new GoogleGenAI({ apiKey: GEMINI_API_KEY })
  } catch {
    logger.warn('[KnowledgeStore] Failed to create Gemini client')
  }
}

// Single driver instance reused across requests
let neo4jDriver = null

if (NEO4J_URI && NEO4J_URI !== 'your_neo4j_uri_here' && NEO4J_PASSWORD && NEO4J_PASSWORD !== 'your_neo4j_password_here') {
  try {
    neo4jDriver = neo4j.driver(NEO4J_URI, neo4j.auth.basic(NEO4J_USER, NEO4J_PASSWORD), {
      connectionTimeout: 5000, // 5 seconds timeout
      maxConnectionLifetime: 3 * 60 * 60 * 1000, // 3 hours
    })
    logger.info('[KnowledgeStore] Neo4j Driver initialized')
  } catch (err) {
    logger.error({ err }, '[KnowledgeStore] Failed to initialize Neo4j driver')
  }
} else {
  logger.info('[KnowledgeStore] Neo4j credentials missing or placeholder, running in fallback-only mode')
}

/**
 * Computes cosine similarity (dot product) between two unit vectors.
 * @param {number[]} v1 
 * @param {number[]} v2 
 * @returns {number}
 */
function cosineSimilarity(v1, v2) {
  if (!v1 || !v2 || v1.length !== v2.length) return 0
  let dotProduct = 0
  for (let i = 0; i < v1.length; i++) {
    dotProduct += v1[i] * v2[i]
  }
  return dotProduct
}

const EMBEDDING_DIM = 3072

/**
 * Deterministic pseudo-random vector generator for fallback embedding queries
 * when both Gemini and Ollama are unavailable.
 * @param {string} text 
 * @returns {number[]}
 */
function getDeterministicMockEmbedding(text) {
  let hash = 0
  for (let i = 0; i < text.length; i++) {
    hash = text.charCodeAt(i) + ((hash << 5) - hash)
  }
  const vector = []
  let currentSeed = hash
  for (let i = 0; i < EMBEDDING_DIM; i++) {
    currentSeed = (currentSeed * 9301 + 49297) % 233280
    vector.push(currentSeed / 233280 - 0.5)
  }
  const magnitude = Math.sqrt(vector.reduce((sum, val) => sum + val * val, 0))
  return vector.map((v) => v / (magnitude || 1))
}

/**
 * Perform vector search on the offline in-memory embedded chunks dataset.
 * @param {number[]} queryVector 
 * @param {number} topK 
 * @returns {Promise<Array<{text: string, source: string, score: number}>>}
 */
async function searchFallbackMemory(queryVector, topK) {
  try {
    const rawChunks = JSON.parse(await readFile(join(DATA_DIR, 'embedded_chunks.json'), 'utf-8'))
    const scored = rawChunks.map((chunk) => {
      const score = cosineSimilarity(queryVector, chunk.vector)
      return {
        text: chunk.text,
        source: chunk.source,
        score,
      }
    })
    // Sort descending by score
    scored.sort((a, b) => b.score - a.score)
    return scored.slice(0, topK)
  } catch (err) {
    logger.error({ err }, '[KnowledgeStore] Fallback memory search failed')
    return []
  }
}

/**
 * Get embedding vector via local Ollama qwen3-embedding model.
 * @param {string} text 
 * @returns {Promise<number[]|null>}
 */
async function getOllamaEmbedding(text) {
  try {
    const resp = await fetch(`${OLLAMA_URL}/api/embed`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: 'qwen3-embedding:0.6b', input: [text] }),
      signal: AbortSignal.timeout(5000),
    })
    if (!resp.ok) return null
    const data = await resp.json()
    return data?.embeddings?.[0] ?? null
  } catch {
    return null
  }
}

/**
 * Search the grounded knowledge base for relevant chunks.
 * Integrates Ollama / Gemini embeddings, Neo4j Vector search, and local in-memory fallback.
 * @param {string} queryText 
 * @param {number} [topK] 
 * @returns {Promise<Array<{text: string, source: string, score: number, sourceStore: string}>>}
 */
export async function searchKnowledge(queryText, topK = 3) {
  let queryVector = null

  // 1. Try Gemini embedding (deployment path with valid key)
  if (aiClient && GEMINI_API_KEY && !GEMINI_API_KEY.includes('your_')) {
    try {
      const res = await aiClient.models.embedContent({
        model: 'gemini-embedding-001',
        contents: queryText,
      })
      queryVector = res.embeddings?.[0]?.values ?? null
    } catch (err) {
      logger.warn({ err }, '[KnowledgeStore] Gemini embedding failed')
    }
  }

  // 2. Try Ollama (local dev path)
  if (!queryVector) {
    queryVector = await getOllamaEmbedding(queryText)
    if (queryVector) {
      logger.info('[KnowledgeStore] Embedding via Ollama')
    }
  }

  // 3. Fallback to deterministic mock
  if (!queryVector) {
    queryVector = getDeterministicMockEmbedding(queryText)
    logger.info('[KnowledgeStore] Using deterministic mock embedding')
  }

  // 2. Try Neo4j search if driver is available
  if (neo4jDriver) {
    let session = null
    try {
      session = neo4jDriver.session()

      // Preferred Cypher 2026.01+ SEARCH clause (subclause of MATCH).
      // Falls back to the older procedure if the Aura instance is on an earlier version.
      let records = []
      try {
        const newSyntaxQuery = `
          MATCH (chunk:Chunk)
          SEARCH chunk IN (VECTOR INDEX 'chunk_embeddings' FOR $embedding LIMIT $topK)
          SCORE AS score
          RETURN chunk.text AS text, chunk.source AS source, score
        `
        const result = await session.run(newSyntaxQuery, {
          embedding: queryVector,
          topK: neo4j.int(topK),
        })
        records = result.records
      } catch (syntaxErr) {
        // Older Aura instance: fall back to the procedure-based vector query
        logger.info('[KnowledgeStore] New SEARCH clause failed, trying legacy queryNodes procedure')
        const legacyQuery = `
          CALL db.index.vector.queryNodes('chunk_embeddings', $topK, $embedding)
          YIELD node AS chunk, score
          RETURN chunk.text AS text, chunk.source AS source, score
        `
        const result = await session.run(legacyQuery, {
          embedding: queryVector,
          topK: neo4j.int(topK),
        })
        records = result.records
      }

      const results = records.map((rec) => ({
        text: rec.get('text'),
        source: rec.get('source') || 'Neo4j Graph',
        score: rec.get('score'),
        sourceStore: 'neo4j',
      }))

      logger.info({ count: results.length }, '[KnowledgeStore] Search completed via Neo4j')
      return results
    } catch (err) {
      logger.warn({ err: err.message }, '[KnowledgeStore] Neo4j query failed, degrading to in-memory fallback')
    } finally {
      if (session) {
        await session.close()
      }
    }
  }

  // 3. Fallback path (in-memory similarity search)
  const fallbackResults = await searchFallbackMemory(queryVector, topK)
  logger.info({ count: fallbackResults.length }, '[KnowledgeStore] Search completed via local in-memory fallback')
  return fallbackResults.map((r) => ({ ...r, sourceStore: 'fallback' }))
}

/**
 * Close Neo4j driver connection.
 * @returns {Promise<void>}
 */
export async function closeKnowledgeStore() {
  if (neo4jDriver) {
    await neo4jDriver.close()
    logger.info('[KnowledgeStore] Neo4j Driver closed')
  }
}
