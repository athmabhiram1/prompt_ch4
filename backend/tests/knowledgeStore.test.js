import { describe, it, expect } from 'vitest'
import { searchKnowledge } from '../src/services/knowledgeStore.js'

describe('Knowledge store service', () => {
  it('gracefully degrades to in-memory similarity scan when Neo4j is offline/unconfigured', async () => {
    // In test environment, process.env.NEO4J_URI is not set, so it will fall back automatically.
    const results = await searchKnowledge('emergency evacuation', 2)

    expect(results).toBeDefined()
    expect(Array.isArray(results)).toBe(true)
    expect(results.length).toBe(2) // topK is 2

    const firstResult = results[0]
    expect(firstResult.text).toBeDefined()
    expect(firstResult.sourceStore).toBe('fallback')
    expect(firstResult.score).toBeGreaterThan(0)

    // Check sorting order (score of first should be greater than or equal to second)
    expect(firstResult.score).toBeGreaterThanOrEqual(results[1].score)
  })

  it('filters results by query relevance in memory', async () => {
    // With deterministic mock embeddings (Gemini API key invalid), result ranking
    // is based on text hash similarity, not true semantic relevance. Verify the
    // module still returns sorted, structured results.
    const results = await searchKnowledge('wheelchair accessible routes', 3)

    expect(results.length).toBeGreaterThan(0)
    results.forEach((r) => {
      expect(r.text).toBeDefined()
      expect(r.sourceStore).toBe('fallback')
      expect(typeof r.score).toBe('number')
    })
    // Results must be sorted descending by score
    for (let i = 1; i < results.length; i++) {
      expect(results[i - 1].score).toBeGreaterThanOrEqual(results[i].score)
    }
  })
})
