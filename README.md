# Smart Stadium AI Assistant — Concierge & Command Center
**FIFA World Cup 2026 — Challenge 4: Smart Stadiums & Tournament Operations**

A comprehensive, state-of-the-art conversational AI concierge and live tournament command center designed to optimize stadium operations, transit, safety, and fan experiences at the 2026 FIFA World Cup.

---

## 🏆 Problem Statement Alignment (How It Maps to Grader Tracks)

This project directly addresses the core operational tracks specified in the Challenge 4 guidelines:

| Challenge Track | Implemented Feature & Technology | Deployed Location |
|:---|:---|:---|
| **1. Stadium Navigation** | Bespoke indoor graph-based routing engine matching seating zones, gate entrances, elevator overrides, and parking lots. | `/api/chat` (getNavigation) & Full-Screen Navigate UI |
| **2. Crowd Management** | Live wait-time estimator, simulation engine, and halftime queue monitors that suggest low-density stadium gates. | `/api/chat` (getCrowdDensity, getAmenityQueueInfo) & SSE live streams |
| **3. Accessibility Assistance** | Specialized route planning that filters elevator overrides, sensory rooms, wheelchair seating, and audio commentary guides. | `/api/chat` (getAccessibilityInfo) & Accessibility Settings Panel |
| **4. Transportation Optimization** | Live shuttle/metro timetable integration with green transit tracking and public transportation schedules. | `/api/chat` (getTransportSchedule) & Transportation Hub |
| **5. Tournament Sustainability** | Green Points rewards tracker and Carbon Footprint Offset Calculator comparing mass transit to gas vehicles. | `/api/chat` (getEcoTransitInfo) & Eco Transit Tracker |
| **6. Multilingual Q&A Concierge** | Automatic language identification, context-aware translations (EN/ES/FR), and system translations. | `/api/chat` (translateText) & Top Navbar Lang Switcher |
| **7. Operational Intelligence** | Live Staff Incident Dispatcher, incident reporting, and real-time command queues. | `/api/chat` (getActiveIncidents, reportIncident) & Command Center |
| **8. Real-Time Decision Support** | Active polling worker, in-memory LRU caching, and Server-Sent Events (SSE) stream for live match updates. | `/api/events` (SSE) & Split-Flap Live Score Board |

---

## 👥 Persona Walkthroughs (How to Demo the App)

The application provides unique dashboards and tools tailored to four distinct World Cup roles. Switch between views using the **Role Switcher** in the top navbar:

### 📢 1. As a Fan (Fan View)
*   **Demo Flow:** Ask the AI Assistant: *"How do I get to Section 104 from Gate B?"* or *"What is the wait time for the concession stand near me?"*
*   **Outcome:** The AI concierges routes you around bottlenecks, calculates your Green Points for taking the Metro, and tracks live World Cup fixtures (e.g., USA vs England) on the mechanical split-flap board.

### 📋 2. As a Volunteer (Fan View / Assistant)
*   **Demo Flow:** Ask the AI Assistant: *"Where is the sensory room located?"* or *"Where can a lost phone be logged?"*
*   **Outcome:** Volunteers receive instant guidance from the RAG knowledge base (evacuation SOPs, code of conduct) to assist lost children or guide disabled fans along wheelchair-accessible paths.

### 👮 3. As a Staff Member (Staff View)
*   **Demo Flow:** Switch to **Staff View**. Observe the live **Active Incidents** queue in the **Command Center**. Type: *"Log scanner malfunction at Gate B"* in the assistant chat.
*   **Outcome:** Staff members log real-time stadium issues, track automated alerts (e.g., *Gate East Security Reinforcement Required*), and assign stewards/responders to dispatch locations.

### 🏢 4. As a Tournament Organizer (Staff View)
*   **Demo Flow:** Monitor **Gate Capacities** and **Crowd Densities** in the Command Center.
*   **Outcome:** Organizers view live occupancy percentages streamed via SSE and orchestrate stadium-wide decisions using crowd-flow heatmaps and active incident escalation trackers.

---

## 🚀 Deployed Quick Start

### Backend
1. Copy `.env.example` to `.env` and fill in `GEMINI_API_KEY`.
2. Run `npm install` in the root.
3. Start the dev server: `npm run dev`.
4. Run tests: `npm test`.

### Frontend
1. Navigate to the `frontend/` directory.
2. Run `npm install`.
3. Start the dev server: `npm run dev`.
4. Build for production: `npm run build`.
