// Who is signed in. The access token stays in memory; the refresh token is an HttpOnly cookie.

// Only says that there may be a session, so visitors without one never call refresh.
const FLAG = 'geoflora:signed-in'

export function createAuth({ api, storage, wait, setTimer, clearTimer, onStorage }) {
  let state = { status: 'checking', user: null, ended: null }
  let timer = null
  let refreshing = null
  const listeners = new Set()

  function set(next) {
    state = next
    listeners.forEach(listener => listener())
  }

  function end(status, ended = null) {
    clearTimer(timer)
    timer = null
    api.setToken(null)
    if (status === 'signed-out') storage.removeItem(FLAG)
    set({ status, user: null, ended })
  }

  function begin({ accessToken, sessionExpiresAt, user }) {
    api.setToken(accessToken)
    storage.setItem(FLAG, '1')
    clearTimer(timer)
    timer = setTimer(() => end('signed-out', 'expired'), Math.max(0, new Date(sessionExpiresAt) - Date.now()))
    set({ status: 'signed-in', user, ended: null })
    return user
  }

  const post = (path, body) => api.request(`/portal/auth/${path}`, { method: 'POST', body, anonymous: true })

  async function renew() {
    try {
      return await post('refresh')
    } catch (error) {
      if (error.status !== 401) throw error
      // Another tab may have just replaced the cookie.
      await wait(500)
      return post('refresh')
    }
  }

  function refresh() {
    refreshing ??= renew().then(begin).finally(() => { refreshing = null })
    return refreshing
  }

  api.onUnauthorized(async () => {
    try {
      await refresh()
      return true
    } catch (error) {
      if (error.status === 401) end('signed-out', 'expired')
      return false
    }
  })

  if (onStorage) {
    onStorage(event => {
      if (event.key === FLAG && event.newValue === null && state.status === 'signed-in') {
        end('signed-out', 'signed-out')
      }
    })
  }

  const signIn = async (email, password) => begin(await post('login', { email, password }))

  return {
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },

    async restore() {
      if (!storage.getItem(FLAG)) return end('signed-out')
      try {
        await refresh()
      } catch (error) {
        // Someone may have signed in while this was waiting.
        if (state.status !== 'signed-in') end(error.status === 401 ? 'signed-out' : 'unavailable')
      }
    },

    signIn,

    // The server replaces every session, so the new one has to be taken up.
    async changePassword(currentPassword, newPassword) {
      begin(await api.request('/portal/auth/change-password', { method: 'POST', body: { currentPassword, newPassword } }))
    },

    // True when the password was replaced; false when the account did not need it.
    async setPassword(email, temporary, newPassword) {
      try {
        await signIn(email, temporary)
        return false
      } catch (error) {
        if (error.code !== 'PASSWORD_CHANGE_REQUIRED') throw error
        begin(await post('setup-password', { setupToken: error.details.setupToken, newPassword }))
        return true
      }
    },

    // Throws when the server cannot be told, so the screen never claims a sign-out that did not happen.
    async signOut() {
      await api.request('/portal/auth/logout', { method: 'POST' })
      end('signed-out', 'signed-out')
    },
  }
}
