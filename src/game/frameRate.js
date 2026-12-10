// Decides how often the game should run, based on the screen's real refresh rate.
//
// Why: phones run at 60, 90, 120 or 144 Hz. A fixed "skip frames closer than 14 ms" rule turns a 90 Hz screen
// into 45 FPS (every other frame), which looks like skipping. Instead we only skip frames when the screen is
// much faster than we need, and always skip in whole steps so the rhythm stays even.
//
//   60 Hz  -> every frame   (60 FPS)      120 Hz -> every 2nd frame (60 FPS)
//   72 Hz  -> every frame   (72 FPS)      144 Hz -> every 2nd frame (72 FPS)
//   90 Hz  -> every frame   (90 FPS)      165 Hz -> every 3rd frame (55 FPS)

export function stepForHz(hz) {
  return Math.max(1, Math.floor(hz / 50))
}

// Minimum milliseconds between two game frames for a screen running at `hz`.
// 10% slack so tiny timing wobble never makes us skip a frame we wanted.
export function intervalForHz(hz) {
  const frameMs = 1000 / hz
  const step = stepForHz(hz)
  return step <= 1 ? 0 : step * frameMs * 0.9
}

let minInterval = 0 // until measured, run on every screen frame

// Measure the refresh rate once, from the first second of animation frames.
function measure() {
  if (typeof requestAnimationFrame !== 'function') return
  const gaps = []
  let last = 0
  const tick = (t) => {
    if (last) gaps.push(t - last)
    last = t
    if (gaps.length < 40) { requestAnimationFrame(tick); return }
    const sorted = gaps.slice(5).sort((a, b) => a - b) // ignore the first few (start-up hiccups)
    const median = sorted[Math.floor(sorted.length / 2)]
    const hz = 1000 / median
    if (hz >= 20 && hz <= 400) minInterval = intervalForHz(hz)
  }
  requestAnimationFrame(tick)
}
measure()

export function minFrameMs() {
  return minInterval
}
