// Server configuration
import './env.js'

const variableNames = {
  mongodbUri: 'MONGODB_URI',
  jwtAccessSecret: 'JWT_ACCESS_SECRET',
  jwtRefreshSecret: 'JWT_REFRESH_SECRET',
  seedAdminEmail: 'SEED_ADMIN_EMAIL',
  seedAdminPassword: 'SEED_ADMIN_PASSWORD',
  seedAdminName: 'SEED_ADMIN_NAME',
}

// "15m", "7d" and the like, in milliseconds.
function duration(value, name) {
  const match = /^(\d+)([smhd])$/.exec(value)
  if (!match) throw new Error(`${name} must be a number followed by s, m, h or d.`)
  return Number(match[1]) * { s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000 }[match[2]]
}

export function buildConfig(env) {
  const nodeEnv = env.NODE_ENV || 'development'
  const origins = env.CORS_ORIGINS || 'http://localhost:5173,http://localhost:3000'
  return {
    nodeEnv,
    // 5000 is taken by Windows services on some machines and by AirPlay on macOS.
    port: Number(env.PORT || 5050),
    mongodbUri: nodeEnv === 'test'
      ? env.MONGODB_URI_TEST || 'mongodb://127.0.0.1:27017/geoflora_test'
      : env.MONGODB_URI,
    corsOrigins: origins.split(',').map(origin => origin.trim()).filter(Boolean),
    trustProxy: Number(env.TRUST_PROXY || 0),
    jwtAccessSecret: env.JWT_ACCESS_SECRET,
    jwtRefreshSecret: env.JWT_REFRESH_SECRET,
    portalAccessTtlMs: duration(env.JWT_PORTAL_ACCESS_TTL || '15m', 'JWT_PORTAL_ACCESS_TTL'),
    portalRefreshTtlMs: duration(env.JWT_PORTAL_REFRESH_TTL || '7d', 'JWT_PORTAL_REFRESH_TTL'),
    mobileAccessTtlMs: duration(env.JWT_MOBILE_ACCESS_TTL || '30m', 'JWT_MOBILE_ACCESS_TTL'),
    mobileRefreshTtlMs: duration(env.JWT_MOBILE_REFRESH_TTL || '30d', 'JWT_MOBILE_REFRESH_TTL'),
    // New app accounts from one address, and sightings from one person or address, in each window.
    appLimits: { windowMs: 15 * 60_000, registrationsPerIp: 20 },
    sightingLimits: { windowMs: 60 * 60_000, perUser: 10, perIp: 60 },
    // Failed attempts allowed in each window.
    rateLimits: { windowMs: 15 * 60_000, perEmail: 10, perIp: 30 },
    // Emails an Admin may send again in a minute, to stay inside a free mail plan.
    retriesPerMinute: 10,
    // Where the staff portal is, for the links in emails.
    portalUrl: (env.PORTAL_URL || 'http://localhost:5173').replace(/\/+$/, ''),
    smtp: {
      host: env.SMTP_HOST,
      port: Number(env.SMTP_PORT || 587),
      user: env.SMTP_USER,
      pass: env.SMTP_PASS,
      from: env.SMTP_FROM || env.SMTP_USER,
    },
    // Requests a minute from one address to the open endpoints.
    publicPerMinute: 300,
    mediaBucket: env.MEDIA_BUCKET_NAME || 'media',
    mediaMaxBytes: Number(env.MEDIA_MAX_BYTES || 5 * 1024 * 1024),
    importMaxBytes: 10 * 1024 * 1024,
    importMaxExpandedBytes: 100 * 1024 * 1024,
    importMaxRows: 5000,
    // One run asks for about 90 seconds; plants it did not reach are listed for another run.
    occurrence: { timeoutMs: 20_000, titleTimeoutMs: 5_000, budgetMs: 90_000, pauseMs: 1_000, maxRowsPerName: 600 },
    seedAdminEmail: env.SEED_ADMIN_EMAIL,
    seedAdminPassword: env.SEED_ADMIN_PASSWORD,
    seedAdminName: env.SEED_ADMIN_NAME,
  }
}

export function requireConfig(config, keys) {
  const missing = keys.filter(key => !config[key]).map(key => variableNames[key])
  if (missing.length) throw new Error(`Missing required environment variables: ${missing.join(', ')}.`)
}

export const config = buildConfig(process.env)

export default config
