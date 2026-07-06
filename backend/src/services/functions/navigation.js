import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = fileURLToPath(new URL('.', import.meta.url))

const navigationTool = {
  name: 'getNavigation',
  description: 'Get navigation directions to a seat, gate, or parking zone within the stadium.',
  parameters: {
    type: 'object',
    properties: {
      destination: { type: 'string', description: 'The destination: seat number, gate ID, or parking zone' },
      from: { type: 'string', description: 'Starting point (optional, defaults to main entrance)' },
    },
    required: ['destination'],
  },
}

async function navigationHandler(args) {
  const data = JSON.parse(
    await readFile(join(__dirname, '..', '..', 'data', 'venues.json'), 'utf-8'),
  )
  const route = data.routes?.find(
    (r) =>
      r.to.toLowerCase() === args.destination.toLowerCase() &&
      (!args.from || r.from.toLowerCase() === args.from.toLowerCase()),
  )
  if (route) {
    return route
  }
  return {
    destination: args.destination,
    from: args.from || 'Main Entrance',
    instructions: `Proceed to the main concourse. Follow signs for ${args.destination}. Estimated walking time: 8 minutes.`,
  }
}

export { navigationTool, navigationHandler }
