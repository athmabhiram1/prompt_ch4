/**
 * Computes cosine similarity (dot product) between two unit vectors.
 * @param {number[]} v1
 * @param {number[]} v2
 * @returns {number}
 */
export function cosineSimilarity(v1, v2) {
  if (!v1 || !v2 || v1.length !== v2.length) return 0
  let dotProduct = 0
  for (let i = 0; i < v1.length; i++) {
    dotProduct += v1[i] * v2[i]
  }
  return dotProduct
}

/**
 * Deterministic pseudo-random vector generator for fallback embedding queries
 * when Gemini/Ollama are unavailable.
 * @param {string} text
 * @param {number} dim - Dimension size (default 3072)
 * @returns {number[]}
 */
export function getDeterministicMockEmbedding(text, dim = 3072) {
  let hash = 0
  for (let i = 0; i < text.length; i++) {
    hash = text.charCodeAt(i) + ((hash << 5) - hash)
  }
  const vector = []
  let currentSeed = hash
  for (let i = 0; i < dim; i++) {
    currentSeed = (currentSeed * 9301 + 49297) % 233280
    vector.push(currentSeed / 233280 - 0.5)
  }
  const magnitude = Math.sqrt(vector.reduce((sum, val) => sum + val * val, 0))
  return vector.map((v) => v / (magnitude || 1))
}
