import { describe, it, expect } from 'vitest'
import { cosineSimilarity, getDeterministicMockEmbedding } from '../src/utils/vectorMath.js'

describe('cosineSimilarity', () => {
  it('returns 1 for identical vectors', () => {
    const v = [1, 0, 0]
    expect(cosineSimilarity(v, v)).toBe(1)
  })

  it('returns 0 for orthogonal vectors', () => {
    expect(cosineSimilarity([1, 0, 0], [0, 1, 0])).toBe(0)
  })

  it('returns 0 when vectors have different lengths', () => {
    expect(cosineSimilarity([1, 0], [1, 0, 0])).toBe(0)
  })

  it('returns 0 for null/undefined input', () => {
    expect(cosineSimilarity(null, [1, 0])).toBe(0)
    expect(cosineSimilarity([1, 0], undefined)).toBe(0)
  })

  it('returns 0 for empty arrays', () => {
    expect(cosineSimilarity([], [])).toBe(0)
  })
})

describe('getDeterministicMockEmbedding', () => {
  it('returns a unit vector of default dimension 3072', () => {
    const v = getDeterministicMockEmbedding('test')
    expect(v.length).toBe(3072)
    const magnitude = Math.sqrt(v.reduce((sum, val) => sum + val * val, 0))
    expect(magnitude).toBeCloseTo(1, 5)
  })

  it('returns vectors with custom dimension', () => {
    const v = getDeterministicMockEmbedding('test', 128)
    expect(v.length).toBe(128)
  })

  it('returns different vectors for different text', () => {
    const v1 = getDeterministicMockEmbedding('hello')
    const v2 = getDeterministicMockEmbedding('world')
    const similarity = cosineSimilarity(v1, v2)
    expect(similarity).not.toBe(1)
  })

  it('returns same vector for same text (deterministic)', () => {
    const v1 = getDeterministicMockEmbedding('hello world')
    const v2 = getDeterministicMockEmbedding('hello world')
    expect(v1).toEqual(v2)
  })
})
