import { Phase1_5GameEngine } from './phase1_5Engine.js'
import { audioManager } from './audioManager.js'

// Audio hooks stay in a thin subclass so the simulation/rendering layers remain deterministic.
export class AudioPhaseGameEngine extends Phase1_5GameEngine {
  constructor(options) {
    super(options)
    this.__audioDamageCount = 0
    this.__audioEnemies = new Set()
    this.__audioBossWave = false
  }

  _fireBullet() {
    const before = this.bullets.length
    super._fireBullet()
    if (this.bullets.length > before) audioManager.shoot()
  }

  requestDodge() {
    if (this.player.dodgeCooldown <= 0) audioManager.dodge()
    super.requestDodge()
  }

  useSkill(key) {
    const result = super.useSkill(key)
    if (result?.ok) { if (key === 'nova') audioManager.nova(); else if (key === 'heal') audioManager.heal(); else audioManager.skill() }
    return result
  }

  _collectPickup(pk) {
    audioManager.pickup(pk.kind)
    super._collectPickup(pk)
  }

  _update(dt) {
    const before = this.__phase1DamageNumbers?.length || 0
    const hpBefore = this.player.hp
    super._update(dt)
    // Hero took damage (and is still alive; death has its own sound).
    if (this.player.hp < hpBefore && this.player.hp > 0) audioManager.heroHurt()
    // Any enemy that was here last frame and is gone now has died.
    const now = new Set(this.enemies)
    let killed = 0
    for (const e of this.__audioEnemies) if (!now.has(e)) killed++
    this.__audioEnemies = now
    if (killed > 0) audioManager.enemyDeath()
    // Boss wave just started.
    if (this.isBossWave && !this.__audioBossWave) audioManager.bossWarn()
    this.__audioBossWave = this.isBossWave
    const after = this.__phase1DamageNumbers?.length || 0
    if (after > before) {
      const recent = this.__phase1DamageNumbers.slice(Math.max(0, before))
      if (recent.some((n) => n.crit)) audioManager.hit(true)
      else if (recent.length) audioManager.hit(false)
    }
  }

  _triggerGameOver() {
    audioManager.death()
    super._triggerGameOver()
  }
}
