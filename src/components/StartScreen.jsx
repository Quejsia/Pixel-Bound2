import { useState } from 'react'
import FullscreenButton from './FullscreenButton.jsx'

const CREDITS = [
  ['Hero and enemies (zombies, drones)', 'Art by Gridwright', 'https://gridwrightstudio.itch.io'],
  ['Kragmaw boss art', '"Top-Down Boss Enemy, Animated" by 10KStudios', 'https://10kstudios.itch.io/top-down-boss-enemy-animated'],
  ['Slime', 'Pixel art generated with Google Gemini', null],
  ['Sounds', 'Made in code with the Web Audio API', null],
]

export default function StartScreen({ onStart, autoAim, onToggleAutoAim }) {
  const [showCredits, setShowCredits] = useState(false)

  if (showCredits) {
    return (
      <div className="overlay">
        <h1 className="title credits-title">CREDITS</h1>
        <ul className="credits-list">
          {CREDITS.map(([what, who, url]) => (
            <li key={what}>
              <span className="credits-what">{what}</span>
              {url ? <a href={url} target="_blank" rel="noreferrer">{who}</a> : <span>{who}</span>}
            </li>
          ))}
        </ul>
        <p className="hint">Game by Jay (Philippines) · built with React + Canvas</p>
        <button className="btn-secondary" onClick={() => setShowCredits(false)}>BACK</button>
      </div>
    )
  }

  return (
    <div className="overlay">
      <h1 className="title">PIXEL-BOUND2</h1>
      <p className="subtitle">Top-down shooter RPG</p>
      <p className="early-note">EARLY VERSION: playtesters wanted! Tell us what you think.</p>
      <button className="btn-primary" onClick={onStart}>START GAME</button>
      <button className="btn-secondary" onClick={onToggleAutoAim}>
        Aim Mode: {autoAim ? 'AUTO' : 'MANUAL'}
      </button>
      <div className="start-row">
        <FullscreenButton variant="text" />
        <button className="btn-secondary" onClick={() => setShowCredits(true)}>CREDITS</button>
      </div>
      <p className="hint">
        Left stick to move · {autoAim ? 'Auto-fires at nearest enemy' : 'Right stick to aim & fire'} · Dodge button to roll
      </p>
    </div>
  )
}
