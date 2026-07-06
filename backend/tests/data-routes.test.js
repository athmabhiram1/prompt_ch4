import { describe, it, expect } from 'vitest'
import { createApp } from '../src/app.js'

const app = createApp()

async function getApp() {
  const { default: supertest } = await import('supertest')
  return supertest(app)
}

describe('Data routes', () => {
  it('GET /api/venues returns venue data', async () => {
    const request = await getApp()
    const res = await request.get('/api/venues')
    expect(res.status).toBe(200)
    expect(res.body.venues).toBeDefined()
    expect(Array.isArray(res.body.venues)).toBe(true)
  })

  it('GET /api/gates/:id returns a gate', async () => {
    const request = await getApp()
    const res = await request.get('/api/gates/gate-a')
    expect(res.status).toBe(200)
    expect(res.body.id).toBe('gate-a')
  })

  it('GET /api/gates/:id returns 404 for unknown gate', async () => {
    const request = await getApp()
    const res = await request.get('/api/gates/unknown')
    expect(res.status).toBe(404)
    expect(res.body.error.code).toBe('NOT_FOUND')
  })

  it('GET /api/transport/:stop returns stop data', async () => {
    const request = await getApp()
    const res = await request.get('/api/transport/stop-main')
    expect(res.status).toBe(200)
    expect(res.body.id).toBe('stop-main')
  })

  it('GET /api/transport/:stop returns 404 for unknown stop', async () => {
    const request = await getApp()
    const res = await request.get('/api/transport/unknown')
    expect(res.status).toBe(404)
    expect(res.body.error.code).toBe('NOT_FOUND')
  })

  it('GET /api/health returns ok', async () => {
    const request = await getApp()
    const res = await request.get('/api/health')
    expect(res.status).toBe(200)
    expect(res.body.status).toBe('ok')
  })
})
