// Allows only http(s) links, plus same-origin /api/ paths when opted in.
export function safeHref(url, { allowRelativeApi = false } = {}) {
  if (typeof url !== 'string') return null
  const value = url.trim()
  if (!value) return null
  if (/^https?:\/\//i.test(value)) return value
  if (allowRelativeApi && /^\/api\//.test(value) && !value.startsWith('//')) return value
  return null
}
