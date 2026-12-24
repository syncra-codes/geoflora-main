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

// Here every request counts, not only the failed ones.
const counter = (windowMs, limit, keyGenerator, options) => rateLimit({
  windowMs,
  limit,
  keyGenerator,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: (_req, _res, next) =>
    next(new AppError(429, 'TOO_MANY_REQUESTS', 'Too many requests. Wait a while and try again.')),
  ...options,
})

const address = req => ipKeyGenerator(req.ip)
const account = req => String(req.auth.user._id)

// A gentle limit on the open endpoints.
export const limitPublic = perMinute => counter(60_000, perMinute, address)

// For signed-in actions that cost something each time.
export const limitByUser = perMinute => counter(60_000, perMinute, account)

export const limitRegistrations = ({ windowMs, registrationsPerIp }) => counter(windowMs, registrationsPerIp, address)

// A person spends their allowance only on sightings that were saved; an address on every try.
export const limitSightings = ({ windowMs, perUser, perIp }) => [
  counter(windowMs, perIp, address),
  counter(windowMs, perUser, account, { skipFailedRequests: true }),
]

export const limitByAddress = ({ windowMs, perIp }) =>
  limiter(windowMs, perIp, req => ipKeyGenerator(req.ip))

export const limitByEmail = ({ windowMs, perEmail }) =>
  limiter(windowMs, perEmail, req => String(req.body?.email ?? '').trim().toLowerCase())
