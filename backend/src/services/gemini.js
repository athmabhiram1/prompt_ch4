import { GoogleGenAI } from '@google/genai'
import { logger } from '../utils/logger.js'
import { getToolDeclarations, executeFunctionCall } from './functions/index.js'

const GEMINI_API_KEY = process.env.GEMINI_API_KEY

let ai
if (GEMINI_API_KEY && GEMINI_API_KEY !== 'your_gemini_api_key_here') {
  ai = new GoogleGenAI({ apiKey: GEMINI_API_KEY })
}

const SYSTEM_PROMPT = `You are Smart Stadium AI, an assistant for the FIFA World Cup 2026. Help fans, volunteers, and staff with:
- Navigation: finding seats, gates, parking zones
- Crowd management: suggesting less crowded gates
- Transport: shuttle/metro schedules and next departures
- Accessibility: wheelchair routes and sensory-friendly zones
- Multilingual Q&A: answer questions in the user's requested language

Use the available functions to retrieve real data. When you need to translate or answer in a specific language, use the translate function. Be concise, helpful, and friendly.`

async function runAssistantTurn({ userMessage, language, sessionId: _sessionId }) {
  if (!ai) {
    throw Object.assign(new Error('Gemini API key not configured'), { statusCode: 500, code: 'UPSTREAM_ERROR' })
  }

  const tools = getToolDeclarations()
  const toolsUsed = []
  let contents = []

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

  const MAX_TURNS = 5
  let turn = 0

  while (turn < MAX_TURNS) {
    turn++

    const response = await ai.models.generateContent({
      model: 'gemini-2.0-flash-001',
      contents,
      config: {
        systemInstruction: SYSTEM_PROMPT,
        tools,
      },
    })

    const functionCalls = response.functionCalls

    if (!functionCalls || functionCalls.length === 0) {
      const reply = response.text || 'I could not process that request.'
      return { reply, toolsUsed }
    }

    for (const call of functionCalls) {
      toolsUsed.push(call.name)
      logger.info({ functionName: call.name, args: call.args }, 'Executing function call')

      let result
      try {
        result = await executeFunctionCall(call.name, call.args)
      } catch (err) {
        result = { error: err.message }
      }

      contents.push({
        role: 'user',
        parts: [
          { functionResponse: { name: call.name, response: { name: call.name, content: result } } },
        ],
      })
    }
  }

  const finalResponse = await ai.models.generateContent({
    model: 'gemini-2.0-flash-001',
    contents,
    config: { systemInstruction: SYSTEM_PROMPT },
  })

  return { reply: finalResponse.text || 'I could not process that request.', toolsUsed }
}

export { runAssistantTurn }
