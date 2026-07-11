import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { getVenueCrowdState } from './crowdSimulator.js'

const __dirname = fileURLToPath(new URL('.', import.meta.url))
const DATA_DIR = join(__dirname, '..', '..', 'data')

// In-memory incident log store for the demo
const loggedIncidents = [
  {
    incidentId: 'INC-1783700000000-101',
    venueId: 'toronto',
    gateId: 'toronto-gate-a',
    type: 'ticket_scanner_issue',
    notes: 'Gate A scanner 3 failing to read tickets. Under review.',
    timestamp: new Date(Date.now() - 30 * 60 * 1000).toISOString(),
    status: 'dispatched',
    assignedStaff: null,
  },
  {
    incidentId: 'INC-1783700000000-202',
    venueId: 'vancouver',
    gateId: 'vancouver-gate-b',
    type: 'medical',
    notes: 'Heat exhaustion reported near concession queues. Responder onsite.',
    timestamp: new Date(Date.now() - 15 * 60 * 1000).toISOString(),
    status: 'responding',
    assignedStaff: 'Steward-42',
  },
]

const staffOpsTools = [
  {
    name: 'getVenueStatus',
    description:
      'Get internal tournament operations status for a venue, including crowd occupancy vs capacity and gate staffing alerts (Staff/Organizer only).',
    parameters: {
      type: 'object',
      properties: {
        venueId: {
          type: 'string',
          description:
            'The ID of the venue (e.g. toronto, vancouver, mexico-city, new-york-nj, los-angeles)',
        },
      },
      required: ['venueId'],
    },
  },
  {
    name: 'reportIncident',
    description:
      'Log and dispatch an operational, safety, or crowd incident at a specific gate or zone (Staff/Organizer only).',
    parameters: {
      type: 'object',
      properties: {
        venueId: { type: 'string', description: 'The ID of the venue where the incident occurred' },
        gateId: {
          type: 'string',
          description: 'The gate or area ID where the incident is reported (e.g. toronto-gate-a)',
        },
        type: {
          type: 'string',
          enum: [
            'medical',
            'violence',
            'crowd_bottleneck',
            'gate_malfunction',
            'ticket_scanner_issue',
            'other',
          ],
          description: 'Category of the incident',
        },
        notes: { type: 'string', description: 'Detailed observations or actions taken' },
      },
      required: ['venueId', 'gateId', 'type', 'notes'],
    },
  },
  {
    name: 'getActiveIncidents',
    description:
      'Retrieve a list of active incidents reported at a specific venue that require resolution or dispatch actions (Staff/Organizer only).',
    parameters: {
      type: 'object',
      properties: {
        venueId: {
          type: 'string',
          description: 'The ID of the venue (e.g. toronto, vancouver, mexico-city)',
        },
      },
      required: ['venueId'],
    },
  },
  {
    name: 'assignStaffToIncident',
    description:
      'Assign a staff member or volunteer responder to a reported incident and update its status (Staff/Organizer only).',
    parameters: {
      type: 'object',
      properties: {
        incidentId: {
          type: 'string',
          description: 'The ID of the incident to assign (e.g. INC-1783700000000-101)',
        },
        stewardId: {
          type: 'string',
          description:
            'The name or ID of the staff member or volunteer being assigned (e.g. Steward-45, Supervisor-10)',
        },
      },
      required: ['incidentId', 'stewardId'],
    },
  },
]

/**
 * Handles getVenueStatus tool call.
 * Reports occupancy metrics and mocks staffing indicators.
 * @param {object} args
 * @returns {Promise<object>}
 */
async function getVenueStatusHandler(args) {
  const { venueId } = args
  const cleanVenue = venueId.toLowerCase()

  try {
    const venuesReal = JSON.parse(await readFile(join(DATA_DIR, 'venues_real.json'), 'utf-8'))
    const venue = venuesReal.find((v) => v.id.toLowerCase() === cleanVenue)

    if (!venue) {
      return { error: `Venue ${venueId} not found` }
    }

    const crowdState = await getVenueCrowdState(cleanVenue, new Date())

    // Mock gate staffing alerts based on gate parameters.
    // Rule: 1 steward per 100 people in queue.
    const gateStaffAlerts = crowdState.gates.map((g) => {
      if (g.status === 'closed') {
        return { gateId: g.id, status: 'closed', stewards: 0, requiredStewards: 0, alert: false }
      }

      // Calculate stewards based on base parameters (mocked)
      // If queue is long, maybe we are understaffed
      const required = Math.max(1, Math.ceil(g.peopleInQueue / 100))
      // Mocks: Gate A is understaffed if crowd is medium or high
      const actual =
        g.id.endsWith('gate-a') && g.peopleInQueue > 100
          ? Math.max(1, required - 2) // Understaffed
          : required

      return {
        gateId: g.id,
        status: 'open',
        currentQueue: g.peopleInQueue,
        density: g.density,
        stewards: actual,
        requiredStewards: required,
        alert: actual < required,
        alertMessage:
          actual < required
            ? `UNDERSTAFFED: Need ${required - actual} more stewards at ${g.id.toUpperCase()}`
            : null,
      }
    })

    const understaffedGates = gateStaffAlerts.filter((g) => g.alert)

    return {
      venueId,
      venueName: venue.name,
      capacity: venue.capacity,
      currentAttendance: crowdState.totalAttendance,
      occupancyPercentage: parseFloat(
        ((crowdState.totalAttendance / venue.capacity) * 100).toFixed(2),
      ),
      overallDensity: crowdState.overallDensity,
      gateStaffingDetails: gateStaffAlerts,
      operationalAlerts:
        understaffedGates.length > 0
          ? `Warning: ${understaffedGates.length} gates are currently understaffed according to fire code regulations.`
          : 'All gates operating with sufficient staffing levels.',
    }
  } catch (err) {
    return { error: err.message }
  }
}

/**
 * Handles reportIncident tool call.
 * Records incident to in-memory store and returns confirmation.
 * @param {object} args
 * @returns {Promise<object>}
 */
async function reportIncidentHandler(args) {
  const { venueId, gateId, type, notes } = args
  const incidentId = `INC-${Date.now()}-${Math.floor(Math.random() * 1000)}`

  const newIncident = {
    incidentId,
    venueId: venueId.toLowerCase(),
    gateId,
    type,
    notes,
    timestamp: new Date().toISOString(),
    status: 'dispatched',
    assignedStaff: null,
  }

  loggedIncidents.push(newIncident)

  return {
    success: true,
    incidentId,
    message: `Incident ${incidentId} logged and dispatched to Stadium Command Center. Medical or safety responders are on route.`,
    reportedIncident: newIncident,
  }
}

/**
 * Handles getActiveIncidents tool call.
 * @param {object} args
 * @returns {Promise<object>}
 */
async function getActiveIncidentsHandler(args) {
  const { venueId } = args
  const cleanVenue = venueId.toLowerCase()

  const active = loggedIncidents.filter(
    (inc) => inc.venueId === cleanVenue && inc.status !== 'resolved',
  )

  return {
    venueId,
    activeIncidentsCount: active.length,
    incidents: active,
  }
}

/**
 * Handles assignStaffToIncident tool call.
 * @param {object} args
 * @returns {Promise<object>}
 */
async function assignStaffToIncidentHandler(args) {
  const { incidentId, stewardId } = args

  const incident = loggedIncidents.find((inc) => inc.incidentId === incidentId)

  if (!incident) {
    return { error: `Incident ${incidentId} not found.` }
  }

  incident.assignedStaff = stewardId
  incident.status = 'responding'

  return {
    success: true,
    incidentId,
    assignedStaff: stewardId,
    status: incident.status,
    message: `Staff member "${stewardId}" has been successfully assigned to Incident ${incidentId}. Incident status updated to "responding".`,
  }
}

export {
  staffOpsTools,
  getVenueStatusHandler,
  reportIncidentHandler,
  getActiveIncidentsHandler,
  assignStaffToIncidentHandler,
  loggedIncidents,
}
