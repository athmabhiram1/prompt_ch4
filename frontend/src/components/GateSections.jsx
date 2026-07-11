const GATES = [
  {
    code: 'GATE A',
    title: 'NAVIGATE',
    desc: 'Bespoke stadium routing to seating zones, gate entrances, and parking lots based on venue coordinates.',
    actionText: 'Find Your Seat',
    accentClass: 'border-t-[#bdf532] hover:shadow-[0_0_20px_rgba(189,245,50,0.15)]',
  },
  {
    code: 'GATE B',
    title: 'CROWD & TRANSIT',
    desc: 'Live crowd density tracking, queue predictions, and metro/shuttle schedules mapped to kickoff events.',
    actionText: 'View Schedules',
    accentClass: 'border-t-[#2f6bff] hover:shadow-[0_0_20px_rgba(47,107,255,0.15)]',
  },
  {
    code: 'GATE C',
    title: 'ACCESSIBILITY',
    desc: 'Wheelchair routing, sensory-friendly zone lookups, and assistive support services for all host stadiums.',
    actionText: 'Access Services',
    accentClass: 'border-t-[#e1e3df] hover:shadow-[0_0_20px_rgba(225,227,223,0.15)]',
  },
  {
    code: 'GATE D',
    title: 'ASK ANYTHING',
    desc: 'Stadium policies, safety SOPs, ticketing queries, and staff operations dispatch logged live via RAG search.',
    actionText: 'Query Concierge',
    accentClass: 'border-t-[#ffb4ab] hover:shadow-[0_0_20px_rgba(255,180,171,0.15)]',
  },
  {
    code: 'GATE E',
    title: 'SUSTAINABILITY',
    desc: 'Calculate travel carbon footprint offset metrics, locate EV shuttles, and earn FIFA Green points.',
    actionText: 'Go Green',
    accentClass: 'border-t-[#bdf532] hover:shadow-[0_0_20px_rgba(189,245,50,0.15)]',
  },
  {
    code: 'GATE F',
    title: 'HALFTIME QUEUES',
    desc: 'Predict restroom, concession stand, and merchandise queue lengths near your seating section.',
    actionText: 'Check Queues',
    accentClass: 'border-t-[#2f6bff] hover:shadow-[0_0_20px_rgba(47,107,255,0.15)]',
  },
  {
    code: 'GATE G',
    title: 'LOST & FOUND',
    desc: 'Log lost item reports and scan found inventory using vector similarity matching algorithms.',
    actionText: 'Find Item',
    accentClass: 'border-t-[#e1e3df] hover:shadow-[0_0_20px_rgba(225,227,223,0.15)]',
  },
  {
    code: 'GATE H',
    title: 'STAFF COMMAND',
    desc: 'Fetch active incidents queue, assign stewards, and monitor venue occupancy (Staff/Organizer only).',
    actionText: 'Command Center',
    accentClass: 'border-t-[#ffb4ab] hover:shadow-[0_0_20px_rgba(255,180,171,0.15)]',
  },
]

export default function GateSections({ onGateSelect }) {
  return (
    <div className="w-full relative mt-8 z-10">
      {/* Stadium Roofline Curve Divider */}
      <div className="w-full h-16 pointer-events-none relative overflow-hidden" aria-hidden="true">
        <svg
          viewBox="0 0 1440 80"
          className="w-full h-full absolute bottom-0 left-0"
          preserveAspectRatio="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path d="M0,80 C360,20 1080,20 1440,80 L1440,80 L0,80 Z" fill="#111412" />
        </svg>
      </div>

      <div className="flex items-center justify-center gap-4 py-8 w-full max-w-container-max mx-auto px-4 md:px-8">
        <span className="flex-1 h-[1px] bg-outline-variant/30" />
        <span className="font-stats-sm text-stats-sm text-on-surface-variant/80 tracking-widest uppercase">
          Stadium Cores
        </span>
        <span className="flex-1 h-[1px] bg-outline-variant/30" />
      </div>

      <section
        className="w-full max-w-container-max mx-auto px-4 md:px-8 pb-16"
        aria-label="Stadium Information Gates"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {GATES.map((gate) => (
            <div
              key={gate.code}
              className={`glass-panel border-t-4 rounded-b-xl p-6 flex flex-col justify-between transition-all duration-300 ${gate.accentClass}`}
            >
              <div>
                <div className="flex justify-between items-center mb-4">
                  <span className="font-display-hero text-headline-md text-primary">
                    {gate.code}
                  </span>
                  <span className="w-1.5 h-1.5 rounded-full bg-primary-fixed" />
                </div>

                <h3 className="font-headline-md text-headline-md text-primary uppercase mb-2">
                  {gate.title}
                </h3>
                <p className="font-body-md text-body-md text-on-surface-variant leading-relaxed mb-6">
                  {gate.desc}
                </p>
              </div>

              <button
                className="w-full bg-surface-container-high/50 hover:bg-surface-bright border border-outline-variant/30 font-stats-sm text-stats-sm text-primary py-2 px-4 rounded transition-all flex items-center justify-between"
                onClick={() => onGateSelect(gate.title)}
                aria-label={`Ask a question about ${gate.title}`}
              >
                <span>{gate.actionText}</span>
                <span>→</span>
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
