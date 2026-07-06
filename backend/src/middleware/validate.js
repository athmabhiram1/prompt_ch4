import { AppError } from './errorHandler.js'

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
