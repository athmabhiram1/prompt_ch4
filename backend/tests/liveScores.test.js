import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { startLiveScorePoll, stopLiveScorePoll, getLiveScores, getMatchStats, isMockMode } from '../src/services/liveScores.js'
import { liveScoresHandler } from '../src/services/functions/liveScores.js'

describe('Live Scores Service', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    stopLiveScorePoll()
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('detects mock mode correctly when keys are missing or placeholder', () => {
    expect(isMockMode()).toBe(true)
  })

  it('returns mock fixtures in mock mode', async () => {
    startLiveScorePoll()
    const result = await getLiveScores()
    expect(result.fixtures).toBeDefined()
    expect(result.fixtures.length).toBe(2)
    expect(result.fixtures[0].teams.home.name).toBe('USA')
  })

  it('returns mock stats in mock mode', async () => {
    startLiveScorePoll()
    const stats = await getMatchStats(1001)
    expect(stats.fixtureId).toBe(1001)
    expect(stats.stats.length).toBe(2)
    expect(stats.stats[0].team.name).toBe('USA')
    expect(stats.stats[0].statistics.find(s => s.type === 'Ball Possession')).toBeDefined()
  })

  it('returns error when stats for non-existent match is queried', async () => {
    startLiveScorePoll()
    const stats = await getMatchStats(9999)
    expect(stats.error).toBeDefined()
  })

  it('runs polling ticks and updates elapsed time in mock mode', async () => {
    startLiveScorePoll()
    const initial = await getLiveScores()
    const initialElapsed = initial.fixtures[0].fixture.status.elapsed

    // Fast-forward 30 seconds (mock poll duration)
    await vi.advanceTimersByTimeAsync(30000)

    const updated = await getLiveScores()
    expect(updated.fixtures[0].fixture.status.elapsed).toBe(initialElapsed + 1)
  })
})

describe('Live Scores Gemini Tool Handler', () => {
  it('returns all matches when no team filter is supplied', async () => {
    const result = await liveScoresHandler({})
    expect(result.matches).toBeDefined()
    expect(result.matches.length).toBe(2)
    expect(result.matches[0].teams.home).toBe('USA')
  })

  it('returns a specific match and stats when filtered by team name', async () => {
    const result = await liveScoresHandler({ team_or_match: 'USA' })
    expect(result.matches).toBeDefined()
    expect(result.matches.length).toBe(1)
    expect(result.matches[0].teams.home.name).toBe('USA')
    expect(result.matches[0].statistics.length).toBe(2)
    expect(result.matches[0].events.length).toBeGreaterThan(0)
  })

  it('returns helpful error message when team is not found', async () => {
    const result = await liveScoresHandler({ team_or_match: 'Germany' })
    expect(result.message).toContain('Could not find any matches')
    expect(result.availableTeamsToday).toContain('USA')
  })
})
