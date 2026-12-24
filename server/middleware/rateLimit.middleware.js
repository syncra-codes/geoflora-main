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

// A gentle limit on the open endpoints. Here every request counts.
export const limitPublic = perMinute => rateLimit({
  windowMs: 60_000,
  limit: perMinute,
  keyGenerator: req => ipKeyGenerator(req.ip),
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: (_req, _res, next) =>
    next(new AppError(429, 'TOO_MANY_REQUESTS', 'Too many requests. Wait a minute and try again.')),
})

// For signed-in actions that cost something each time.
export const limitByUser = perMinute => rateLimit({
  windowMs: 60_000,
  limit: perMinute,
  keyGenerator: req => String(req.auth.user._id),
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: (_req, _res, next) =>
    next(new AppError(429, 'TOO_MANY_REQUESTS', 'Too many requests. Wait a minute and try again.')),
})

export const limitByAddress = ({ windowMs, perIp }) =>
  limiter(windowMs, perIp, req => ipKeyGenerator(req.ip))

export const limitByEmail = ({ windowMs, perEmail }) =>
  limiter(windowMs, perEmail, req => String(req.body?.email ?? '').trim().toLowerCase())
