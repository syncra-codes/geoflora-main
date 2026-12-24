// Every error response is { error: { code, message, details? } }.
export class AppError extends Error {
  constructor(status, code, message, details) {
    super(message)
    this.status = status
    this.code = code
    this.details = details
  }
}

// Express 4 does not catch a rejected promise by itself.
export const handle = handler => (req, res, next) => handler(req, res, next).catch(next)

// Errors thrown by express.json(), keyed by their type.
const bodyErrors = {
  'entity.parse.failed': [400, 'INVALID_JSON', 'The request body is not valid JSON.'],
  'entity.too.large': [413, 'PAYLOAD_TOO_LARGE', 'The request body is too large.'],
}

function describe(err) {
  if (err instanceof AppError) return err
  if (bodyErrors[err.type]) return new AppError(...bodyErrors[err.type])
  if (err.status >= 400 && err.status < 500) return new AppError(err.status, 'BAD_REQUEST', 'The request could not be read.')
  return new AppError(500, 'INTERNAL_ERROR', 'Something went wrong on the server.')
}

export const notFoundHandler = (req, _res, next) => {
  next(new AppError(404, 'NOT_FOUND', `No route for ${req.method} ${req.path}.`))
}

export const errorHandler = (err, _req, res, next) => {
  if (res.headersSent) return next(err)
  const { status, code, message, details } = describe(err)
  if (status >= 500) console.error(err.stack ?? err)
  res.status(status).json({ error: { code, message, ...(details && { details }) } })
}
