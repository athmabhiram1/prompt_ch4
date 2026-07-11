import express from 'express'
import { securityMiddleware } from './middleware/security.js'
import { errorHandler } from './middleware/errorHandler.js'
import { httpLogger } from './utils/logger.js'
import { healthRouter } from './routes/health.js'
import { chatRouter } from './routes/chat.js'
import { venuesRouter } from './routes/venues.js'
import { gatesRouter } from './routes/gates.js'
import { transportRouter } from './routes/transport.js'
import { eventsRouter } from './routes/events.js'
import { liveScoresRouter } from './routes/liveScores.js'

/**
 * Creates and configures the Express application with all middleware and routes.
 * @returns {import('express').Express}
 */
function createApp() {
  const app = express()

  app.use(httpLogger)
  app.use(express.json({ limit: '10kb', type: 'application/json' }))

  securityMiddleware(app)

  app.use('/api/health', healthRouter)
  app.use('/api/chat', chatRouter)
  app.use('/api/venues', venuesRouter)
  app.use('/api/gates', gatesRouter)
  app.use('/api/transport', transportRouter)
  app.use('/api/events', eventsRouter)
  app.use('/api/live-scores', liveScoresRouter)

  app.use((_req, res) => {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Route not found' } })
  })

  app.use(errorHandler)

  return app
}

export { createApp }
