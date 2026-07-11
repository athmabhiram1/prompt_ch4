import { GoogleGenAI } from '@google/genai'
import { logger } from '../../utils/logger.js'

const GEMINI_API_KEY = process.env.GEMINI_API_KEY
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-2.0-flash'

let ai
if (GEMINI_API_KEY && GEMINI_API_KEY !== 'your_gemini_api_key_here') {
  ai = new GoogleGenAI({ apiKey: GEMINI_API_KEY })
}

/** @type {import('@google/genai').FunctionDeclaration} */
const translateTool = {
  name: 'translateText',
  description:
    'Translate or respond to a user query in the requested language. Use this whenever the user asks a question in a non-English language or requests a specific language.',
  parameters: {
    type: 'object',
    properties: {
      text: { type: 'string', description: 'The text to translate or respond to' },
      targetLanguage: {
        type: 'string',
        description: 'The target language code (e.g., es, fr, de, ar, pt, zh, ja)',
      },
    },
    required: ['text', 'targetLanguage'],
  },
}

/**
 * Handles the translateText tool call.
 * Uses Gemini to translate text into the specified target language.
 * Gracefully returns the original text if the AI client is unavailable.
 * @param {object} args
 * @param {string} args.text - The source text to translate.
 * @param {string} args.targetLanguage - The BCP-47 language code to translate into.
 * @returns {Promise<object>}
 */
async function translateHandler(args) {
  if (!ai) {
    return {
      translation: args.text,
      note: 'Translation service not available (API key not configured)',
    }
  }
  try {
    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: `Translate the following text to ${args.targetLanguage}. Return ONLY the translated text, no explanations:\n\n${args.text}`,
    })
    return { originalText: args.text, translatedText: response.text, language: args.targetLanguage }
  } catch (err) {
    logger.error({ err }, 'Translation failed')
    return { translation: args.text, note: 'Translation failed, returning original text' }
  }
}

export { translateTool, translateHandler }
