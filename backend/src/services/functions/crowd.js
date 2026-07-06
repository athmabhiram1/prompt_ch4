import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = fileURLToPath(new URL('.', import.meta.url))

const crowdTool = {
  name: 'getCrowdDensity',
  description: 'Get the current crowd density at stadium gates and zones, with suggested alternatives if crowded.',
  parameters: {
    type: 'object',
    properties: {
      gateId: { type: 'string', description: 'Optional: specific gate ID to check. Returns all gates if omitted.' },
    },
  },
}

async function crowdHandler(args) {
  const data = JSON.parse(
    await readFile(join(__dirname, '..', '..', 'data', 'crowd_feed.json'), 'utf-8'),
  )
  if (args.gateId) {
    const gate = data.gates.find((g) => g.id === args.gateId)
    if (!gate) return { error: `Gate ${args.gateId} not found` }
    const alternate = data.gates.find((g) => g.density === 'low' && g.id !== args.gateId)
    return {
      gate: gate.id,
      density: gate.density,
      waitTime: gate.waitTime,
      suggestedAlternate: alternate ? { gate: alternate.id, density: alternate.density } : null,
    }
  }

  const lowDensity = data.gates.filter((g) => g.density === 'low')
  return {
    allGates: data.gates,
    recommendation: lowDensity.length > 0 ? `Gate ${lowDensity[0].id} is least crowded` : 'All gates are busy',
    suggestedAlternate: lowDensity.length > 0 ? lowDensity[0].id : null,
  }
}

export { crowdTool, crowdHandler }
