import { SPRITE_DIRECTIONS, loadSpriteSheet, getLoadedSpriteSheet } from './spriteLoader.js'

export const DIRECTIONS = SPRITE_DIRECTIONS
const DIRECTION_INDEX = Object.fromEntries(DIRECTIONS.map((name, index) => [name, index]))

const makeManifest = (src, rows, animations, renderScale) => ({
  src,
  columns: 8,
  atlasRows: rows,
  animations,
  renderScale,
})

const clip = (rows, fps, loop = true) => ({ rows, fps, loop })

const kitEnemy = (src, scale) => ({
  ...makeManifest(src, 16, {
    idle: clip([0], 4),
    walk: clip([1, 2, 3, 4], 9),
    attack: clip([5, 6, 7, 8], 12, false),
    hurt: clip([9], 10, false),
    death: clip([10, 11, 12, 13, 14, 15], 10, false),
  }, scale),
  trueDirections: true,
})

// The sprite sheet layout is generated as 8 directional columns with animation rows. The loader
// falls back to the native square cell height when an older 1536x1536 atlas is
// supplied, while keeping these logical animation rows unchanged.
export const SPRITE_MANIFESTS = {
  // Commando by Gridwright (see README credits). 26 rows x 8 directions of 32px cells:
  // idle 0-3, walk 4-9, shoot 10-11, roll 12-17, hurt 18-19, death 20-25.
  // The last number is the on-screen size: 1 = 32 game pixels, 0.75 = 24. Change it to resize the hero.
  player: makeManifest('/sprite/commando.png', 26, {
    idle: clip([0, 1, 2, 3], 4),
    walk: clip([4, 5, 6, 7, 8, 9], 10),
    attack: clip([10, 11], 16, false),
    dodge: clip([12, 13, 14, 15, 16, 17], 32, false),
    hurt: clip([18, 19], 10, false),
    death: clip([20, 21, 22, 23, 24, 25], 10, false),
  }, 0.75),
  // Layered hero: legs follow where you walk, upper body follows where you aim.
  // Cells are 32px; rows listed in the clips below.
  playerLegs: makeManifest('/sprite/commando_legs.png', 7, {
    idle: clip([0], 4),
    walk: clip([1, 2, 3, 4, 5, 6], 12),
  }, 0.75),
  playerUpper: makeManifest('/sprite/commando_upper.png', 6, {
    idle: clip([0, 1, 2, 3], 4),
    shoot: clip([4, 5], 16, false),
  }, 0.75),
  // Enemies from the Gridwright kit (true top-down art, so trueDirections is on).
  // Rows: idle 0, walk 1-4, attack 5-8, hurt 9 (white flash), death 10-15.
  // The last number is the on-screen size: 1 = 32 game pixels.
  archer: kitEnemy('/sprite/enemy_drone.png', 0.72),
  goblin: kitEnemy('/sprite/enemy_zombie.png', 0.7),
  skeleton: kitEnemy('/sprite/enemy_zombie_dark.png', 0.85),
  // Slime: AI-generated (Google Gemini) art, cut into 4 frames per animation. Same picture in all 8 columns.
  // Rows: idle 0-3, walk 4-7, attack 8-11, hurt 12-15, death 16-19.
  slime: makeManifest('/sprite/enemy_slime.png', 20, {
    idle: clip([0, 1, 2, 3], 5),
    walk: clip([0, 1, 2, 3], 8),   // the drawn walk frames have no eyes (looked like blinking), so reuse the idle frames; the hop comes from the bob
    attack: clip([8, 9, 10, 11], 10, false),
    hurt: clip([14, 13], 18, false),   // droplets first, then eyes squeezed shut (a hit only lasts ~0.12s)
    death: clip([16, 17, 18, 19], 8, false),
  }, 0.75),
}

export function getDirection8(dx, dy) {
  if (Math.hypot(dx, dy) < 0.001) return null
  const octant = Math.round(Math.atan2(dy, dx) / (Math.PI / 4))
  const wrapped = ((octant % 8) + 8) % 8
  return ['E', 'NE', 'N', 'NW', 'W', 'SW', 'S', 'SE'][wrapped]
}

// The Commando sheets are drawn from true top-down, so up on screen is the N column.
// (getDirection8 above is mirrored on purpose for the old enemy art. Do not use it for the hero.)
const PLAYER_DIRS = ['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE']
export function getPlayerDirection8(dx, dy) {
  if (Math.hypot(dx, dy) < 0.001) return null
  const octant = Math.round(Math.atan2(dy, dx) / (Math.PI / 4))
  return PLAYER_DIRS[((octant % 8) + 8) % 8]
}

export function resolveSpriteProfile(manifest) {
  return manifest
}

export function getAnimationRows(manifest, state) {
  return manifest?.animations?.[state]?.rows || manifest?.animations?.idle?.rows || [0]
}

export function getFrameCell(manifest, state, direction, frameIndex = 0) {
  const animation = manifest?.animations?.[state] || manifest?.animations?.idle
  const rows = animation?.rows || [0]
  const row = rows[Math.min(frameIndex, rows.length - 1)] ?? 0
  const col = DIRECTION_INDEX[direction] ?? DIRECTION_INDEX.S
  return { row, col }
}

export class SpriteAnimator {
  constructor(sheet) {
    this.sheet = sheet
    this.manifest = sheet.manifest
    this.direction = 'S'
    this.state = 'idle'
    this.frameIndex = 0
    this.elapsed = 0
    this.finished = false
  }

  play(state, { restart = false } = {}) {
    const next = this.manifest.animations?.[state] ? state : 'idle'
    if (next === this.state && !this.finished && !restart) return false
    this.state = next
    this.frameIndex = 0
    this.elapsed = 0
    this.finished = false
    return true
  }

  setDirection(direction) {
    if (DIRECTION_INDEX[direction] !== undefined) this.direction = direction
  }

  update(dtMs) {
    const animation = this.manifest.animations?.[this.state]
    if (!animation || this.finished) return
    const frameDuration = 1000 / Math.max(1, animation.fps || 8)
    this.elapsed += Math.min(Math.max(dtMs, 0), 100)
    while (this.elapsed >= frameDuration) {
      this.elapsed -= frameDuration
      const count = Math.max(1, animation.rows?.length || 1)
      if (this.frameIndex + 1 >= count) {
        if (animation.loop !== false) this.frameIndex = 0
        else { this.frameIndex = count - 1; this.finished = true }
      } else {
        this.frameIndex += 1
      }
    }
  }

  getFrame() {
    const { row, col } = getFrameCell(this.manifest, this.state, this.direction, this.frameIndex)
    return this.sheet.frames?.[row]?.[col] || null
  }

  draw(ctx, x, y, { scale = this.manifest.renderScale || 0.27, bob = 0, alpha = 1 } = {}) {
    const frame = this.getFrame()
    if (!frame) return false
    const dw = this.manifest.frameWidth * scale
    const dh = this.manifest.frameHeight * scale
    ctx.save()
    ctx.imageSmoothingEnabled = false
    ctx.globalAlpha = alpha
    ctx.drawImage(frame, Math.round(x - dw / 2), Math.round(y - dh / 2 + bob), dw, dh)
    ctx.restore()
    return true
  }
}

const loading = new Map()
async function loadForKey(key) {
  if (!SPRITE_MANIFESTS[key]) return null
  if (!loading.has(key)) loading.set(key, loadSpriteSheet(key, SPRITE_MANIFESTS[key]))
  return loading.get(key)
}

export async function preloadSprites() {
  await Promise.all(Object.keys(SPRITE_MANIFESTS).map(loadForKey))
}

export function getSpriteLoadState() {
  const result = {}
  for (const key of Object.keys(SPRITE_MANIFESTS)) result[key] = getLoadedSpriteSheet(key) ? 'ready' : loading.has(key) ? 'loading' : 'idle'
  return result
}

export async function getOrCreateSpriteAnimator(entity, key) {
  if (!entity || !SPRITE_MANIFESTS[key]) return null
  const sheet = await loadForKey(key)
  return sheet ? new SpriteAnimator(sheet) : null
}

void preloadSprites()
