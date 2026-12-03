import { useCallback, useEffect, useState } from 'react'

function currentFullscreenElement() {
  return document.fullscreenElement || document.webkitFullscreenElement || null
}

export function fullscreenSupported() {
  const el = document.documentElement
  return Boolean(el.requestFullscreen || el.webkitRequestFullscreen)
}

export async function enterFullscreen() {
  const el = document.documentElement
  try {
    if (el.requestFullscreen) await el.requestFullscreen({ navigationUI: 'hide' })
    else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen()
  } catch (error) {
    console.warn('[Pixel-Bound] Fullscreen was refused', error)
    return
  }
  // On phones, lock to landscape while fullscreen. Not every browser allows it, so failure is fine.
  try { await window.screen?.orientation?.lock?.('landscape') } catch { /* ignore */ }
}

export async function exitFullscreen() {
  try {
    if (document.exitFullscreen) await document.exitFullscreen()
    else if (document.webkitExitFullscreen) document.webkitExitFullscreen()
  } catch (error) {
    console.warn('[Pixel-Bound] Could not exit fullscreen', error)
  }
  try { window.screen?.orientation?.unlock?.() } catch { /* ignore */ }
}

export function toggleFullscreen() {
  return currentFullscreenElement() ? exitFullscreen() : enterFullscreen()
}

// variant "icon" is a small square button for the HUD. variant "text" is a labelled button for menus.
export default function FullscreenButton({ variant = 'icon', className = '' }) {
  const [isFullscreen, setIsFullscreen] = useState(() => Boolean(currentFullscreenElement()))

  useEffect(() => {
    const sync = () => setIsFullscreen(Boolean(currentFullscreenElement()))
    document.addEventListener('fullscreenchange', sync)
    document.addEventListener('webkitfullscreenchange', sync)
    return () => {
      document.removeEventListener('fullscreenchange', sync)
      document.removeEventListener('webkitfullscreenchange', sync)
    }
  }, [])

  // Keyboard shortcut for PC players.
  useEffect(() => {
    const onKey = (e) => { if (e.code === 'KeyF' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) toggleFullscreen() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const onClick = useCallback((e) => { e.stopPropagation(); toggleFullscreen() }, [])

  if (!fullscreenSupported()) return null

  const label = isFullscreen ? 'Exit full screen' : 'Full screen'

  if (variant === 'text') {
    return (
      <button type="button" className={`btn-secondary fs-text-btn ${className}`} onClick={onClick} aria-pressed={isFullscreen}>
        {isFullscreen ? 'EXIT FULL SCREEN' : 'FULL SCREEN'}
      </button>
    )
  }

  return (
    <button type="button" className={`fs-btn ${className}`} onClick={onClick} aria-label={label} title={label} aria-pressed={isFullscreen}>
      <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="square">
        {isFullscreen ? (
          <>
            <path d="M6 2v4H2" />
            <path d="M10 2v4h4" />
            <path d="M6 14v-4H2" />
            <path d="M10 14v-4h4" />
          </>
        ) : (
          <>
            <path d="M2 6V2h4" />
            <path d="M14 6V2h-4" />
            <path d="M2 10v4h4" />
            <path d="M14 10v4h-4" />
          </>
        )}
      </svg>
    </button>
  )
}
