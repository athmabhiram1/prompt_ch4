import { describe, it, expect } from 'vitest'
import { createApp } from '../src/app.js'

const app = createApp()

async function fetch(_path) {
  const { default: supertest } = await import('supertest')
  return supertest(app)
}

describe('GET /api/health', () => {
  it('returns status ok with uptime and version', async () => {
    const request = await fetch()
    const res = await request.get('/api/health')
    expect(res.status).toBe(200)
    expect(res.body.status).toBe('ok')
    expect(typeof res.body.uptime).toBe('number')
    expect(res.body.version).toBe('1.0.0')
  })
})
