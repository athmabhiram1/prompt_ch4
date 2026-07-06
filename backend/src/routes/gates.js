import { Router } from 'express'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = fileURLToPath(new URL('.', import.meta.url))
const DATA_DIR = join(__dirname, '..', 'data')

const router = Router()

router.get('/:id', async (req, res, next) => {
  try {
    const gates = JSON.parse(await readFile(join(DATA_DIR, 'gates.json'), 'utf-8'))
    const gate = gates.find((g) => g.id === req.params.id)
    if (!gate) {
      return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Gate not found' } })
    }
    res.json(gate)
  } catch (err) {
    next(err)
  }
})

export { router as gatesRouter }
