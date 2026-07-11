import { useState, useEffect, useRef } from 'react'

const SUGGESTED_ACTIONS = [
  'Show food options near Gate B',
  'Analyze key player matchups',
  'Show wheelchair accessible routes',
  'What is the traffic at Gate East?',
]

function generateMessageId() {
  return `msg-${Date.now()}`
}

function getCurrentTimeString() {
  return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

export default function ChatPanel({ language = 'en', initialMessage = '' }) {
  const [messages, setMessages] = useState(() => [
    {
      id: 'init',
      sender: 'ai',
      text: "Welcome to the Match Center. I'm analyzing real-time data for the upcoming matches. How can I assist your matchday experience?",
      timestamp: getCurrentTimeString(),
      tools: [],
    },
  ])
  const [inputText, setInputText] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState(null)

  const messagesEndRef = useRef(null)
  const sessionIdRef = useRef('')

  // Initialize session ID on mount
  useEffect(() => {
    if (!sessionIdRef.current) {
      sessionIdRef.current = `sess-${Date.now()}-${Math.floor(Math.random() * 1000)}`
    }
  }, [])

  // Sync initial message from parent triggers
  useEffect(() => {
    if (initialMessage) {
      const timer = setTimeout(() => {
        setInputText(initialMessage)
        const inputEl = document.getElementById('chat-input-field')
        if (inputEl) {
          inputEl.focus()
        }
      }, 0)
      return () => clearTimeout(timer)
    }
  }, [initialMessage])

  // Scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, isLoading])

  const handleSendMessage = async (textToSend) => {
    const trimmed = (textToSend || inputText).trim()
    if (!trimmed || isLoading) return

    const userTime = getCurrentTimeString()
    const userMsg = {
      id: generateMessageId(),
      sender: 'user',
      text: trimmed,
      timestamp: userTime,
    }

    setMessages((prev) => [...prev, userMsg])
    setInputText('')
    setIsLoading(true)
    setErrorMessage(null)

    const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3001'

    try {
      const response = await fetch(`${API_BASE}/api/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          message: trimmed,
          language,
          sessionId: sessionIdRef.current,
        }),
      })

      const data = await response.json()
      const aiTime = getCurrentTimeString()

      if (response.status === 429) {
        setErrorMessage('Rate limit exceeded. Please wait a moment before trying again.')
        return
      }

      if (!response.ok) {
        throw new Error(data.error?.message || `HTTP ${response.status}`)
      }

      const tools = data.toolsUsed || []
      setMessages((prev) => [
        ...prev,
        {
          id: generateMessageId(),
          sender: 'ai',
          text: data.reply,
          timestamp: aiTime,
          tools: tools,
        },
      ])
    } catch (err) {
      setErrorMessage(`Connection error: ${err.message}. Please try again.`)
    } finally {
      setIsLoading(false)
    }
  }

  const formatToolName = (tool) => {
    return tool
      .replace(/([A-Z])/g, ' $1')
      .replace(/[_-]/g, ' ')
      .replace(/^\s+/, '')
      .split(' ')
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ')
  }

  return (
    <div className="glass-panel flex-grow rounded-2xl flex flex-col overflow-hidden relative shadow-[0_0_40px_rgba(198,255,61,0.1)] w-full max-w-4xl mx-auto self-center">
      {/* Chat Header */}
      <div className="p-4 border-b border-primary/20 flex justify-between items-center bg-background/50 z-10">
        <div className="flex items-center gap-3">
          <div className="w-3 h-3 rounded-full bg-primary-fixed pulse-live"></div>
          <h2 className="font-headline-md text-headline-md text-primary uppercase">
            Tactical AI Assistant
          </h2>
        </div>
        <div className="flex gap-2">
          <button
            aria-label="History"
            className="p-2 text-on-surface-variant hover:text-primary transition-colors"
          >
            <span className="material-symbols-outlined">history</span>
          </button>
          <button
            aria-label="More"
            className="p-2 text-on-surface-variant hover:text-primary transition-colors"
          >
            <span className="material-symbols-outlined">more_vert</span>
          </button>
        </div>
      </div>

      {/* Chat Messages Area */}
      <div className="flex-1 overflow-y-auto p-6 flex flex-col gap-6 max-h-[60vh] min-h-[350px]">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex flex-col gap-2 max-w-[85%] ${
              msg.sender === 'user' ? 'self-end items-end' : 'self-start items-start'
            }`}
          >
            {/* Meta header */}
            <div className="flex items-center gap-2 mb-1">
              {msg.sender === 'ai' ? (
                <>
                  <span className="material-symbols-outlined text-primary-fixed text-xl">
                    psychology
                  </span>
                  <span className="font-stats-sm text-stats-sm text-primary-fixed">FIFA AI</span>
                  <span className="font-stats-sm text-stats-sm text-on-surface-variant ml-2">
                    {msg.timestamp}
                  </span>
                </>
              ) : (
                <>
                  <span className="font-stats-sm text-stats-sm text-on-surface-variant mr-2">
                    {msg.timestamp}
                  </span>
                  <span className="font-stats-sm text-stats-sm text-primary">You</span>
                  <span className="material-symbols-outlined text-primary text-xl">person</span>
                </>
              )}
            </div>

            {/* Tool tags block */}
            {msg.sender === 'ai' && msg.tools && msg.tools.length > 0 && (
              <div className="flex flex-wrap gap-2 mb-2">
                {msg.tools.map((t) => (
                  <div
                    key={t}
                    className="px-3 py-1 bg-secondary-container/20 border border-secondary-container rounded-full flex items-center gap-1"
                  >
                    <span className="material-symbols-outlined text-[14px] text-secondary">
                      analytics
                    </span>
                    <span className="font-stats-sm text-stats-sm text-secondary">
                      {formatToolName(t)}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {/* Text Bubble */}
            <div
              className={`p-4 shadow-lg ${
                msg.sender === 'user'
                  ? 'user-message rounded-l-xl rounded-br-xl text-right'
                  : 'ai-message rounded-r-xl rounded-bl-xl'
              }`}
            >
              <p className="font-body-md text-body-md text-on-surface whitespace-pre-wrap">
                {msg.text}
              </p>
            </div>
          </div>
        ))}

        {/* AI Analyzing / Thinking state */}
        {isLoading && (
          <div className="flex flex-col gap-2 max-w-[85%] self-start items-start">
            <div className="flex items-center gap-2 mb-1">
              <span className="material-symbols-outlined text-primary-fixed text-xl pulse-live">
                sync
              </span>
              <span className="font-stats-sm text-stats-sm text-primary-fixed">
                FIFA AI processing...
              </span>
            </div>
          </div>
        )}

        {errorMessage && (
          <div className="p-4 bg-error-container/20 border border-error text-error rounded-xl font-stats-sm text-stats-sm max-w-lg self-center flex items-center gap-2">
            <span className="material-symbols-outlined">warning</span>
            <span>{errorMessage}</span>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Suggested Actions Row */}
      <div className="px-6 py-2 flex gap-2 overflow-x-auto no-scrollbar border-t border-primary/10 bg-background/30">
        {SUGGESTED_ACTIONS.map((action) => (
          <button
            key={action}
            onClick={() => handleSendMessage(action)}
            className="whitespace-nowrap px-4 py-2 bg-secondary-container/20 hover:bg-secondary-container/40 border border-secondary-container/50 rounded-full font-stats-sm text-stats-sm text-secondary transition-colors"
          >
            {action}
          </button>
        ))}
      </div>

      {/* Input Form Box */}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          handleSendMessage()
        }}
        className="p-4 bg-surface-container-highest/80 border-t border-primary/10 relative z-10"
      >
        <div className="relative flex items-center">
          <input
            id="chat-input-field"
            type="text"
            className="w-full bg-background border-0 border-b-2 border-outline focus:border-primary-fixed focus:ring-0 px-4 py-4 rounded-t-lg font-stats-lg text-stats-lg text-on-surface placeholder:text-on-surface-variant transition-colors pr-12 focus:font-stats-lg"
            placeholder="Ask AI for tactical insights, wait times, or navigation..."
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            disabled={isLoading}
            autoComplete="off"
          />
          <button
            type="submit"
            className="absolute right-2 p-2 text-primary-fixed hover:scale-110 transition-transform disabled:opacity-50"
            disabled={isLoading || !inputText.trim()}
            aria-label="Send query"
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
    </div>
  )
}
