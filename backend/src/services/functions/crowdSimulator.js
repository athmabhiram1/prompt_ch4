import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = fileURLToPath(new URL('.', import.meta.url))
const DATA_DIR = join(__dirname, '..', '..', 'data')

/**
 * Gets the simulated kickoff time adjusted to today's date.
 * This ensures the simulation is always running relative to a match today.
 * @param {string} baseKickoffStr
 * @returns {Date}
 */
export function getSimulatedKickoff(baseKickoffStr) {
  const kickoff = new Date(baseKickoffStr)
  const now = new Date()
  // Adjust kickoff to today, keeping the same hours and minutes
  kickoff.setFullYear(now.getFullYear(), now.getMonth(), now.getDate())
  return kickoff
}

/**
 * Calculates the crowd multiplier based on minutes to kickoff.
 * Models pre-match influx, match in progress, halftime, and egress.
 * @param {number} minutesToKickoff
 * @returns {number}
 */
export function getMultiplier(minutesToKickoff) {
  // minutesToKickoff: negative means after kickoff
  if (minutesToKickoff > 120) {
    // More than 2 hours before match
    return 0.2
  } else if (minutesToKickoff > 0) {
    // Pre-match influx (120 min to 0 min before kickoff)
    // Ramps up from 0.5 (2h before) to 3.0 (30-15m before) and drops to 1.5 at kickoff
    if (minutesToKickoff > 60) {
      // 120m to 60m: 0.5 to 1.5
      const progress = (120 - minutesToKickoff) / 60
      return 0.5 + progress * 1.0
    } else if (minutesToKickoff > 15) {
      // 60m to 15m: 1.5 to 3.0 (peak influx)
      const progress = (60 - minutesToKickoff) / 45
      return 1.5 + progress * 1.5
    } else {
      // 15m to 0m: 3.0 down to 1.8
      const progress = (15 - minutesToKickoff) / 15
      return 3.0 - progress * 1.2
    }
  } else {
    // Match started (minutesToKickoff <= 0, which means elapsedMinutes >= 0)
    const elapsedMinutes = Math.abs(minutesToKickoff)
    if (elapsedMinutes <= 45) {
      // First half: very quiet at gates
      return 0.15
    } else if (elapsedMinutes > 45 && elapsedMinutes <= 60) {
      // Halftime: sudden rush at concessions/gates for re-entry
      return 2.2
    } else if (elapsedMinutes > 60 && elapsedMinutes <= 105) {
      // Second half: quiet again
      return 0.2
    } else if (elapsedMinutes > 105 && elapsedMinutes <= 135) {
      // Post-match egress: massive peak (105m to 135m)
      const progress = (elapsedMinutes - 105) / 30
      return 1.0 + progress * 2.5 // peaks at 3.5
    } else if (elapsedMinutes > 135 && elapsedMinutes <= 180) {
      // Post-match clearance (135m to 180m)
      const progress = (elapsedMinutes - 135) / 45
      return 3.5 - progress * 3.0 // drops back to 0.5
    } else {
      // Long after match
      return 0.15
    }
  }
}

/**
 * Gets the simulated crowd state for a given venue at a specific time.
 * @param {string} venueId
 * @param {Date} [time]
 * @returns {Promise<object>}
 */
export async function getVenueCrowdState(venueId, time = new Date()) {
  const rawFeed = JSON.parse(await readFile(join(DATA_DIR, 'crowd_feed.json'), 'utf-8'))
  const venueFeed = rawFeed.venues[venueId]
  if (!venueFeed) {
    throw new Error(`Venue ${venueId} not found in crowd feed`)
  }

  const kickoffTime = getSimulatedKickoff(rawFeed.kickoffTime)
  const diffMs = kickoffTime.getTime() - time.getTime()
  const minutesToKickoff = diffMs / (60 * 1000)
  const multiplier = getMultiplier(minutesToKickoff)

  const simulatedGates = venueFeed.gates.map((g) => {
    if (g.status === 'closed') {
      return {
        id: g.id,
        density: 'low',
        waitTime: '0 min',
        peopleInQueue: 0,
        status: 'closed',
      }
    }

    const densityVal = g.baseDensity * multiplier
    let density = 'low'
    if (densityVal >= 0.6) density = 'high'
    else if (densityVal >= 0.3) density = 'medium'

    const peopleInQueue = Math.round(g.peopleInQueue * multiplier)
    const waitTimeMin = Math.round((peopleInQueue * g.waitTimeMinPer100) / 100)

    return {
      id: g.id,
      density,
      waitTime: `${waitTimeMin} min`,
      peopleInQueue,
      status: 'open',
    }
  })

  // Calculate overall density
  const totalPeople = simulatedGates.reduce((sum, g) => sum + g.peopleInQueue, 0)
  let overallDensity = 'low'
  if (totalPeople > 500) overallDensity = 'high'
  else if (totalPeople > 150) overallDensity = 'medium'

  return {
    venueId,
    timestamp: time.toISOString(),
    minutesToKickoff: Math.round(minutesToKickoff),
    gates: simulatedGates,
    overallDensity,
    totalAttendance: Math.round(
      venueFeed.totalAttendance * Math.min(1.2, Math.max(0.1, multiplier)),
    ),
  }
}
