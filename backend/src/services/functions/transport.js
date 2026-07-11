import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = fileURLToPath(new URL('.', import.meta.url))
const DATA_DIR = join(__dirname, '..', '..', 'data')

const transportTool = {
  name: 'getTransportSchedule',
  description:
    'Get next departure times for shuttles, light rails, trains, and metro lines for a specific stadium venue.',
  parameters: {
    type: 'object',
    properties: {
      venueId: {
        type: 'string',
        description:
          'The ID of the venue (e.g. toronto, vancouver, mexico-city, new-york-nj, los-angeles)',
      },
      routeType: {
        type: 'string',
        description:
          'Optional: filter by transport type (e.g., shuttle, metro, train, bus, streetcar)',
      },
    },
    required: ['venueId'],
  },
}

/**
 * Handles transport schedule tool call.
 * Uses transport_mock.json.
 * @param {object} args
 * @returns {Promise<object>}
 */
async function transportHandler(args) {
  const { venueId, routeType } = args

  try {
    const data = JSON.parse(await readFile(join(DATA_DIR, 'transport_mock.json'), 'utf-8'))
    const venueTransport = data.venues[venueId.toLowerCase()]

    if (!venueTransport) {
      return { error: `No transport data found for venue ${venueId}` }
    }

    if (routeType) {
      const filtered = venueTransport.filter(
        (t) => t.type.toLowerCase() === routeType.toLowerCase(),
      )
      return {
        venueId,
        departures: filtered,
      }
    }

    return {
      venueId,
      departures: venueTransport,
    }
  } catch (err) {
    return { error: err.message }
  }
}

export { transportTool, transportHandler }
