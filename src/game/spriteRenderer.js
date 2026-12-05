import { SpriteAnimator, SPRITE_MANIFESTS, getDirection8, getPlayerDirection8, preloadSprites, getOrCreateSpriteAnimator } from './spriteAnimator.js'

const animators = new WeakMap()
const animatorPromises = new WeakMap()
const lastTimes = new WeakMap()

// Begin loading all sprite atlases as soon as the renderer module is evaluated.
// The old vector renderer remains available as a temporary fallback while images load.
preloadSprites().catch((error) => console.error('[Pixel-Bound] Sprite preload failed', error))

function getAnimator(entity, key) {
  return animators.get(entity) || null
}

function requestAnimator(entity, key) {
  if (animators.has(entity)) return
  if (animatorPromises.has(entity)) return

  const promise = getOrCreateSpriteAnimator(entity, key)
    .then((animator) => {
      if (animator) {
        animators.set(entity, animator)
        lastTimes.set(entity, performance.now())
      }
      animatorPromises.delete(entity)
      return animator
    })
    .catch((error) => {
      animatorPromises.delete(entity)
      console.error(`[Pixel-Bound] Failed to create ${key} animator`, error)
      return null
    })

  animatorPromises.set(entity, promise)
}

function updateAnimator(animator, entity, state, dx, dy, now) {
  const previous = lastTimes.get(entity) ?? now
  lastTimes.set(entity, now)

  // Old SVG enemy sheets were drawn around a mirrored direction order. The kit art uses true directions.
  const direction = animator.manifest?.trueDirections ? getPlayerDirection8(dx, dy) : getDirection8(dx, dy)
  if (direction) animator.setDirection(direction)

  const oneShot = state === 'attack' || state === 'dodge' || state === 'hurt' || state === 'death'
  if (!(oneShot && animator.state === state && !animator.finished)) animator.play(state)
  animator.update(now - previous)
}

// ---- Hero: legs and upper body are separate sprites, so walking one way and shooting another works.
const rigs = new WeakMap()

function getRig(player) {
  let rig = rigs.get(player)
  if (rig === undefined) {
    rig = null
    rigs.set(player, { loading: true })
    Promise.all([getOrCreateSpriteAnimator(player, 'playerLegs'), getOrCreateSpriteAnimator(player, 'playerUpper')])
      .then(([legs, upper]) => { if (legs && upper) rigs.set(player, { legs, upper, last: performance.now(), shootUntil: 0 }) })
      .catch((error) => console.error('[Pixel-Bound] Hero sprites failed to load', error))
    return null
  }
  return rig.legs ? rig : null
}

export function drawPlayerSprite(ctx, player, engine, now = performance.now()) {
  const rig = getRig(player)
  if (!rig) return false

  const dt = now - rig.last
  rig.last = now
  const mx = engine?.moveVec?.x || 0
  const my = engine?.moveVec?.y || 0
  const moving = Math.hypot(mx, my) > 0.08

  // Legs point the way you walk.
  const moveDir = getPlayerDirection8(mx, my)
  if (moveDir) rig.legs.setDirection(moveDir)
  rig.legs.play(moving ? 'walk' : 'idle')
  rig.legs.update(dt)

  // Upper body points where you last fired (for a moment), otherwise the way you walk.
  if (player.shotAt && player.shotAt !== rig.lastShot) {
    rig.lastShot = player.shotAt
    rig.shootUntil = now + 380
    rig.upper.play('shoot', { restart: true })
  }
  const aiming = now < rig.shootUntil
  const aim = aiming ? player.aimDir : null
  const upperDir = aim ? getPlayerDirection8(aim.x, aim.y) : (moveDir || getPlayerDirection8(player.facing?.x || 0, player.facing?.y || 0))
  if (upperDir) rig.upper.setDirection(upperDir)
  if (!aiming && rig.upper.state === 'shoot' && rig.upper.finished) rig.upper.play('idle')
  rig.upper.update(dt)

  const flashing = player.invulnerable > 0 && Math.floor(now / 80) % 2 === 0
  const alpha = flashing ? 0.45 : 1
  const bob = moving ? Math.sin(now * 0.018) * 0.4 : 0
  rig.legs.draw(ctx, player.x, player.y, { alpha })
  rig.upper.draw(ctx, player.x, player.y, { alpha, bob })
  // The direction the art is actually showing, so bullets leave from the drawn gun.
  player.drawnAimDir = rig.upper.direction
  return true
}

export function drawEnemySprite(ctx, enemy, player, now = performance.now()) {
  const key = enemy.type === 'archer' ? 'archer' : enemy.type
  if (!SPRITE_MANIFESTS[key]) return false

  const animator = getAnimator(enemy, key)
  if (!animator) {
    requestAnimator(enemy, key)
    return false
  }

  const dx = player.x - enemy.x
  const dy = player.y - enemy.y
  const distance = Math.hypot(dx, dy)

  let state = 'idle'
  if (enemy.hitFlash > 0) state = 'hurt'
  else if (enemy.type === 'archer' && enemy.shootCooldown > enemy.shootInterval * 0.72) state = 'attack'
  else if ((enemy.type === 'goblin' || enemy.type === 'skeleton' || enemy.type === 'slime') && distance < enemy.radius + player.radius + 8) state = 'attack'
  else if (distance > 0.5) state = 'walk'

  updateAnimator(animator, enemy, state, dx, dy, now)

  const bob = animator.state === 'walk'
    ? Math.sin(now * 0.014 + enemy.x * 0.02) * (enemy.type === 'slime' ? 0.7 : 0.35)
    : 0

  animator.draw(ctx, enemy.x, enemy.y, { bob })
  return true
}

// A killed enemy stays on the floor for a moment and plays its death animation, then fades out.
export function drawCorpseSprite(ctx, enemy, player, now) {
  const animator = getAnimator(enemy)
  if (!animator) return
  updateAnimator(animator, enemy, 'death', player.x - enemy.x, player.y - enemy.y, now)
  animator.draw(ctx, enemy.x, enemy.y, { alpha: Math.max(0, Math.min(1, enemy.corpseT / 0.3)) })
}

export { SpriteAnimator }
