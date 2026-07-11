import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { getMultiplier, getSimulatedKickoff } from './crowdSimulator.js'

const __dirname = fileURLToPath(new URL('.', import.meta.url))
const DATA_DIR = join(__dirname, '..', '..', 'data')

const halftimeQueueTool = {
  name: 'getAmenityQueueInfo',
  description:
    'Predict restroom, concession stand, and merchandise queue lengths and wait times near a specific seating section, providing recommendations for the shortest queues.',
  parameters: {
    type: 'object',
    properties: {
      venueId: {
        type: 'string',
        description:
          'The ID of the venue (e.g. toronto, vancouver, mexico-city, new-york-nj, los-angeles)',
      },
      section: {
        type: 'string',
        description:
          "The fan's current seating section or zone (e.g. 101, 201, Lower-East, 100-Level)",
      },
      amenityType: {
        type: 'string',
        enum: ['restroom', 'concessions', 'merchandise'],
        description: 'Optional: Filter by specific amenity type.',
      },
    },
    required: ['venueId', 'section'],
  },
}

// Mock amenities list near stadium sections
const MOCK_AMENITIES = {
  toronto: [
    {
      id: 't-rest-1',
      name: 'Restroom Block North (Gate A)',
      type: 'restroom',
      baseWaitTimeMin: 4,
      baseQueue: 10,
      sections: ['101', '102', '103'],
    },
    {
      id: 't-rest-2',
      name: 'Restroom Block East (Gate B)',
      type: 'restroom',
      baseWaitTimeMin: 7,
      baseQueue: 18,
      sections: ['104', '105', '106'],
    },
    {
      id: 't-conc-1',
      name: 'Poutine & Beer Corner (Sec 101)',
      type: 'concessions',
      baseWaitTimeMin: 9,
      baseQueue: 25,
      sections: ['101', '102', '103'],
    },
    {
      id: 't-conc-2',
      name: 'Maple Leaf Grill (Sec 104)',
      type: 'concessions',
      baseWaitTimeMin: 6,
      baseQueue: 15,
      sections: ['104', '105', '106'],
    },
    {
      id: 't-merch-1',
      name: 'Official Fan Store Express (Sec 102)',
      type: 'merchandise',
      baseWaitTimeMin: 8,
      baseQueue: 20,
      sections: ['101', '102', '103', '104'],
    },
  ],
  vancouver: [
    {
      id: 'v-rest-1',
      name: 'SkyLevel Restrooms West',
      type: 'restroom',
      baseWaitTimeMin: 5,
      baseQueue: 12,
      sections: ['201', '202', '203'],
    },
    {
      id: 'v-rest-2',
      name: 'SkyLevel Restrooms East',
      type: 'restroom',
      baseWaitTimeMin: 8,
      baseQueue: 20,
      sections: ['204', '205', '206'],
    },
    {
      id: 'v-conc-1',
      name: 'Pacific Salmon Burgers (Sec 201)',
      type: 'concessions',
      baseWaitTimeMin: 10,
      baseQueue: 30,
      sections: ['201', '202', '203'],
    },
    {
      id: 'v-conc-2',
      name: 'Rain City Eats (Sec 204)',
      type: 'concessions',
      baseWaitTimeMin: 5,
      baseQueue: 14,
      sections: ['204', '205', '206'],
    },
    {
      id: 'v-merch-1',
      name: 'Cascadia Fan Hub (Sec 202)',
      type: 'merchandise',
      baseWaitTimeMin: 7,
      baseQueue: 18,
      sections: ['201', '202', '203', '204'],
    },
  ],
  'mexico-city': [
    {
      id: 'm-rest-1',
      name: 'Sanitarios Nivel Bajo (Este)',
      type: 'restroom',
      baseWaitTimeMin: 6,
      baseQueue: 15,
      sections: ['lower-east', 'upper-east'],
    },
    {
      id: 'm-rest-2',
      name: 'Sanitarios Nivel Bajo (Oeste)',
      type: 'restroom',
      baseWaitTimeMin: 8,
      baseQueue: 22,
      sections: ['lower-west', 'upper-west'],
    },
    {
      id: 'm-conc-1',
      name: 'Tacos el Azteca (Sec Este)',
      type: 'concessions',
      baseWaitTimeMin: 12,
      baseQueue: 35,
      sections: ['lower-east', 'upper-east'],
    },
    {
      id: 'm-conc-2',
      name: 'Quesadillas del Estadio (Sec Oeste)',
      type: 'concessions',
      baseWaitTimeMin: 6,
      baseQueue: 16,
      sections: ['lower-west', 'upper-west'],
    },
    {
      id: 'm-merch-1',
      name: 'Tienda Oficial Azteca (Entrada Principal)',
      type: 'merchandise',
      baseWaitTimeMin: 9,
      baseQueue: 24,
      sections: ['lower-east', 'lower-west'],
    },
  ],
}

// Global fallback for any other venue
const DEFAULT_AMENITIES = [
  {
    id: 'def-rest-1',
    name: 'Concourse Restrooms A',
    type: 'restroom',
    baseWaitTimeMin: 5,
    baseQueue: 12,
  },
  {
    id: 'def-rest-2',
    name: 'Concourse Restrooms B',
    type: 'restroom',
    baseWaitTimeMin: 8,
    baseQueue: 19,
  },
  {
    id: 'def-conc-1',
    name: 'World Cup Grill A',
    type: 'concessions',
    baseWaitTimeMin: 8,
    baseQueue: 20,
  },
  {
    id: 'def-conc-2',
    name: 'World Cup Grill B',
    type: 'concessions',
    baseWaitTimeMin: 5,
    baseQueue: 12,
  },
  {
    id: 'def-merch-1',
    name: 'Merchandise Kiosk A',
    type: 'merchandise',
    baseWaitTimeMin: 7,
    baseQueue: 17,
  },
]

/**
 * Handles getAmenityQueueInfo tool call.
 * Integrates crowd simulator timeline to dynamically adjust queue times.
 * @param {object} args
 * @returns {Promise<object>}
 */
async function halftimeQueueHandler(args) {
  const { venueId, section, amenityType } = args
  const cleanVenue = venueId.toLowerCase()
  const cleanSection = section.toLowerCase().trim()

  try {
    const rawFeed = JSON.parse(await readFile(join(DATA_DIR, 'crowd_feed.json'), 'utf-8'))
    const kickoffTime = getSimulatedKickoff(rawFeed.kickoffTime)
    const diffMs = kickoffTime.getTime() - Date.now()
    const minutesToKickoff = diffMs / (60 * 1000)
    const multiplier = getMultiplier(minutesToKickoff)

    // Load matching venue list or default
    const venueAmenities = MOCK_AMENITIES[cleanVenue] || DEFAULT_AMENITIES

    // Score and filter amenities by distance/section match
    const simulatedList = venueAmenities.map((amenity) => {
      // Check section affinity
      const isClose = amenity.sections
        ? amenity.sections.some(
            (s) => s.toLowerCase() === cleanSection || cleanSection.includes(s.toLowerCase()),
          )
        : true

      // Queues scale with kickoff simulator multiplier
      const peopleInQueue = Math.round(amenity.baseQueue * multiplier)
      const waitTimeMin = Math.round(amenity.baseWaitTimeMin * multiplier)

      let queueStatus = 'low'
      if (peopleInQueue >= 25) queueStatus = 'high'
      else if (peopleInQueue >= 12) queueStatus = 'medium'

      return {
        id: amenity.id,
        name: amenity.name,
        type: amenity.type,
        isClosestToSection: isClose,
        queueStatus,
        peopleInQueue,
        estimatedWaitTime: `${waitTimeMin} min`,
      }
    })

    // Filter by type if provided
    let filtered = simulatedList
    if (amenityType) {
      filtered = simulatedList.filter((a) => a.type === amenityType.toLowerCase())
    }

    // Recommendation logic: find the closest one with the shortest queue
    const closest = filtered.filter((a) => a.isClosestToSection)
    const recommendations = closest.length > 0 ? closest : filtered

    // Sort by waitTime
    const sortedRecs = [...recommendations].sort(
      (a, b) => parseInt(a.estimatedWaitTime) - parseInt(b.estimatedWaitTime),
    )
    const recommendedAmenity = sortedRecs.length > 0 ? sortedRecs[0] : null

    // Determine current match period description
    let matchPeriod = 'Pre-Match Warmup'
    if (minutesToKickoff < 0) {
      const elapsed = Math.abs(Math.round(minutesToKickoff))
      if (elapsed <= 45) matchPeriod = 'First Half'
      else if (elapsed > 45 && elapsed <= 60)
        matchPeriod = 'Halftime Intermission (Peak Restroom/Concession Rush)'
      else if (elapsed > 60 && elapsed <= 105) matchPeriod = 'Second Half'
      else matchPeriod = 'Post-Match Egress'
    }

    return {
      venueId: cleanVenue,
      seatingSection: section,
      matchPeriod,
      minutesToKickoff: Math.round(minutesToKickoff),
      amenityTypeFilter: amenityType || 'all',
      amenities: filtered,
      recommendation: recommendedAmenity
        ? `Based on your section ${section}, we recommend using "${recommendedAmenity.name}". It is closest and has the shortest current wait time of ${recommendedAmenity.estimatedWaitTime} (${recommendedAmenity.peopleInQueue} people in queue).`
        : 'No recommendations available for your section.',
    }
  } catch (err) {
    return { error: err.message }
  }
}

export { halftimeQueueTool, halftimeQueueHandler }
