import { getLiveScores, getMatchStats } from '../liveScores.js'

/** @type {import('@google/genai').FunctionDeclaration} */
const liveScoresTool = {
  name: 'get_live_score',
  description:
    'Get current live scores, match status, and detailed statistics (possession, shots, cards, goal events) for World Cup matches. You can specify a team name or ask for all matches.',
  parameters: {
    type: 'object',
    properties: {
      team_or_match: {
        type: 'string',
        description:
          'Optional: Team name to filter by (e.g. USA, Mexico, England) or "all" to get all matches.',
      },
    },
  },
}

/**
 * Handles the get_live_score tool call from Gemini.
 * Searches the live scores cache and fetches match statistics if a match is active/found.
 * @param {object} args
 * @param {string} [args.team_or_match] - Team or match filter.
 * @returns {Promise<object>}
 */
async function liveScoresHandler(args) {
  const filter = args.team_or_match ? args.team_or_match.toLowerCase().trim() : 'all'

  try {
    const { fixtures } = await getLiveScores()

    if (fixtures.length === 0) {
      return { message: 'No World Cup matches scheduled or in progress today.' }
    }

    if (filter === 'all' || filter === '') {
      // Return brief status of all matches
      return {
        matches: fixtures.map((f) => ({
          fixtureId: f.fixture.id,
          status: f.fixture.status,
          teams: { home: f.teams.home.name, away: f.teams.away.name },
          score: f.goals,
          venue: f.fixture.venue,
        })),
      }
    }

    // Find specific match matching team name
    const matched = fixtures.filter(
      (f) =>
        f.teams.home.name.toLowerCase().includes(filter) ||
        f.teams.away.name.toLowerCase().includes(filter),
    )

    if (matched.length === 0) {
      return {
        message: `Could not find any matches involving "${args.team_or_match}" today.`,
        availableTeamsToday: fixtures.flatMap((f) => [f.teams.home.name, f.teams.away.name]),
      }
    }

    // For the matched fixtures, fetch detailed statistics as well
    const results = []
    for (const match of matched) {
      const stats = await getMatchStats(match.fixture.id)
      results.push({
        fixtureId: match.fixture.id,
        status: match.fixture.status,
        teams: {
          home: { name: match.teams.home.name, logo: match.teams.home.logo },
          away: { name: match.teams.away.name, logo: match.teams.away.logo },
        },
        score: match.goals,
        scoreDetail: match.score,
        venue: match.fixture.venue,
        statistics: stats.stats || [],
        events: stats.events || [],
      })
    }

    return { matches: results }
  } catch (err) {
    return { error: err.message }
  }
}

export { liveScoresTool, liveScoresHandler }
