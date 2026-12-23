// Slows password and token guessing. Only failed requests count.
import { ipKeyGenerator, rateLimit } from 'express-rate-limit'
import { AppError } from './error.middleware.js'

const limiter = (windowMs, limit, keyGenerator) => rateLimit({
  windowMs,
  limit,
  keyGenerator,
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: (_req, _res, next) =>
    next(new AppError(429, 'TOO_MANY_ATTEMPTS', 'Too many attempts. Wait a few minutes and try again.')),
})

export const limitByAddress = ({ windowMs, perIp }) =>
  limiter(windowMs, perIp, req => ipKeyGenerator(req.ip))

export const limitByEmail = ({ windowMs, perEmail }) =>
  limiter(windowMs, perEmail, req => String(req.body?.email ?? '').trim().toLowerCase())
