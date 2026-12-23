import { jest } from '@jest/globals'
import express from 'express'
import request from 'supertest'
import { AppError, errorHandler } from '../../middleware/error.middleware.js'

const app = express()
app.use(express.json({ limit: '50b' }))
app.post('/echo', (req, res) => res.json(req.body))
app.get('/taken', () => {
  throw new AppError(409, 'CONFLICT', 'That name is taken.', [{ field: 'name', message: 'Already used.' }])
})
app.get('/crash', () => { throw new Error('password=hunter2 leaked from the database') })
app.use(errorHandler)

describe('errorHandler', () => {
  test('keeps the status, code and details of an AppError', async () => {
    const res = await request(app).get('/taken')
    expect(res.status).toBe(409)
    expect(res.body).toEqual({
      error: { code: 'CONFLICT', message: 'That name is taken.', details: [{ field: 'name', message: 'Already used.' }] },
    })
  })

  test('hides the message and stack of an unexpected error and logs it', async () => {
    const log = jest.spyOn(console, 'error').mockImplementation(() => {})
    const res = await request(app).get('/crash')
    expect(res.status).toBe(500)
    expect(res.body).toEqual({ error: { code: 'INTERNAL_ERROR', message: 'Something went wrong on the server.' } })
    expect(log).toHaveBeenCalledTimes(1)
    log.mockRestore()
  })

  test('reports malformed JSON as a 400', async () => {
    const res = await request(app).post('/echo').set('Content-Type', 'application/json').send('{"name":')
    expect(res.status).toBe(400)
    expect(res.body.error.code).toBe('INVALID_JSON')
  })

  test('reports an oversized body as a 413', async () => {
    const res = await request(app).post('/echo').send({ name: 'x'.repeat(100) })
    expect(res.status).toBe(413)
    expect(res.body.error.code).toBe('PAYLOAD_TOO_LARGE')
  })
})
