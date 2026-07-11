import { useState, useEffect } from 'react'
import ChatPanel from './components/ChatPanel.jsx'
import LiveScoreTicker from './components/LiveScoreTicker.jsx'
import GateSections from './components/GateSections.jsx'

const SIDEBAR_ITEMS_FAN = [
  { id: 'dashboard', label: 'Dashboard', icon: 'dashboard' },
  { id: 'match-center', label: 'Match Center', icon: 'sports_soccer' },
  { id: 'fan-zone', label: 'Fan Zone', icon: 'groups' },
  { id: 'ai-insights', label: 'AI Insights', icon: 'psychology' },
]

const SIDEBAR_ITEMS_STAFF = [
  { id: 'operations', label: 'Command Center', icon: 'dashboard' },
  { id: 'match-center', label: 'Match Center', icon: 'sports_soccer' },
  { id: 'fan-zone', label: 'Fan Zone', icon: 'groups' },
  { id: 'crowd-flow', label: 'Crowd Flow', icon: 'radar' },
  { id: 'ai-insights', label: 'AI Insights', icon: 'psychology' },
]

const VENUES = [
  { id: 'toronto', name: 'BMO Field', city: 'Toronto' },
  { id: 'vancouver', name: 'BC Place', city: 'Vancouver' },
  { id: 'mexico-city', name: 'Estadio Azteca', city: 'Mexico City' },
  { id: 'new-york-nj', name: 'MetLife Stadium', city: 'New York/NJ' },
  { id: 'los-angeles', name: 'SoFi Stadium', city: 'Los Angeles' },
]

export default function App() {
  const [role, setRole] = useState('fan') // 'fan' | 'staff'
  const [activePage, setActivePage] = useState('home')
  const [sidebarItem, setSidebarItem] = useState('dashboard')
  const [language, setLanguage] = useState('en')
  const [fixtures, setFixtures] = useState([])
  const [sseStatus, setSseStatus] = useState('connecting')
  const [stadiumDensity, setStadiumDensity] = useState('low')
  const [selectedVenueId] = useState('mexico-city')
  const [chatQuery, setChatQuery] = useState('')
  const [audioActive, setAudioActive] = useState(true)
  const [reducedMotion, setReducedMotion] = useState(() => {
    if (typeof window !== 'undefined') {
      return window.matchMedia('(prefers-reduced-motion: reduce)').matches
    }
    return false
  })
  const [largeTypeScale, setLargeTypeScale] = useState(125)
  const [heroInput, setHeroInput] = useState('')
  const [seatSection, setSeatSection] = useState('Section 104')
  const [accessibleRoute, setAccessibleRoute] = useState(true)
  const [isNavigating, setIsNavigating] = useState(false)
  const [timeRange, setTimeRange] = useState('TODAY')
  const [commandInput, setCommandInput] = useState('')

  // Pitch simulation state
  const [pitchPlayers, setPitchPlayers] = useState({
    home: [
      { id: 1, x: 15, y: 50 },
      { id: 2, x: 30, y: 20 },
      { id: 3, x: 30, y: 80 },
      { id: 4, x: 42, y: 35 },
      { id: 5, x: 42, y: 65 },
    ],
    away: [
      { id: 6, x: 85, y: 50 },
      { id: 7, x: 70, y: 25 },
      { id: 8, x: 70, y: 75 },
      { id: 9, x: 58, y: 40 },
      { id: 10, x: 58, y: 60 },
    ],
    ball: { x: 50, y: 50 },
  })

  // Incident tracking
  const [incidents, setIncidents] = useState([
    {
      id: 'INC-001',
      zone: 'Zone 4 Concessions',
      type: 'staffing',
      desc: 'Understaffed by 3 members. Wait times exceeding 15 mins.',
      severity: 'warning',
    },
    {
      id: 'INC-002',
      zone: 'Gate East Security',
      type: 'security',
      desc: 'Immediate reinforcement required. High density detected.',
      severity: 'critical',
    },
    {
      id: 'INC-003',
      zone: 'Med Tent B',
      type: 'medical',
      desc: 'Restocking required. Supplies dispatched.',
      severity: 'info',
    },
  ])

  const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3001'

  // Sync HTML class list with reducedMotion state
  useEffect(() => {
    if (reducedMotion) {
      document.documentElement.classList.add('reduced-motion')
    } else {
      document.documentElement.classList.remove('reduced-motion')
    }
  }, [reducedMotion])

  // Fetch initial fixtures
  useEffect(() => {
    async function loadData() {
      try {
        const res = await fetch(`${API_BASE}/api/live-scores`)
        if (res.ok) {
          const d = await res.json()
          setFixtures(d.fixtures || [])
        }
      } catch (e) {
        console.warn('Initial fetch failed:', e.message)
      }
    }
    loadData()
  }, [API_BASE])

  // SSE setup
  useEffect(() => {
    const es = new EventSource(`${API_BASE}/api/events`)
    es.onopen = () => setSseStatus('connected')
    es.onerror = () => setSseStatus('disconnected')

    es.addEventListener('crowd_transport_update', (e) => {
      try {
        const p = JSON.parse(e.data)
        if (p.data?.length) {
          const v = p.data.find((v) => v.venueId === selectedVenueId) || p.data[0]
          setStadiumDensity(v.overallDensity || 'low')
        }
      } catch (err) {
        console.warn('Failed to parse crowd transport update:', err)
      }
    })
    es.addEventListener('match_update', (e) => {
      try {
        setFixtures(JSON.parse(e.data).data || [])
      } catch (err) {
        console.warn('Failed to parse match update:', err)
      }
    })
    return () => es.close()
  }, [API_BASE, selectedVenueId])

  // Player animation trigger
  useEffect(() => {
    if (activePage !== 'live') return
    const iv = setInterval(() => {
      setPitchPlayers((prev) => {
        const s = () => (Math.random() - 0.5) * 8
        const c = (v, mn, mx) => Math.min(mx, Math.max(mn, v))
        return {
          home: prev.home.map((p) => ({ ...p, x: c(p.x + s(), 5, 48), y: c(p.y + s(), 5, 95) })),
          away: prev.away.map((p) => ({ ...p, x: c(p.x + s(), 52, 95), y: c(p.y + s(), 5, 95) })),
          ball: {
            x: c(prev.ball.x + (Math.random() - 0.5) * 14, 5, 95),
            y: c(prev.ball.y + (Math.random() - 0.5) * 10, 5, 95),
          },
        }
      })
    }, 1800)
    return () => clearInterval(iv)
  }, [activePage])

  const handleHeroSubmit = (e) => {
    e.preventDefault()
    if (!heroInput.trim()) return
    setChatQuery(heroInput.trim())
    setActivePage('assistant')
    setHeroInput('')
  }

  const goToAssistant = (query) => {
    setChatQuery(query)
    setActivePage('assistant')
  }

  const selectedVenue = VENUES.find((v) => v.id === selectedVenueId) || VENUES[0]

  const handleExecuteCommand = (e) => {
    e.preventDefault()
    if (!commandInput.trim()) return
    goToAssistant(commandInput)
    setCommandInput('')
  }

  const handleDeployIncident = () => {
    const newInc = {
      id: `INC-00${incidents.length + 1}`,
      zone: 'Sector 4 Concourse',
      type: 'dispatch',
      desc: 'Rapid response unit deployed.',
      severity: 'critical',
    }
    setIncidents((prev) => [newInc, ...prev])
    goToAssistant('Log a new security incident at Gate East')
  }

  return (
    <div
      className={`min-h-screen flex flex-col font-body-md antialiased text-on-background relative select-none ${reducedMotion ? 'reduced-motion' : ''}`}
    >
      {/* Background patterns */}
      <div className="pitch-grid-bg" />

      {/* Persistent Live Ticker */}
      <LiveScoreTicker fixtures={fixtures} />

      {/* Top Navigation Bar */}
      <header className="fixed top-12 left-0 right-0 z-50 flex justify-between items-center px-8 h-16 bg-background/40 backdrop-blur-xl rounded-full mx-auto w-[95%] border border-primary/20 shadow-[0px_0px_30px_rgba(162,216,1,0.2)]">
        <div className="flex items-center gap-6">
          <div className="font-display-hero text-headline-md text-primary tracking-tighter uppercase shrink-0">
            FIFA 2026 AI
          </div>
          <nav className="hidden md:flex items-center gap-2">
            {role === 'fan' ? (
              <button
                className={`px-4 py-1.5 rounded-full font-bold text-body-md transition-colors ${activePage === 'home' ? 'bg-primary text-background' : 'text-on-surface-variant hover:text-primary'}`}
                onClick={() => {
                  setActivePage('home')
                  setSidebarItem('dashboard')
                }}
              >
                Home
              </button>
            ) : (
              <button
                className={`px-4 py-1.5 rounded-full font-bold text-body-md transition-colors ${activePage === 'operations' ? 'bg-primary text-background' : 'text-on-surface-variant hover:text-primary'}`}
                onClick={() => {
                  setActivePage('operations')
                  setSidebarItem('operations')
                }}
              >
                Operations
              </button>
            )}
            <button
              className={`px-4 py-1.5 rounded-full font-bold text-body-md transition-colors ${activePage === 'live' ? 'bg-primary text-background' : 'text-on-surface-variant hover:text-primary'}`}
              onClick={() => {
                setActivePage('live')
                setSidebarItem('match-center')
              }}
            >
              Live
            </button>
            <button
              className={`px-4 py-1.5 rounded-full font-bold text-body-md transition-colors ${activePage === 'navigate' ? 'bg-primary text-background' : 'text-on-surface-variant hover:text-primary'}`}
              onClick={() => {
                setActivePage('navigate')
                setSidebarItem('fan-zone')
              }}
            >
              Navigate
            </button>
            <button
              className={`px-4 py-1.5 rounded-full font-bold text-body-md transition-colors ${activePage === 'assistant' ? 'bg-primary text-background' : 'text-on-surface-variant hover:text-primary'}`}
              onClick={() => {
                setActivePage('assistant')
                setSidebarItem('ai-insights')
              }}
            >
              Assistant
            </button>
            <button
              className={`px-4 py-1.5 rounded-full font-bold text-body-md transition-colors ${activePage === 'accessibility' ? 'bg-primary text-background' : 'text-on-surface-variant hover:text-primary'}`}
              onClick={() => {
                setActivePage('accessibility')
                setSidebarItem('settings')
              }}
            >
              Accessibility
            </button>
          </nav>
        </div>

        <div className="flex items-center gap-4 text-primary">
          {/* Role selector dropdown */}
          <div className="flex items-center bg-surface-container/60 border border-outline-variant/30 rounded-full p-1 text-xs font-stats-sm">
            <button
              className={`px-2.5 py-1 rounded-full transition-colors uppercase ${role === 'fan' ? 'bg-primary-fixed text-on-primary-fixed font-bold' : 'text-on-surface-variant'}`}
              onClick={() => {
                setRole('fan')
                setActivePage('home')
                setSidebarItem('dashboard')
              }}
            >
              Fan View
            </button>
            <button
              className={`px-2.5 py-1 rounded-full transition-colors uppercase ${role === 'staff' ? 'bg-primary-fixed text-on-primary-fixed font-bold' : 'text-on-surface-variant'}`}
              onClick={() => {
                setRole('staff')
                setActivePage('operations')
                setSidebarItem('operations')
              }}
            >
              Staff View
            </button>
          </div>

          {/* SSE Live Status Indicator */}
          <div className="flex items-center gap-1.5" title={`SSE stream status: ${sseStatus}`}>
            <span
              className={`w-2 h-2 rounded-full ${
                sseStatus === 'connected'
                  ? 'bg-[#bdf532] animate-pulse shadow-[0_0_8px_#bdf532]'
                  : sseStatus === 'connecting'
                    ? 'bg-yellow-500 animate-pulse'
                    : 'bg-red-500'
              }`}
            />
            <span className="text-[10px] uppercase font-stats-sm text-on-surface-variant hidden lg:inline mr-2">
              Live
            </span>
          </div>

          {/* Language Switcher */}
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            className="bg-transparent text-primary border-none cursor-pointer text-xs font-stats-sm"
          >
            <option value="en" className="bg-background">
              EN
            </option>
            <option value="es" className="bg-background">
              ES
            </option>
            <option value="fr" className="bg-background">
              FR
            </option>
          </select>

          <button
            aria-label="Profile"
            className="hover:scale-105 transition-transform scale-95 duration-200"
          >
            <span className="material-symbols-outlined text-2xl">account_circle</span>
          </button>
          <button
            aria-label="Settings"
            className="hover:scale-105 transition-transform scale-95 duration-200"
            onClick={() => {
              setActivePage('accessibility')
              setSidebarItem('settings')
            }}
          >
            <span className="material-symbols-outlined text-2xl">settings</span>
          </button>
        </div>
      </header>

      {/* Main Content Areas */}
      {activePage === 'navigate' ? (
        /* FULL-SCREEN MAP PAGE */
        <main className="w-full h-screen relative pt-0 z-10 overflow-hidden">
          {/* Map background render */}
          <div className="absolute inset-0 z-0">
            <div
              className="bg-cover bg-center w-full h-full opacity-60 mix-blend-luminosity brightness-50"
              style={{
                backgroundImage:
                  "url('https://lh3.googleusercontent.com/aida-public/AB6AXuAwzmbo4e7nQfPgTleV0nGj-PfdDeQyuRHmT0CFNZBP-QEu7VhOpUQthCPSrxyaY7HcKKMLZdRnzEQYyBiBRFfydeNbKESzlN2ix6nEise9E58S4qd1Yc80rvJ8Bq1YwpjFnpETw49h6B92PQClojo7gEMYtk5leiVE2HiVYKe68W8Yhqs-sv7jkqyOUUGp6UaO7LNFRv_A96IUOmj-tj4GV6_4Jke8jBGnNB77Xu5-zr_AW6p_LQam')",
              }}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-background via-transparent to-background/50" />
          </div>

          {/* Running path vector overlays */}
          <svg
            className="absolute inset-0 z-10 w-full h-full pointer-events-none"
            preserveAspectRatio="xMidYMid slice"
            viewBox="0 0 1000 1000"
          >
            <path
              className="path-line"
              d="M 200 800 Q 300 700 400 650 T 600 400 T 750 250"
              fill="none"
              stroke="#bdf532"
              strokeLinecap="round"
              strokeWidth="6"
            />
            <path
              d="M 200 800 Q 300 700 400 650 T 600 400 T 750 250"
              fill="none"
              filter="blur(8px)"
              opacity="0.3"
              stroke="#bdf532"
              strokeLinecap="round"
              strokeWidth="12"
            />
            <circle cx="200" cy="800" fill="#ffffff" r="10" stroke="#bdf532" strokeWidth="4" />
            <circle cx="400" cy="650" fill="#bdf532" r="6" />
            <circle cx="600" cy="400" fill="#bdf532" r="6" />
            <circle className="pulse-dot" cx="750" cy="250" fill="#bdf532" r="12" />
          </svg>

          {/* Map UI Overlay */}
          <div className="absolute inset-0 z-20 flex flex-col md:flex-row p-6 md:p-8 pt-24 md:pt-32 pointer-events-none">
            <div className="w-full md:w-[360px] flex flex-col gap-6 pointer-events-auto mt-auto md:mt-0">
              {/* Search seat Panel */}
              <div className="glass-panel rounded-2xl p-6 flex flex-col gap-4 bg-background/80 backdrop-blur-md">
                <h2 className="font-headline-md text-headline-md text-primary uppercase">
                  Find Your Seat
                </h2>
                <div className="relative border-b-2 border-outline-variant pb-2 transition-colors flex items-center">
                  <span className="material-symbols-outlined text-on-surface-variant mr-2">
                    search
                  </span>
                  <input
                    className="w-full bg-transparent border-none text-on-background focus:ring-0 font-stats-sm text-stats-lg placeholder:text-on-surface-variant/40"
                    placeholder="Section, Gate, or Amenity"
                    value={seatSection}
                    onChange={(e) => setSeatSection(e.target.value)}
                  />
                </div>
                <div className="flex items-center justify-between mt-2">
                  <span className="font-stats-sm text-stats-sm text-on-surface-variant">
                    Accessible Route
                  </span>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={accessibleRoute}
                      onChange={(e) => setAccessibleRoute(e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-surface-container-highest peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-on-background after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary-container" />
                  </label>
                </div>
              </div>

              {/* Route details banner */}
              <div className="glass-panel diagonal-cut p-6 flex flex-col gap-4 glow-lime bg-surface-container-low/95 backdrop-blur-md">
                <div className="flex justify-between items-start border-b border-primary/20 pb-4">
                  <div>
                    <p className="font-stats-sm text-stats-sm text-primary-container mb-1 uppercase tracking-wider">
                      Current Route
                    </p>
                    <h3 className="font-headline-md text-headline-md text-primary uppercase leading-none">
                      Main Entrance
                    </h3>
                    <span className="material-symbols-outlined text-primary-container rotate-90 my-2 block">
                      arrow_forward
                    </span>
                    <h3 className="font-headline-md text-headline-md text-primary uppercase leading-none">
                      {seatSection.toUpperCase()}
                    </h3>
                  </div>
                  <div className="text-right">
                    <p className="font-stats-lg text-stats-lg text-primary font-bold">
                      12 <span className="text-sm">MIN</span>
                    </p>
                    <p className="font-stats-sm text-[10px] text-on-surface-variant uppercase">
                      Walking Distance
                    </p>
                  </div>
                </div>

                {/* Route instructions step cards */}
                <div className="flex flex-col gap-3 font-body-md text-body-md text-on-background">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-surface-container flex items-center justify-center border border-outline-variant/30">
                      <span className="material-symbols-outlined text-sm">directions_walk</span>
                    </div>
                    <span>Head North towards Gate B</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-surface-container flex items-center justify-center border border-outline-variant/30">
                      <span className="material-symbols-outlined text-sm">elevator</span>
                    </div>
                    <span>Take Elevator to Level 2</span>
                  </div>
                </div>

                <button
                  onClick={() => {
                    setIsNavigating(true)
                    goToAssistant(`Navigate me to ${seatSection}`)
                  }}
                  className="mt-4 w-full bg-primary-container text-on-primary font-headline-md text-headline-md uppercase py-3 hover:bg-surface-tint transition-colors duration-200"
                >
                  {isNavigating ? 'NAVIGATING...' : 'START NAVIGATION'}
                </button>
              </div>
            </div>

            {/* Floating Map items (Desktop only) */}
            <div className="flex-grow relative hidden md:block">
              <div className="absolute top-1/4 left-1/4 glass-panel diagonal-cut-tl p-4 flex flex-col gap-1 pointer-events-auto hover:scale-105 transition-transform cursor-pointer bg-surface-container-low/90 backdrop-blur-md">
                <span className="font-stats-sm text-stats-sm text-primary-container uppercase font-bold">
                  GATE B
                </span>
                <span className="font-headline-md text-headline-md text-primary uppercase">
                  Security Check
                </span>
                <span className="font-stats-sm text-stats-sm text-error uppercase">
                  ▲ High Traffic
                </span>
              </div>

              <div className="absolute bottom-1/3 right-1/4 glass-panel rounded-xl p-3 flex items-center gap-3 pointer-events-auto hover:bg-surface-container-high transition-colors cursor-pointer border border-white/10 bg-surface-container-low/90 backdrop-blur-md">
                <span className="material-symbols-outlined text-secondary text-2xl">
                  local_cafe
                </span>
                <div className="flex flex-col">
                  <span className="font-stats-sm text-stats-sm text-on-background font-bold uppercase">
                    Elite Lounge
                  </span>
                  <span className="text-[10px] text-on-surface-variant uppercase">50m detour</span>
                </div>
              </div>
            </div>
          </div>
        </main>
      ) : (
        /* STANDARD INNER PAGE LAYOUT WITH SIDEBAR */
        <div className="flex-grow flex pt-32 w-full">
          {/* Left SideBar (Visible on inner pages, hidden on home hero and navigate map) */}
          {activePage !== 'home' && (
            <aside className="fixed left-0 top-28 flex flex-col bg-surface-container-lowest/60 backdrop-blur-2xl h-[calc(100vh-140px)] w-64 rounded-xl m-4 border border-white/10 shadow-2xl z-40">
              <div className="p-6 border-b border-white/10 flex items-center gap-4">
                <div className="w-12 h-12 rounded-full overflow-hidden border-2 border-primary-fixed">
                  <img
                    className="w-full h-full object-cover duotone-img"
                    alt="User Profile"
                    src="https://lh3.googleusercontent.com/aida-public/AB6AXuBD5hgFZRVyXmQhA6EsMfU1Ug0bkRybDpGj_ZXZCj2cQ6-LE87e3XYLi-MsdEAZMHXPezEQ_NnPYp0b9ne7svKh8E4Tcf382CzULfhaije5fpU5IhHH2Csjm0KFxhCDyAUAw7wijioTwxatRrf6v0OnPoBhvYpen8WLu1f-2bslQ2i1WKalLmpMi8VHTBo2tw5obe8ZrsnrJ7Ec-DmdjQZ2U8HeiByCeT2M5GnVDwjFeqPDMCh2Ls7L"
                  />
                </div>
                <div>
                  <h3 className="font-headline-md text-primary text-sm uppercase">Pro Scout</h3>
                  <p className="font-stats-sm text-stats-sm text-on-surface-variant uppercase">
                    {role === 'staff' ? 'Admin' : 'Elite Tier'}
                  </p>
                </div>
              </div>

              <nav className="flex-1 py-4 flex flex-col gap-1 overflow-y-auto">
                {(role === 'fan' ? SIDEBAR_ITEMS_FAN : SIDEBAR_ITEMS_STAFF).map((item) => (
                  <button
                    key={item.id}
                    className={`flex items-center gap-4 text-on-surface-variant px-6 py-3 hover:bg-white/5 transition-all text-left w-full ${
                      sidebarItem === item.id && activePage !== 'accessibility'
                        ? 'bg-primary/20 text-primary border-l-4 border-primary font-bold'
                        : ''
                    }`}
                    onClick={() => {
                      setSidebarItem(item.id)
                      if (item.id === 'dashboard') setActivePage('home')
                      if (item.id === 'operations') setActivePage('operations')
                      if (item.id === 'match-center') setActivePage('live')
                      if (item.id === 'fan-zone') setActivePage('navigate')
                      if (item.id === 'crowd-flow') setActivePage('crowd')
                      if (item.id === 'ai-insights') setActivePage('assistant')
                    }}
                  >
                    <span className="material-symbols-outlined text-xl">{item.icon}</span>
                    <span className="font-body-md text-body-md">{item.label}</span>
                  </button>
                ))}

                <button
                  className={`flex items-center gap-4 text-on-surface-variant px-6 py-3 hover:bg-white/5 transition-all text-left w-full mt-auto ${
                    activePage === 'accessibility'
                      ? 'bg-primary/20 text-primary border-l-4 border-primary font-bold'
                      : ''
                  }`}
                  onClick={() => {
                    setSidebarItem('settings')
                    setActivePage('accessibility')
                  }}
                >
                  <span className="material-symbols-outlined text-xl">tune</span>
                  <span className="font-body-md text-body-md">Settings</span>
                </button>
              </nav>

              <div className="p-6 border-t border-white/10">
                <button
                  onClick={() => setRole(role === 'fan' ? 'staff' : 'fan')}
                  className="w-full bg-primary-fixed text-on-primary-fixed font-headline-md py-2.5 rounded-lg hover:shadow-[0_0_15px_rgba(198,255,61,0.5)] transition-all uppercase text-xs tracking-wider text-center"
                >
                  Switch Role
                </button>
              </div>
            </aside>
          )}

          {/* Main Content Area */}
          <main
            className={`flex-1 min-h-[calc(100vh-140px)] pb-16 px-4 md:px-8 flex flex-col ${
              activePage === 'home' ? 'w-full' : 'lg:ml-72'
            }`}
          >
            {/* ════ HERO PAGE ════ */}
            {activePage === 'home' && (
              <div className="relative w-full max-w-container-max mx-auto flex flex-col justify-between flex-grow mt-8">
                {/* Massive background text */}
                <div className="absolute inset-0 flex items-center justify-center z-0 pointer-events-none overflow-hidden mix-blend-overlay opacity-30 select-none">
                  <h1 className="font-display-hero text-[15vw] leading-none whitespace-nowrap text-outline flex flex-col md:flex-row">
                    <span>TACTICAL</span>
                    <span className="ml-0 md:ml-12">ADVANTAGE</span>
                  </h1>
                </div>

                <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center min-h-[550px] px-4">
                  {/* Hero Left Content */}
                  <div className="col-span-1 lg:col-span-5 flex flex-col gap-8 order-2 lg:order-1 mt-8 lg:mt-0">
                    <div className="space-y-4">
                      <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-surface-container-highest/50 border border-primary-fixed/20 backdrop-blur-md">
                        <span className="w-2 h-2 rounded-full bg-primary-fixed animate-pulse" />
                        <span className="font-stats-sm text-[10px] text-primary-fixed uppercase tracking-widest">
                          System Online
                        </span>
                      </div>
                      <h2 className="font-headline-lg-mobile md:font-headline-lg text-headline-lg-mobile md:text-headline-lg text-primary uppercase leading-tight">
                        Master the Match.
                        <br />
                        <span className="text-primary-fixed">Ask AI.</span>
                      </h2>
                      <p className="font-body-md text-body-md text-on-surface-variant max-w-md">
                        Your elite digital scout for FIFA 2026. Real-time tactical analysis, live
                        fan navigation, and predictive insights direct from the pitch.
                      </p>
                    </div>

                    {/* AI Input bar */}
                    <form onSubmit={handleHeroSubmit} className="relative group max-w-lg">
                      <div className="absolute -inset-1 bg-gradient-to-r from-primary-fixed/30 to-secondary-container/30 rounded-full blur opacity-50 group-hover:opacity-75 transition duration-500" />
                      <div className="relative flex items-center bg-surface-container-low/80 backdrop-blur-2xl rounded-full p-2 border border-outline-variant group-hover:border-primary-fixed/50 transition-colors">
                        <span className="material-symbols-outlined text-primary-fixed ml-4 mr-2">
                          temp_preferences_custom
                        </span>
                        <input
                          type="text"
                          className="bg-transparent border-none w-full font-stats-sm text-stats-sm text-primary focus:ring-0 placeholder:text-on-surface-variant/50 h-12"
                          placeholder="Ask anything about matchday..."
                          value={heroInput}
                          onChange={(e) => setHeroInput(e.target.value)}
                        />
                        <button
                          type="submit"
                          className="bg-primary-fixed text-on-primary-fixed rounded-full p-3 hover:bg-surface-tint transition-colors flex items-center justify-center glow-ambient shrink-0"
                        >
                          <span
                            className="material-symbols-outlined"
                            style={{ fontVariationSettings: "'FILL' 1" }}
                          >
                            send
                          </span>
                        </button>
                      </div>
                    </form>

                    {/* Trending Topics */}
                    <div className="flex flex-wrap gap-2 items-center">
                      <span className="font-stats-sm text-stats-sm text-on-surface-variant uppercase mr-2">
                        Trending:
                      </span>
                      {['VAR Decisions', 'Stadium Traffic', 'xG Analysis'].map((t) => (
                        <button
                          key={t}
                          onClick={() => goToAssistant(t)}
                          className="px-3 py-1 rounded-full bg-white/5 border border-white/10 font-stats-sm text-stats-sm text-primary hover:bg-white/10 transition-colors"
                        >
                          {t}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Hero Right Widget / Image */}
                  <div className="col-span-1 lg:col-span-7 relative h-[400px] lg:h-full order-1 lg:order-2 flex justify-center items-center">
                    <div className="absolute inset-0 z-10 pointer-events-none flex justify-center items-end lg:items-center overflow-hidden">
                      <img
                        className="w-full h-full object-cover object-center lg:object-right opacity-80 mix-blend-luminosity"
                        alt="FIFA Action player"
                        src="https://lh3.googleusercontent.com/aida-public/AB6AXuBKr3yxqTymgJ2ZSY2zpQbgm7IPpItanThgIVUO4gE_CAEx2yh06DxPgYouDQ8N63ZiPsQDgI9_pSQHkF4DblsE2x2vdck3_XgxQPgbDte2q3NES7Q8Irot5QNch3zmk0m1AzGztE4FTWMSpNAiyp6gNJQ-kOSWJxupFKspuqWxxSjOCkCUJX6AGDq8BWCGXahmVqlgP7KRJFD6zvWQMMIGtTTidc7X64_OVqhgnfzceXDrAaKIrmIo"
                        style={{
                          filter: 'sepia(100%) hue-rotate(50deg) saturate(300%) contrast(150%)',
                        }}
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-background via-transparent to-transparent" />
                    </div>

                    {/* Next Match Widget */}
                    <div className="absolute top-4 right-4 lg:right-12 z-20 w-64 bg-surface-container-highest/40 backdrop-blur-2xl border border-primary-fixed/20 p-4 clip-diagonal shadow-2xl">
                      <div className="flex justify-between items-center mb-4">
                        <span className="font-stats-sm text-[10px] text-primary-fixed tracking-wider uppercase">
                          Next Match
                        </span>
                        <span className="material-symbols-outlined text-on-surface-variant text-sm">
                          more_horiz
                        </span>
                      </div>
                      <div className="flex justify-between items-center mb-2">
                        <div className="text-center">
                          <div className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center mb-1">
                            <span className="font-headline-md text-primary text-sm font-bold">
                              MEX
                            </span>
                          </div>
                        </div>
                        <div className="font-stats-lg text-stats-lg text-primary px-2">VS</div>
                        <div className="text-center">
                          <div className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center mb-1">
                            <span className="font-headline-md text-primary text-sm font-bold">
                              USA
                            </span>
                          </div>
                        </div>
                      </div>
                      <div className="font-stats-sm text-stats-sm text-on-surface-variant text-center mt-2 border-t border-white/10 pt-2">
                        {selectedVenue.name} • 20:45
                      </div>
                    </div>
                  </div>
                </div>

                {/* Bottom statistics bar */}
                <div className="relative z-20 border-t border-outline-variant bg-background/80 backdrop-blur-md mt-16 py-6 w-full">
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
                    <div className="flex flex-col gap-1 border-l-2 border-primary-fixed pl-4">
                      <span className="font-stats-sm text-stats-sm text-on-surface-variant uppercase tracking-wider">
                        Live Fans
                      </span>
                      <span className="font-stats-lg text-stats-lg text-primary">2,450,192</span>
                    </div>
                    <div className="flex flex-col gap-1 border-l-2 border-primary-fixed pl-4">
                      <span className="font-stats-sm text-stats-sm text-on-surface-variant uppercase tracking-wider">
                        Active Venues
                      </span>
                      <span className="font-stats-lg text-stats-lg text-primary">16 / 16</span>
                    </div>
                    <div className="flex flex-col gap-1 border-l-2 border-primary-fixed pl-4">
                      <span className="font-stats-sm text-stats-sm text-on-surface-variant uppercase tracking-wider">
                        AI Queries/Sec
                      </span>
                      <span className="font-stats-lg text-stats-lg text-primary">4,082</span>
                    </div>
                    <div className="flex flex-col gap-1 border-l-2 border-primary-fixed pl-4">
                      <span className="font-stats-sm text-stats-sm text-on-surface-variant uppercase tracking-wider">
                        Network Status
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-primary-fixed" />
                        <span className="font-stats-lg text-stats-lg text-primary">Optimal</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Grid Capability Gates component */}
                <GateSections onGateSelect={goToAssistant} />
              </div>
            )}

            {/* ════ LIVE MATCH HUB ════ */}
            {activePage === 'live' && (
              <div className="relative w-full max-w-5xl mx-auto flex flex-col gap-6 mt-6 relative z-10">
                {/* Header Scoreboard */}
                <div className="flex items-center justify-between border-b border-outline-variant/30 pb-6 mb-4">
                  <div className="flex-1 text-left">
                    <p className="font-stats-sm text-stats-sm text-on-surface-variant uppercase tracking-wider mb-1">
                      Home
                    </p>
                    <h1 className="font-headline-lg text-headline-lg md:text-4xl text-primary uppercase font-bold">
                      Manchester United
                    </h1>
                  </div>
                  <div className="flex flex-col items-center justify-center px-8 relative">
                    <div className="flex items-center gap-2 text-primary-fixed mb-2 font-stats-sm text-stats-sm">
                      <span className="w-2 h-2 rounded-full bg-primary-fixed live-pulse" />
                      <span>55:21</span>
                    </div>
                    <div className="flex items-center gap-4 md:gap-8 font-display-hero text-headline-lg md:text-[64px] text-primary font-bold">
                      <span>3</span>
                      <span className="text-outline-variant text-3xl">:</span>
                      <span>2</span>
                    </div>
                  </div>
                  <div className="flex-1 text-right">
                    <p className="font-stats-sm text-stats-sm text-on-surface-variant uppercase tracking-wider mb-1">
                      Away
                    </p>
                    <h1 className="font-headline-lg text-headline-lg md:text-4xl text-primary uppercase font-bold">
                      Aston Villa
                    </h1>
                  </div>
                </div>

                {/* Filter tags row */}
                <div className="flex justify-center gap-3 py-2 flex-wrap border-b border-outline-variant/20 pb-4">
                  {['Goals', 'Yellow', 'Red', 'Corner', 'Penalty', 'Subs'].map((f) => (
                    <button
                      key={f}
                      className="px-4 py-1.5 bg-secondary-container/20 border border-secondary-container/30 hover:bg-secondary-container/40 rounded-full font-stats-sm text-stats-sm text-secondary transition-colors uppercase"
                    >
                      {f}
                    </button>
                  ))}
                </div>

                {/* Pitch grid and stats panel */}
                <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start w-full">
                  {/* Simulated Soccer Pitch */}
                  <div className="xl:col-span-8 h-[500px] flex items-center justify-center isometric-container border border-outline-variant/20 rounded-2xl bg-surface-container-low/30 backdrop-blur-sm overflow-hidden clip-diagonal relative min-w-[320px]">
                    <div className="absolute inset-0 border border-primary-fixed/20 pointer-events-none z-20"></div>
                    <div className="pitch-plane w-[520px] h-[780px] bg-[#163a18] relative shadow-[inset_0_0_80px_rgba(0,0,0,0.8)] border-4 border-white/20">
                      <div className="absolute inset-0 flex flex-col justify-between">
                        {/* Top Box */}
                        <div className="h-[120px] w-[260px] border-x-2 border-b-2 border-white/20 mx-auto relative">
                          <div className="h-[40px] w-[120px] border-x-2 border-b-2 border-white/20 mx-auto absolute bottom-0 left-1/2 -translate-x-1/2"></div>
                          <div className="w-1.5 h-1.5 rounded-full bg-white absolute bottom-8 left-1/2 -translate-x-1/2"></div>
                        </div>
                        {/* Mid Line */}
                        <div className="w-full h-0.5 border-b-2 border-white/20 relative">
                          <div className="w-[120px] h-[120px] rounded-full border-2 border-white/20 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2"></div>
                          <div className="w-2.5 h-2.5 rounded-full bg-white absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2"></div>
                        </div>
                        {/* Bottom Box */}
                        <div className="h-[120px] w-[260px] border-x-2 border-t-2 border-white/20 mx-auto relative">
                          <div className="h-[40px] w-[120px] border-x-2 border-t-2 border-white/20 mx-auto absolute top-0 left-1/2 -translate-x-1/2"></div>
                          <div className="w-1.5 h-1.5 rounded-full bg-white absolute top-8 left-1/2 -translate-x-1/2"></div>
                        </div>
                      </div>

                      {/* Render moving team player dots */}
                      {pitchPlayers.home.map((p) => (
                        <div
                          key={p.id}
                          className="absolute w-6 h-6 bg-red-600 rounded-full border-2 border-white shadow-[0_0_15px_rgba(255,0,0,0.8)] flex items-center justify-center text-[10px] font-bold text-white transform -rotate-z-[-45deg] -rotate-x-[60deg] transition-all duration-1000"
                          style={{ left: `${p.x}%`, top: `${p.y}%` }}
                        >
                          {p.id}
                        </div>
                      ))}
                      {pitchPlayers.away.map((p) => (
                        <div
                          key={p.id}
                          className="absolute w-6 h-6 bg-blue-600 rounded-full border-2 border-white shadow-[0_0_15px_rgba(0,0,255,0.8)] flex items-center justify-center text-[10px] font-bold text-white transform -rotate-z-[-45deg] -rotate-x-[60deg] transition-all duration-1000"
                          style={{ left: `${p.x}%`, top: `${p.y}%` }}
                        >
                          {p.id}
                        </div>
                      ))}

                      {/* Ball */}
                      <div
                        className="absolute w-3.5 h-3.5 bg-primary-fixed rounded-full border border-black shadow-[0_0_10px_#bdf532] transform -rotate-z-[-45deg] -rotate-x-[60deg] transition-all duration-1000"
                        style={{ left: `${pitchPlayers.ball.x}%`, top: `${pitchPlayers.ball.y}%` }}
                      />
                    </div>
                  </div>

                  {/* Right stats panel telemetry */}
                  <div className="xl:col-span-4 flex flex-col gap-4">
                    <div className="glass-panel rounded-xl p-6 clip-diagonal-reverse bg-surface-container-highest/30">
                      <h3 className="font-headline-md text-headline-md text-primary mb-6 flex items-center gap-2 border-b border-outline-variant/30 pb-2 uppercase">
                        <span className="material-symbols-outlined text-primary-fixed">
                          query_stats
                        </span>
                        Telemetry
                      </h3>

                      <div className="space-y-6">
                        {/* Possession */}
                        <div>
                          <div className="flex justify-between font-stats-sm text-stats-sm text-on-surface-variant mb-2 uppercase">
                            <span>Possession</span>
                          </div>
                          <div className="flex items-center gap-4">
                            <span className="font-stats-lg text-stats-lg text-primary w-12 text-right">
                              62%
                            </span>
                            <div className="flex-1 h-2.5 bg-surface-container-lowest rounded-full overflow-hidden flex">
                              <div className="h-full bg-red-600" style={{ width: '62%' }} />
                              <div className="h-full bg-blue-600" style={{ width: '38%' }} />
                            </div>
                            <span className="font-stats-lg text-stats-lg text-primary w-12">
                              38%
                            </span>
                          </div>
                        </div>

                        {/* Shots */}
                        <div>
                          <div className="flex justify-between font-stats-sm text-stats-sm text-on-surface-variant mb-2 uppercase">
                            <span>Shots (On Target)</span>
                          </div>
                          <div className="flex items-center justify-between">
                            <div className="font-stats-lg text-stats-lg text-primary flex items-baseline gap-1">
                              <span className="text-2xl font-bold">14</span>
                              <span className="text-xs text-on-surface-variant/60">(6)</span>
                            </div>
                            <div className="h-8 w-[1px] bg-outline-variant/30" />
                            <div className="font-stats-lg text-stats-lg text-primary flex items-baseline gap-1">
                              <span className="text-2xl font-bold">8</span>
                              <span className="text-xs text-on-surface-variant/60">(3)</span>
                            </div>
                          </div>
                        </div>

                        {/* AI Prediction overlay */}
                        <div className="relative mt-8">
                          <div className="absolute -inset-1 bg-gradient-to-r from-primary-fixed to-secondary-container rounded-xl blur opacity-20 live-pulse" />
                          <div className="bg-surface-container-lowest border border-primary-fixed/30 rounded-xl p-4 relative flex items-start gap-3">
                            <span className="material-symbols-outlined text-primary-fixed text-xl shrink-0 mt-0.5">
                              psychology
                            </span>
                            <div>
                              <h4 className="font-stats-sm text-stats-sm text-primary-fixed mb-1 uppercase font-bold">
                                AI Insight
                              </h4>
                              <p className="font-stats-sm text-xs text-on-surface-variant leading-relaxed">
                                High probability (78%) of a counter-attack leading to a shot within
                                the next 3 minutes based on current press patterns.
                              </p>
                            </div>
                          </div>
                        </div>

                        {/* Tactical badges */}
                        <div className="pt-2 flex flex-wrap gap-2">
                          <span className="bg-secondary-container/20 border border-secondary-container/50 text-secondary-fixed px-3 py-1 rounded-full font-stats-sm text-xs flex items-center gap-1.5 uppercase">
                            <span className="w-1.5 h-1.5 rounded-full bg-secondary-fixed animate-pulse" />{' '}
                            High Press
                          </span>
                          <span className="bg-primary-container/20 border border-primary-container/50 text-primary-fixed px-3 py-1 rounded-full font-stats-sm text-xs flex items-center gap-1.5 uppercase">
                            <span className="w-1.5 h-1.5 rounded-full bg-primary-fixed animate-pulse" />{' '}
                            Overload Left
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Bottom Scrubber Timeline */}
                <div className="w-full mt-6 bg-surface-container-highest/20 border border-outline-variant/30 rounded-xl p-4 relative z-10">
                  <div className="flex justify-between font-stats-sm text-[10px] text-on-surface-variant mb-2 px-2">
                    <span>45'</span>
                    <span>50'</span>
                    <span className="text-primary-fixed font-bold">55'</span>
                    <span>60'</span>
                    <span>65'</span>
                    <span>70'</span>
                    <span>75'</span>
                    <span>80'</span>
                    <span>85'</span>
                    <span>90'</span>
                  </div>
                  <div className="relative h-8">
                    <div className="absolute top-1/2 -translate-y-1/2 w-full h-[2px] bg-outline-variant/40 rounded-full" />
                    <div className="absolute top-1/2 -translate-y-1/2 w-[11%] h-[2px] bg-primary-fixed rounded-full shadow-[0_0_10px_#bdf532]" />
                    {/* Goal event indicator */}
                    <div className="absolute top-1/2 -translate-y-1/2 left-[2%] cursor-pointer group">
                      <span className="material-symbols-outlined text-primary-fixed text-sm bg-background rounded-full border border-outline-variant p-0.5">
                        sports_soccer
                      </span>
                    </div>
                    {/* Red Card indicator */}
                    <div className="absolute top-1/2 -translate-y-1/2 left-[8%] cursor-pointer group">
                      <span className="material-symbols-outlined text-error text-sm bg-background rounded-full border border-outline-variant p-0.5">
                        style
                      </span>
                    </div>
                    <div className="absolute top-1/2 -translate-y-1/2 left-[11%] w-3.5 h-6 bg-primary-fixed rounded-[2px] shadow-[0_0_15px_#bdf532] cursor-ew-resize hover:scale-y-110 transition-transform" />
                  </div>
                </div>
              </div>
            )}

            {/* ════ AI ASSISTANT CHAT SCREEN ════ */}
            {activePage === 'assistant' && (
              <div className="flex-1 flex flex-col justify-center py-6">
                <ChatPanel language={language} initialMessage={chatQuery} />
              </div>
            )}

            {/* ════ ACCESSIBILITY CENTER ════ */}
            {activePage === 'accessibility' && (
              <div className="relative w-full max-w-container-max mx-auto flex flex-col gap-8 mt-6 z-10">
                <header className="flex flex-col gap-2 mb-4">
                  <div className="flex items-center gap-3 text-primary mb-2">
                    <span
                      className="material-symbols-outlined text-3xl text-primary-fixed"
                      style={{ fontVariationSettings: "'FILL' 1" }}
                    >
                      accessibility_new
                    </span>
                    <h1 className="font-display-hero text-headline-lg md:text-[56px] text-primary uppercase tracking-tighter drop-shadow-[0_0_15px_rgba(189,245,50,0.3)] font-bold">
                      Accessibility Center
                    </h1>
                  </div>
                  <p className="font-body-lg text-body-lg text-on-surface-variant max-w-2xl border-l-2 border-primary/40 pl-4 py-1">
                    Customize your stadium experience. These settings ensure you have full tactical
                    control over your environment, maximizing comfort and visibility.
                  </p>
                </header>

                {/* Settings grid */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  {/* Audio descriptions card */}
                  <div className="lg:col-span-8 glass-panel-heavy rounded-2xl p-8 flex flex-col justify-between relative overflow-hidden group ambient-glow min-h-[250px]">
                    <div className="absolute top-0 right-0 w-32 h-32 bg-primary/10 transform rotate-45 translate-x-16 -translate-y-16" />
                    <div className="relative z-10 flex flex-col justify-between h-full flex-grow">
                      <div className="flex justify-between items-start mb-6">
                        <div className="flex items-center gap-4">
                          <div className="w-16 h-16 rounded-full bg-primary/20 flex items-center justify-center border border-primary border-dashed">
                            <span
                              className="material-symbols-outlined text-4xl text-primary"
                              style={{ fontVariationSettings: "'FILL' 1" }}
                            >
                              hearing
                            </span>
                          </div>
                          <div>
                            <h2 className="font-headline-lg text-headline-md md:text-3xl text-on-surface uppercase font-bold">
                              Audio Descriptions
                            </h2>
                            <p className="font-stats-sm text-stats-sm text-primary font-bold mt-1 tracking-widest uppercase">
                              Live Play-by-Play
                            </p>
                          </div>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer">
                          <input
                            type="checkbox"
                            checked={audioActive}
                            onChange={(e) => setAudioActive(e.target.checked)}
                            className="sr-only peer"
                          />
                          <div className="w-20 h-10 bg-surface-container-highest peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[4px] after:left-[4px] after:bg-on-surface after:border-gray-300 after:border after:rounded-full after:h-8 after:w-8 after:transition-all peer-checked:bg-primary peer-checked:after:bg-background border-2 border-outline-variant" />
                        </label>
                      </div>

                      <p className="font-body-md text-body-md text-on-surface-variant w-3/4 mb-6">
                        Enable real-time, low-latency spatial audio descriptions of on-pitch action,
                        AI tactical overlays, and stadium announcements.
                      </p>

                      <div className="flex gap-4">
                        <button
                          className="bg-primary text-background font-headline-md text-body-md px-6 py-3 hover:bg-surface-tint transition-colors flex items-center gap-2 rounded-sm uppercase font-bold"
                          style={{ clipPath: 'polygon(0 0, 100% 0, 95% 100%, 0 100%)' }}
                        >
                          <span className="material-symbols-outlined">settings_voice</span>
                          Configure Voice
                        </button>
                        <button
                          onClick={() =>
                            alert('Playing live play-by-play spatial audio preview...')
                          }
                          className="bg-transparent text-primary border border-primary font-headline-md text-body-md px-6 py-3 hover:bg-primary/10 transition-colors flex items-center gap-2 rounded-sm uppercase font-bold"
                          style={{ clipPath: 'polygon(5% 0, 100% 0, 100% 100%, 0 100%)' }}
                        >
                          <span className="material-symbols-outlined">play_circle</span>
                          Test Sample
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Reduced Motion card */}
                  <div className="lg:col-span-4 glass-panel rounded-2xl p-6 flex flex-col hover:border-primary/50 transition-colors min-h-[250px] bg-surface-container-low">
                    <div className="flex items-center justify-between mb-4">
                      <span className="material-symbols-outlined text-3xl text-secondary-fixed">
                        animation
                      </span>
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input
                          type="checkbox"
                          checked={reducedMotion}
                          onChange={(e) => {
                            setReducedMotion(e.target.checked)
                            if (e.target.checked) {
                              document.documentElement.classList.add('reduced-motion')
                            } else {
                              document.documentElement.classList.remove('reduced-motion')
                            }
                          }}
                          className="sr-only peer"
                        />
                        <div className="w-14 h-7 bg-surface-container-highest peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-on-surface after:border-gray-300 after:border after:rounded-full after:h-6 after:w-6 after:transition-all peer-checked:bg-primary peer-checked:after:bg-background border border-outline-variant" />
                      </label>
                    </div>
                    <h3 className="font-headline-md text-headline-md text-on-surface uppercase mb-2">
                      Reduced Motion
                    </h3>
                    <p className="font-body-md text-body-md text-on-surface-variant flex-grow">
                      Minimize UI animations, glassmorphic shifts, and parallax effects to prevent
                      motion sickness during intense match moments.
                    </p>
                    <div className="mt-4 flex items-center gap-2 text-stats-sm font-stats-sm text-secondary-fixed">
                      <span className="w-2 h-2 rounded-full bg-secondary-fixed animate-pulse" />
                      <span>
                        Status: {reducedMotion ? 'Reduced Motion Active' : 'Standard Motion Active'}
                      </span>
                    </div>
                  </div>

                  {/* Large Text Size card */}
                  <div className="lg:col-span-6 glass-panel rounded-2xl p-6 flex flex-col relative overflow-hidden group min-h-[250px] bg-surface-container-low">
                    <div className="absolute bottom-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity pointer-events-none">
                      <span className="font-display-hero text-[120px] text-primary leading-none font-bold">
                        Aa
                      </span>
                    </div>
                    <div className="flex items-center justify-between mb-6 relative z-10">
                      <h3 className="font-headline-md text-headline-md text-on-surface uppercase flex items-center gap-2">
                        <span className="material-symbols-outlined text-primary">
                          text_increase
                        </span>
                        Large Type Mode
                      </h3>
                      <button
                        className="text-primary hover:text-surface-tint font-stats-sm text-stats-sm uppercase tracking-wider underline"
                        onClick={() => {
                          const newScale =
                            largeTypeScale === 120 ? 150 : largeTypeScale === 150 ? 100 : 120
                          setLargeTypeScale(newScale)
                        }}
                      >
                        EDIT SIZE
                      </button>
                    </div>
                    <div className="bg-surface-container-lowest/80 border border-outline-variant/30 rounded-lg p-4 relative z-10 mb-4 flex-1">
                      <p className="font-stats-sm text-stats-sm text-on-surface-variant mb-2">
                        Preview (Scale: {largeTypeScale}%)
                      </p>
                      <p
                        className="font-body-lg text-on-surface leading-relaxed"
                        style={{ fontSize: `${largeTypeScale * 0.14}px` }}
                      >
                        Mbappé approaches the penalty area. Expected goal probability is currently{' '}
                        <span className="text-primary-fixed font-bold">84%</span>.
                      </p>
                    </div>
                  </div>

                  {/* Accessible Routing zones card */}
                  <div className="lg:col-span-6 glass-panel-heavy rounded-2xl p-0 flex flex-col relative overflow-hidden border-2 border-primary/40 min-h-[250px]">
                    <div className="absolute inset-0 z-0 opacity-40">
                      <div
                        className="bg-cover bg-center w-full h-full mix-blend-luminosity"
                        style={{
                          backgroundImage:
                            "url('https://lh3.googleusercontent.com/aida-public/AB6AXuB0Pep4xAJuBC_ImnwtGXlcQnSO3xITYAX9HFZBpIsO65VyXXwMo_Hm1GE5XlzdgYY8ttABaAt6gxqEIqe2SZ25n-LVhA2odJvmmBI8ATpVL72kaxUs45tj4-WWe0RbBP5JknTdbXcLTqYZLCCf2317Z0Qhsvn5ww7Px9DjDGslfgc2FE9Mo7nL7nWmL6tBPnyDt55Jyrcel25WGjG5Kg6xiSWFKvKT2zfsmnrAAwRWgC9dVo06WQIh')",
                        }}
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-background via-background/80 to-transparent" />
                    </div>
                    <div className="p-6 relative z-10 flex flex-col h-full justify-end flex-grow">
                      <div className="flex items-center gap-3 mb-2">
                        <span className="material-symbols-outlined text-primary bg-background/50 p-1.5 rounded backdrop-blur-sm">
                          map
                        </span>
                        <h3 className="font-headline-md text-headline-md text-on-surface uppercase drop-shadow-md font-bold">
                          Accessible Routing
                        </h3>
                      </div>
                      <p className="font-body-md text-body-md text-on-surface-variant mb-4 max-w-sm drop-shadow-md bg-background/40 p-2 rounded backdrop-blur-md">
                        Highlight wheelchair-accessible paths, elevators, and quiet sensory-friendly
                        zones in the stadium map.
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <button
                          onClick={() => goToAssistant('Show wheelchair accessible routes')}
                          className="bg-surface-container-lowest/80 border border-secondary-container text-secondary-fixed backdrop-blur-md px-4 py-2 rounded-full font-stats-sm text-xs uppercase tracking-wider hover:bg-secondary hover:text-white transition-colors flex items-center gap-1.5"
                        >
                          <span className="material-symbols-outlined text-sm">
                            accessible_forward
                          </span>{' '}
                          Wheelchair Routes
                        </button>
                        <button
                          onClick={() => goToAssistant('Find sensory friendly zones')}
                          className="bg-surface-container-lowest/80 border border-primary/50 text-primary backdrop-blur-md px-4 py-2 rounded-full font-stats-sm text-xs uppercase tracking-wider hover:bg-primary-fixed hover:text-black transition-colors flex items-center gap-1.5"
                        >
                          <span className="material-symbols-outlined text-sm">spa</span> Sensory
                          Zones
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ════ COMMAND CENTER OPERATIONS ════ */}
            {activePage === 'operations' && (
              <div className="relative w-full max-w-container-max mx-auto flex flex-col gap-6 mt-6 relative z-10">
                <header className="mb-8 flex justify-between items-end border-b border-outline-variant/30 pb-4">
                  <div>
                    <h1 className="font-headline-lg-mobile md:font-headline-lg text-headline-lg-mobile md:text-[40px] text-primary uppercase font-bold tracking-tight">
                      Command Center
                    </h1>
                    <p className="font-stats-sm text-stats-sm text-primary-fixed uppercase tracking-widest mt-2 flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-primary-fixed live-pulse" />
                      <span>
                        Live Operations • Stadium Occupancy: {stadiumDensity.toUpperCase()}
                      </span>
                    </p>
                  </div>
                  <div className="font-stats-lg text-stats-lg text-on-surface-variant bg-surface-container-high px-4 py-2 rounded-lg border border-outline-variant/30 uppercase">
                    Z-09 SEC-A
                  </div>
                </header>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 items-start">
                  {/* Gate Capacities (Span 2) */}
                  <div className="glass-panel rounded-xl p-6 lg:col-span-2 diagonal-cut relative overflow-hidden group min-h-[250px] bg-surface-container-low">
                    <div className="absolute inset-0 bg-gradient-to-br from-secondary-container/10 to-transparent pointer-events-none" />
                    <div className="flex justify-between items-start mb-6 relative z-10">
                      <h3 className="font-headline-md text-headline-md text-primary uppercase font-bold">
                        Gate Capacities
                      </h3>
                      <span className="material-symbols-outlined text-primary-fixed">
                        meeting_room
                      </span>
                    </div>
                    <div className="space-y-4 relative z-10">
                      <div>
                        <div className="flex justify-between text-stats-sm font-stats-sm mb-1 uppercase">
                          <span className="text-on-surface">Gate North (Alpha)</span>
                          <span className="text-primary-fixed glow-text font-bold">
                            8,452 / 10,000
                          </span>
                        </div>
                        <div className="h-2 bg-surface-container-highest rounded-full overflow-hidden">
                          <div className="h-full bg-primary-fixed w-[84%] relative" />
                        </div>
                      </div>
                      <div>
                        <div className="flex justify-between text-stats-sm font-stats-sm mb-1 uppercase">
                          <span className="text-on-surface">Gate South (Beta)</span>
                          <span className="text-secondary-fixed font-bold">6,120 / 12,000</span>
                        </div>
                        <div className="h-2 bg-surface-container-highest rounded-full overflow-hidden">
                          <div className="h-full bg-secondary-container w-[51%]" />
                        </div>
                      </div>
                      <div>
                        <div className="flex justify-between text-stats-sm font-stats-sm mb-1 uppercase text-error">
                          <span className="flex items-center gap-1 font-bold">
                            <span className="material-symbols-outlined text-sm">warning</span> Gate
                            East (Delta)
                          </span>
                          <span className="font-bold">11,990 / 12,000</span>
                        </div>
                        <div className="h-2 bg-surface-container-highest rounded-full overflow-hidden">
                          <div className="h-full bg-error w-[99%]" />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Flow Rate */}
                  <div className="glass-panel rounded-xl p-6 flex flex-col justify-between min-h-[250px] bg-surface-container-low">
                    <div className="flex justify-between items-start mb-2 relative z-10">
                      <h3 className="font-headline-md text-headline-md text-primary uppercase leading-tight font-bold">
                        Flow Rate
                        <br />
                        <span className="text-xs text-on-surface-variant font-normal normal-case font-body-md">
                          Fans/Min
                        </span>
                      </h3>
                      <span className="material-symbols-outlined text-secondary-fixed">
                        trending_up
                      </span>
                    </div>
                    <div className="font-display-hero text-headline-lg md:text-[64px] text-primary-fixed font-bold leading-none my-4">
                      245
                    </div>
                    <div className="h-16 w-full flex items-end gap-1.5 opacity-85">
                      {[20, 35, 40, 60, 55, 80, 100].map((h, i) => (
                        <div
                          key={i}
                          style={{ height: `${h}%` }}
                          className={`w-full rounded-t-sm hover:bg-primary-fixed/80 transition-colors ${
                            i === 6
                              ? 'bg-primary-fixed shadow-[0_0_10px_#bdf532]'
                              : 'bg-primary-fixed/30'
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  {/* Log Incident Action */}
                  <div
                    onClick={handleDeployIncident}
                    className="glass-panel rounded-xl p-6 bg-error-container/10 border-error/30 flex flex-col justify-between group cursor-pointer hover:bg-error-container/20 transition-all min-h-[250px] border"
                  >
                    <div>
                      <div className="flex items-center gap-2 mb-4">
                        <span
                          className="material-symbols-outlined text-error text-2xl"
                          style={{ fontVariationSettings: "'FILL' 1" }}
                        >
                          emergency
                        </span>
                        <h3 className="font-headline-md text-headline-md text-error uppercase font-bold">
                          Log Incident
                        </h3>
                      </div>
                      <p className="font-stats-sm text-stats-sm text-on-surface-variant leading-relaxed">
                        Tap to immediately deploy rapid response units to your current sector.
                      </p>
                    </div>
                    <button className="w-full mt-4 bg-error text-on-error font-headline-md py-3 rounded-lg hover:bg-error/80 transition-colors uppercase text-sm tracking-wide">
                      Deploy Response
                    </button>
                  </div>

                  {/* Staffing alerts (Span 1) */}
                  <div className="glass-panel rounded-xl p-0 flex flex-col md:col-span-2 xl:col-span-1 xl:row-span-2 overflow-hidden bg-surface-container-low min-h-[250px]">
                    <div className="p-4 border-b border-primary/20 bg-surface-container/50">
                      <h3 className="font-headline-md text-headline-md text-primary uppercase font-bold">
                        Staffing Alerts
                      </h3>
                    </div>
                    <div className="flex-1 overflow-y-auto p-4 space-y-3 max-h-80">
                      {incidents.map((inc) => (
                        <div
                          key={inc.id}
                          className={`p-3 rounded-lg border flex gap-3 items-start ${
                            inc.severity === 'critical'
                              ? 'border-error/30 bg-error-container/10 text-error'
                              : inc.severity === 'warning'
                                ? 'border-primary/20 bg-primary/5 text-primary-fixed'
                                : 'border-outline-variant/30 bg-surface-container-highest/50 text-on-surface'
                          }`}
                        >
                          <span className="material-symbols-outlined mt-0.5 text-lg shrink-0">
                            {inc.severity === 'critical'
                              ? 'security'
                              : inc.severity === 'warning'
                                ? 'person_alert'
                                : 'info'}
                          </span>
                          <div>
                            <p className="font-stats-sm text-stats-sm font-bold mb-1 uppercase">
                              {inc.zone}
                            </p>
                            <p className="text-xs text-on-surface-variant/90 leading-relaxed font-body-md">
                              {inc.desc}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Floating Incident execute bar */}
                  <div className="glass-panel rounded-full p-2 md:col-span-2 xl:col-span-3 flex items-center justify-between border-primary-fixed/40 shadow-[0_0_20px_rgba(198,255,61,0.15)] bg-surface-container-lowest/80 relative z-10 w-full">
                    <form
                      onSubmit={handleExecuteCommand}
                      className="flex items-center gap-4 pl-4 w-full"
                    >
                      <div className="w-10 h-10 rounded-full bg-primary-fixed/20 flex items-center justify-center border border-primary-fixed relative shrink-0">
                        <span className="material-symbols-outlined text-primary-fixed">
                          smart_toy
                        </span>
                        <div className="absolute inset-0 rounded-full border border-primary-fixed animate-ping opacity-50" />
                      </div>
                      <input
                        className="bg-transparent border-none text-on-surface font-stats-sm focus:ring-0 w-full placeholder:text-on-surface-variant/40"
                        placeholder="Ask AI: 'Redirect crowd from Gate East...'"
                        value={commandInput}
                        onChange={(e) => setCommandInput(e.target.value)}
                      />
                      <button
                        type="submit"
                        className="bg-primary-fixed text-on-primary-fixed px-6 py-3 rounded-full font-headline-md uppercase text-xs font-bold hover:scale-105 transition-transform whitespace-nowrap"
                      >
                        Execute
                      </button>
                    </form>
                  </div>
                </div>
              </div>
            )}

            {/* ════ CROWD FLOW ANALYTICS ════ */}
            {activePage === 'crowd' && (
              <div className="relative w-full max-w-container-max mx-auto flex flex-col gap-6 mt-6 relative z-10">
                <header className="relative z-10 flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-outline-variant/30 pb-4">
                  <div>
                    <div className="flex items-center gap-2 mb-2">
                      <span
                        className="material-symbols-outlined text-primary-fixed"
                        style={{ fontVariationSettings: "'FILL' 1" }}
                      >
                        radar
                      </span>
                      <span className="font-stats-sm text-stats-sm text-primary-fixed uppercase tracking-widest font-bold">
                        Live Surveillance
                      </span>
                    </div>
                    <h1 className="font-headline-lg-mobile md:font-headline-lg text-headline-lg-mobile md:text-[40px] text-primary uppercase font-bold tracking-tight">
                      Crowd Analytics
                    </h1>
                    <p className="font-stats-sm text-stats-sm text-on-surface-variant mt-2 uppercase">
                      {selectedVenue.name} • GATE SECTOR 4
                    </p>
                  </div>
                  {/* Time toggle tab buttons */}
                  <div className="flex bg-surface-container-high rounded-full p-1 border border-outline-variant/50 text-xs font-stats-sm">
                    {['1H', 'TODAY', '7D'].map((range) => (
                      <button
                        key={range}
                        onClick={() => setTimeRange(range)}
                        className={`px-4 py-1.5 rounded-full font-bold transition-all ${
                          timeRange === range
                            ? 'bg-primary-fixed/20 text-primary-fixed border border-primary-fixed/30 shadow-[0_0_15px_rgba(162,216,1,0.2)]'
                            : 'text-on-surface-variant hover:text-primary'
                        }`}
                      >
                        {range}
                      </button>
                    ))}
                  </div>
                </header>

                <div className="relative z-10 flex flex-col xl:flex-row gap-6 items-start w-full">
                  {/* Left Area Chart graph */}
                  <div className="flex-grow w-full xl:w-2/3">
                    <div className="glass-panel rounded-2xl p-6 min-h-[400px] flex flex-col relative overflow-hidden clip-tl bg-surface-container-low">
                      <div className="flex justify-between items-center mb-6">
                        <div>
                          <h2 className="font-headline-md text-headline-md text-primary font-bold uppercase">
                            Density Flow
                          </h2>
                          <p className="font-stats-sm text-stats-sm text-on-surface-variant">
                            Gate B vs Gate C (Thousands)
                          </p>
                        </div>
                        <div className="flex items-center gap-3 text-xs font-stats-sm">
                          <div className="flex items-center gap-1.5">
                            <span className="w-3 h-3 rounded-full bg-primary-fixed neon-glow" />
                            <span className="text-on-surface-variant">Gate B</span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <span className="w-3 h-3 rounded-full bg-secondary-fixed" />
                            <span className="text-on-surface-variant">Gate C</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex-grow relative w-full border-l border-b border-outline-variant/30 h-64 mt-4">
                        {/* Gridlines */}
                        <div className="absolute inset-0 flex flex-col justify-between pointer-events-none">
                          <div className="border-t border-white/5 w-full h-0" />
                          <div className="border-t border-white/5 w-full h-0" />
                          <div className="border-t border-white/5 w-full h-0" />
                          <div className="border-t border-white/5 w-full h-0" />
                        </div>
                        {/* Y-Axis Labels */}
                        <div className="absolute -left-8 inset-y-0 flex flex-col justify-between text-right py-2 pointer-events-none text-[9px] font-stats-sm text-on-surface-variant">
                          <span>40k</span>
                          <span>25k</span>
                          <span>10k</span>
                          <span>0</span>
                        </div>
                        {/* Area graph path */}
                        <svg
                          className="absolute inset-0 w-full h-full"
                          preserveAspectRatio="none"
                          viewBox="0 0 1000 400"
                        >
                          <defs>
                            <linearGradient id="areaGradient" x1="0%" x2="0%" y1="0%" y2="100%">
                              <stop offset="0%" stopColor="#bdf532" stopOpacity="0.3" />
                              <stop offset="100%" stopColor="#bdf532" stopOpacity="0.0" />
                            </linearGradient>
                          </defs>
                          <path
                            className="opacity-80"
                            d="M0,350 L100,320 L200,380 L300,250 L400,150 L500,200 L600,80 L700,120 L800,40 L900,100 L1000,50 L1000,400 L0,400 Z"
                            fill="url(#areaGradient)"
                          />
                          <path
                            className="animate-line"
                            d="M0,350 L100,320 L200,380 L300,250 L400,150 L500,200 L600,80 L700,120 L800,40 L900,100 L1000,50"
                            fill="none"
                            stroke="#bdf532"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth="4"
                            style={{ filter: 'drop-shadow(0 0 8px rgba(198, 255, 61, 0.6))' }}
                          />
                          <path
                            className="opacity-50 stroke-dasharray-[5,5]"
                            d="M0,380 L100,360 L200,340 L300,300 L400,280 L500,320 L600,250 L700,220 L800,180 L900,200 L1000,150"
                            fill="none"
                            stroke="#dbe1ff"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth="2"
                          />
                          <circle
                            cx="600"
                            cy="80"
                            fill="#111412"
                            r="6"
                            stroke="#bdf532"
                            strokeWidth="3"
                          />
                          <circle
                            className="animate-pulse"
                            cx="800"
                            cy="40"
                            fill="#bdf532"
                            r="8"
                            style={{ filter: 'drop-shadow(0 0 10px #bdf532)' }}
                          />
                        </svg>
                      </div>

                      <div className="flex justify-between px-4 mt-8 text-[9px] font-stats-sm text-on-surface-variant">
                        <span>12:00</span>
                        <span>13:00</span>
                        <span>14:00</span>
                        <span>15:00</span>
                        <span>16:00</span>
                      </div>
                    </div>
                  </div>

                  {/* Right columns: AI Tip and Stats */}
                  <div className="w-full xl:w-80 flex flex-col gap-6 shrink-0">
                    {/* AI Tip bubble */}
                    <div className="glass-panel p-6 rounded-2xl border-l-4 border-l-primary-fixed relative overflow-hidden ai-breathe bg-surface-container-low/80">
                      <div className="absolute top-0 right-0 w-32 h-32 bg-primary-fixed/10 rounded-full blur-2xl pointer-events-none" />
                      <div className="flex items-center gap-2 mb-4 relative z-10">
                        <span
                          className="material-symbols-outlined text-primary-fixed"
                          style={{ fontVariationSettings: "'FILL' 1" }}
                        >
                          auto_awesome
                        </span>
                        <h3 className="font-headline-md text-primary-fixed tracking-wide font-bold uppercase">
                          AI Tip
                        </h3>
                        <span className="ml-auto w-2 h-2 rounded-full bg-primary-fixed animate-pulse" />
                      </div>
                      <p className="font-stats-sm text-[10px] text-on-surface-variant mb-4 uppercase">
                        Updated 2 min ago
                      </p>
                      <p className="font-body-md text-sm text-on-surface leading-relaxed relative z-10 mb-6">
                        Predicted congestion spike at{' '}
                        <strong className="text-primary font-bold">Gate B</strong> in next 15 mins
                        due to approaching metro arrival. Recommend redirecting fan traffic to{' '}
                        <strong class="text-primary font-bold">Gate C</strong>.
                      </p>
                      <button
                        onClick={() => goToAssistant('Redirect crowd from Gate East to Gate C')}
                        className="w-full py-2 bg-transparent border border-primary-fixed text-primary-fixed font-stats-sm hover:bg-primary-fixed hover:text-background transition-all rounded uppercase text-xs tracking-wider"
                      >
                        Execute Redirect
                      </button>
                    </div>

                    {/* Stats tiles */}
                    <div className="grid grid-cols-2 gap-4 w-full">
                      <div className="glass-panel p-4 rounded-xl clip-br flex flex-col justify-between min-h-[120px] bg-surface-container-low">
                        <span className="font-stats-sm text-[10px] text-on-surface-variant uppercase">
                          Current Load
                        </span>
                        <div className="mt-auto">
                          <span className="font-headline-md text-3xl text-primary block font-bold">
                            84%
                          </span>
                          <div className="w-full h-1 bg-surface-container-highest mt-2 rounded-full overflow-hidden">
                            <div className="w-[84%] h-full bg-error rounded-full" />
                          </div>
                        </div>
                      </div>
                      <div className="glass-panel p-4 rounded-xl flex flex-col justify-between min-h-[120px] bg-surface-container-low">
                        <span className="font-stats-sm text-[10px] text-on-surface-variant uppercase">
                          Avg Wait Time
                        </span>
                        <div className="mt-auto">
                          <span className="font-headline-md text-3xl text-primary block font-bold">
                            12{' '}
                            <span className="text-xs text-on-surface-variant font-normal uppercase">
                              min
                            </span>
                          </span>
                          <span className="font-stats-sm text-[9px] text-primary-fixed flex items-center gap-1 mt-1 uppercase font-bold">
                            <span className="material-symbols-outlined text-[10px]">
                              arrow_downward
                            </span>{' '}
                            2 min vs avg
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </main>
        </div>
      )}

      {/* Footer */}
      {activePage !== 'navigate' && (
        <footer className="w-full py-8 mt-auto border-t border-outline-variant bg-background/80 backdrop-blur-md flex flex-col items-center gap-4 px-8 z-40 relative">
          <div className="flex gap-6 text-xs font-stats-sm">
            <a
              className="text-on-surface-variant hover:text-primary underline transition-colors"
              href="#"
            >
              Privacy Policy
            </a>
            <a
              className="text-on-surface-variant hover:text-primary underline transition-colors"
              href="#"
            >
              Terms of Service
            </a>
            <a
              className="text-on-surface-variant hover:text-primary underline transition-colors"
              href="#"
            >
              AI Ethics
            </a>
            <a
              className="text-on-surface-variant hover:text-primary underline transition-colors"
              href="#"
            >
              Support
            </a>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-primary font-bold text-lg font-display-hero tracking-tighter">
              FIFA 2026
            </span>
            <p className="font-stats-sm text-stats-sm text-on-surface-variant">
              © 2026 FIFA World Cup AI Division. All tactical rights reserved.
            </p>
          </div>
        </footer>
      )}

      {/* Bottom Dock for Mobile */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-surface-container-highest/90 backdrop-blur-xl border-t border-primary/20 p-4 pb-6 flex justify-around items-center shadow-[0_-5px_15px_rgba(0,0,0,0.5)]">
        <button
          onClick={() => {
            setActivePage('home')
            setSidebarItem('dashboard')
          }}
          className={`flex flex-col items-center gap-1 ${activePage === 'home' || activePage === 'operations' ? 'text-primary' : 'text-on-surface-variant'}`}
        >
          <span className="material-symbols-outlined">home</span>
          <span className="font-stats-sm text-[10px]">Home</span>
        </button>
        <button
          onClick={() => {
            setActivePage('navigate')
            setSidebarItem('fan-zone')
          }}
          className={`flex flex-col items-center gap-1 ${activePage === 'navigate' ? 'text-primary' : 'text-on-surface-variant'}`}
        >
          <span className="material-symbols-outlined">map</span>
          <span className="font-stats-sm text-[10px]">Map</span>
        </button>
        <button
          onClick={() => {
            setActivePage('live')
            setSidebarItem('match-center')
          }}
          className={`flex flex-col items-center gap-1 ${activePage === 'live' ? 'text-primary' : 'text-on-surface-variant'}`}
        >
          <span className="material-symbols-outlined">sports_soccer</span>
          <span className="font-stats-sm text-[10px]">Live</span>
        </button>
        <button
          onClick={() => {
            setActivePage('assistant')
            setSidebarItem('ai-insights')
          }}
          className={`flex flex-col items-center gap-1 ${activePage === 'assistant' ? 'text-primary' : 'text-on-surface-variant'}`}
        >
          <span className="material-symbols-outlined">psychology</span>
          <span className="font-stats-sm text-[10px]">Assistant</span>
        </button>
        <button
          onClick={() => {
            setActivePage('accessibility')
            setSidebarItem('settings')
          }}
          className={`flex flex-col items-center gap-1 ${activePage === 'accessibility' ? 'text-primary' : 'text-on-surface-variant'}`}
        >
          <span className="material-symbols-outlined">tune</span>
          <span className="font-stats-sm text-[10px]">Settings</span>
        </button>
      </div>
    </div>
  )
}
