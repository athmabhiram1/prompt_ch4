import 'dotenv/config'
import { createApp } from '../src/app.js'

const PASS = '\x1b[32m✓\x1b[0m'
const FAIL = '\x1b[31m✗\x1b[0m'

let passed = 0
let failed = 0

async function test(name, fn) {
  try {
    await fn()
    console.log(`${PASS} ${name}`)
    passed++
  } catch (err) {
    console.log(`${FAIL} ${name}`)
    console.error(`  ${err.message}`)
    failed++
  }
}

async function request(method, path, body) {
  const app = createApp()
  const { default: supertest } = await import('supertest')
  const req = supertest(app)
  const r = method === 'GET' ? req.get(path) : req.post(path).send(body)
  return r
}

async function main() {
  console.log('\nAPI Tests\n')

  await test('GET /api/health returns 200', async () => {
    const res = await request('GET', '/api/health')
    if (res.status !== 200) throw new Error(`Expected 200, got ${res.status}`)
    if (res.body.status !== 'ok') throw new Error('Expected status ok')
  })

  await test('POST /api/chat returns 200 with valid message', async () => {
    const res = await request('POST', '/api/chat', { message: 'Where is Gate A?' })
    if (res.status !== 200) throw new Error(`Expected 200, got ${res.status}`)
    if (!res.body.reply) throw new Error('Expected reply field')
  })

  await test('POST /api/chat returns 400 for empty message', async () => {
    const res = await request('POST', '/api/chat', { message: '' })
    if (res.status !== 400) throw new Error(`Expected 400, got ${res.status}`)
    if (res.body.error.code !== 'INVALID_INPUT') throw new Error('Expected INVALID_INPUT')
  })

  await test('POST /api/chat returns 400 for missing body', async () => {
    const res = await request('POST', '/api/chat', {})
    if (res.status !== 400) throw new Error(`Expected 400, got ${res.status}`)
  })

  await test('GET /api/venues returns venue data', async () => {
    const res = await request('GET', '/api/venues')
    if (res.status !== 200) throw new Error(`Expected 200, got ${res.status}`)
    if (!res.body.venues) throw new Error('Expected venues array')
  })

  await test('GET /api/gates/gate-a returns gate', async () => {
    const res = await request('GET', '/api/gates/gate-a')
    if (res.status !== 200) throw new Error(`Expected 200, got ${res.status}`)
    if (res.body.id !== 'gate-a') throw new Error('Expected gate-a')
  })

  await test('GET /api/gates/unknown returns 404', async () => {
    const res = await request('GET', '/api/gates/unknown')
    if (res.status !== 404) throw new Error(`Expected 404, got ${res.status}`)
  })

  await test('GET /api/transport/stop-main returns stop data', async () => {
    const res = await request('GET', '/api/transport/stop-main')
    if (res.status !== 200) throw new Error(`Expected 200, got ${res.status}`)
    if (res.body.id !== 'stop-main') throw new Error('Expected stop-main')
  })

  await test('GET /api/transport/unknown returns 404', async () => {
    const res = await request('GET', '/api/transport/unknown')
    if (res.status !== 404) throw new Error(`Expected 404, got ${res.status}`)
  })

  console.log(`\n${passed} passed, ${failed} failed\n`)
  process.exit(failed > 0 ? 1 : 0)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
