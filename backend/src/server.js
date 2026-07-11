import 'dotenv/config'
import { createApp } from './app.js'
import { logger } from './utils/logger.js'
import { startEventSimulation } from './services/eventStream.js'
import { startLiveScorePoll } from './services/liveScores.js'

const PORT = parseInt(process.env.PORT || '3001', 10)

const app = createApp()

app.listen(PORT, () => {
  logger.info({ port: PORT }, 'Server started')
  startEventSimulation(10000)
  startLiveScorePoll()
})

