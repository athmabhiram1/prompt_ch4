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
  console.log('\nSmart Stadium API Integration Tests\n')

  await test('GET /api/health returns 200', async () => {
    const res = await request('GET', '/api/health')
    if (res.status !== 200) throw new Error(`Expected 200, got ${res.status}`)
    if (res.body.status !== 'ok') throw new Error('Expected status ok')
  })

  await test('GET /api/venues returns real venue data (16 stadiums)', async () => {
    const res = await request('GET', '/api/venues')
    if (res.status !== 200) throw new Error(`Expected 200, got ${res.status}`)
    if (!res.body.venues || res.body.venues.length !== 16) {
      throw new Error(`Expected 16 venues, got ${res.body.venues?.length}`)
    }
  })

  await test('GET /api/gates/toronto-gate-a returns gate layout details', async () => {
    const res = await request('GET', '/api/gates/toronto-gate-a')
    if (res.status !== 200) throw new Error(`Expected 200, got ${res.status}`)
    if (res.body.id !== 'toronto-gate-a') throw new Error('Expected toronto-gate-a')
    if (res.body.venueId !== 'toronto') throw new Error('Expected venue toronto')
  })

  await test('GET /api/gates/unknown returns 404', async () => {
    const res = await request('GET', '/api/gates/unknown-gate-xyz')
    if (res.status !== 404) throw new Error(`Expected 404, got ${res.status}`)
  })

  await test('GET /api/transport/toronto returns departures for Toronto BMO Field', async () => {
    const res = await request('GET', '/api/transport/toronto')
    if (res.status !== 200) throw new Error(`Expected 200, got ${res.status}`)
    if (res.body.stop !== 'toronto') throw new Error('Expected stop toronto')
    if (!Array.isArray(res.body.departures)) throw new Error('Expected departures array')
  })

  await test('GET /api/transport/Union Station returns Union Station departures', async () => {
    const res = await request('GET', '/api/transport/Union Station')
    if (res.status !== 200) throw new Error(`Expected 200, got ${res.status}`)
    if (res.body.stop !== 'Union Station') throw new Error('Expected stop Union Station')
  })

  await test('GET /api/transport/unknown returns 404', async () => {
    const res = await request('GET', '/api/transport/unknown-station')
    if (res.status !== 404) throw new Error(`Expected 404, got ${res.status}`)
  })

  await test('GET /api/events connects and starts SSE stream', async () => {
    const res = await request('GET', '/api/events')
    if (res.status !== 200) throw new Error(`Expected 200, got ${res.status}`)
    if (!res.headers['content-type'].includes('text/event-stream')) {
      throw new Error(`Expected text/event-stream, got ${res.headers['content-type']}`)
    }
  })

  console.log(`\n${passed} passed, ${failed} failed\n`)
  process.exit(failed > 0 ? 1 : 0)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
