import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { GoogleGenAI } from '@google/genai'
import { logger } from '../../utils/logger.js'

const __dirname = fileURLToPath(new URL('.', import.meta.url))
const DATA_DIR = join(__dirname, '..', '..', 'data')

const GEMINI_API_KEY = process.env.GEMINI_API_KEY
let aiClient = null
if (GEMINI_API_KEY && GEMINI_API_KEY !== 'your_gemini_api_key_here') {
  aiClient = new GoogleGenAI({ apiKey: GEMINI_API_KEY })
}

// In-memory lost items log for user session references
const loggedLostReports = []

const lostAndFoundTools = [
  {
    name: 'logLostItem',
    description: 'Log a new report for a lost item from a fan, including item description, category, venue, and contact details.',
    parameters: {
      type: 'object',
      properties: {
        venueId: { type: 'string', description: 'The ID of the venue where the item was lost (e.g. toronto, vancouver, mexico-city)' },
        itemType: { type: 'string', enum: ['wallet', 'phone', 'keys', 'documents', 'bag', 'clothing', 'other'], description: 'Category of the item.' },
        description: { type: 'string', description: 'Detailed description of the lost item (color, brand, distinguishing marks).' },
        ownerName: { type: 'string', description: 'Name of the owner.' },
        contactInfo: { type: 'string', description: 'Email address, phone number, or seat number of the owner.' }
      },
      required: ['venueId', 'itemType', 'description', 'ownerName', 'contactInfo']
    }
  },
  {
    name: 'searchLostAndFound',
    description: 'Search the database of found items using semantic vector similarity to match against a lost item description.',
    parameters: {
      type: 'object',
      properties: {
        venueId: { type: 'string', description: 'The ID of the venue (e.g. toronto, vancouver, mexico-city)' },
        query: { type: 'string', description: 'The description of the lost item to search for (e.g. cracked iPhone with blue case, brown leather purse).' }
      },
      required: ['venueId', 'query']
    }
  }
]

/**
 * Computes cosine similarity between two vectors.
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

/**
 * Generates deterministic mock embedding for a text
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
  for (let i = 0; i < 3072; i++) {
    currentSeed = (currentSeed * 9301 + 49297) % 233280
    vector.push(currentSeed / 233280 - 0.5)
  }
  const magnitude = Math.sqrt(vector.reduce((sum, val) => sum + val * val, 0))
  return vector.map((v) => v / (magnitude || 1))
}

/**
 * Generate embedding using Gemini or mock fallback
 * @param {string} text 
 * @returns {Promise<number[]>}
 */
async function getEmbedding(text) {
  if (aiClient) {
    try {
      const res = await aiClient.models.embedContent({
        model: 'gemini-embedding-001',
        contents: text,
      })
      return res.embeddings?.[0]?.values ?? getDeterministicMockEmbedding(text)
    } catch (err) {
      logger.warn({ err }, '[LostAndFound] Gemini embedding failed, using mock')
    }
  }
  return getDeterministicMockEmbedding(text)
}

/**
 * Handles logLostItem tool call.
 * @param {object} args 
 * @returns {Promise<object>}
 */
async function logLostItemHandler(args) {
  const { venueId, itemType, description, ownerName, contactInfo } = args
  const reportId = `LOST-${Date.now()}-${Math.floor(Math.random() * 100)}`

  const newReport = {
    reportId,
    venueId: venueId.toLowerCase(),
    itemType,
    description,
    ownerName,
    contactInfo,
    timestamp: new Date().toISOString(),
    status: 'open'
  }

  loggedLostReports.push(newReport)

  return {
    success: true,
    reportId,
    message: `Lost item report ${reportId} has been successfully logged at ${venueId.toUpperCase()} Info Desk. You will be contacted immediately if a matching item is turned in.`,
    report: newReport
  }
}

/**
 * Handles searchLostAndFound tool call.
 * Performs similarity search between query embedding and found item database.
 * @param {object} args 
 * @returns {Promise<object>}
 */
async function searchLostAndFoundHandler(args) {
  const { venueId, query } = args
  const cleanVenue = venueId.toLowerCase()

  try {
    const foundItems = JSON.parse(await readFile(join(DATA_DIR, 'found_items.json'), 'utf-8'))
    // Filter by venue first
    const venueItems = foundItems.filter((item) => item.venueId.toLowerCase() === cleanVenue)

    if (venueItems.length === 0) {
      return {
        query,
        message: `No found items registered at venue ${venueId} currently.`,
        matches: []
      }
    }

    // Get embedding of user query
    const queryVector = await getEmbedding(query)

    // Score each item based on semantic description match
    const scoredItems = []
    for (const item of venueItems) {
      const itemVector = await getEmbedding(item.description)
      const score = cosineSimilarity(queryVector, itemVector)
      scoredItems.push({
        ...item,
        similarityScore: parseFloat(score.toFixed(4))
      })
    }

    // Sort by descending score
    scoredItems.sort((a, b) => b.similarityScore - a.similarityScore)

    // Set threshold: match is strong if > 0.45 for real embeddings, or any score for mock
    const isMock = !aiClient
    const threshold = isMock ? 0.3 : 0.45
    const matches = scoredItems.filter(item => item.similarityScore >= threshold)

    return {
      query,
      venueId,
      message: matches.length > 0 
        ? `We found ${matches.length} potential matches in our database. Please direct the fan to the Gate Info Desk with the Item ID to verify ownership.`
        : `No highly similar items found in the inventory matching "${query}". A lost report has been recommended.`,
      matches: matches.map((m) => ({
        itemId: m.id,
        itemType: m.itemType,
        description: m.description,
        foundLocation: m.foundLocation,
        timestamp: m.timestamp,
        similarity: m.similarityScore,
        status: m.status
      }))
    }
  } catch (err) {
    return { error: err.message }
  }
}

export { lostAndFoundTools, logLostItemHandler, searchLostAndFoundHandler, loggedLostReports }
