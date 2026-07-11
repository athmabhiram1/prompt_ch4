import { AppError } from './errorHandler.js'

/**
 * Express middleware factory to validate request bodies against a Zod schema.
 * On success, attaches parsed data to `req.validatedBody`.
 * On failure, passes an AppError(400, 'INVALID_INPUT', ...) to the error handler.
 * @param {import('zod').ZodSchema} schema
 * @returns {import('express').RequestHandler}
 */
export function validate(schema) {
  return (req, _res, next) => {
    const result = schema.safeParse(req.body)
    if (!result.success) {
      const message = result.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')
      return next(new AppError(400, 'INVALID_INPUT', message))
    }
    req.validatedBody = result.data
    next()
  }
}
