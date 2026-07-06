import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = fileURLToPath(new URL('.', import.meta.url))

const accessibilityTool = {
  name: 'getAccessibilityInfo',
  description: 'Get information about wheelchair-accessible routes, sensory-friendly zones, and other accessibility features.',
  parameters: {
    type: 'object',
    properties: {
      category: {
        type: 'string',
        enum: ['wheelchair_route', 'sensory_zone', 'assistive_service'],
        description: 'Category of accessibility information needed',
      },
      location: { type: 'string', description: 'Optional: specific location within the stadium' },
    },
    required: ['category'],
  },
}

async function accessibilityHandler(args) {
  const data = JSON.parse(
    await readFile(join(__dirname, '..', '..', 'data', 'accessibility_pois.json'), 'utf-8'),
  )
  if (args.location) {
    const poi = data.pointsOfInterest.find(
      (p) => p.location.toLowerCase() === args.location.toLowerCase() && p.category === args.category,
    )
    if (poi) return poi
  }
  const items = data.pointsOfInterest.filter((p) => p.category === args.category)
  if (items.length === 0) return { message: `No ${args.category} information available.` }
  return { category: args.category, items }
}

export { accessibilityTool, accessibilityHandler }
