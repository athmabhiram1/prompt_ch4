import { Router } from 'express'
import { z } from 'zod'
import { validate } from '../middleware/validate.js'

const router = Router()

const chatSchema = z.object({
  message: z.string().min(1, 'message is required').max(2000, 'message too long'),
  language: z.string().optional(),
  sessionId: z.string().optional(),
})

router.post('/', validate(chatSchema), async (req, res, next) => {
  try {
    const { message, language, sessionId } = req.validatedBody

    const { runAssistantTurn } = await import('../services/gemini.js')
    const result = await runAssistantTurn({ userMessage: message, language, sessionId })

    res.json({ reply: result.reply, toolsUsed: result.toolsUsed })
  } catch (err) {
    next(err)
  }
})

export { router as chatRouter }
