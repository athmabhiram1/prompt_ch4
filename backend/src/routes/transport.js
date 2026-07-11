import { Router } from 'express'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = fileURLToPath(new URL('.', import.meta.url))
const DATA_DIR = join(__dirname, '..', 'data')

const router = Router()

/**
 * GET /api/transport/:stop
 * Looks up transit schedules by venue ID or stop/route name in transport_mock.json.
 */
router.get('/:stop', async (req, res, next) => {
  try {
    const transportData = JSON.parse(await readFile(join(DATA_DIR, 'transport_mock.json'), 'utf-8'))
    const stopParam = req.params.stop.toLowerCase()

    // 1. Check if the param matches a venueId directly
    if (transportData.venues[stopParam]) {
      return res.json({ stop: stopParam, departures: transportData.venues[stopParam] })
    }

    // 2. Scan all venues to find departures matching stopName or route
    let foundDepartures = []
    let matchedStopName = null

    for (const departures of Object.values(transportData.venues)) {
      const matched = departures.filter(
        (d) =>
          d.stopName.toLowerCase().includes(stopParam) ||
          stopParam.includes(d.stopName.toLowerCase()) ||
          d.route.toLowerCase().includes(stopParam),
      )
      if (matched.length > 0) {
        foundDepartures = foundDepartures.concat(matched)
        if (!matchedStopName) {
          matchedStopName = matched[0].stopName
        }
      }
    }

    if (foundDepartures.length === 0) {
      return res
        .status(404)
        .json({ error: { code: 'NOT_FOUND', message: 'Transport stop or route not found' } })
    }

    res.json({ stop: matchedStopName || req.params.stop, departures: foundDepartures })
  } catch (err) {
    next(err)
  }
})

export { router as transportRouter }
