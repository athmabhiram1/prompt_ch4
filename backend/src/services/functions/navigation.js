import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = fileURLToPath(new URL('.', import.meta.url))
const DATA_DIR = join(__dirname, '..', '..', 'data')

const navigationTool = {
  name: 'getNavigation',
  description:
    'Get navigation directions inside a stadium venue to sections, seating zones, gates, or parking lots.',
  parameters: {
    type: 'object',
    properties: {
      venueId: {
        type: 'string',
        description:
          'The ID of the venue (e.g., toronto, vancouver, mexico-city, new-york-nj, los-angeles)',
      },
      destination: {
        type: 'string',
        description:
          'The seat/section, gate, or parking zone you want to go to (e.g. Section 101, Gate A, North Parking (P1))',
      },
      from: { type: 'string', description: 'Optional starting point (e.g. North Parking (P1))' },
    },
    required: ['venueId', 'destination'],
  },
}

/**
 * Handles navigation routing inside the stadium.
 * Uses gates.json for fictional indoor layouts and routes.
 * @param {object} args
 * @returns {Promise<object>}
 */
async function navigationHandler(args) {
  const { venueId, destination, from } = args

  try {
    const venuesReal = JSON.parse(await readFile(join(DATA_DIR, 'venues_real.json'), 'utf-8'))
    const gatesData = JSON.parse(await readFile(join(DATA_DIR, 'gates.json'), 'utf-8'))

    const venue = venuesReal.find((v) => v.id.toLowerCase() === venueId.toLowerCase())
    const layout = gatesData.venues[venueId.toLowerCase()]

    if (!venue || !layout) {
      return { error: `Venue ${venueId} is not a valid host venue or does not have layout data.` }
    }

    const cleanDest = destination.toLowerCase()
    const cleanFrom = from ? from.toLowerCase() : null

    // Try to find matching route in layout.accessibleRoutes
    let matchedRoute = layout.accessibleRoutes?.find((r) => {
      const fromMatch =
        !cleanFrom ||
        r.from.toLowerCase().includes(cleanFrom) ||
        cleanFrom.includes(r.from.toLowerCase())
      const toMatch =
        r.to.toLowerCase().includes(cleanDest) || cleanDest.includes(r.to.toLowerCase())
      return fromMatch && toMatch
    })

    if (matchedRoute) {
      return {
        venueName: venue.name,
        city: venue.city,
        from: matchedRoute.from,
        to: matchedRoute.to,
        distance_m: matchedRoute.distance_m,
        instructions: matchedRoute.instructions,
      }
    }

    // Fallback: If destination is a section, let's find which gate services it
    let associatedGate = layout.gates?.find((g) =>
      g.zones.some(
        (z) => cleanDest.includes(z.toLowerCase()) || z.toLowerCase().includes(cleanDest),
      ),
    )

    if (associatedGate) {
      // Find a route from the starting point to this gate first
      const routeToGate = layout.accessibleRoutes?.find((r) => {
        const fromMatch = !cleanFrom || r.from.toLowerCase().includes(cleanFrom)
        const toMatch = r.to.toLowerCase().includes(associatedGate.name.toLowerCase())
        return fromMatch && toMatch
      })

      if (routeToGate) {
        return {
          venueName: venue.name,
          city: venue.city,
          from: routeToGate.from,
          to: destination,
          distance_m: routeToGate.distance_m + 30,
          instructions: `${routeToGate.instructions} Once inside through ${associatedGate.name}, proceed to your seat area.`,
        }
      }

      return {
        venueName: venue.name,
        city: venue.city,
        from: from || 'Entrance Gate',
        to: destination,
        instructions: `Please enter the stadium via ${associatedGate.name} (best gate for your section). Follow signs inside to your seat.`,
      }
    }

    // Default route response
    return {
      venueName: venue.name,
      city: venue.city,
      from: from || 'Main Gates',
      to: destination,
      instructions: `Follow the signs towards the nearest main concourse. From there, locate the signs pointing towards ${destination}. Stadium attendants are available to assist.`,
    }
  } catch (err) {
    return { error: err.message }
  }
}

export { navigationTool, navigationHandler }
