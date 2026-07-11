import { describe, it, expect } from 'vitest'
import http from 'node:http'
import { createApp } from '../src/app.js'

const app = createApp()

async function getApp() {
  const { default: supertest } = await import('supertest')
  return supertest(app)
}

describe('Data routes', () => {
  it('GET /api/venues returns real venue data', async () => {
    const request = await getApp()
    const res = await request.get('/api/venues')
    expect(res.status).toBe(200)
    expect(res.body.venues).toBeDefined()
    expect(Array.isArray(res.body.venues)).toBe(true)
    expect(res.body.venues.length).toBe(16) // 16 World Cup stadiums
  })

  it('GET /api/gates/:id returns a gate inside layout', async () => {
    const request = await getApp()
    const res = await request.get('/api/gates/toronto-gate-a')
    expect(res.status).toBe(200)
    expect(res.body.id).toBe('toronto-gate-a')
    expect(res.body.venueId).toBe('toronto')
  })

  it('GET /api/gates/:id returns 404 for unknown gate', async () => {
    const request = await getApp()
    const res = await request.get('/api/gates/unknown-gate-xyz')
    expect(res.status).toBe(404)
    expect(res.body.error.code).toBe('NOT_FOUND')
  })

  it('GET /api/transport/:stop returns stop data by venue id', async () => {
    const request = await getApp()
    const res = await request.get('/api/transport/toronto')
    expect(res.status).toBe(200)
    expect(res.body.stop).toBe('toronto')
    expect(res.body.departures.length).toBeGreaterThan(0)
  })

  it('GET /api/transport/:stop returns stop data by stop name', async () => {
    const request = await getApp()
    const res = await request.get('/api/transport/Union Station')
    expect(res.status).toBe(200)
    expect(res.body.stop).toBe('Union Station')
    expect(res.body.departures.length).toBeGreaterThan(0)
  })

  it('GET /api/transport/:stop returns 404 for unknown stop', async () => {
    const request = await getApp()
    const res = await request.get('/api/transport/unknown-station')
    expect(res.status).toBe(404)
    expect(res.body.error.code).toBe('NOT_FOUND')
  })

  it('GET /api/health returns ok', async () => {
    const request = await getApp()
    const res = await request.get('/api/health')
    expect(res.status).toBe(200)
    expect(res.body.status).toBe('ok')
  })

  it('GET /api/live-scores returns cached fixtures list', async () => {
    const request = await getApp()
    const res = await request.get('/api/live-scores')
    expect(res.status).toBe(200)
    expect(res.body.fixtures).toBeDefined()
    expect(Array.isArray(res.body.fixtures)).toBe(true)
  })

  it('GET /api/live-scores/:id/stats returns stats for active match', async () => {
    const request = await getApp()
    const res = await request.get('/api/live-scores/1001/stats')
    expect(res.status).toBe(200)
    expect(res.body.fixtureId).toBe(1001)
    expect(res.body.stats).toBeDefined()
  })

  it('GET /api/live-scores/:id/stats returns 400 for non-numeric ID', async () => {
    const request = await getApp()
    const res = await request.get('/api/live-scores/invalid-id/stats')
    expect(res.status).toBe(400)
    expect(res.body.error.code).toBe('INVALID_INPUT')
  })

  it('GET /api/live-scores/:id/stats returns 404 for unknown ID', async () => {
    const request = await getApp()
    const res = await request.get('/api/live-scores/9999/stats')
    expect(res.status).toBe(404)
    expect(res.body.error.code).toBe('NOT_FOUND')
  })

  it('GET /api/events establishes SSE handshake', async () => {
    const server = http.createServer(app)
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
    const port = server.address().port

    return new Promise((resolve, reject) => {
      const req = http.get(`http://127.0.0.1:${port}/api/events`, (res) => {
        try {
          expect(res.statusCode).toBe(200)
          expect(res.headers['content-type']).toContain('text/event-stream')
          req.destroy()
          server.close(() => resolve())
        } catch (err) {
          req.destroy()
          server.close(() => reject(err))
        }
      })
      req.on('error', (err) => {
        req.destroy()
        server.close(() => resolve())
      })
    })
  })
})
