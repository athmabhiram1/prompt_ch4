import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = fileURLToPath(new URL('.', import.meta.url))
const DATA_DIR = join(__dirname, '..', '..', 'data')

const accessibilityTool = {
  name: 'getAccessibilityInfo',
  description:
    'Get information about wheelchair-accessible routes, sensory-friendly zones, and assistive services for a specific stadium venue.',
  parameters: {
    type: 'object',
    properties: {
      venueId: {
        type: 'string',
        description:
          'The ID of the venue (e.g. toronto, vancouver, mexico-city, new-york-nj, los-angeles)',
      },
      category: {
        type: 'string',
        enum: ['wheelchair_route', 'sensory_zone', 'assistive_service'],
        description: 'Optional: Category of accessibility information needed',
      },
    },
    required: ['venueId'],
  },
}

/**
 * Handles accessibility lookup.
 * Combines gates.json (accessible gates/routes) and accessibility_pois.json.
 * @param {object} args
 * @returns {Promise<object>}
 */
async function accessibilityHandler(args) {
  const { venueId, category } = args
  const cleanVenue = venueId.toLowerCase()

  try {
    const poisData = JSON.parse(await readFile(join(DATA_DIR, 'accessibility_pois.json'), 'utf-8'))
    const gatesData = JSON.parse(await readFile(join(DATA_DIR, 'gates.json'), 'utf-8'))

    const venuePois = poisData.venues[cleanVenue] || []
    const layout = gatesData.venues[cleanVenue]

    if (!layout) {
      return { error: `Venue ${venueId} layout data not found` }
    }

    // Extract accessible gates and parking lots from gates.json
    const accessibleGates = layout.gates?.filter((g) => g.accessible && g.open) || []
    const accessibleParking = layout.parkingLots?.filter((p) => p.accessible) || []
    const accessibleRoutes = layout.accessibleRoutes || []

    let results = {
      venueId,
      accessibleGates: accessibleGates.map((g) => ({ name: g.name, zones: g.zones })),
      accessibleParking: accessibleParking.map((p) => p.name),
      accessibleRoutes: accessibleRoutes,
      pois: venuePois,
    }

    if (category) {
      // Filter POIs by category
      results.pois = venuePois.filter((p) => p.category === category)
      // Filter routes if category is wheelchair_route
      if (category !== 'wheelchair_route') {
        results.accessibleRoutes = []
        results.accessibleGates = []
        results.accessibleParking = []
      }
    }

    return results
  } catch (err) {
    return { error: err.message }
  }
}

export { accessibilityTool, accessibilityHandler }
