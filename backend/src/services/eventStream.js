import { EventEmitter } from 'node:events'
import { getVenueCrowdState } from './functions/crowdSimulator.js'
import { logger } from '../utils/logger.js'

class EventBus extends EventEmitter {}
export const eventBus = new EventBus()

let simulationInterval = null
const ACTIVE_VENUES = ['toronto', 'vancouver', 'mexico-city', 'new-york-nj', 'los-angeles']

// Simulate transport delay changes
const mockTransportDelays = {
  toronto: 'normal',
  vancouver: 'normal',
  'mexico-city': 'congested',
  'new-york-nj': 'minor delays',
  'los-angeles': 'normal',
}

/**
 * Randomly updates transport delay statuses for active venues.
 * Called on each SSE tick to simulate changing conditions.
 */
function updateTransportDelays() {
  const statuses = ['normal', 'minor delays', 'crowded', 'congested']
  for (const venue of ACTIVE_VENUES) {
    // 30% chance to change status
    if (Math.random() < 0.3) {
      mockTransportDelays[venue] = statuses[Math.floor(Math.random() * statuses.length)]
    }
  }
}

/**
 * Starts the background crowd and transport simulation ticking.
 * Emits updates via the event bus.
 * @param {number} [intervalMs]
 */
export function startEventSimulation(intervalMs = 10000) {
  if (simulationInterval) return

  logger.info({ intervalMs }, '[EventStream] Starting SSE background simulation')

  simulationInterval = setInterval(async () => {
    try {
      updateTransportDelays()

      const updates = []
      for (const venueId of ACTIVE_VENUES) {
        const crowdState = await getVenueCrowdState(venueId, new Date())
        updates.push({
          venueId,
          timestamp: new Date().toISOString(),
          overallDensity: crowdState.overallDensity,
          totalAttendance: crowdState.totalAttendance,
          transportDelayStatus: mockTransportDelays[venueId],
          gates: crowdState.gates.map((g) => ({
            id: g.id,
            density: g.density,
            waitTime: g.waitTime,
          })),
        })
      }

      eventBus.emit('update', {
        type: 'crowd_transport_update',
        timestamp: new Date().toISOString(),
        data: updates,
      })
    } catch (err) {
      logger.error({ err: err.message }, '[EventStream] Simulation tick failed')
    }
  }, intervalMs)
}

/**
 * Stops the background simulation.
 */
export function stopEventSimulation() {
  if (simulationInterval) {
    clearInterval(simulationInterval)
    simulationInterval = null
    logger.info('[EventStream] Stopped SSE background simulation')
  }
}
