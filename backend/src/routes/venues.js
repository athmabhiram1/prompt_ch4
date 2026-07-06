import { Router } from 'express'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = fileURLToPath(new URL('.', import.meta.url))
const DATA_DIR = join(__dirname, '..', 'data')

const router = Router()

router.get('/', async (_req, res, next) => {
  try {
    const data = JSON.parse(await readFile(join(DATA_DIR, 'venues.json'), 'utf-8'))
    res.json(data)
  } catch (err) {
    next(err)
  }
})

export { router as venuesRouter }
