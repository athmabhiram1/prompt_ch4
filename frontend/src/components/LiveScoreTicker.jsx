import { useState } from 'react'

export default function LiveScoreTicker({ fixtures = [] }) {
  const [selectedMatch, setSelectedMatch] = useState(null)
  const [matchStats, setMatchStats] = useState(null)
  const [loadingStats, setLoadingStats] = useState(false)

  const handleMatchClick = async (match) => {
    setSelectedMatch(match)
    setLoadingStats(true)
    setMatchStats(null)

    const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3001'
    try {
      const response = await fetch(`${API_BASE}/api/live-scores/${match.fixture.id}/stats`)
      if (response.ok) {
        const data = await response.json()
        setMatchStats(data)
      } else {
        setMatchStats({ error: 'Statistics currently unavailable.' })
      }
    } catch {
      setMatchStats({ error: 'Failed to fetch match statistics.' })
    } finally {
      setLoadingStats(false)
    }
  }

  const getPossession = (statsList, index) => {
    if (!statsList || statsList.length <= index) return 50
    const possObj = statsList[index].statistics?.find((s) => s.type === 'Ball Possession')
    if (!possObj || !possObj.value) return 50
    return parseInt(possObj.value.toString().replace('%', ''), 10)
  }

  const getStatVal = (statsList, index, type) => {
    if (!statsList || statsList.length <= index) return 0
    const obj = statsList[index].statistics?.find((s) => s.type === type)
    return obj ? obj.value : 0
  }

  return (
    <div className="flex items-center bg-surface-container-lowest/80 border-b border-primary/10 h-10 px-4 w-full overflow-hidden select-none z-30">
      <div className="flex items-center gap-2 font-stats-sm text-stats-sm text-primary-fixed uppercase tracking-wider shrink-0 mr-4">
        <span className="w-2 h-2 rounded-full bg-primary-fixed pulse-live" />
        LIVE SCORES:
      </div>
      <div className="flex-1 flex gap-6 overflow-x-auto no-scrollbar font-stats-sm text-stats-sm scroll-smooth" aria-live="polite">
        {fixtures.length === 0 ? (
          <span className="text-on-surface-variant/60 uppercase">
            NO ACTIVE FIXTURES SCHEDULED TODAY
          </span>
        ) : (
          fixtures.map((m) => {
            const isLive =
              m.fixture.status.short === '1H' ||
              m.fixture.status.short === '2H' ||
              m.fixture.status.short === 'HT'
            return (
              <button
                key={m.fixture.id}
                className={`flex items-center gap-2 hover:text-primary transition-colors py-1 shrink-0 ${
                  isLive ? 'text-primary-fixed font-bold' : 'text-on-surface-variant'
                }`}
                onClick={() => handleMatchClick(m)}
                aria-label={`Match status: ${m.teams.home.name} vs ${m.teams.away.name}. Click for stats.`}
              >
                <span>
                  {m.teams.home.name.substring(0, 3)} vs {m.teams.away.name.substring(0, 3)}
                </span>
                {m.goals.home !== null ? (
                  <span className="px-1.5 py-0.5 bg-surface-container-high rounded border border-outline-variant/30 text-xs">
                    {m.goals.home} - {m.goals.away}
                  </span>
                ) : (
                  <span className="text-xs text-on-surface-variant/40">NS</span>
                )}
                {isLive && <span className="text-[10px]">({m.fixture.status.elapsed}')</span>}
              </button>
            )
          })
        )}
      </div>

      {/* Match Details Overlay Modal */}
      {selectedMatch && (
        <div
          className="fixed inset-0 bg-background/80 backdrop-blur-md flex items-center justify-center p-4 z-[200]"
          onClick={() => setSelectedMatch(null)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="glass-panel rounded-2xl p-6 w-full max-w-2xl max-h-[85vh] overflow-y-auto flex flex-col relative shadow-[0_0_50px_rgba(198,255,61,0.15)] bg-surface-container-low"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex justify-between items-center border-b border-outline-variant/30 pb-3 mb-4">
              <span className="font-stats-sm text-stats-sm text-primary-fixed">
                {selectedMatch.fixture.venue.name} // {selectedMatch.fixture.venue.city}
              </span>
              <button
                className="font-stats-sm text-stats-sm text-on-surface-variant hover:text-primary uppercase tracking-wider transition-colors"
                onClick={() => setSelectedMatch(null)}
              >
                CLOSE [X]
              </button>
            </div>

            {/* Score Banner */}
            <div className="flex items-center justify-between py-6 border-b border-outline-variant/30 mb-6">
              <div className="flex-1 text-center font-headline-md text-headline-md text-primary uppercase">
                {selectedMatch.teams.home.name}
              </div>
              <div className="px-6 font-display-hero text-headline-lg text-primary-fixed font-bold tracking-tighter">
                {selectedMatch.goals.home !== null
                  ? `${selectedMatch.goals.home} - ${selectedMatch.goals.away}`
                  : 'VS'}
              </div>
              <div className="flex-1 text-center font-headline-md text-headline-md text-primary uppercase">
                {selectedMatch.teams.away.name}
              </div>
            </div>

            {/* Modal Body */}
            <div className="flex-1 flex flex-col gap-6">
              {loadingStats && (
                <div className="text-center font-stats-sm text-stats-sm text-primary-fixed pulse-live py-8">
                  RETRIEVING LIVE TELEMETRY CHANNELS...
                </div>
              )}

              {!loadingStats && matchStats && matchStats.error && (
                <div className="text-center font-stats-sm text-stats-sm text-error py-8">
                  {matchStats.error}
                </div>
              )}

              {!loadingStats && matchStats && !matchStats.error && (
                <div className="space-y-6">
                  {/* Possession bar */}
                  <div className="space-y-2">
                    <div className="text-center font-stats-sm text-stats-sm text-on-surface-variant uppercase tracking-wider">
                      Ball Possession
                    </div>
                    {(() => {
                      const hp = getPossession(matchStats.stats, 0)
                      const ap = getPossession(matchStats.stats, 1)
                      return (
                        <div className="space-y-1">
                          <div className="h-3 bg-surface-container-highest rounded-full overflow-hidden flex">
                            <div className="h-full bg-error" style={{ width: `${hp}%` }} />
                            <div
                              className="h-full bg-secondary-container"
                              style={{ width: `${ap}%` }}
                            />
                          </div>
                          <div className="flex justify-between font-stats-lg text-stats-lg text-primary">
                            <span>{hp}%</span>
                            <span>{ap}%</span>
                          </div>
                        </div>
                      )
                    })()}
                  </div>

                  {/* Stats Table */}
                  <div className="border border-outline-variant/30 rounded-xl overflow-hidden font-stats-sm text-stats-sm">
                    <div className="grid grid-cols-3 bg-surface-container-high/50 py-2.5 px-4 text-center font-bold text-primary-fixed border-b border-outline-variant/30">
                      <span>{selectedMatch.teams.home.name.substring(0, 3).toUpperCase()}</span>
                      <span className="text-xs tracking-widest text-on-surface-variant/60 font-body-md uppercase">
                        Statistic
                      </span>
                      <span>{selectedMatch.teams.away.name.substring(0, 3).toUpperCase()}</span>
                    </div>
                    <div className="divide-y divide-outline-variant/20">
                      {[
                        'Shots on Goal',
                        'Total Shots',
                        'Fouls',
                        'Corner Kicks',
                        'Yellow Cards',
                        'Red Cards',
                      ].map((statName) => {
                        const hVal = getStatVal(matchStats.stats, 0, statName)
                        const aVal = getStatVal(matchStats.stats, 1, statName)
                        return (
                          <div
                            key={statName}
                            className="grid grid-cols-3 py-2 px-4 text-center items-center"
                          >
                            <span className="font-stats-lg text-primary">{hVal}</span>
                            <span className="text-xs text-on-surface-variant/80 uppercase font-medium">
                              {statName}
                            </span>
                            <span className="font-stats-lg text-primary">{aVal}</span>
                          </div>
                        )
                      })}
                    </div>
                  </div>

                  {/* Event Timeline Log */}
                  {matchStats.events && matchStats.events.length > 0 && (
                    <div className="space-y-3 font-stats-sm">
                      <h4 className="text-xs tracking-widest text-on-surface-variant/80 uppercase font-bold border-b border-outline-variant/30 pb-1">
                        Match Event Timeline
                      </h4>
                      <div className="max-h-40 overflow-y-auto divide-y divide-outline-variant/10 pr-2">
                        {matchStats.events.map((ev, i) => (
                          <div key={i} className="py-2 flex items-center gap-3">
                            <span className="text-primary-fixed font-bold shrink-0 w-10">
                              [{ev.time.elapsed}']
                            </span>
                            <span
                              className={`px-1.5 py-0.5 rounded font-stats-sm text-[10px] uppercase font-bold shrink-0 ${
                                ev.team.name === selectedMatch.teams.home.name
                                  ? 'bg-error/20 text-error border border-error/30'
                                  : 'bg-secondary-container/20 text-secondary-fixed border border-secondary-container/30'
                              }`}
                            >
                              {ev.team.name.substring(0, 3)}
                            </span>
                            <span className="text-on-surface font-body-md text-sm">
                              <strong className="uppercase">{ev.type}</strong>: {ev.player.name}{' '}
                              {ev.detail ? `(${ev.detail})` : ''}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
