// Staged imports, over the API. Rows become records only when an Admin accepts them.
const PATH = '/portal/admin/imports'

export function createImports(api) {
  const post = (path, body) => api.request(`${PATH}/${path}`, { method: 'POST', body })

  return {
    async list(page = 1) {
      const { data, meta } = await api.request(`${PATH}?page=${page}&limit=10`)
      return { rows: data, total: meta.total }
    },
    upload(file) {
      const form = new FormData()
      form.append('file', file)
      return post('excel', form)
    },
    fetch: (plantIds, sources) => post('occurrences', { plantIds, sources }),
    get: id => api.request(`${PATH}/${encodeURIComponent(id)}`),
    accept: (id, rowIds) => post(`${encodeURIComponent(id)}/accept`, { rowIds }),
    reject: (id, rowIds) => post(`${encodeURIComponent(id)}/reject`, { rowIds }),
  }
}