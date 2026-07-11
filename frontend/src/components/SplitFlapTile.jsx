import { useState, useEffect, useRef } from 'react'
import './SplitFlapTile.css'

const CHARS = ' ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-!@#$'

/**
 * SplitFlapTile Component
 * Renders a single mechanical split-flap character tile.
 * Automatically cycles characters to simulate physical flipping until it reaches the target.
 * @param {object} props
 * @param {string} props.targetChar - The final character to display (single char).
 * @param {number} [props.delay=0] - Milliseconds to wait before starting the flip sequence.
 * @returns {React.ReactElement}
 */
export default function SplitFlapTile({ targetChar = ' ', delay = 0 }) {
  const cleanTarget = targetChar.toUpperCase()
  const [currentChar, setCurrentChar] = useState(' ')
  const [isFlipping, setIsFlipping] = useState(false)
  const timerRef = useRef(null)
  const currentCharRef = useRef(currentChar)

  useEffect(() => {
    currentCharRef.current = currentChar
  }, [currentChar])

  useEffect(() => {
    // Check user preference for reduced motion
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    if (prefersReducedMotion) {
      const timer = setTimeout(() => {
        setCurrentChar(cleanTarget)
      }, 0)
      return () => clearTimeout(timer)
    }

    // Reset state and prepare cascade delay
    const startTimeout = setTimeout(() => {
      let currentIndex = CHARS.indexOf(currentCharRef.current)
      if (currentIndex === -1) currentIndex = 0

      const targetIndex = CHARS.indexOf(cleanTarget) === -1 ? 0 : CHARS.indexOf(cleanTarget)

      if (currentIndex === targetIndex) return

      setIsFlipping(true)

      const intervalTime = 50 // ms per flip

      timerRef.current = setInterval(() => {
        currentIndex = (currentIndex + 1) % CHARS.length
        setCurrentChar(CHARS[currentIndex])

        if (currentIndex === targetIndex) {
          clearInterval(timerRef.current)
          setIsFlipping(false)
        }
      }, intervalTime)
    }, delay)

    return () => {
      clearTimeout(startTimeout)
      if (timerRef.current) clearInterval(timerRef.current)
    }
  }, [cleanTarget, delay])

  return (
    <div className={`split-flap-tile ${isFlipping ? 'flipping' : ''}`} aria-hidden="true">
      {/* Top Half */}
      <div className="flap-segment top">
        <span>{currentChar}</span>
      </div>
      {/* Bottom Half */}
      <div className="flap-segment bottom">
        <span>{currentChar}</span>
      </div>
      {/* Dividing physical split line */}
      <div className="split-line" />
    </div>
  )
}
