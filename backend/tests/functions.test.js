import { describe, it, expect } from 'vitest'
import { navigationHandler } from '../src/services/functions/navigation.js'
import { crowdHandler } from '../src/services/functions/crowd.js'
import { transportHandler } from '../src/services/functions/transport.js'
import { accessibilityHandler } from '../src/services/functions/accessibility.js'

describe('Navigation function', () => {
  it('returns a route for a known destination', async () => {
    const result = await navigationHandler({ destination: 'Gate A' })
    expect(result.instructions).toBeDefined()
    expect(result.eta).toBeDefined()
  })

  it('returns fallback instructions for unknown destinations', async () => {
    const result = await navigationHandler({ destination: 'Unknown Spot' })
    expect(result.instructions).toContain('Unknown Spot')
  })
})

describe('Crowd function', () => {
  it('returns crowd data for all gates', async () => {
    const result = await crowdHandler({})
    expect(result.allGates).toBeDefined()
    expect(Array.isArray(result.allGates)).toBe(true)
    expect(result.recommendation).toBeDefined()
  })

  it('returns data for a specific gate', async () => {
    const result = await crowdHandler({ gateId: 'gate-a' })
    expect(result.gate).toBe('gate-a')
    expect(result.density).toBeDefined()
  })

  it('returns error for unknown gate', async () => {
    const result = await crowdHandler({ gateId: 'ghost-gate' })
    expect(result.error).toBeDefined()
  })
})

describe('Transport function', () => {
  it('returns schedule for a known stop', async () => {
    const result = await transportHandler({ stopId: 'stop-main' })
    expect(result.id).toBe('stop-main')
    expect(result.nextDepartures).toBeDefined()
  })

  it('returns error for unknown stop', async () => {
    const result = await transportHandler({ stopId: 'unknown-stop' })
    expect(result.error).toBeDefined()
  })
})

describe('Accessibility function', () => {
  it('returns wheelchair routes', async () => {
    const result = await accessibilityHandler({ category: 'wheelchair_route' })
    expect(result.category).toBe('wheelchair_route')
    expect(result.items.length).toBeGreaterThan(0)
  })

  it('returns sensory zones', async () => {
    const result = await accessibilityHandler({ category: 'sensory_zone' })
    expect(result.category).toBe('sensory_zone')
    expect(result.items.length).toBeGreaterThan(0)
  })

  it('returns assistive services', async () => {
    const result = await accessibilityHandler({ category: 'assistive_service' })
    expect(result.category).toBe('assistive_service')
    expect(result.items.length).toBeGreaterThan(0)
  })
})
