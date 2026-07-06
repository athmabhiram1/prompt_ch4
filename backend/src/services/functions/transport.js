import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = fileURLToPath(new URL('.', import.meta.url))

const transportTool = {
  name: 'getTransportSchedule',
  description: 'Get next departure times for shuttles or metro from a specific stop or station.',
  parameters: {
    type: 'object',
    properties: {
      stopId: { type: 'string', description: 'The stop or station ID to check schedules for' },
      routeType: { type: 'string', enum: ['shuttle', 'metro'], description: 'Type of transport (shuttle or metro)' },
    },
    required: ['stopId'],
  },
}

async function transportHandler(args) {
  const data = JSON.parse(
    await readFile(join(__dirname, '..', '..', 'data', 'shuttles.json'), 'utf-8'),
  )
  const stop = data.stops?.find((s) => s.id === args.stopId)
  if (!stop) return { error: `Stop ${args.stopId} not found` }
  return stop
}

export { transportTool, transportHandler }
