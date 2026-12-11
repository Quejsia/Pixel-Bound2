import { BOSS_NAME } from '../game/bossInfo.js'
import { useEffect, useState } from 'react'
import FullscreenButton from './FullscreenButton.jsx'

const pct = (value, max) => (max ? Math.max(0, Math.min(100, (value / max) * 100)) : 0)

export default function HUD({ hp, maxHp, score, wave, level, xp, xpToNext, gold, mana, maxMana, isBossWave, bossHp, bossMaxHp, onPause }) {
  const hpPct = pct(hp, maxHp)
  const showBoss = isBossWave && bossMaxHp
  const lowHp = hpPct < 30

  // Big banner at the start of every wave. Boss waves get a red warning.
  const [banner, setBanner] = useState(null)
  useEffect(() => {
    setBanner({ key: wave, boss: !!isBossWave, text: isBossWave ? 'BOSS INCOMING' : `WAVE ${wave}` })
    const id = window.setTimeout(() => setBanner(null), isBossWave ? 2600 : 1700)
    return () => window.clearTimeout(id)
    // Only a new wave should trigger a banner, not every health or score change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wave])

  return (
    <div className="hud">
      <div className="hud-top">
        <div className="hud-bars">
          <div className={`bar bar-hp ${lowHp ? 'bar-low' : ''}`} role="progressbar" aria-label="Health" aria-valuenow={hp} aria-valuemax={maxHp}>
            <div className="bar-fill" style={{ transform: `scaleX(${(hpPct) / 100})` }} />
            <span className="bar-text">HP {hp}/{maxHp}</span>
          </div>
          <div className="bar bar-mana" role="progressbar" aria-label="Mana" aria-valuenow={mana} aria-valuemax={maxMana}>
            <div className="bar-fill" style={{ transform: `scaleX(${(pct(mana, maxMana)) / 100})` }} />
            <span className="bar-text">MP {mana}/{maxMana}</span>
          </div>
          <div className="bar bar-xp" role="progressbar" aria-label="Experience" aria-valuenow={xp} aria-valuemax={xpToNext}>
            <div className="bar-fill" style={{ transform: `scaleX(${(pct(xp, xpToNext)) / 100})` }} />
            <span className="bar-text">LV {level}</span>
          </div>
        </div>

        <div className="hud-right">
          <div className="hud-stat"><span className="hud-stat-label">WAVE</span><span className="wave-text">{wave}</span></div>
          <div className="hud-stat"><span className="hud-stat-label">SCORE</span><span className="score-text">{score}</span></div>
          <div className="hud-stat"><span className="hud-stat-label">GOLD</span><span className="gold-text">{gold}</span></div>
          <div className="hud-buttons">
            <button
              className="menu-inline-btn"
              aria-label="Pause menu"
              onTouchStart={(e) => { e.preventDefault(); onPause && onPause() }}
              onMouseDown={onPause}
            >
              ☰
            </button>
            <FullscreenButton />
          </div>
        </div>
      </div>

      {showBoss && (
        <div className="boss-bar" role="progressbar" aria-label="Boss health" aria-valuenow={bossHp} aria-valuemax={bossMaxHp}>
          <span className="boss-bar-name">{BOSS_NAME}</span>
          <div className="boss-bar-bg"><div className="boss-bar-fill" style={{ transform: `scaleX(${(pct(bossHp, bossMaxHp)) / 100})` }} /></div>
          <span className="boss-bar-text">{bossHp}</span>
        </div>
      )}

      {banner && <div key={banner.key} className={`wave-banner ${banner.boss ? 'wave-banner-boss' : ''}`} aria-live="polite">{banner.text}</div>}
    </div>
  )
}
