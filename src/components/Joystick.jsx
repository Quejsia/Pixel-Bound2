import { useEffect, useRef } from 'react'

const RADIUS = 44

// A virtual stick that can never stay "stuck on".
// It is released when: the finger lifts, the touch is cancelled (palm, system gesture, notification pull),
// the page loses focus (app switch, lock screen, rotation), or the stick disappears from the screen
// (for example while the level-up cards open). In every case it tells the game "stick is centered".
export default function Joystick({ onChange, floating = false }) {
  const baseRef = useRef(null)
  const ringRef = useRef(null)
  const knobRef = useRef(null)
  const onChangeRef = useRef(onChange)

  useEffect(() => { onChangeRef.current = onChange }, [onChange])

  useEffect(() => {
    const base = baseRef.current
    if (!base) return undefined

    let activeId = null // touch identifier, 'mouse', or null
    let origin = { x: 0, y: 0 }

    const showRing = (on) => { if (ringRef.current) ringRef.current.style.display = on ? 'block' : 'none' }

    const setKnob = (dx, dy) => {
      if (knobRef.current) knobRef.current.style.transform = `translate(${dx}px, ${dy}px)`
    }

    const move = (clientX, clientY) => {
      let dx = clientX - origin.x
      let dy = clientY - origin.y
      const len = Math.hypot(dx, dy)
      if (len > RADIUS) { dx = (dx / len) * RADIUS; dy = (dy / len) * RADIUS }
      setKnob(dx, dy)
      onChangeRef.current(dx / RADIUS, dy / RADIUS)
    }

    // Always safe to call, even when nothing is held: centers the knob and tells the game.
    const release = () => {
      activeId = null
      if (floating) showRing(false)
      setKnob(0, 0)
      onChangeRef.current(0, 0)
    }

    const begin = (clientX, clientY, id) => {
      const rect = base.getBoundingClientRect()
      if (floating) {
        // The stick appears wherever the finger lands (kept inside the touch area).
        const cx = Math.min(Math.max(clientX, rect.left + 48), rect.right - 48)
        const cy = Math.min(Math.max(clientY, rect.top + 48), rect.bottom - 48)
        origin = { x: cx, y: cy }
        if (ringRef.current) { ringRef.current.style.left = (cx - rect.left - 48) + 'px'; ringRef.current.style.top = (cy - rect.top - 48) + 'px' }
        showRing(true)
      } else {
        origin = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
      }
      activeId = id
      move(clientX, clientY)
    }

    const touchIsDown = (touches, id) => {
      for (let i = 0; i < touches.length; i++) if (touches[i].identifier === id) return true
      return false
    }

    // ---- touch (listeners added by hand so preventDefault really works) ----
    const onTouchStart = (e) => {
      e.preventDefault()
      if (activeId !== null) return // a finger is already driving this stick; ignore extra fingers
      const t = e.changedTouches[0]
      begin(t.clientX, t.clientY, t.identifier)
    }
    const onTouchMove = (e) => {
      e.preventDefault()
      if (activeId === null) return
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i]
        if (t.identifier === activeId) { move(t.clientX, t.clientY); break }
      }
    }
    const onTouchEnd = (e) => {
      if (activeId === null || activeId === 'mouse') return
      for (let i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === activeId) { e.preventDefault(); release(); return }
      }
    }
    // Safety net: whenever any finger touches the screen anywhere, if our finger is no longer down, let go.
    const onDocTouchStart = (e) => {
      if (activeId !== null && activeId !== 'mouse' && !touchIsDown(e.touches, activeId)) release()
    }

    // ---- mouse (desktop testing) ----
    const onMouseMoveWin = (ev) => { if (activeId === 'mouse') move(ev.clientX, ev.clientY) }
    const onMouseUpWin = () => { if (activeId === 'mouse') release() }
    const onMouseDown = (e) => {
      if (activeId !== null) return
      begin(e.clientX, e.clientY, 'mouse')
    }

    // ---- page-level safety: leaving the page or rotating the phone must never leave the stick held ----
    const onHidden = () => { if (document.hidden) release() }

    const stop = (e) => e.preventDefault() // no long-press menu, which cancels touches

    base.addEventListener('touchstart', onTouchStart, { passive: false })
    base.addEventListener('touchmove', onTouchMove, { passive: false })
    base.addEventListener('touchend', onTouchEnd, { passive: false })
    base.addEventListener('touchcancel', onTouchEnd, { passive: false })
    base.addEventListener('mousedown', onMouseDown)
    base.addEventListener('contextmenu', stop)
    // The same finger can lift somewhere else if the stick was moved under it, so also listen on the document.
    document.addEventListener('touchstart', onDocTouchStart, { capture: true, passive: true })
    document.addEventListener('touchend', onTouchEnd, { passive: false })
    document.addEventListener('touchcancel', onTouchEnd, { passive: false })
    document.addEventListener('visibilitychange', onHidden)
    window.addEventListener('mousemove', onMouseMoveWin)
    window.addEventListener('mouseup', onMouseUpWin)
    window.addEventListener('blur', release)
    window.addEventListener('pagehide', release)
    window.addEventListener('orientationchange', release)

    return () => {
      base.removeEventListener('touchstart', onTouchStart)
      base.removeEventListener('touchmove', onTouchMove)
      base.removeEventListener('touchend', onTouchEnd)
      base.removeEventListener('touchcancel', onTouchEnd)
      base.removeEventListener('mousedown', onMouseDown)
      base.removeEventListener('contextmenu', stop)
      document.removeEventListener('touchstart', onDocTouchStart, { capture: true })
      document.removeEventListener('touchend', onTouchEnd)
      document.removeEventListener('touchcancel', onTouchEnd)
      document.removeEventListener('visibilitychange', onHidden)
      window.removeEventListener('mousemove', onMouseMoveWin)
      window.removeEventListener('mouseup', onMouseUpWin)
      window.removeEventListener('blur', release)
      window.removeEventListener('pagehide', release)
      window.removeEventListener('orientationchange', release)
      // The stick is leaving the screen (level-up cards, game over...): make sure the game isn't left holding it.
      onChangeRef.current(0, 0)
    }
  }, [floating])

  if (floating) {
    return (
      <div ref={baseRef} className="joystick-zone">
        <div ref={ringRef} className="joystick-base joystick-float" style={{ display: 'none' }}>
          <div ref={knobRef} className="joystick-knob" />
        </div>
      </div>
    )
  }
  return (
    <div ref={baseRef} className="joystick-base">
      <div ref={knobRef} className="joystick-knob" />
    </div>
  )
}
