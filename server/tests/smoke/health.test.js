import request from 'supertest'
import { app } from '../../app.js'

describe('app', () => {
  test('GET /health answers without opening a port', async () => {
    const res = await request(app).get('/health')
    expect(res.status).toBe(200)
    expect(res.body).toEqual({ status: 'ok', service: 'geoflora-api' })
  })

  test('unknown routes use the error envelope', async () => {
    const res = await request(app).get('/api/nope?token=abc')
    expect(res.status).toBe(404)
    expect(res.body).toEqual({ error: { code: 'NOT_FOUND', message: 'No route for GET /api/nope.' } })
  })

  test.each(['/api/flora', '/api/submissions', '/api/gis/provinces', '/api/auth/register'])(
    'the unauthenticated scaffold route %s is gone',
    async path => {
      const res = await request(app).post(path).send({})
      expect(res.status).toBe(404)
    })

  test('CORS answers a configured origin and ignores others', async () => {
    const allowed = await request(app).get('/health').set('Origin', 'http://localhost:5173')
    expect(allowed.headers['access-control-allow-origin']).toBe('http://localhost:5173')
    expect(allowed.headers['access-control-allow-credentials']).toBe('true')

    const blocked = await request(app).get('/health').set('Origin', 'http://evil.example')
    expect(blocked.headers['access-control-allow-origin']).toBeUndefined()
  })

  test('sends security headers and hides the framework', async () => {
    const res = await request(app).get('/health')
    expect(res.headers['x-content-type-options']).toBe('nosniff')
    expect(res.headers['x-powered-by']).toBeUndefined()
  })
})
