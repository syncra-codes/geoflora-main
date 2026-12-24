// Every route the app really has, read from Express itself, so a new one cannot be left out of a test.
const mountPath = layer => (layer.regexp.fast_slash
  ? ''
  : layer.regexp.source.replace(/^\^/, '').replace('\\/?(?=\\/|$)', '').replace(/\\\//g, '/'))

export function routesOf(app) {
  const walk = (router, prefix) => router.stack.flatMap(layer => {
    if (layer.route) {
      return Object.keys(layer.route.methods).map(method => ({ method, path: `${prefix}${layer.route.path}` }))
    }
    return layer.handle.stack ? walk(layer.handle, `${prefix}${mountPath(layer)}`) : []
  })
  return walk(app._router, '')
}
