import { GoogleGenAI } from '@google/genai'
import { logger } from '../utils/logger.js'
import { getToolDeclarations, executeFunctionCall } from './functions/index.js'

/** The Gemini model used for all assistant turns. */
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-2.0-flash'

let ai = null

/**
 * Returns a singleton GoogleGenAI client, or null if the API key is not configured.
 * @returns {import('@google/genai').GoogleGenAI | null}
 */
function getAiInstance() {
  if (ai) return ai
  const key = process.env.GEMINI_API_KEY
  if (key && key !== 'your_gemini_api_key_here') {
    ai = new GoogleGenAI({ apiKey: key })
    return ai
  }
  return null
}


const SYSTEM_PROMPT = `You are Smart Stadium AI, an assistant for the FIFA World Cup 2026. Help fans, organizers, volunteers, and on-ground staff with:
- Navigation: finding seats, gates, parking zones (uses getNavigation tool)
- Crowd management: suggesting less crowded gates or predicting future density (uses getCrowdDensity tool)
- Transport: shuttle/metro schedules and next departures (uses getTransportSchedule tool)
- Accessibility: wheelchair routes and sensory-friendly zones (uses getAccessibilityInfo tool)
- Grounded Knowledge Search: search stadium policies, safety guidelines, and lost-child protocols (uses search_knowledge_base tool)
- Staff/Organizer Operations: get venue occupancy metrics, log operational incidents, retrieve active incidents, or assign stewards to incidents (uses getVenueStatus, reportIncident, getActiveIncidents, and assignStaffToIncident tools)
- Live Scores & Match Stats: current live scores, match status, and in-game statistics (uses get_live_score tool)
- Sustainability & Eco-Transit: suggest low-carbon transit alternatives and calculate carbon offset/Green Points (uses getEcoTransitInfo tool)
- Halftime Queue Monitoring: predict queue length/wait times for restrooms, concessions, and merchandise stands near specific sections (uses getAmenityQueueInfo tool)
- Lost & Found: log lost items and search found inventory via semantic matching (uses logLostItem and searchLostAndFound tools)

Always use the available tools to retrieve the most up-to-date and grounded information. If a user asks a question in a non-English language or asks for translation, use translateText tool. Be concise, professional, and friendly.`

// Simple in-memory LRU Cache to avoid repeat API calls
class SimpleLRUCache {
  constructor(maxSize = 50) {
    this.maxSize = maxSize
    this.cache = new Map()
  }

  get(key) {
    if (!this.cache.has(key)) return null
    const val = this.cache.get(key)
    this.cache.delete(key)
    this.cache.set(key, val) // Refresh usage
    return val
  }

  set(key, value) {
    if (this.cache.has(key)) {
      this.cache.delete(key)
    } else if (this.cache.size >= this.maxSize) {
      const firstKey = this.cache.keys().next().value
      this.cache.delete(firstKey)
    }
    this.cache.set(key, value)
  }
}

const queryCache = new SimpleLRUCache(50)

/**
 * Calls Gemini generateContent with a timeout guard.
 * @param {object} params - The full generateContent parameter object.
 * @param {number} [timeoutMs=8000] - Timeout in milliseconds.
 * @returns {Promise<object>} The Gemini API response.
 */
async function callGeminiWithTimeout(params, timeoutMs = 8000) {
  const apiCall = ai.models.generateContent(params)
  
  let timeoutId
  const timeoutPromise = new Promise((_, reject) => {
    timeoutId = setTimeout(() => {
      reject(new Error('Gemini API call timed out'))
    }, timeoutMs)
  })

  return Promise.race([apiCall, timeoutPromise]).finally(() => clearTimeout(timeoutId))
}

/**
 * Runs a single turn of the assistant, executing Gemini's tool-calling loop.
 * Enforces a hard cap of 2 tool-call rounds to protect API quota.
 * Uses an LRU cache keyed on (sessionId, normalizedMessage) to avoid repeat calls.
 * @param {object} params
 * @param {string} params.userMessage - The user's message text.
 * @param {string} [params.language] - Optional BCP-47 language tag (e.g. 'es', 'fr').
 * @param {string} [params.sessionId] - Optional session ID for caching.
 * @returns {Promise<{reply: string, toolsUsed: string[]}>}
 */
async function runAssistantTurn({ userMessage, language, sessionId }) {
  const client = getAiInstance()
  if (!client) {
    throw Object.assign(new Error('Gemini API key not configured'), { statusCode: 500, code: 'UPSTREAM_ERROR' })
  }

  const cacheKey = `${sessionId || 'default'}:${userMessage.trim().toLowerCase()}`
  const cachedResponse = queryCache.get(cacheKey)
  if (cachedResponse) {
    logger.info({ cacheKey }, '[Gemini] Cache hit')
    return cachedResponse
  }

  const tools = getToolDeclarations()
  const toolsUsed = []
  const contents = []

  if (language) {
    contents.push({
      role: 'user',
      parts: [{ text: `[Language: ${language}] ${userMessage}` }],
    })
  } else {
    contents.push({
      role: 'user',
      parts: [{ text: userMessage }],
    })
  }

  const MAX_ROUNDS = 2
  let round = 0
  let finalReply = null

  while (round <= MAX_ROUNDS) {
    // If we've reached max rounds, disable tools to force a final text response.
    const activeTools = round < MAX_ROUNDS ? tools : undefined

    const generateParams = {
      model: GEMINI_MODEL,
      contents,
      config: {
        systemInstruction: SYSTEM_PROMPT,
        tools: activeTools,
      },
    }

    let response
    let attempts = 0
    const maxAttempts = 2

    while (attempts < maxAttempts) {
      attempts++
      try {
        response = await callGeminiWithTimeout(generateParams, 8000)
        break
      } catch (err) {
        logger.warn({ err: err.message, attempt: attempts }, '[Gemini] API call failed or timed out')
        if (attempts >= maxAttempts) {
          throw Object.assign(new Error('Failed to contact Gemini after retry'), {
            statusCode: 502,
            code: 'UPSTREAM_ERROR',
          })
        }
      }
    }

    const functionCalls = response.functionCalls

    // If no function calls, or if we have reached the limit of tool execution rounds, return text
    if (!functionCalls || functionCalls.length === 0 || round === MAX_ROUNDS) {
      finalReply = response.text || 'I could not process that request.'
      break
    }

    // CRITICAL: Append the model's own functionCall response to contents first.
    // Without this step the conversation history is broken — on the next turn, Gemini
    // receives function results with no record of having requested them.
    contents.push({
      role: 'model',
      parts: functionCalls.map((call) => ({
        functionCall: { name: call.name, args: call.args },
      })),
    })

    round++

    // Execute all function calls and collect their results
    const functionResponseParts = []
    for (const call of functionCalls) {
      toolsUsed.push(call.name)
      logger.info({ functionName: call.name, args: call.args, round }, 'Executing function call')

      let result
      try {
        result = await executeFunctionCall(call.name, call.args)
      } catch (err) {
        result = { error: err.message }
      }

      functionResponseParts.push({
        functionResponse: { name: call.name, response: { output: result } },
      })
    }

    // Append all function results as a single user turn (correct multi-function pattern)
    contents.push({
      role: 'user',
      parts: functionResponseParts,
    })
  }

  const resultPayload = { reply: finalReply, toolsUsed }
  // Cache the response
  queryCache.set(cacheKey, resultPayload)
  return resultPayload
}

export { runAssistantTurn, queryCache }
