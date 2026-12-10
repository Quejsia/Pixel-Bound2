// Graphics quality: AUTO (default), LOW (weak phones) or HIGH (strong phones / PC).
//   HIGH = every effect.   LOW = same game, lighter effects (no glow blending, fewer sparks, no pulsing overlays).
//   AUTO = starts on HIGH and drops to LOW by itself if the game runs slowly on this device.
export const gfx = { mode: 'auto', level: 'high', autoLowered: false }

function apply() {
  if (typeof document !== 'undefined') document.documentElement.classList.toggle('gfx-low', gfx.level === 'low')
}

export function setGraphicsMode(mode) {
  gfx.mode = mode === 'low' || mode === 'high' ? mode : 'auto'
  gfx.autoLowered = false
  gfx.level = gfx.mode === 'low' ? 'low' : 'high'
  apply()
}

export const isLow = () => gfx.level === 'low'

// Called every drawn frame while playing. In AUTO mode, if the game averages under ~42 FPS for two checks in a row
// (each check = 2.5 seconds), switch to LOW. Returns true the moment it switches.
let winStart = 0, frames = 0, slowChecks = 0
export function resetFpsWatch() { winStart = 0; frames = 0; slowChecks = 0 }
export function watchFps(now) {
  if (gfx.mode !== 'auto' || gfx.level === 'low') return false
  if (!winStart) { winStart = now; frames = 0; return false }
  frames++
  const span = now - winStart
  if (span < 2500) return false
  const fps = (frames * 1000) / span
  winStart = now; frames = 0
  slowChecks = fps < 42 ? slowChecks + 1 : 0
  if (slowChecks >= 2) { gfx.level = 'low'; gfx.autoLowered = true; apply(); return true }
  return false
}
