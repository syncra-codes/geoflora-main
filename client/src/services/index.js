// API services
import { createApiClient } from './api.js'
import { createAuth } from './auth.service.js'

// Real sign-in only when asked for (`npm run dev:api`, or VITE_API_MODE=api).
// The hosted preview has no API, so it keeps the sample sign-in.
export const apiMode = import.meta.env.MODE === 'api' || import.meta.env.VITE_API_MODE === 'api'

export const api = createApiClient()

export const auth = createAuth({
  api,
  storage: window.localStorage,
  wait: delay => new Promise(resolve => window.setTimeout(resolve, delay)),
  setTimer: (run, delay) => window.setTimeout(run, delay),
  clearTimer: id => window.clearTimeout(id),
})
