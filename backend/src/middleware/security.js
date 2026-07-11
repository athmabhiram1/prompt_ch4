import helmet from 'helmet'
import cors from 'cors'
import rateLimit from 'express-rate-limit'

const FRONTEND_ORIGIN = process.env.FRONTEND_ORIGIN || 'http://localhost:5173'

/**
 * Apply security middleware (Helmet, CORS, rate limiting) to the Express app.
 * @param {import('express').Express} app
 */
function securityMiddleware(app) {
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:'],
          connectSrc: ["'self'"],
        },
      },
    }),
  )

  const allowedOrigins = ['http://localhost:5173', 'http://localhost:3000', FRONTEND_ORIGIN].filter(
    Boolean,
  )

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) return callback(null, true)
        const isAllowed = allowedOrigins.some((o) => o === origin) || origin.endsWith('.vercel.app')
        if (isAllowed) {
          callback(null, true)
        } else {
          callback(new Error(`Origin ${origin} not allowed by CORS`))
        }
      },
      methods: ['GET', 'POST'],
      allowedHeaders: ['Content-Type', 'Authorization'],
      credentials: true,
    }),
  )

  const chatLimiter = rateLimit({
    windowMs: 60 * 1000,
    limit: 20,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      error: { code: 'RATE_LIMITED', message: 'Too many requests. Please try again later.' },
    },
  })

  const liveScoresLimiter = rateLimit({
    windowMs: 60 * 1000,
    limit: 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      error: { code: 'RATE_LIMITED', message: 'Too many requests. Please try again later.' },
    },
  })

  app.use('/api/chat', chatLimiter)
  app.use('/api/live-scores', liveScoresLimiter)
}

export { securityMiddleware }
