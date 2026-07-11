import { Router } from 'express'
import { z } from 'zod'
import { getLiveScores, getMatchStats } from '../services/liveScores.js'
import { AppError } from '../middleware/errorHandler.js'

const router = Router()

// Validate route parameter fixtureId is a numeric string
const statsParamSchema = z.object({
  fixtureId: z.string().regex(/^\d+$/, 'Fixture ID must be a numeric string'),
})

/**
 * GET /api/live-scores
 * Returns cached list of World Cup fixtures and in-progress live scores.
 */
router.get('/', async (_req, res, next) => {
  try {
    const data = await getLiveScores()
    res.json(data)
  } catch (err) {
    next(err)
  }
})

/**
 * GET /api/live-scores/:fixtureId/stats
 * Returns cached statistics (possession, shots, cards) and event list for a match.
 */
router.get('/:fixtureId/stats', async (req, res, next) => {
  try {
    const parsed = statsParamSchema.safeParse(req.params)
    if (!parsed.success) {
      throw new AppError(400, 'INVALID_INPUT', 'Fixture ID must be a valid positive integer')
    }

    const { fixtureId } = parsed.data
    const stats = await getMatchStats(fixtureId)
    
    if (stats.error) {
      return res.status(404).json({
        error: { code: 'NOT_FOUND', message: stats.error },
      })
    }

    res.json(stats)
  } catch (err) {
    next(err)
  }
})

export { router as liveScoresRouter }
