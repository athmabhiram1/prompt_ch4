import { getVenueCrowdState } from './crowdSimulator.js'

const crowdTool = {
  name: 'getCrowdDensity',
  description:
    'Get the current or predicted crowd density at stadium gates, queue lengths, and wait times, with recommended alternatives.',
  parameters: {
    type: 'object',
    properties: {
      venueId: {
        type: 'string',
        description:
          'The ID of the venue (e.g. toronto, vancouver, mexico-city, new-york-nj, los-angeles)',
      },
      gateId: {
        type: 'string',
        description: 'Optional: specific gate ID to check (e.g., toronto-gate-a)',
      },
      minutesAhead: {
        type: 'number',
        description: 'Optional: number of minutes in the future to predict crowd conditions.',
      },
    },
    required: ['venueId'],
  },
}

/**
 * Handles the getCrowdDensity tool call.
 * @param {object} args
 * @returns {Promise<object>}
 */
async function crowdHandler(args) {
  const { venueId, gateId, minutesAhead } = args
  const targetTime = minutesAhead ? new Date(Date.now() + minutesAhead * 60 * 1000) : new Date()

  try {
    const crowdState = await getVenueCrowdState(venueId, targetTime)

    if (gateId) {
      const gate = crowdState.gates.find((g) => g.id.toLowerCase() === gateId.toLowerCase())
      if (!gate) {
        return { error: `Gate ${gateId} not found at venue ${venueId}` }
      }

      // Suggest alternate gate if density is not low
      const alternates = crowdState.gates.filter(
        (g) => g.id.toLowerCase() !== gateId.toLowerCase() && g.status === 'open',
      )
      // Sort by wait time
      alternates.sort((a, b) => parseInt(a.waitTime) - parseInt(b.waitTime))
      const suggestedAlternate = alternates.length > 0 ? alternates[0] : null

      return {
        venueId,
        prediction: !!minutesAhead,
        minutesAhead: minutesAhead || 0,
        gate: gate.id,
        status: gate.status,
        density: gate.density,
        waitTime: gate.waitTime,
        peopleInQueue: gate.peopleInQueue,
        suggestedAlternate: suggestedAlternate
          ? {
              gateId: suggestedAlternate.id,
              density: suggestedAlternate.density,
              waitTime: suggestedAlternate.waitTime,
            }
          : null,
      }
    }

    // Return overall state
    const openGates = crowdState.gates.filter((g) => g.status === 'open')
    openGates.sort((a, b) => parseInt(a.waitTime) - parseInt(b.waitTime))
    const bestGate = openGates.length > 0 ? openGates[0] : null

    return {
      venueId,
      prediction: !!minutesAhead,
      minutesAhead: minutesAhead || 0,
      overallDensity: crowdState.overallDensity,
      totalAttendance: crowdState.totalAttendance,
      allGates: crowdState.gates,
      recommendation: bestGate
        ? `${bestGate.id.toUpperCase()} is the least crowded with a wait time of ${bestGate.waitTime}.`
        : 'All gates are currently closed or busy.',
    }
  } catch (err) {
    return { error: err.message }
  }
}

export { crowdTool, crowdHandler }
