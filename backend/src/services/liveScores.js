import { eventBus } from './eventStream.js'
import { logger } from '../utils/logger.js'

const API_FOOTBALL_KEY = process.env.API_FOOTBALL_KEY
const FOOTBALL_DATA_KEY = process.env.FOOTBALL_DATA_KEY

// In-memory cache for scores and match stats
let scoresCache = []
const statsCache = new Map()
let lastUpdated = null

// Active polling interval handler
let pollTimeout = null

// Mock matches today to use when running in simulation mode
const MOCK_FIXTURES = [
  {
    fixture: {
      id: 1001,
      date: new Date(Date.now() - 30 * 60 * 1000).toISOString(), // Started 30 mins ago
      status: { long: 'In Progress', short: '1H', elapsed: 30 },
      venue: { name: 'BMO Field', city: 'Toronto' },
    },
    teams: {
      home: { id: 1, name: 'USA', logo: 'https://media.api-sports.io/football/teams/1.png' },
      away: { id: 2, name: 'England', logo: 'https://media.api-sports.io/football/teams/2.png' },
    },
    goals: { home: 1, away: 0 },
    score: {
      halftime: { home: null, away: null },
      fulltime: { home: null, away: null },
    },
  },
  {
    fixture: {
      id: 1002,
      date: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(), // Starts in 2 hours
      status: { long: 'Not Started', short: 'NS', elapsed: 0 },
      venue: { name: 'Estadio Azteca', city: 'Mexico City' },
    },
    teams: {
      home: { id: 3, name: 'Mexico', logo: 'https://media.api-sports.io/football/teams/3.png' },
      away: { id: 4, name: 'Argentina', logo: 'https://media.api-sports.io/football/teams/4.png' },
    },
    goals: { home: null, away: null },
    score: {
      halftime: { home: null, away: null },
      fulltime: { home: null, away: null },
    },
  },
]

// Mock match stats today
const MOCK_STATS = new Map([
  [
    1001,
    {
      fixtureId: 1001,
      stats: [
        {
          team: { id: 1, name: 'USA' },
          statistics: [
            { type: 'Ball Possession', value: '52%' },
            { type: 'Shots on Goal', value: 3 },
            { type: 'Total Shots', value: 6 },
            { type: 'Fouls', value: 4 },
            { type: 'Corner Kicks', value: 2 },
            { type: 'Yellow Cards', value: 1 },
            { type: 'Red Cards', value: 0 },
          ],
        },
        {
          team: { id: 2, name: 'England' },
          statistics: [
            { type: 'Ball Possession', value: '48%' },
            { type: 'Shots on Goal', value: 1 },
            { type: 'Total Shots', value: 4 },
            { type: 'Fouls', value: 5 },
            { type: 'Corner Kicks', value: 3 },
            { type: 'Yellow Cards', value: 0 },
            { type: 'Red Cards', value: 0 },
          ],
        },
      ],
      events: [
        { time: { elapsed: 12 }, team: { id: 1, name: 'USA' }, player: { name: 'Pulisic' }, type: 'Goal', detail: 'Normal Goal' },
        { time: { elapsed: 22 }, team: { id: 1, name: 'USA' }, player: { name: 'Adams' }, type: 'Card', detail: 'Yellow Card' },
      ],
    },
  ],
])

/**
 * Determines whether we should run in mock simulation mode.
 * True if API keys are missing, empty, or default placeholders.
 * @returns {boolean}
 */
export function isMockMode() {
  const noApiFootball = !API_FOOTBALL_KEY || API_FOOTBALL_KEY.includes('your_api_football_key');
  const noFootballData = !FOOTBALL_DATA_KEY || FOOTBALL_DATA_KEY.includes('your_football_data_key');
  return noApiFootball && noFootballData;
}

/**
 * Simulate live score and statistic updates for the in-progress mock matches.
 */
function updateSimulationTick() {
  logger.debug('[LiveScores] Simulating match tick update');
  
  for (const match of MOCK_FIXTURES) {
    if (match.fixture.status.short === '1H' || match.fixture.status.short === '2H') {
      // Increment match elapsed minutes
      match.fixture.status.elapsed += 1
      const elapsed = match.fixture.status.elapsed

      // Halftime switch simulation
      if (elapsed === 45) {
        match.fixture.status.short = 'HT'
        match.fixture.status.long = 'Halftime'
        match.score.halftime = { home: match.goals.home, away: match.goals.away }
      } else if (elapsed > 45 && match.fixture.status.short === 'HT') {
        match.fixture.status.short = '2H'
        match.fixture.status.long = 'In Progress'
      }

      // Fulltime switch simulation
      if (elapsed >= 90) {
        match.fixture.status.short = 'FT'
        match.fixture.status.long = 'Match Finished'
        match.score.fulltime = { home: match.goals.home, away: match.goals.away }
      }

      // Update match stats dynamically for ongoing games
      const stat = MOCK_STATS.get(match.fixture.id)
      if (stat) {
        // Random possession shift
        const homePoss = Math.min(80, Math.max(20, 50 + Math.floor(Math.sin(elapsed) * 10)))
        stat.stats[0].statistics.find(s => s.type === 'Ball Possession').value = `${homePoss}%`
        stat.stats[1].statistics.find(s => s.type === 'Ball Possession').value = `${100 - homePoss}%`

        // Random event trigger (goal, shot, card)
        const rand = Math.random()
        if (rand < 0.08) {
          // Increment shot
          const side = Math.random() < 0.5 ? 0 : 1
          const totalShotsObj = stat.stats[side].statistics.find(s => s.type === 'Total Shots')
          totalShotsObj.value = (totalShotsObj.value || 0) + 1
          
          if (Math.random() < 0.4) {
            const shotsOnGoalObj = stat.stats[side].statistics.find(s => s.type === 'Shots on Goal')
            shotsOnGoalObj.value = (shotsOnGoalObj.value || 0) + 1
            
            // Goal simulation
            if (Math.random() < 0.3) {
              const team = match.teams[side === 0 ? 'home' : 'away']
              const opponent = match.teams[side === 0 ? 'away' : 'home']
              
              if (side === 0) match.goals.home += 1
              else match.goals.away += 1
              
              stat.events.push({
                time: { elapsed },
                team: { id: team.id, name: team.name },
                player: { name: side === 0 ? 'Home Striker' : 'Away Striker' },
                type: 'Goal',
                detail: 'Normal Goal',
              })
              
              logger.info({ matchId: match.fixture.id, score: `${match.goals.home}-${match.goals.away}` }, '[LiveScores] Simulated goal scored!')
            }
          }
        } else if (rand < 0.12) {
          // Increment yellow card
          const side = Math.random() < 0.5 ? 0 : 1
          const cardsObj = stat.stats[side].statistics.find(s => s.type === 'Yellow Cards')
          cardsObj.value = (cardsObj.value || 0) + 1
          
          stat.events.push({
            time: { elapsed },
            team: { id: match.teams[side === 0 ? 'home' : 'away'].id, name: match.teams[side === 0 ? 'home' : 'away'].name },
            player: { name: side === 0 ? 'Home Defender' : 'Away Defender' },
            type: 'Card',
            detail: 'Yellow Card',
          })
        }
      }
    }
  }

  // Update main scores cache
  scoresCache = JSON.parse(JSON.stringify(MOCK_FIXTURES))
  lastUpdated = new Date()

  // Propagate update via EventBus
  eventBus.emit('update', {
    type: 'match_update',
    timestamp: lastUpdated.toISOString(),
    data: scoresCache,
  })
}

/**
 * Fetch matches directly from API-Football.
 * @returns {Promise<boolean>} Success status
 */
async function fetchApiFootball() {
  logger.info('[LiveScores] Polling API-Football for live matches');
  try {
    const response = await fetch('https://v3.football.api-sports.io/fixtures?league=1&season=2026', {
      headers: {
        'x-apisports-key': API_FOOTBALL_KEY,
      },
    })
    
    if (response.status === 429) {
      throw new Error('API-Football rate limit/quota reached')
    }
    if (!response.ok) {
      throw new Error(`API-Football HTTP Error ${response.status}`)
    }

    const data = await response.json()
    if (data.errors && Object.keys(data.errors).length > 0) {
      throw new Error(`API-Football payload errors: ${JSON.stringify(data.errors)}`)
    }

    if (data.response && Array.isArray(data.response)) {
      scoresCache = data.response
      lastUpdated = new Date()
      
      // Prefetch statistics for active matches
      for (const match of scoresCache) {
        if (match.fixture.status.short === '1H' || match.fixture.status.short === '2H' || match.fixture.status.short === 'HT') {
          await fetchMatchStatsFromApiFootball(match.fixture.id)
        }
      }

      eventBus.emit('update', {
        type: 'match_update',
        timestamp: lastUpdated.toISOString(),
        data: scoresCache,
      })
      return true
    }
    return false
  } catch (err) {
    logger.warn({ err: err.message }, '[LiveScores] API-Football fetch failed, attempting fallback');
    return false
  }
}

/**
 * Fetch stats for a specific fixture from API-Football.
 * @param {number} fixtureId 
 */
async function fetchMatchStatsFromApiFootball(fixtureId) {
  try {
    const statsRes = await fetch(`https://v3.football.api-sports.io/fixtures/statistics?fixture=${fixtureId}`, {
      headers: { 'x-apisports-key': API_FOOTBALL_KEY },
    })
    const eventsRes = await fetch(`https://v3.football.api-sports.io/fixtures/events?fixture=${fixtureId}`, {
      headers: { 'x-apisports-key': API_FOOTBALL_KEY },
    })

    if (!statsRes.ok || !eventsRes.ok) return

    const statsData = await statsRes.json()
    const eventsData = await eventsRes.json()

    statsCache.set(fixtureId, {
      fixtureId,
      stats: statsData.response || [],
      events: eventsData.response || [],
    })
  } catch (err) {
    logger.warn({ fixtureId, err: err.message }, '[LiveScores] Failed to fetch stats for fixture')
  }
}

/**
 * Fallback score collector using football-data.org.
 * @returns {Promise<boolean>} Success status
 */
async function fetchFootballData() {
  logger.info('[LiveScores] Polling football-data.org for live matches (fallback)');
  try {
    const response = await fetch('https://api.football-data.org/v4/competitions/WC/matches', {
      headers: {
        'X-Auth-Token': FOOTBALL_DATA_KEY,
      },
    })
    
    if (!response.ok) {
      throw new Error(`football-data.org HTTP Error ${response.status}`)
    }

    const data = await response.json()
    if (data.matches && Array.isArray(data.matches)) {
      // Map football-data.org v4 schema into API-Football format for consumer consistency
      scoresCache = data.matches.map((m) => ({
        fixture: {
          id: m.id,
          date: m.utcDate,
          status: {
            long: m.status,
            short: m.status === 'IN_PLAY' ? '1H' : m.status === 'FINISHED' ? 'FT' : 'NS',
            elapsed: m.minute || 0,
          },
          venue: { name: m.venue || 'TBD Stadium', city: '' },
        },
        teams: {
          home: { id: m.homeTeam.id, name: m.homeTeam.shortName || m.homeTeam.name, logo: m.homeTeam.crest },
          away: { id: m.awayTeam.id, name: m.awayTeam.shortName || m.awayTeam.name, logo: m.awayTeam.crest },
        },
        goals: { home: m.score.fullTime.home, away: m.score.fullTime.away },
        score: {
          halftime: { home: m.score.halfTime?.home ?? null, away: m.score.halfTime?.away ?? null },
          fulltime: { home: m.score.fullTime.home, away: m.score.fullTime.away },
        },
      }))

      lastUpdated = new Date()

      eventBus.emit('update', {
        type: 'match_update',
        timestamp: lastUpdated.toISOString(),
        data: scoresCache,
      })
      return true
    }
    return false
  } catch (err) {
    logger.error({ err: err.message }, '[LiveScores] football-data.org fetch failed as well');
    return false
  }
}

/**
 * Evaluates the required polling frequency based on active matches.
 * Rationale: To strictly respect free-tier budget, we poll every 90s only if
 * any match is currently "In Progress". Else we query slower (every 15 mins).
 * @returns {number} Delay in milliseconds
 */
function getNextIntervalDelay() {
  const hasLiveMatch = scoresCache.some(
    (m) =>
      m.fixture.status.short === '1H' ||
      m.fixture.status.short === '2H' ||
      m.fixture.status.short === 'HT'
  )
  // 90 seconds if live, 15 minutes otherwise
  return hasLiveMatch ? 90000 : 15 * 60 * 1000
}

/**
 * Main polling cycle manager.
 * Respects external API limits by dynamically throttling schedules.
 */
async function pollCycle() {
  if (isMockMode()) {
    updateSimulationTick()
    // In mock simulation, tick every 30 seconds for immediate UI responsiveness
    pollTimeout = setTimeout(pollCycle, 30000)
    return
  }

  // Attempt API-Football first, fallback to football-data.org
  let success = await fetchApiFootball()
  if (!success && FOOTBALL_DATA_KEY) {
    success = await fetchFootballData()
  }

  const nextDelay = getNextIntervalDelay()
  logger.info({ nextDelayMs: nextDelay }, '[LiveScores] Scheduled next score poll');
  pollTimeout = setTimeout(pollCycle, nextDelay)
}

/**
 * Initialize and start the live scores schedule loop.
 */
export function startLiveScorePoll() {
  if (pollTimeout) return
  logger.info('[LiveScores] Initializing live scores service');
  
  // Set initial cache
  if (isMockMode()) {
    scoresCache = JSON.parse(JSON.stringify(MOCK_FIXTURES))
  }
  
  pollCycle()
}

/**
 * Stop the live score polling schedule.
 */
export function stopLiveScorePoll() {
  if (pollTimeout) {
    clearTimeout(pollTimeout)
    pollTimeout = null
    logger.info('[LiveScores] Stopped live scores scheduler');
  }
}

/**
 * Returns cached list of World Cup fixtures and live scores.
 * @returns {Promise<{fixtures: Array, lastUpdated: string|null, stale: boolean}>}
 */
export async function getLiveScores() {
  return {
    fixtures: scoresCache,
    lastUpdated: lastUpdated ? lastUpdated.toISOString() : null,
    stale: lastUpdated ? (Date.now() - lastUpdated.getTime() > 15 * 60 * 1000) : true,
  }
}

/**
 * Returns cached statistics for a given match ID.
 * @param {number} fixtureId 
 * @returns {Promise<object>}
 */
export async function getMatchStats(fixtureId) {
  const fid = parseInt(fixtureId, 10)
  
  if (isMockMode()) {
    const stat = MOCK_STATS.get(fid)
    if (stat) return stat
    // Return empty placeholders if match starts but no stats created
    const match = MOCK_FIXTURES.find(m => m.fixture.id === fid)
    if (match) {
      return {
        fixtureId: fid,
        stats: [
          { team: match.teams.home, statistics: [] },
          { team: match.teams.away, statistics: [] },
        ],
        events: [],
      }
    }
    return { error: 'Match stats not found' }
  }

  // API mode
  if (statsCache.has(fid)) {
    return statsCache.get(fid)
  }

  // Fetch on-demand if missing and query budget allows
  await fetchMatchStatsFromApiFootball(fid)
  return statsCache.get(fid) || { error: 'Stats unavailable for this match' }
}
