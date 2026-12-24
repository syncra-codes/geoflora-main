// Publishing, rollback and version history, over the API.
const PATH = '/portal/admin/releases'

export function createReleases(api) {
  const post = (path, body) => api.request(`${PATH}/${path}`, { method: 'POST', body })

  return {
    pending: () => api.request(`${PATH}/pending`),
    async history(page) {
      const { data, meta } = await api.request(`${PATH}?page=${page}&limit=20`)
      return { rows: data, total: meta.total }
    },
    version: version => api.request(`${PATH}/${encodeURIComponent(version)}`),
    publish: ({ version, changelog, changes }) => post('publish', {
      version: version.trim(), changelog: changelog.trim(), items: changes.map(({ type, id }) => ({ type, id })),
    }),
    rollback: (version, reason) => post(`${encodeURIComponent(version)}/rollback`, { reason: reason.trim() }),
  }
}