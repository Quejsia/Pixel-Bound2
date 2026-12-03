// Where the gun tip is on the Commando upper-body sprite, measured from the art.
// Numbers are source pixels from the centre of the 32px cell, per sprite direction.
// RENDER_SCALE must match the "playerUpper" scale in spriteAnimator.js.
export const MUZZLE_RENDER_SCALE = 0.75
const MUZZLE = {
  N: [1.5, -12.5], NE: [9.5, -8.5], E: [12.5, 1.5], SE: [8.5, 9.5],
  S: [-2.5, 12.5], SW: [-10.5, 7.5], W: [-12.5, -2.5], NW: [-7.5, -10.5],
}

// Direction names the Commando sheet uses, in the order of atan2(dy, dx) octants (y points down).
export const PLAYER_DIR_BY_OCTANT = ['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE']

export function playerDirectionFromVector(dx, dy) {
  if (Math.hypot(dx, dy) < 0.001) return null
  const octant = Math.round(Math.atan2(dy, dx) / (Math.PI / 4))
  return PLAYER_DIR_BY_OCTANT[((octant % 8) + 8) % 8]
}

export function muzzlePosition(player, dirName) {
  const m = MUZZLE[dirName] || MUZZLE.E
  return { x: player.x + m[0] * MUZZLE_RENDER_SCALE, y: player.y + m[1] * MUZZLE_RENDER_SCALE }
}
