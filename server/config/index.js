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
