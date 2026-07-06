import { Router } from 'express'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = fileURLToPath(new URL('.', import.meta.url))
const DATA_DIR = join(__dirname, '..', 'data')

const router = Router()

router.get('/:stop', async (req, res, next) => {
  try {
    const shuttles = JSON.parse(await readFile(join(DATA_DIR, 'shuttles.json'), 'utf-8'))
    const stop = shuttles.stops?.find((s) => s.id === req.params.stop)
    if (!stop) {
      return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Transport stop not found' } })
    }
    res.json(stop)
  } catch (err) {
    next(err)
  }
})

export { router as transportRouter }
