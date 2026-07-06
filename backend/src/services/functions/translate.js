import { GoogleGenAI } from '@google/genai'
import { logger } from '../../utils/logger.js'

const GEMINI_API_KEY = process.env.GEMINI_API_KEY
let ai
if (GEMINI_API_KEY && GEMINI_API_KEY !== 'your_gemini_api_key_here') {
  ai = new GoogleGenAI({ apiKey: GEMINI_API_KEY })
}

const translateTool = {
  name: 'translateText',
  description: 'Translate or respond to a user query in the requested language. Use this whenever the user asks a question in a non-English language or requests a specific language.',
  parameters: {
    type: 'object',
    properties: {
      text: { type: 'string', description: 'The text to translate or respond to' },
      targetLanguage: { type: 'string', description: 'The target language code (e.g., es, fr, de, ar, pt, zh, ja)' },
    },
    required: ['text', 'targetLanguage'],
  },
}

async function translateHandler(args) {
  if (!ai) {
    return { translation: args.text, note: 'Translation service not available (API key not configured)' }
  }
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.0-flash-001',
      contents: `Translate the following text to ${args.targetLanguage}. Return ONLY the translated text, no explanations:\n\n${args.text}`,
    })
    return { originalText: args.text, translatedText: response.text, language: args.targetLanguage }
  } catch (err) {
    logger.error({ err }, 'Translation failed')
    return { translation: args.text, note: 'Translation failed, returning original text' }
  }
}

export { translateTool, translateHandler }
