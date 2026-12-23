// Role and read-only checks. Both come after requireAuth.
import { AppError } from './error.middleware.js'

export const requireRole = (...roles) => (req, _res, next) => {
  if (roles.includes(req.auth?.user.role)) return next()
  next(new AppError(403, 'FORBIDDEN', 'Your account cannot do this.'))
}

const READS = ['GET', 'HEAD', 'OPTIONS']

export function requireWriteAccess(req, _res, next) {
  if (READS.includes(req.method) || req.auth?.user.accessLevel !== 'read_only') return next()
  next(new AppError(403, 'READ_ONLY_ACCESS', 'Your account can view this but not change it.'))
}
