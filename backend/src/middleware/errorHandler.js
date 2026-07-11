import { logger } from '../utils/logger.js'

/**
 * Application-level error with typed status code and error code for API responses.
 */
export class AppError extends Error {
  /**
   * @param {number} statusCode - HTTP status code
   * @param {string} code - Machine-readable error code (e.g. 'INVALID_INPUT')
   * @param {string} message - Human-readable error description
   */
  constructor(statusCode, code, message) {
    super(message)
    this.statusCode = statusCode
    this.code = code
  }
}

/**
 * Global Express error handler. Formats errors into standard API error shape.
 * @param {Error|AppError} err
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} _next
 */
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
