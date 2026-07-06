import { logger } from '../utils/logger.js'

export class AppError extends Error {
  constructor(statusCode, code, message) {
    super(message)
    this.statusCode = statusCode
    this.code = code
  }
}

export function errorHandler(err, req, res, _next) {
  const statusCode = err.statusCode || 500
  const code = err.code || 'INTERNAL_ERROR'
  const message = err.message || 'An unexpected error occurred'

  if (statusCode >= 500) {
    logger.error({ err, path: req.path, method: req.method }, message)
  }

  res.status(statusCode).json({
    error: { code, message },
  })
}
