// A signed-in staff member's own devices and credential request.
const PATH = '/portal/auth'

export function createProfile(api) {
  const post = (path, body) => api.request(`${PATH}/${path}`, { method: 'POST', body })

  return {
    sessions: async () => (await api.request(`${PATH}/sessions`)).data,
    signOutOthers: () => post('sessions/revoke-others'),
    credentialRequest: async () => (await api.request(`${PATH}/credential-request`)).request,
    requestChange({ profession, affiliation, reason, file }) {
      const form = new FormData()
      if (profession.trim()) form.append('profession', profession.trim())
      if (affiliation.trim()) form.append('affiliation', affiliation.trim())
      form.append('reason', reason.trim())
      form.append('evidence', file)
      return post('credential-request', form)
    },
  }
}
