import { describe, it, expect } from 'vitest'
import { navigationHandler } from '../src/services/functions/navigation.js'
import { crowdHandler } from '../src/services/functions/crowd.js'
import { transportHandler } from '../src/services/functions/transport.js'
import { accessibilityHandler } from '../src/services/functions/accessibility.js'
import { 
  getVenueStatusHandler, 
  reportIncidentHandler,
  getActiveIncidentsHandler,
  assignStaffToIncidentHandler
} from '../src/services/functions/staffOps.js'
import { knowledgeSearchHandler } from '../src/services/functions/knowledgeSearch.js'
import { ecoTransitHandler } from '../src/services/functions/sustainability.js'
import { halftimeQueueHandler } from '../src/services/functions/halftimeQueue.js'
import { logLostItemHandler, searchLostAndFoundHandler } from '../src/services/functions/lostAndFound.js'

describe('Navigation function', () => {
  it('returns a route for a known destination inside a venue', async () => {
    const result = await navigationHandler({ venueId: 'toronto', destination: 'Section 101' })
    expect(result.instructions).toBeDefined()
    expect(result.venueName).toBe('BMO Field')
  })

  it('returns fallback instructions for unknown destinations', async () => {
    const result = await navigationHandler({ venueId: 'toronto', destination: 'Unknown Spot' })
    expect(result.instructions).toContain('Unknown Spot')
  })
})

describe('Crowd function', () => {
  it('returns crowd data for all gates in a venue', async () => {
    const result = await crowdHandler({ venueId: 'toronto' })
    expect(result.allGates).toBeDefined()
    expect(Array.isArray(result.allGates)).toBe(true)
    expect(result.recommendation).toBeDefined()
  })

  it('returns data for a specific gate', async () => {
    const result = await crowdHandler({ venueId: 'toronto', gateId: 'toronto-gate-a' })
    expect(result.gate).toBe('toronto-gate-a')
    expect(result.density).toBeDefined()
  })

  it('returns error for unknown gate', async () => {
    const result = await crowdHandler({ venueId: 'toronto', gateId: 'ghost-gate' })
    expect(result.error).toBeDefined()
  })

  it('supports prediction for future crowd levels', async () => {
    const result = await crowdHandler({ venueId: 'toronto', minutesAhead: 30 })
    expect(result.prediction).toBe(true)
    expect(result.minutesAhead).toBe(30)
  })
})

describe('Transport function', () => {
  it('returns schedules for a known venue', async () => {
    const result = await transportHandler({ venueId: 'toronto' })
    expect(result.venueId).toBe('toronto')
    expect(result.departures.length).toBeGreaterThan(0)
  })

  it('filters by routeType', async () => {
    const result = await transportHandler({ venueId: 'toronto', routeType: 'metro' })
    expect(result.departures.every(d => d.type === 'metro')).toBe(true)
  })
})

describe('Accessibility function', () => {
  it('returns wheelchair gates and routes', async () => {
    const result = await accessibilityHandler({ venueId: 'toronto', category: 'wheelchair_route' })
    expect(result.venueId).toBe('toronto')
    expect(result.accessibleGates.length).toBeGreaterThan(0)
  })
})

describe('Staff Operations functions', () => {
  it('returns venue operations status and staffing alerts', async () => {
    const result = await getVenueStatusHandler({ venueId: 'toronto' })
    expect(result.venueId).toBe('toronto')
    expect(result.capacity).toBe(45736)
    expect(result.occupancyPercentage).toBeDefined()
    expect(result.gateStaffingDetails.length).toBeGreaterThan(0)
  })

  it('logs a new incident', async () => {
    const result = await reportIncidentHandler({
      venueId: 'toronto',
      gateId: 'toronto-gate-a',
      type: 'medical',
      notes: 'Spectator requires medical assistance for heat stroke',
    })
    expect(result.success).toBe(true)
    expect(result.incidentId).toBeDefined()
    expect(result.reportedIncident.status).toBe('dispatched')
  })

  it('gets active incidents for a venue', async () => {
    const result = await getActiveIncidentsHandler({ venueId: 'toronto' })
    expect(result.venueId).toBe('toronto')
    expect(result.incidents).toBeDefined()
    expect(result.activeIncidentsCount).toBeGreaterThanOrEqual(0)
  })

  it('assigns staff to a reported incident', async () => {
    const active = await getActiveIncidentsHandler({ venueId: 'toronto' })
    const incidentId = active.incidents[0].incidentId
    const result = await assignStaffToIncidentHandler({
      incidentId,
      stewardId: 'Steward-99'
    })
    expect(result.success).toBe(true)
    expect(result.assignedStaff).toBe('Steward-99')
    expect(result.status).toBe('responding')
  })
})

describe('Knowledge Search function', () => {
  it('searches grounded knowledge and falls back in-memory', async () => {
    const result = await knowledgeSearchHandler({ query: 'evacuation exit safety' })
    expect(result.query).toBe('evacuation exit safety')
    expect(result.results.length).toBeGreaterThan(0)
    expect(result.results[0].text).toBeDefined()
    expect(result.results[0].storeUsed).toBe('fallback')
  })
})

describe('Sustainability & Eco-Transit function', () => {
  it('calculates carbon offset and green points for public transit modes', async () => {
    const result = await ecoTransitHandler({ venueId: 'toronto', distanceKm: 15 })
    expect(result.venueId).toBe('toronto')
    expect(result.distanceKm).toBe(15)
    expect(result.baselineGasCarEmissionsGrams).toBeGreaterThan(0)
    expect(result.alternatives.length).toBeGreaterThan(0)
    expect(result.alternatives[0].greenPointsEarned).toBeDefined()
  })
})

describe('Halftime Queue function', () => {
  it('evaluates concession and restroom queues near seating sections', async () => {
    const result = await halftimeQueueHandler({ venueId: 'toronto', section: '101' })
    expect(result.seatingSection).toBe('101')
    expect(result.amenities.length).toBeGreaterThan(0)
    expect(result.recommendation).toContain('Restroom Block North') // Recommended closest & shortest restroom/concession
  })
})

describe('Lost and Found functions', () => {
  it('logs lost items and searches found inventory via semantic similarity', async () => {
    const logResult = await logLostItemHandler({
      venueId: 'toronto',
      itemType: 'phone',
      description: 'blue iphone with scratch on back',
      ownerName: 'Alice',
      contactInfo: 'alice@example.com'
    })
    expect(logResult.success).toBe(true)
    expect(logResult.reportId).toBeDefined()

    const searchResult = await searchLostAndFoundHandler({
      venueId: 'toronto',
      query: 'blue iphone 13 with cracked screen'
    })
    expect(searchResult.matches).toBeDefined()
    expect(searchResult.matches.length).toBeGreaterThanOrEqual(0)
  })
})
