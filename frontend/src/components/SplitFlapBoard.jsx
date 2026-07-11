import React from 'react'
import SplitFlapTile from './SplitFlapTile.jsx'
import './SplitFlapBoard.css'

/**
 * SplitFlapBoard Component
 * Renders a row of split-flap character tiles.
 * Pads the text to a fixed length and triggers staggered flip start times.
 * @param {object} props
 * @param {string} props.text - The target string to display.
 * @param {number} [props.minLength=16] - Minimum characters displayed on the board (adds padding).
 * @returns {React.ReactElement}
 */
export default function SplitFlapBoard({ text = '', minLength = 16 }) {
  // Pad the text with trailing spaces up to minLength
  const targetText = text.padEnd(minLength, ' ').substring(0, minLength)
  const characters = targetText.split('')

  // Screen reader label for accessibility
  const screenReaderText = `Stadium status indicator displaying: ${text}`

  return (
    <div className="split-flap-board-container">
      {/* Visually hidden but accessible screen reader description */}
      <span className="sr-only">{screenReaderText}</span>
      
      <div className="split-flap-board-row" aria-hidden="true">
        {characters.map((char, index) => (
          <SplitFlapTile 
            key={`${index}-${char}`} 
            targetChar={char} 
            delay={index * 60} // 60ms delay increment per tile (cascade effect)
          />
        ))}
      </div>
    </div>
  )
}
