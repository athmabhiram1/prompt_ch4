import { Router } from 'express'
import { eventBus } from '../services/eventStream.js'
import { logger } from '../utils/logger.js'

const router = Router()

/**
 * GET /api/events
 * Establishes a Server-Sent Events (SSE) connection to stream real-time crowd and transit updates.
 */
router.get('/', (req, res) => {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive',
  })

  logger.info('[SSE] Client connected')

  // Send initial handshake event
  res.write(
    `data: ${JSON.stringify({ type: 'handshake', message: 'Connected to Smart Stadium SSE Stream', timestamp: new Date().toISOString() })}\n\n`,
  )

  const onUpdate = (eventPayload) => {
    if (eventPayload.type) {
      res.write(`event: ${eventPayload.type}\n`)
    }
    res.write(`data: ${JSON.stringify(eventPayload)}\n\n`)
  }

  // Subscribe to updates
  eventBus.on('update', onUpdate)

  // Keep-alive ping every 30 seconds
  const pingInterval = setInterval(() => {
    res.write(': ping\n\n')
  }, 30000)

  // Handle client disconnection
  req.on('close', () => {
    clearInterval(pingInterval)
    eventBus.off('update', onUpdate)
    logger.info('[SSE] Client disconnected')
    res.end()
  })
})

export { router as eventsRouter }
