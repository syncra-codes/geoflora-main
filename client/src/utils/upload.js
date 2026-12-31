// Client-side pre-validation matching server/config/index.js limits.
export const MEDIA_MAX_BYTES = 5 * 1024 * 1024
export const IMPORT_MAX_BYTES = 10 * 1024 * 1024

export function validateUpload(file, { maxBytes, types, extensions, label = 'file' }) {
  if (!file) return `Choose a ${label} first.`
  if (file.size > maxBytes) {
    const mb = Math.round((maxBytes / (1024 * 1024)) * 10) / 10
    return `That ${label} is larger than ${mb} MB.`
  }
  const name = String(file.name ?? '').toLowerCase()
  const extOk = !extensions?.length || extensions.some(ext => name.endsWith(ext))
  const typeOk = !types?.length || !file.type || types.includes(file.type)
  if (!extOk || !typeOk) return `Choose a supported ${label} file.`
  return null
}
