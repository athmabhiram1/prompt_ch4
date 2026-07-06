# Smart Stadium AI Assistant

FIFA World Cup 2026 — Challenge 4: Smart Stadiums & Tournament Operations

A conversational AI concierge for fans, volunteers, and staff. Powered by Gemini 2.0 Flash, this backend provides a single `/api/chat` endpoint that intelligently routes questions to domain functions (navigation, crowd management, transport, accessibility, multilingual Q&A) and composes coherent answers.

## Project Structure

- `backend/` — Node.js + Express backend (see [backend/README.md](backend/README.md) for details)
- Frontend (React + Vite) comes in a separate phase

## Quick Start

```bash
cp .env.example .env
# Set GEMINI_API_KEY in .env
npm install
npm run dev
```

## Testing

```bash
npm test
```
