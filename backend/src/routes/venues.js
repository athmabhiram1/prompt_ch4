import { Router } from 'express'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = fileURLToPath(new URL('.', import.meta.url))
const DATA_DIR = join(__dirname, '..', 'data')

const router = Router()

/**
 * GET /api/venues
 * Returns the real 16 FIFA World Cup 2026 host stadiums.
 */
router.get('/', async (_req, res, next) => {
  try {
    const data = JSON.parse(await readFile(join(DATA_DIR, 'venues_real.json'), 'utf-8'))
    res.json({ venues: data })
  } catch (err) {
    next(err)
  }
})

export { router as venuesRouter }
