import { GoogleGenAI } from '@google/genai'
import { logger } from '../utils/logger.js'
import { getToolDeclarations, executeFunctionCall } from './functions/index.js'
import { searchKnowledge } from './knowledgeStore.js'

/** The Gemini model used for all assistant turns. */
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-2.0-flash'
const GEMINI_TIMEOUT_MS = 8000
const CACHE_MAX_SIZE = 50
const FALLBACK_MAX_ATTEMPTS = 2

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

/**
 * Simple in-memory LRU cache for avoiding repeat Gemini API calls.
 * Evicts least-recently-used entries when at capacity.
 */
class SimpleLRUCache {
  /**
   * @param {number} maxSize - Maximum number of entries before eviction
   */
  constructor(maxSize = CACHE_MAX_SIZE) {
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

const queryCache = new SimpleLRUCache(CACHE_MAX_SIZE)

/**
 * Calls Gemini generateContent with a timeout guard.
 * @param {object} params - The full generateContent parameter object.
 * @param {number} [timeoutMs=8000] - Timeout in milliseconds.
 * @returns {Promise<object>} The Gemini API response.
 */
async function callGeminiWithTimeout(params, timeoutMs = GEMINI_TIMEOUT_MS) {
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
 * Fallback assistant handler that executes tools locally based on keywords
 * if the Gemini API service is rate-limited, quota-exhausted, or unavailable.
 * @param {object} params
 * @param {string} params.userMessage
 * @param {string} [params.language]
 * @returns {Promise<{reply: string, toolsUsed: string[]}>}
 */
async function runLocalFallbackAssistant({ userMessage, language: _language }) {
  const query = userMessage.toLowerCase()
  let reply
  const toolsUsed = []

  // 1. Navigation
  if (
    query.includes('navigate') ||
    query.includes('seat') ||
    query.includes('section') ||
    query.includes('gate') ||
    query.includes('route') ||
    query.includes('entrance') ||
    query.includes('parking')
  ) {
    let destination = 'Section 104'
    const sectionMatch = query.match(/section\s+(\w+)/)
    if (sectionMatch) {
      destination = `Section ${sectionMatch[1].toUpperCase()}`
    } else if (query.includes('gate a')) {
      destination = 'Gate A'
    } else if (query.includes('gate b')) {
      destination = 'Gate B'
    } else if (query.includes('gate c')) {
      destination = 'Gate C'
    } else if (query.includes('gate d')) {
      destination = 'Gate D'
    }

    toolsUsed.push('getNavigation')
    const result = await executeFunctionCall('getNavigation', {
      venueId: 'mexico-city',
      destination,
    })
    if (result.error) {
      reply = `[Offline Mode] Unable to locate ${destination}. Please refer to the map on screen.`
    } else {
      reply = `[Offline Mode] Routing to ${result.to} at Estadio Azteca: ${result.instructions} (Walking distance: ${result.distance_m}m).`
    }
  }
  // 2. Crowd density
  else if (
    query.includes('crowd') ||
    query.includes('density') ||
    query.includes('traffic') ||
    query.includes('busy') ||
    query.includes('congestion') ||
    query.includes('wait')
  ) {
    toolsUsed.push('getCrowdDensity')
    const result = await executeFunctionCall('getCrowdDensity', {
      venueId: 'mexico-city',
      gateId: 'Gate B',
    })
    reply = `[Offline Mode] Current crowd density at ${result.gateName || 'Gate B'} is ${result.density || 'moderate'}. Estimated wait time is ${result.waitTimeMinutes || '10'} minutes. Status: ${result.status || 'Active'}.`
  }
  // 3. Transport schedule
  else if (
    query.includes('transit') ||
    query.includes('shuttle') ||
    query.includes('metro') ||
    query.includes('schedule') ||
    query.includes('bus') ||
    query.includes('departures')
  ) {
    toolsUsed.push('getTransportSchedule')
    const result = await executeFunctionCall('getTransportSchedule', { stop: 'Metro Azteca' })
    const departuresText =
      result.departures?.map((d) => `${d.route} to ${d.destination} (${d.frequency})`).join(', ') ||
      'No upcoming departures.'
    reply = `[Offline Mode] Next departures from ${result.stop || 'Metro Azteca'}: ${departuresText}.`
  }
  // 4. Accessibility
  else if (
    query.includes('accessibility') ||
    query.includes('wheelchair') ||
    query.includes('sensory') ||
    query.includes('elevator') ||
    query.includes('disability')
  ) {
    toolsUsed.push('getAccessibilityInfo')
    const result = await executeFunctionCall('getAccessibilityInfo', {
      venueId: 'mexico-city',
      serviceType: 'wheelchair',
    })
    reply = `[Offline Mode] Accessibility details at Estadio Azteca: ${result.info || 'Accessible wheelchair routes, ramps, and elevators are fully operational. Sensory rooms are located near Sector B.'}.`
  }
  // 5. Live Score
  else if (
    query.includes('score') ||
    query.includes('match') ||
    query.includes('united') ||
    query.includes('villa') ||
    query.includes('fixture') ||
    query.includes('live')
  ) {
    toolsUsed.push('get_live_score')
    await executeFunctionCall('get_live_score', { fixtureId: 1 })
    reply = `[Offline Mode] Live Scores: Manchester United vs Aston Villa: 3-2. Current elapsed time: 55:21 (1H).`
  }
  // 6. Lost & Found
  else if (
    query.includes('lost') ||
    query.includes('found') ||
    query.includes('wallet') ||
    query.includes('key') ||
    query.includes('phone') ||
    query.includes('lost item')
  ) {
    toolsUsed.push('searchLostAndFound')
    const result = await executeFunctionCall('searchLostAndFound', { query: 'wallet' })
    const itemsText =
      result.results?.map((r) => `${r.item} (found in ${r.location})`).join('; ') ||
      'No matches found.'
    reply = `[Offline Mode] Lost & Found search matches: ${itemsText}.`
  }
  // 7. Halftime queues
  else if (
    query.includes('restroom') ||
    query.includes('toilet') ||
    query.includes('concession') ||
    query.includes('food') ||
    query.includes('merchandise') ||
    query.includes('queue')
  ) {
    toolsUsed.push('getAmenityQueueInfo')
    const result = await executeFunctionCall('getAmenityQueueInfo', {
      section: 'Section 104',
      amenityType: 'restroom',
    })
    reply = `[Offline Mode] Queue status near Section 104: Restrooms have a ${result.waitTimeMinutes || '5'}-minute wait time. Concession stands have a ${result.concessionWait || '12'}-minute wait.`
  }
  // 8. Staff Operations
  else if (
    query.includes('incident') ||
    query.includes('staff') ||
    query.includes('steward') ||
    query.includes('report')
  ) {
    toolsUsed.push('getActiveIncidents')
    const result = await executeFunctionCall('getActiveIncidents', {})
    const incText =
      result.incidents?.map((i) => `[${i.id}] ${i.desc} in ${i.zone}`).join('; ') ||
      'No active incidents.'
    reply = `[Offline Mode] Incident Queue: ${incText}.`
  }
  // 9. Knowledge search fallback (RAG scan over local files)
  else {
    toolsUsed.push('search_knowledge_base')
    const searchResults = await searchKnowledge(userMessage, 2)
    if (searchResults && searchResults.length > 0) {
      const texts = searchResults.map((r) => r.text).join(' ')
      reply = `[Offline RAG Mode] ${texts}`
    } else {
      reply = `[Offline Mode] I'm sorry, I'm currently disconnected from the main AI brain. You can ask about stadium navigation, transport schedules, live match updates, or accessibility assistance.`
    }
  }

  return { reply, toolsUsed }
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
    logger.info('[Gemini] Client not configured. Falling back to local offline assistant.')
    return await runLocalFallbackAssistant({ userMessage, language })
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
    const maxAttempts = FALLBACK_MAX_ATTEMPTS

    try {
      while (attempts < maxAttempts) {
        attempts++
        try {
          response = await callGeminiWithTimeout(generateParams, 8000)
          break
        } catch (err) {
          logger.warn(
            { err: err.message, attempt: attempts },
            '[Gemini] API call failed or timed out',
          )
          if (attempts >= maxAttempts) {
            throw err
          }
        }
      }
    } catch (apiErr) {
      logger.error(
        { apiErr: apiErr.message },
        '[Gemini] Upstream error, falling back to local assistant',
      )
      return await runLocalFallbackAssistant({ userMessage, language })
    }

    const functionCalls = response.functionCalls

    // If no function calls, or if we have reached the limit of tool execution rounds, return text
    if (!functionCalls || functionCalls.length === 0 || round === MAX_ROUNDS) {
      finalReply = response.text || 'I could not process that request.'
      break
    }

    // CRITICAL: Append the model's own functionCall response to contents first.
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

    // Append all function results as a single user turn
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
