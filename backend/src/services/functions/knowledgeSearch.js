import { searchKnowledge } from '../knowledgeStore.js'

const knowledgeSearchTool = {
  name: 'search_knowledge_base',
  description:
    'Search the grounded knowledge base for stadium policy details, safety guidelines, lost children protocols, medical emergency SOPs, code of conduct, ticketing/re-entry rules, and organizer guidelines.',
  parameters: {
    type: 'object',
    properties: {
      query: {
        type: 'string',
        description:
          'The search query or keyword phrase to lookup (e.g. alcohol policy, re-entry, lost child, evacuation exit)',
      },
    },
    required: ['query'],
  },
}

/**
 * Handles knowledge search tool call.
 * @param {object} args
 * @returns {Promise<object>}
 */
async function knowledgeSearchHandler(args) {
  const { query } = args
  try {
    const results = await searchKnowledge(query, 3)
    return {
      query,
      results: results.map((r) => ({
        text: r.text,
        source: r.source,
        score: r.score,
        storeUsed: r.sourceStore,
      })),
    }
  } catch (err) {
    return { error: err.message }
  }
}

export { knowledgeSearchTool, knowledgeSearchHandler }
