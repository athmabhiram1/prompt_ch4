import { navigationTool, navigationHandler } from './navigation.js'
import { crowdTool, crowdHandler } from './crowd.js'
import { transportTool, transportHandler } from './transport.js'
import { accessibilityTool, accessibilityHandler } from './accessibility.js'
import { translateTool, translateHandler } from './translate.js'
import { knowledgeSearchTool, knowledgeSearchHandler } from './knowledgeSearch.js'
import { 
  staffOpsTools, 
  getVenueStatusHandler, 
  reportIncidentHandler,
  getActiveIncidentsHandler,
  assignStaffToIncidentHandler
} from './staffOps.js'
import { liveScoresTool, liveScoresHandler } from './liveScores.js'
import { ecoTransitTool, ecoTransitHandler } from './sustainability.js'
import { halftimeQueueTool, halftimeQueueHandler } from './halftimeQueue.js'
import { lostAndFoundTools, logLostItemHandler, searchLostAndFoundHandler } from './lostAndFound.js'

const functionHandlers = {
  getNavigation: navigationHandler,
  getCrowdDensity: crowdHandler,
  getTransportSchedule: transportHandler,
  getAccessibilityInfo: accessibilityHandler,
  translateText: translateHandler,
  search_knowledge_base: knowledgeSearchHandler,
  getVenueStatus: getVenueStatusHandler,
  reportIncident: reportIncidentHandler,
  getActiveIncidents: getActiveIncidentsHandler,
  assignStaffToIncident: assignStaffToIncidentHandler,
  get_live_score: liveScoresHandler,
  getEcoTransitInfo: ecoTransitHandler,
  getAmenityQueueInfo: halftimeQueueHandler,
  logLostItem: logLostItemHandler,
  searchLostAndFound: searchLostAndFoundHandler
}

function getToolDeclarations() {
  return [
    {
      functionDeclarations: [
        navigationTool,
        crowdTool,
        transportTool,
        accessibilityTool,
        translateTool,
        knowledgeSearchTool,
        liveScoresTool,
        ecoTransitTool,
        halftimeQueueTool,
        ...lostAndFoundTools,
        ...staffOpsTools,
      ],
    },
  ]
}

async function executeFunctionCall(name, args) {
  const handler = functionHandlers[name]
  if (!handler) {
    throw new Error(`Unknown function: ${name}`)
  }
  return handler(args)
}

export { getToolDeclarations, executeFunctionCall }
