import { afterAll } from 'vitest'
import { stopLiveScorePoll } from '../src/services/liveScores.js'
import { stopEventSimulation } from '../src/services/eventStream.js'
import { closeKnowledgeStore } from '../src/services/knowledgeStore.js'

afterAll(async () => {
  stopLiveScorePoll()
  stopEventSimulation()
  await closeKnowledgeStore()
})
