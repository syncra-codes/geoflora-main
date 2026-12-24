// Checks a request against a zod schema. Values are never echoed back.
import { AppError } from './error.middleware.js'

const check = (schema, from, to) => (req, _res, next) => {
  const result = schema.safeParse(req[from])
  if (result.success) {
    req[to] = result.data
    return next()
  }
  const details = result.error.issues.map(issue => ({ field: issue.path.join('.'), message: issue.message }))
  next(new AppError(400, 'VALIDATION_ERROR', 'Check the fields and try again.', details))
}

export const validate = schema => check(schema, 'body', 'body')

// The checked query goes to req.filters, leaving req.query as Express parsed it.
export const validateQuery = schema => check(schema, 'query', 'filters')
