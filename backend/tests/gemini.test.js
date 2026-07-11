import { describe, it, expect, vi, beforeEach } from 'vitest'
import { runAssistantTurn, queryCache } from '../src/services/gemini.js'
import { GoogleGenAI } from '@google/genai'

// Variables used in vi.mock must be prefixed with 'mock'
const mockGenerateContent = vi.fn()

// Mock getToolDeclarations and executeFunctionCall to avoid running actual code handlers
vi.mock('../src/services/functions/index.js', () => ({
  getToolDeclarations: () => [
    {
      functionDeclarations: [
        { name: 'getCrowdDensity', description: 'density' }
      ]
    }
  ],
  executeFunctionCall: vi.fn(async (name, args) => {
    return { status: 'success', name, args }
  })
}))

// Mock GoogleGenAI class and response structures
vi.mock('@google/genai', () => {
  return {
    GoogleGenAI: class {
      constructor() {
        this.models = {
          generateContent: mockGenerateContent
        }
      }
    },
    FunctionCallingConfigMode: { ANY: 'ANY' },
    Type: { OBJECT: 'OBJECT', STRING: 'STRING', NUMBER: 'NUMBER' }
  }
})

describe('Gemini integration service', () => {
  beforeEach(() => {
    process.env.GEMINI_API_KEY = 'test-key'
    vi.clearAllMocks()
    // Reset query cache
    queryCache.cache.clear()
  })

  it('runs successfully with direct text response (0 function calls)', async () => {
    mockGenerateContent.mockResolvedValueOnce({
      text: 'Hello! How can I help you today?',
      functionCalls: []
    })

    const result = await runAssistantTurn({
      userMessage: 'Hi',
      sessionId: 'sess-1'
    })

    expect(result.reply).toBe('Hello! How can I help you today?')
    expect(result.toolsUsed).toEqual([])
    expect(mockGenerateContent).toHaveBeenCalledTimes(1)
  })

  it('runs successfully with 1 tool call round', async () => {
    // 1st call: returns function call
    mockGenerateContent.mockResolvedValueOnce({
      functionCalls: [{ name: 'getCrowdDensity', args: { venueId: 'toronto' } }]
    })
    // 2nd call: returns final text
    mockGenerateContent.mockResolvedValueOnce({
      text: 'BMO Field has medium crowd density right now.',
      functionCalls: []
    })

    const result = await runAssistantTurn({
      userMessage: 'How is the crowd at toronto?',
      sessionId: 'sess-1'
    })

    expect(result.reply).toBe('BMO Field has medium crowd density right now.')
    expect(result.toolsUsed).toEqual(['getCrowdDensity'])
    expect(mockGenerateContent).toHaveBeenCalledTimes(2)
  })

  it('enforces a hard cap of 2 tool-call rounds per turn', async () => {
    // 1st call: returns 1st function call
    mockGenerateContent.mockResolvedValueOnce({
      functionCalls: [{ name: 'getCrowdDensity', args: { venueId: 'toronto' } }]
    })
    // 2nd call: returns 2nd function call
    mockGenerateContent.mockResolvedValueOnce({
      functionCalls: [{ name: 'getNavigation', args: { venueId: 'toronto', destination: 'Gate A' } }]
    })
    // 3rd call: even if the model wanted to output another function call,
    // the code forces activeTools to be undefined, so the model returns final text.
    mockGenerateContent.mockResolvedValueOnce({
      text: 'Final response after executing 2 tools.',
      functionCalls: []
    })

    const result = await runAssistantTurn({
      userMessage: 'Enforce tool limits',
      sessionId: 'sess-limit-test'
    })

    expect(result.reply).toBe('Final response after executing 2 tools.')
    expect(result.toolsUsed).toEqual(['getCrowdDensity', 'getNavigation'])
    
    // Check that we only call the API at most 3 times (Round 0, Round 1, and final Round 2 text response)
    expect(mockGenerateContent).toHaveBeenCalledTimes(3)

    // Check that on the 3rd call (index 2), activeTools was omitted (set to undefined in params)
    const thirdCallParams = mockGenerateContent.mock.calls[2][0]
    expect(thirdCallParams.config.tools).toBeUndefined()
  })

  it('uses LRU cache to resolve duplicate messages within a session', async () => {
    mockGenerateContent.mockResolvedValueOnce({
      text: 'Cached answer text',
      functionCalls: []
    })

    // 1st invocation hits API
    const res1 = await runAssistantTurn({
      userMessage: 'What is the temperature?',
      sessionId: 'sess-cache'
    })

    // 2nd invocation returns cached result
    const res2 = await runAssistantTurn({
      userMessage: 'What is the temperature?',
      sessionId: 'sess-cache'
    })

    expect(res1.reply).toBe('Cached answer text')
    expect(res2.reply).toBe('Cached answer text')
    expect(mockGenerateContent).toHaveBeenCalledTimes(1) // Should only hit API once!
  })
})
