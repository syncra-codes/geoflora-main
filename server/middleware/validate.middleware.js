// Checks a request body against a zod schema. Values are never echoed back.
import { AppError } from './error.middleware.js'

export const validate = schema => (req, _res, next) => {
  const result = schema.safeParse(req.body)
  if (result.success) {
    req.body = result.data
    return next()
  }
  const details = result.error.issues.map(issue => ({ field: issue.path.join('.'), message: issue.message }))
  next(new AppError(400, 'VALIDATION_ERROR', 'Check the fields and try again.', details))
}
