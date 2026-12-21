const knownModes = ['loading', 'empty', 'error', 'no-results']

export function isPreviewMode(search) {
  return knownModes.includes(new URLSearchParams(search).get('preview'))
}
