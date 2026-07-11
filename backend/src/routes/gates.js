import { Router } from 'express'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = fileURLToPath(new URL('.', import.meta.url))
const DATA_DIR = join(__dirname, '..', 'data')

const router = Router()

/**
 * GET /api/gates/:id
 * Resolves a specific gate by scanning venue layouts in gates.json.
 */
router.get('/:id', async (req, res, next) => {
  try {
    const gatesData = JSON.parse(await readFile(join(DATA_DIR, 'gates.json'), 'utf-8'))
    let foundGate = null
    let foundVenueId = null

    for (const [vId, venueData] of Object.entries(gatesData.venues)) {
      const gate = venueData.gates.find((g) => g.id.toLowerCase() === req.params.id.toLowerCase())
      if (gate) {
        foundGate = gate
        foundVenueId = vId
        break
      }
    }

    if (!foundGate) {
      return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Gate not found' } })
    }

    res.json({ venueId: foundVenueId, ...foundGate })
  } catch (err) {
    next(err)
  }
})

export { router as gatesRouter }
