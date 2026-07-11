import { describe, it, expect } from 'vitest'
import { createApp } from '../src/app.js'

const app = createApp()

async function agent() {
  const { default: supertest } = await import('supertest')
  return supertest(app)
}

describe('Error handler', () => {
  it('returns 404 for unknown routes', async () => {
    const request = await agent()
    const res = await request.get('/api/nonexistent')
    expect(res.status).toBe(404)
    expect(res.body.error.code).toBe('NOT_FOUND')
  })

  it('returns 400 for oversized body', async () => {
    const request = await agent()
    const res = await request
      .post('/api/chat')
      .send({ message: 'x'.repeat(3000) })
    expect(res.status).toBe(400)
  })

  it('returns 400 for non-JSON body with wrong content type', async () => {
    const request = await agent()
    const res = await request
      .post('/api/chat')
      .set('Content-Type', 'text/plain')
      .send('hello')
    expect(res.status).toBe(400)
  })
})

describe('Rate limiter', () => {
  it('allows first request through chat endpoint', async () => {
    const request = await agent()
    const res = await request
      .post('/api/chat')
      .send({ message: 'hello' })
    // Either 200 or 400 for bad input, not 429
    expect([200, 400]).toContain(res.status)
    expect(res.status).not.toBe(429)
  })
})

import { startLiveScorePoll, stopLiveScorePoll } from '../src/services/liveScores.js'

describe('Live scores mock mode', () => {
  startLiveScorePoll()

  afterAll(() => stopLiveScorePoll())

  it('returns fixtures in mock mode', async () => {
    const request = await agent()
    const res = await request.get('/api/live-scores')
    expect(res.status).toBe(200)
    expect(Array.isArray(res.body.fixtures)).toBe(true)
    expect(res.body.fixtures.length).toBeGreaterThan(0)
    expect(typeof res.body.stale).toBe('boolean')
  })

  it('returns stats for a valid fixture', async () => {
    const request = await agent()
    const res = await request.get('/api/live-scores/1001/stats')
    expect(res.status).toBe(200)
    expect(res.body.fixtureId).toBe(1001)
    expect(Array.isArray(res.body.stats)).toBe(true)
  })

  it('returns 400 for non-numeric fixture ID', async () => {
    const request = await agent()
    const res = await request.get('/api/live-scores/abc/stats')
    expect(res.status).toBe(400)
  })

  it('returns 404 for unknown fixture ID', async () => {
    const request = await agent()
    const res = await request.get('/api/live-scores/9999/stats')
    expect(res.status).toBe(404)
  })
})

describe('Health endpoint', () => {
  it('returns uptime and version', async () => {
    const request = await agent()
    const res = await request.get('/api/health')
    expect(res.status).toBe(200)
    expect(res.body.status).toBe('ok')
    expect(typeof res.body.uptime).toBe('number')
    expect(res.body.version).toBe('1.0.0')
  })
})
