import { BOSS_NAME } from './bossInfo.js'
import { isLow } from './graphics.js'
import { VIRTUAL_W, VIRTUAL_H, WORLD_W, WORLD_H } from './engine.js'
import { PHASE1_5_VFX_ATLAS } from './phase1_5_vfx_atlas.js'
import { drawPlayerSprite, drawEnemySprite, drawCorpseSprite } from './spriteRenderer.js'

const PALETTE = {
  bgTop: '#1b1330', bgBottom: '#0d0a1a', floorLine: '#2a2050', player: '#7ce3ff', playerDark: '#2fb6d9',
  slime: '#5fe07a', slimeDark: '#289450', slimeHit: '#ffffff', goblin: '#c9a15a', goblinDark: '#7a5a2e',
  goblinWeapon: '#4a4a4a', skeleton: '#e8e4d8', skeletonDark: '#a8a396', archer: '#8a6fb8', archerDark: '#5c4a80',
  archerBow: '#3a2f1c', enemyArrow: '#ff8866', obstacle: '#3a3450', obstacleDark: '#26213a', xpOrb: '#7ce3ff',
  goldCoin: '#ffd166', itemCommon: '#c9c9c9', itemUncommon: '#5fe07a', itemRare: '#7ca8ff', itemEpic: '#e0894d',
  bullet: '#ffe66d', hp: '#ff5c7a', particle: '#ffd166', bossBody: '#c23b4f', bossDark: '#7a1f2c',
  worldBounds: 'rgba(124, 227, 255, 0.15)',
}

const VFX_CELL = 32
const atlasImage = new Image()
atlasImage.src = PHASE1_5_VFX_ATLAS
const VFX_INDEX = { burn: 0, freeze: 1, stun: 2, poison: 3, hit: 4, crit: 5, death: 6, bleed: 7 }
const PROJECTILE_CELL = { pistol: 4, shotgun: 5, rifle: 2, bow: 7, staff: 1 }

// The background gradient never changes, so it is drawn once and copied every frame.
let bgCache = null
function getBackground() {
  if (bgCache) return bgCache
  bgCache = document.createElement('canvas')
  bgCache.width = VIRTUAL_W
  bgCache.height = VIRTUAL_H
  const c = bgCache.getContext('2d')
  const grad = c.createLinearGradient(0, 0, 0, VIRTUAL_H)
  grad.addColorStop(0, PALETTE.bgTop)
  grad.addColorStop(1, PALETTE.bgBottom)
  c.fillStyle = grad
  c.fillRect(0, 0, VIRTUAL_W, VIRTUAL_H)
  return bgCache
}

export function render(ctx, engine) {
  const low = isLow()
  ctx.imageSmoothingEnabled = false
  ctx.drawImage(getBackground(), 0, 0)

  const camX = Math.round(engine.camera.x)
  const camY = Math.round(engine.camera.y)
  // Skip anything that is off screen (plus a margin), so far-away things cost nothing.
  const seen = (x, y, m) => x > camX - m && x < camX + VIRTUAL_W + m && y > camY - m && y < camY + VIRTUAL_H + m

  ctx.save()
  ctx.translate(-camX, -camY)

  ctx.strokeStyle = PALETTE.floorLine
  ctx.lineWidth = 1
  const gridStartX = Math.floor(camX / 20) * 20
  const gridEndX = camX + VIRTUAL_W + 20
  const gridStartY = Math.floor(camY / 20) * 20
  const gridEndY = camY + VIRTUAL_H + 20
  ctx.beginPath()
  for (let x = gridStartX; x < gridEndX; x += 20) { ctx.moveTo(x, gridStartY); ctx.lineTo(x, gridEndY) }
  for (let y = gridStartY; y < gridEndY; y += 20) { ctx.moveTo(gridStartX, y); ctx.lineTo(gridEndX, y) }
  ctx.stroke()

  ctx.strokeStyle = PALETTE.worldBounds
  ctx.lineWidth = 2
  ctx.strokeRect(0, 0, WORLD_W, WORLD_H)

  for (const obs of engine.obstacles) {
    ctx.fillStyle = PALETTE.obstacleDark
    ctx.fillRect(obs.x - 1, obs.y - 1, obs.w + 2, obs.h + 2)
    ctx.fillStyle = PALETTE.obstacle
    ctx.fillRect(obs.x, obs.y, obs.w, obs.h)
  }

  let pi = 0
  for (const pt of engine.particles) {
    if (low && (++pi & 1)) continue // low graphics: draw every 2nd spark
    if (!seen(pt.x, pt.y, 4)) continue
    const a = Math.max(pt.life / pt.maxLife, 0)
    ctx.globalAlpha = a
    ctx.fillStyle = PALETTE.particle
    ctx.fillRect(Math.round(pt.x) - 1, Math.round(pt.y) - 1, 2, 2)
  }
  ctx.globalAlpha = 1

  for (const pk of engine.pickups) if (seen(pk.x, pk.y, 12)) drawPickup(ctx, pk)

  if (engine.corpses) for (const c of engine.corpses) if (seen(c.x, c.y, 48)) drawCorpseSprite(ctx, c, engine.player, performance.now())

  for (const e of engine.enemies) {
    if (!seen(e.x, e.y, 48)) continue
    if (e.type === 'boss') drawBoss(ctx, e)
    else if (!drawEnemySprite(ctx, e, engine.player, performance.now())) {
      if (e.type === 'goblin') drawGoblin(ctx, e)
      else if (e.type === 'skeleton') drawSkeleton(ctx, e)
      else if (e.type === 'archer') drawArcher(ctx, e)
      else drawSlime(ctx, e)
    }
  }

  for (const b of engine.bullets) if (seen(b.x, b.y, 12)) drawProjectile(ctx, b, engine.player.weapon, false)
  for (const b of engine.enemyBullets) if (seen(b.x, b.y, 12)) drawProjectile(ctx, b, 'enemy', true)

  if (!drawPlayerSprite(ctx, engine.player, engine, performance.now())) drawPlayer(ctx, engine.player)

  if (engine._novaFx) drawNova(ctx, engine._novaFx, low)
  if (engine._healFx) drawHeal(ctx, engine._healFx, engine.player, low)

  drawPhase15Vfx(ctx, engine)
  drawDamageNumbers(ctx, engine.__phase1DamageNumbers)
  ctx.restore()
}

// Damage numbers are drawn on the canvas, so they always sit on the enemy and cost no page updates.
function drawDamageNumbers(ctx, list) {
  if (!list || !list.length) return
  ctx.save()
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  for (const n of list) {
    ctx.globalAlpha = Math.min(1, n.life / 0.18)
    ctx.font = `bold ${n.crit ? 9 : 7}px monospace`
    const text = n.crit ? `${n.value}!` : String(n.value)
    ctx.fillStyle = '#111'
    ctx.fillText(text, Math.round(n.x) + 1, Math.round(n.y) + 1)
    ctx.fillStyle = n.crit ? '#ffd34d' : n.status ? '#9be28a' : '#fff'
    ctx.fillText(text, Math.round(n.x), Math.round(n.y))
  }
  ctx.restore()
}

// Nova Blast: ground scorch, white flash, two shockwave rings, spinning rays, and flying sparks.
function drawHeal(ctx, fx, p, low) {
  const t = 1 - fx.life / fx.maxLife
  ctx.save()
  ctx.translate(Math.round(p.x), Math.round(p.y))
  if (low) { ctx.globalAlpha = 0.22 * (1 - t); ctx.fillStyle = '#78ffaa'; ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.fill() }
  else {
    ctx.globalCompositeOperation = 'lighter'
    // soft green glow that fades out
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 34)
    g.addColorStop(0, 'rgba(120,255,170,' + (0.55 * (1 - t)) + ')'); g.addColorStop(1, 'rgba(120,255,170,0)')
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 34, 0, Math.PI * 2); ctx.fill()
  }
  // two rings spreading out
  for (let k = 0; k < 2; k++) {
    const tt = Math.max(0, Math.min(1, (t - k * 0.18) / 0.6)); if (tt <= 0 || tt >= 1) continue
    ctx.globalAlpha = 0.9 * (1 - tt); ctx.strokeStyle = k ? '#d6ffe6' : '#5dffa0'; ctx.lineWidth = 2.2 - tt
    ctx.beginPath(); ctx.arc(0, 0, 6 + 44 * tt, 0, Math.PI * 2); ctx.stroke()
  }
  // little plus signs floating up
  ctx.fillStyle = '#9dffc4'
  let qi = 0
  for (const q of fx.parts) {
    if (low && (++qi & 1)) continue
    const tt = t - q.ph; if (tt <= 0 || tt >= 0.65) continue
    const u = tt / 0.65, x = Math.cos(q.a) * q.r, y = Math.sin(q.a) * q.r * 0.6 - q.sp * u * 1.6
    ctx.globalAlpha = 0.95 * (1 - u)
    const s = q.s; ctx.fillRect(Math.round(x - s / 2), Math.round(y - s * 1.5), s, s * 3); ctx.fillRect(Math.round(x - s * 1.5), Math.round(y - s / 2), s * 3, s)
  }
  // number that rises above the hero
  if (fx.amt > 0) {
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = Math.min(1, (1 - t) * 2)
    ctx.font = 'bold 9px monospace'; ctx.textAlign = 'center'; ctx.lineWidth = 2; ctx.strokeStyle = '#04210f'
    const ty = -18 - 16 * t; ctx.strokeText('+' + fx.amt, 0, ty); ctx.fillStyle = '#7dffb0'; ctx.fillText('+' + fx.amt, 0, ty)
  }
  ctx.restore()
}
function drawNova(ctx, fx, low) {
  const t = 1 - fx.life / fx.maxLife            // 0 -> 1
  const ease = 1 - Math.pow(1 - Math.min(1, t * 1.6), 3)
  const r = fx.radius * ease
  ctx.save()
  ctx.translate(fx.x, fx.y)

  // scorch mark on the ground that fades slowly
  ctx.globalAlpha = Math.max(0, 0.35 * (1 - t))
  ctx.fillStyle = '#0a1830'
  ctx.beginPath(); ctx.ellipse(0, 0, fx.radius * 0.85, fx.radius * 0.6, 0, 0, Math.PI * 2); ctx.fill()

  if (!low) ctx.globalCompositeOperation = 'lighter'

  // opening flash
  if (t < 0.25 && !low) {
    const k = 1 - t / 0.25
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, fx.radius * 0.55)
    g.addColorStop(0, `rgba(255,255,255,${0.95 * k})`)
    g.addColorStop(0.5, `rgba(124,227,255,${0.55 * k})`)
    g.addColorStop(1, 'rgba(124,227,255,0)')
    ctx.fillStyle = g
    ctx.beginPath(); ctx.arc(0, 0, fx.radius * 0.55, 0, Math.PI * 2); ctx.fill()
  }

  // soft filled blast
  if (low) { ctx.globalAlpha = 0.18 * (1 - t); ctx.fillStyle = '#7fd4ff'; ctx.beginPath(); ctx.arc(0, 0, Math.max(1, r), 0, Math.PI * 2); ctx.fill() }
  else {
    const fill = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, Math.max(1, r))
    fill.addColorStop(0, 'rgba(90,160,255,0)')
    fill.addColorStop(0.8, `rgba(90,200,255,${0.28 * (1 - t)})`)
    fill.addColorStop(1, `rgba(190,245,255,${0.5 * (1 - t)})`)
    ctx.fillStyle = fill
    ctx.beginPath(); ctx.arc(0, 0, Math.max(1, r), 0, Math.PI * 2); ctx.fill()
  }

  // spinning rays
  ctx.save()
  ctx.rotate(fx.seed + t * 2.2)
  ctx.globalAlpha = Math.max(0, 0.9 * (1 - t))
  ctx.strokeStyle = '#bff3ff'
  ctx.lineWidth = 1.5
  const rays = low ? 6 : 12
  for (let i = 0; i < rays; i++) {
    const a = (i / rays) * Math.PI * 2
    const inner = r * 0.35, outer = r * (i % 2 ? 0.8 : 1.0)
    ctx.beginPath(); ctx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner); ctx.lineTo(Math.cos(a) * outer, Math.sin(a) * outer); ctx.stroke()
  }
  ctx.restore()

  // two shockwave rings (the second one trails the first)
  for (let ring = 0; ring < 2; ring++) {
    const rt = Math.max(0, Math.min(1, t * 1.6 - ring * 0.25))
    if (rt <= 0) continue
    const rr = fx.radius * (1 - Math.pow(1 - rt, 3))
    ctx.globalAlpha = Math.max(0, (1 - rt)) * (ring ? 0.6 : 1)
    ctx.strokeStyle = ring ? '#7aa8ff' : '#e8fbff'
    ctx.lineWidth = ring ? 2 : 3
    ctx.beginPath(); ctx.arc(0, 0, rr, 0, Math.PI * 2); ctx.stroke()
  }

  // sparks flying outward
  ctx.globalAlpha = Math.max(0, 1 - t)
  ctx.strokeStyle = '#ffffff'
  ctx.lineWidth = 1
  let si = 0
  for (const s of fx.sparks) {
    if (low && (++si & 1)) continue
    const d = s.sp * t * fx.maxLife * 1.4
    const x = Math.cos(s.a) * d, y = Math.sin(s.a) * d
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - Math.cos(s.a) * s.len, y - Math.sin(s.a) * s.len); ctx.stroke()
  }
  ctx.restore()
}

function drawAtlasCell(ctx, cell, x, y, scale = 1, alpha = 1, rotation = 0) {
  if (!atlasImage.complete || !atlasImage.naturalWidth) return
  const sx = cell * VFX_CELL
  const size = VFX_CELL * scale
  ctx.save(); ctx.globalAlpha = alpha; ctx.translate(Math.round(x), Math.round(y))
  if (rotation) ctx.rotate(rotation)
  ctx.drawImage(atlasImage, sx, 0, VFX_CELL, VFX_CELL, -size / 2, -size / 2, size, size)
  ctx.restore()
}

function drawProjectile(ctx, bullet, weapon, enemy) {
  const angle = Math.atan2(bullet.vy, bullet.vx)
  const speed = Math.hypot(bullet.vx, bullet.vy)
  const length = enemy ? 4.5 : weapon === 'shotgun' ? 5.5 : weapon === 'rifle' ? 6.5 : 5
  const width = enemy ? 1.5 : weapon === 'staff' ? 2.4 : 1.8
  const tail = Math.min(6, speed * 0.035)

  // Bright pixel trail guarantees projectiles remain visible even if the VFX
  // atlas is unavailable or still decoding.
  ctx.save()
  ctx.translate(Math.round(bullet.x), Math.round(bullet.y))
  ctx.rotate(angle)
  ctx.globalAlpha = 0.4
  ctx.fillStyle = enemy ? PALETTE.enemyArrow : PALETTE.bullet
  ctx.fillRect(-tail, -width / 2, tail, width)
  ctx.globalAlpha = 1
  ctx.fillRect(0, -width / 2 - 0.3, length, width + 0.6)
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(1, -Math.max(0.6, width / 3), Math.max(1.5, length * 0.42), Math.max(1, width * 0.66))
  ctx.restore()

  if (!enemy && weapon !== 'enemy' && !isLow()) {
    const cell = PROJECTILE_CELL[weapon] ?? 4
    drawAtlasCell(ctx, cell, bullet.x, bullet.y, 0.22, 0.5, angle)
  }
}

function drawPhase15Vfx(ctx, engine) {
  if (!engine.__phase15VfxEnabled || !engine.__phase15Vfx) return
  let vi = 0
  for (const fx of engine.__phase15Vfx) { if (isLow() && ++vi > 8) break; const cell = VFX_INDEX[fx.type]; if (cell === undefined) continue; const progress = Math.max(0, fx.life / fx.maxLife); const pulse = 1 + Math.sin((1 - progress) * Math.PI) * 0.12; drawAtlasCell(ctx, cell, fx.x, fx.y, fx.scale * pulse, Math.min(1, progress * 1.8), fx.rotation) }
}
function drawPickup(ctx, pk) {
  const t = (performance.now() - pk.bornAt) / 1000, bobY = Math.sin(t * 4) * 1, x = Math.round(pk.x), y = Math.round(pk.y + bobY)
  if (pk.kind === 'xp') { ctx.fillStyle = PALETTE.xpOrb; ctx.beginPath(); ctx.arc(x, y, 1.8, 0, Math.PI * 2); ctx.fill() }
  else if (pk.kind === 'heal') { ctx.fillStyle = '#ffffff'; ctx.fillRect(x - 5, y - 2, 10, 4); ctx.fillRect(x - 2, y - 5, 4, 10); ctx.fillStyle = '#2fe36b'; ctx.fillRect(x - 4, y - 1, 8, 2); ctx.fillRect(x - 1, y - 4, 2, 8) }
  else if (pk.kind === 'gold') { ctx.fillStyle = PALETTE.goldCoin; ctx.beginPath(); ctx.arc(x, y, 1.8, 0, Math.PI * 2); ctx.fill() }
  else if (pk.kind === 'item') { const color = pk.value.rarity === 'epic' ? PALETTE.itemEpic : pk.value.rarity === 'rare' ? PALETTE.itemRare : pk.value.rarity === 'uncommon' ? PALETTE.itemUncommon : PALETTE.itemCommon; ctx.save(); ctx.translate(x, y); ctx.rotate(Math.PI / 4); ctx.fillStyle = color; ctx.fillRect(-3, -3, 6, 6); ctx.restore(); if (pk.value.rarity !== 'common') { ctx.strokeStyle = color; ctx.globalAlpha = 0.5; ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1 } }
}
function drawGoblin(ctx, e) { const r=e.radius,c=e.hitFlash>0?PALETTE.slimeHit:PALETTE.goblin,d=e.hitFlash>0?PALETTE.slimeHit:PALETTE.goblinDark; ctx.save();ctx.translate(Math.round(e.x),Math.round(e.y+e.bob));ctx.scale(e.facing,1);ctx.fillStyle=c;ctx.fillRect(-r*.55,-r*.6,r*1.1,r*1.2);ctx.beginPath();ctx.arc(0,-r*.75,r*.55,0,Math.PI*2);ctx.fill();ctx.fillStyle=d;ctx.beginPath();ctx.moveTo(r*.35,-r);ctx.lineTo(r*.75,-r*1.15);ctx.lineTo(r*.4,-r*.7);ctx.fill();ctx.fillStyle='#1a0f00';ctx.fillRect(r*.05,-r*.85,1.2,1.2);ctx.strokeStyle=PALETTE.goblinWeapon;ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(r*.5,-r*.2);ctx.lineTo(r*1.3,-r*.35);ctx.stroke();ctx.restore();drawEnemyHp(ctx,e,r,6) }
function drawSkeleton(ctx,e){const r=e.radius,c=e.hitFlash>0?PALETTE.slimeHit:PALETTE.skeleton,d=e.hitFlash>0?PALETTE.slimeHit:PALETTE.skeletonDark;ctx.save();ctx.translate(Math.round(e.x),Math.round(e.y+e.bob));ctx.scale(e.facing,1);ctx.fillStyle=c;ctx.fillRect(-r*.5,-r*.7,r,r*1.4);ctx.strokeStyle=d;ctx.lineWidth=.8;for(let i=-2;i<=1;i++){ctx.beginPath();ctx.moveTo(-r*.45,i*r*.3);ctx.lineTo(r*.45,i*r*.3);ctx.stroke()}ctx.fillStyle=c;ctx.beginPath();ctx.arc(0,-r*.95,r*.5,0,Math.PI*2);ctx.fill();ctx.fillStyle='#1a1520';ctx.fillRect(-r*.28,-r,r*.2,r*.2);ctx.fillRect(r*.08,-r,r*.2,r*.2);ctx.strokeStyle=d;ctx.lineWidth=1.4;ctx.beginPath();ctx.moveTo(r*.5,0);ctx.lineTo(r*1.4,-r*.15);ctx.stroke();ctx.restore();drawEnemyHp(ctx,e,r,7)}
function drawArcher(ctx,e){const r=e.radius,c=e.hitFlash>0?PALETTE.slimeHit:PALETTE.archer,d=e.hitFlash>0?PALETTE.slimeHit:PALETTE.archerDark;ctx.save();ctx.translate(Math.round(e.x),Math.round(e.y));ctx.scale(e.facing,1);ctx.fillStyle=c;ctx.fillRect(-r*.5,-r*.5,r,r);ctx.beginPath();ctx.arc(0,-r*.65,r*.5,0,Math.PI*2);ctx.fill();ctx.fillStyle='#0a0714';ctx.fillRect(-r*.2,-r*.7,r*.4,r*.25);ctx.strokeStyle=PALETTE.archerBow;ctx.lineWidth=1.2;ctx.beginPath();ctx.arc(r*.6,0,r*.6,-Math.PI*.4,Math.PI*.4);ctx.stroke();ctx.restore();drawEnemyHp(ctx,e,r,6)}
function drawSlime(ctx,e){const r=e.radius,s=e.squish;ctx.save();ctx.translate(Math.round(e.x),Math.round(e.y));ctx.scale(1+s,1-s);ctx.fillStyle=e.hitFlash>0?PALETTE.slimeHit:PALETTE.slime;ctx.beginPath();ctx.ellipse(0,1,r,r*.8,0,0,Math.PI*2);ctx.fill();ctx.fillStyle=e.hitFlash>0?PALETTE.slimeHit:PALETTE.slimeDark;ctx.fillRect(-r*.5,-1,1.5,1.5);ctx.fillRect(r*.1,-1,1.5,1.5);ctx.restore();drawEnemyHp(ctx,e,r,5)}
const BOSS_SHEETS={idle:['/sprite/boss_idle.png',7],walk:['/sprite/boss_walk.png',10],swipe:['/sprite/boss_swipe.png',10],stomp:['/sprite/boss_stomp.png',13]};
const bossImgs={};if(typeof Image!=='undefined')for(const k in BOSS_SHEETS){const im=new Image();im.src=BOSS_SHEETS[k][0];bossImgs[k]=im}
function drawBoss(ctx,e){const r=e.radius;const im0=bossImgs.idle;if(!(im0&&im0.complete&&im0.naturalWidth)){drawBossFallback(ctx,e);return}
let sheet='walk',f=0;const t=e.animT||0;
if(e.state==='telegraph'){const p=1-Math.max(0,e.stateTimer)/(e.telegraphMax||1);if(e.telegraphType==='stomp'){sheet='stomp';f=Math.min(12,Math.floor(p*12))}else if(e.telegraphType==='charge'){sheet='swipe';f=Math.min(4,Math.floor(p*5))}else{sheet='idle';f=Math.floor(t*8)%7}}
else if(e.state==='charge'){sheet='swipe';f=5+Math.min(4,Math.floor((1-Math.max(0,e.chargeTimer)/0.6)*5))}
else{sheet='walk';f=Math.floor(t*9)%10}
const im=bossImgs[sheet];if(!(im&&im.complete&&im.naturalWidth)){drawBossFallback(ctx,e);return}
const n=BOSS_SHEETS[sheet][1];f=Math.min(f,n-1);
if(e.state==='telegraph'&&e.telegraphType==='stomp'){const p=1-Math.max(0,e.stateTimer)/(e.telegraphMax||1);ctx.save();ctx.globalAlpha=.18+.22*p;ctx.fillStyle='#ff3b4f';ctx.beginPath();ctx.arc(Math.round(e.x),Math.round(e.y+4),48,0,Math.PI*2);ctx.fill();ctx.globalAlpha=.9;ctx.strokeStyle='#ff5c7a';ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(Math.round(e.x),Math.round(e.y+4),48*p,0,Math.PI*2);ctx.stroke();ctx.strokeStyle='#ffb3bd';ctx.beginPath();ctx.arc(Math.round(e.x),Math.round(e.y+4),48,0,Math.PI*2);ctx.stroke();ctx.restore()}
if(e.slamFx>0){const q=1-e.slamFx/0.4;ctx.save();ctx.globalAlpha=Math.max(0,.8*(1-q));ctx.strokeStyle='#fff3c4';ctx.lineWidth=3*(1-q)+1;ctx.beginPath();ctx.arc(Math.round(e.x),Math.round(e.y+4),20+34*q,0,Math.PI*2);ctx.stroke();ctx.restore()}
ctx.save();ctx.fillStyle='rgba(0,0,0,.35)';ctx.beginPath();ctx.ellipse(Math.round(e.x),Math.round(e.y+r*.8),r*.95,r*.35,0,0,Math.PI*2);ctx.fill();
const S=64,dx=Math.round(e.x-S/2),dy=Math.round(e.y-S/2-4);
if(e.hitFlash>0){const oc=bossFlashCanvas();const c2=oc.getContext('2d');c2.clearRect(0,0,S,S);c2.drawImage(im,f*S,e.row*S,S,S,0,0,S,S);c2.globalCompositeOperation='source-atop';c2.fillStyle='#fff';c2.fillRect(0,0,S,S);c2.globalCompositeOperation='source-over';ctx.drawImage(oc,dx,dy)}else ctx.drawImage(im,f*S,e.row*S,S,S,dx,dy,S,S);
ctx.restore();drawBossBar(ctx,e)}
let _bfc=null;function bossFlashCanvas(){if(!_bfc){_bfc=document.createElement('canvas');_bfc.width=64;_bfc.height=64}return _bfc}
function drawBossBar(ctx,e){const r=e.radius;const w=r*2.6;ctx.fillStyle='#000';ctx.fillRect(e.x-w/2,e.y-r-32,w,3);ctx.fillStyle='#ff5c7a';ctx.fillRect(e.x-w/2,e.y-r-32,w*Math.max(0,e.hp/e.maxHp),3);ctx.fillStyle='#ffd166';ctx.font='7px monospace';ctx.textAlign='center';ctx.fillText(BOSS_NAME,e.x,e.y-r-35)}
function drawBossFallback(ctx,e){const r=e.radius;ctx.save();ctx.translate(Math.round(e.x),Math.round(e.y+e.bob));ctx.fillStyle=e.hitFlash>0?'#fff':PALETTE.bossBody;ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.fill();ctx.fillStyle=PALETTE.bossDark;ctx.fillRect(-r*.55,-r*.15,r*.35,r*.25);ctx.fillRect(r*.2,-r*.15,r*.35,r*.25);ctx.strokeStyle='#ffcf5c';ctx.lineWidth=1;ctx.beginPath();ctx.arc(0,0,r+2,0,Math.PI*2);ctx.stroke();if(e.state==='telegraph'){ctx.globalAlpha=.65;ctx.strokeStyle='#ff5c7a';ctx.lineWidth=2;ctx.beginPath();ctx.arc(0,0,r+6,0,Math.PI*2);ctx.stroke()}ctx.restore();const w=r*2.3;ctx.fillStyle='#000';ctx.fillRect(e.x-w/2,e.y-r-9,w,3);ctx.fillStyle='#ff5c7a';ctx.fillRect(e.x-w/2,e.y-r-9,w*Math.max(0,e.hp/e.maxHp),3);ctx.fillStyle='#ffd166';ctx.font='7px monospace';ctx.textAlign='center';ctx.fillText('BOSS',e.x,e.y-r-12)}
function drawEnemyHp(ctx,e,r,offset){if(e.hp<e.maxHp){const w=r*2;ctx.fillStyle='#000';ctx.fillRect(e.x-w/2,e.y-r-offset,w,2);ctx.fillStyle=PALETTE.hp;ctx.fillRect(e.x-w/2,e.y-r-offset,w*Math.max(0,e.hp/e.maxHp),2)}}
function drawPlayer(ctx,p){ctx.save();ctx.translate(Math.round(p.x),Math.round(p.y));const flashing=p.invulnerable>0&&Math.floor(performance.now()/80)%2===0;ctx.globalAlpha=flashing?.4:1;ctx.fillStyle=p.hitFlash>0?'#fff':PALETTE.player;ctx.beginPath();ctx.arc(0,0,p.radius,0,Math.PI*2);ctx.fill();ctx.fillStyle=p.hitFlash>0?'#fff':PALETTE.playerDark;ctx.fillRect(-2,-2,1.5,1.5);ctx.fillRect(1,-2,1.5,1.5);const fx=p.facing.x,fy=p.facing.y;ctx.strokeStyle=PALETTE.playerDark;ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(fx*p.radius,fy*p.radius);ctx.lineTo(fx*(p.radius+5),fy*(p.radius+5));ctx.stroke();ctx.restore()}
