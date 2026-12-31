// Talks to the GeoFlora API: same origin, cookies included, and one refresh when the access token runs out.
export class ApiError extends Error {
  constructor(status, code, message, details) {
    super(message)
    this.status = status
    this.code = code
    this.details = details
  }
}

// Safe URL path segment encoding for IDs from routes or user input.
export const seg = value => encodeURIComponent(String(value))

// The server's words, naming the field when it names one.
export function errorText(error) {
  const first = error.details?.[0]
  return first?.message ? `${first.field}: ${first.message}` : error.message
}

// Summary plus each detail line, without repeating details[0] when it matches error.message.
export function errorLines(error) {
  const details = Array.isArray(error?.details) ? error.details : []
  const lines = [error.message].filter(Boolean)
  for (const detail of details) {
    const text = detail?.field ? `${detail.field}: ${detail.message}` : detail?.message
    if (text && !lines.includes(text)) lines.push(text)
  }
  return lines
}

const unreachable = status => new ApiError(status, 'UNAVAILABLE', 'The server cannot be reached.')

export function createApiClient({ base = '/api', fetch = (...args) => globalThis.fetch(...args) } = {}) {
  let token = null
  let refresh = null

  // Anonymous requests (sign-in, refresh) carry no access token.
  async function send(path, { method = 'GET', body, anonymous = false, as, signal } = {}) {
    const headers = {}
    const upload = body instanceof FormData
    if (body && !upload) headers['Content-Type'] = 'application/json'
    if (token && !anonymous) headers.Authorization = `Bearer ${token}`

    let response
    try {
      response = await fetch(base + path, {
        method, headers, credentials: 'include', signal, body: body && (upload ? body : JSON.stringify(body)),
      })
    } catch (error) {
      if (error?.name === 'AbortError') throw error
      throw unreachable(0)
    }
    if (response.status === 204) return null
    // A download is handed back as it is.
    if (as === 'blob' && response.ok) return response.blob()

    const data = await response.json().catch(() => null)
    if (response.ok) return data
    if (data?.error) throw new ApiError(response.status, data.error.code, data.error.message, data.error.details)
    if (response.status >= 500) throw unreachable(response.status)
    throw new ApiError(response.status, 'REQUEST_FAILED', 'The request failed.')
  }

  return {
    setToken(value) { token = value },
    onUnauthorized(handler) { refresh = handler },
    async request(path, options = {}) {
      const used = options.anonymous ? null : token
      try {
        return await send(path, options)
      } catch (error) {
        if (error.status !== 401 || !used || !refresh) throw error
        // Another request may have refreshed while this one was waiting.
        if (token === used && !await refresh()) throw error
        return send(path, options)
      }
    },
  }
}
