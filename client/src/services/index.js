// API services
import { createAccounts } from './accounts.service.js'
import { createApiClient } from './api.js'
import { createAuth } from './auth.service.js'
import { createGis } from './gis.service.js'
import { createImports } from './imports.service.js'
import { createNames } from './names.service.js'
import { createNotifications } from './notifications.service.js'
import { createTriage } from './triage.service.js'
import { createVerification } from './verification.service.js'
import { createPlants } from './plants.service.js'
import { createProfile } from './profile.service.js'
import { createReleases } from './releases.service.js'
import { createReviews } from './reviews.service.js'
import { createSources } from './sources.service.js'
import { createWarnings } from './warnings.service.js'

// Real sign-in only when asked for (`npm run dev:api`, or VITE_API_MODE=api).
// The hosted preview has no API, so it keeps the sample sign-in.
export const apiMode = import.meta.env.MODE === 'api' || import.meta.env.VITE_API_MODE === 'api'

export const api = createApiClient()
export const plants = createPlants(api)
export const reviews = createReviews(api)
export const gis = createGis(api)
export const triage = createTriage(api)
export const notifications = createNotifications(api)
export const verification = createVerification(api)
export const profile = createProfile(api)
export const accounts = createAccounts(api)
export const imports = createImports(api)
export const names = createNames(api)
export const releases = createReleases(api)
export const sources = createSources(api)
export const warnings = createWarnings(api)

export const auth = createAuth({
  api,
  storage: window.localStorage,
  wait: delay => new Promise(resolve => window.setTimeout(resolve, delay)),
  setTimer: (run, delay) => window.setTimeout(run, delay),
  clearTimer: id => window.clearTimeout(id),
  onStorage: handler => {
    window.addEventListener('storage', handler)
    return () => window.removeEventListener('storage', handler)
  },
})
