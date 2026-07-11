// Mock fixtures for the smart stadium Concierge
export const MOCK_FIXTURES = [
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

// Mock statistics and events timeline
export const MOCK_STATS = new Map([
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
        {
          time: { elapsed: 12 },
          team: { id: 1, name: 'USA' },
          player: { name: 'Pulisic' },
          type: 'Goal',
          detail: 'Normal Goal',
        },
        {
          time: { elapsed: 22 },
          team: { id: 1, name: 'USA' },
          player: { name: 'Adams' },
          type: 'Card',
          detail: 'Yellow Card',
        },
      ],
    },
  ],
])
