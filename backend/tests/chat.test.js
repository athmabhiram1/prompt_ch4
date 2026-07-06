import { describe, it, expect, vi } from 'vitest'
import { createApp } from '../src/app.js'

vi.mock('../src/services/gemini.js', () => ({
  runAssistantTurn: vi.fn(async ({ userMessage }) => ({
    reply: `Echo: ${userMessage}`,
    toolsUsed: [],
  })),
}))

const app = createApp()

async function getApp() {
  const { default: supertest } = await import('supertest')
  return supertest(app)
}

describe('POST /api/chat', () => {
  it('returns 200 with reply for valid message', async () => {
    const request = await getApp()
    const res = await request.post('/api/chat').send({ message: 'Where is Gate A?' })
    expect(res.status).toBe(200)
    expect(res.body.reply).toBe('Echo: Where is Gate A?')
    expect(res.body.toolsUsed).toEqual([])
  })

  it('returns 400 for missing message', async () => {
    const request = await getApp()
    const res = await request.post('/api/chat').send({})
    expect(res.status).toBe(400)
    expect(res.body.error.code).toBe('INVALID_INPUT')
  })

  it('returns 400 for empty message', async () => {
    const request = await getApp()
    const res = await request.post('/api/chat').send({ message: '' })
    expect(res.status).toBe(400)
    expect(res.body.error.code).toBe('INVALID_INPUT')
  })

  it('rejects non-JSON content type', async () => {
    const request = await getApp()
    const res = await request.post('/api/chat').set('Content-Type', 'text/plain').send('hello')
    expect(res.status).toBe(400)
  })

  it('accepts optional language field', async () => {
    const request = await getApp()
    const res = await request.post('/api/chat').send({ message: 'Hola', language: 'es' })
    expect(res.status).toBe(200)
    expect(res.body.reply).toBeTruthy()
  })

  it('accepts optional sessionId field', async () => {
    const request = await getApp()
    const res = await request.post('/api/chat').send({ message: 'hi', sessionId: 'abc-123' })
    expect(res.status).toBe(200)
    expect(res.body.reply).toBeTruthy()
  })
})
