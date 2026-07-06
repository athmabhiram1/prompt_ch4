import { navigationTool, navigationHandler } from './navigation.js'
import { crowdTool, crowdHandler } from './crowd.js'
import { transportTool, transportHandler } from './transport.js'
import { accessibilityTool, accessibilityHandler } from './accessibility.js'
import { translateTool, translateHandler } from './translate.js'

const functionHandlers = {
  getNavigation: navigationHandler,
  getCrowdDensity: crowdHandler,
  getTransportSchedule: transportHandler,
  getAccessibilityInfo: accessibilityHandler,
  translateText: translateHandler,
}

function getToolDeclarations() {
  return [
    { functionDeclarations: [navigationTool, crowdTool, transportTool, accessibilityTool, translateTool] },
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
