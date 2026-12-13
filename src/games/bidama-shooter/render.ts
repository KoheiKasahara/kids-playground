import { MARBLE_R, MUZZLE, SHOOTER, TABLE_RIGHT, TABLE_Y, WORLD, type Point } from './levels'
import type { Block, Fixture, GameEvent, Target } from './world'

/** かならず 画面に いれる ところ（まとが ならぶ たかさ から テーブルの すこし した まで）。 */
const FOCUS = { x: 0, y: 290, w: WORLD.w, h: 440 }
/** うえの ボタンや じょうほうと かさならない ように あける はば（CSSピクセル）。 */
const TOP_SPACE = 64

export type View = { scale: number; ox: number; oy: number; w: number; h: number }

/** 画面の 大きさから、せかいを どこに どの 大きさで かくかを きめる。 */
export function makeView(width: number, height: number): View {
  const w = Math.max(1, width), h = Math.max(1, height)
  const usable = Math.max(1, h - TOP_SPACE)
  const scale = Math.min(w / FOCUS.w, usable / FOCUS.h)
  const ox = (w - FOCUS.w * scale) / 2 - FOCUS.x * scale
  // たてながの 画面では まんなかより すこし したに おく。
  const top = TOP_SPACE + Math.max(0, (usable - FOCUS.h * scale) * .6)
  const oy = top - FOCUS.y * scale
  return { scale, ox, oy, w, h }
}

export function toWorld(view: View, sx: number, sy: number): Point {
  return { x: (sx - view.ox) / view.scale, y: (sy - view.oy) / view.scale }
}

type Particle = { x: number; y: number; vx: number; vy: number; life: number; max: number; color: string; size: number; star: boolean }
type Ring = { x: number; y: number; life: number }
export type Fx = { particles: Particle[]; rings: Ring[]; shake: number; flash: number }

export function createFx(): Fx {
  return { particles: [], rings: [], shake: 0, flash: 0 }
}

const HIT_COLORS: Record<string, string> = { bottle: '#9be7c4', can: '#ff8a80', duck: '#ffe066', wood: '#e2b77a', table: '#d9c2a0' }

export function spawnFx(fx: Fx, event: GameEvent, reducedMotion = false) {
  if (event.type === 'shoot') {
    const fever = event.power >= 1
    fx.flash = fever ? 1 : .4 + event.power * .4
    for (let i = 0; i < (fever ? 8 : 4); i++) {
      const a = (Math.random() - .5) * 1.4
      fx.particles.push({ x: MUZZLE.x + 20, y: MUZZLE.y, vx: Math.cos(a) * 3, vy: Math.sin(a) * 3, life: 18, max: 18, color: fever ? '#ff922b' : '#fff7c2', size: 4, star: false })
    }
  } else if (event.type === 'hit') {
    const n = Math.round(2 + event.strength * 5)
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = 1 + Math.random() * 3 * event.strength
      fx.particles.push({ x: event.x, y: event.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 1, life: 20, max: 20, color: HIT_COLORS[event.material] ?? '#fff', size: 3, star: false })
    }
    if (!reducedMotion && event.strength > .5) fx.shake = Math.max(fx.shake, event.strength * 5)
  } else if (event.type === 'down') {
    fx.rings.push({ x: event.x, y: event.y, life: 30 })
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2
      fx.particles.push({ x: event.x, y: event.y, vx: Math.cos(a) * 3.5, vy: Math.sin(a) * 3.5 - 1.5, life: 34, max: 34, color: ['#ffd43b', '#ff8787', '#74c0fc', '#8ce99a'][i % 4], size: 7, star: true })
    }
  }
}

export function updateFx(fx: Fx) {
  for (const p of fx.particles) { p.x += p.vx; p.y += p.vy; p.vy += .12; p.life-- }
  fx.particles = fx.particles.filter(p => p.life > 0)
  for (const r of fx.rings) r.life--
  fx.rings = fx.rings.filter(r => r.life > 0)
  fx.shake *= .85
  if (fx.shake < .2) fx.shake = 0
  fx.flash = Math.max(0, fx.flash - .06)
}

export type Scene = {
  view: View
  dpr: number
  time: number
  targets: readonly Target[]
  blocks: readonly Block[]
  fixtures: readonly Fixture[]
  marbles: readonly { x: number; y: number; angle: number }[]
  /** ころまるの おなかに つぎの ビーだまが はいっているか。 */
  loaded: boolean
  angle: number
  /** れんしゃゲージ（0〜1）。 */
  heat: number
  path: readonly Point[]
  /** ボタンを おしこんだ ぐあい（0〜1）。 */
  press: number
  fx: Fx
}

function star(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath()
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5
    const rr = i % 2 ? r * .45 : r
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr)
  }
  ctx.closePath()
  ctx.fill()
}

function drawRoom(ctx: CanvasRenderingContext2D, view: View) {
  const left = -view.ox / view.scale, right = (view.w - view.ox) / view.scale
  const top = -view.oy / view.scale, bottom = (view.h - view.oy) / view.scale
  const wall = ctx.createLinearGradient(0, top, 0, TABLE_Y)
  wall.addColorStop(0, '#fff4dc')
  wall.addColorStop(1, '#ffe7bd')
  ctx.fillStyle = wall
  ctx.fillRect(left, top, right - left, bottom - top)
  // かべがみの しまもよう。
  ctx.fillStyle = 'rgba(255, 190, 120, .16)'
  for (let x = Math.floor(left / 60) * 60; x < right; x += 60) ctx.fillRect(x, top, 26, TABLE_Y - top)
  // ゆか。
  ctx.fillStyle = '#c99a6b'
  ctx.fillRect(left, TABLE_Y + 150, right - left, bottom - TABLE_Y)
  // テーブル。
  ctx.fillStyle = '#b8794a'
  ctx.fillRect(left, TABLE_Y, TABLE_RIGHT - left, 26)
  ctx.fillStyle = '#d4955f'
  ctx.fillRect(left, TABLE_Y, TABLE_RIGHT - left, 8)
  ctx.fillStyle = '#8a5530'
  ctx.fillRect(TABLE_RIGHT - 40, TABLE_Y + 26, 22, bottom - TABLE_Y)
  ctx.fillRect(left + 20, TABLE_Y + 26, 22, bottom - TABLE_Y)
}

function drawFixture(ctx: CanvasRenderingContext2D, f: Fixture) {
  const l = f.x - f.w / 2, t = f.y - f.h / 2
  if (f.kind === 'shelf') {
    ctx.fillStyle = '#9c6a3f'
    // かべに とめる かなぐ。
    ctx.fillRect(l + 16, t + f.h, 8, 26)
    ctx.fillRect(l + f.w - 24, t + f.h, 8, 26)
    ctx.fillStyle = '#c98b55'
    ctx.fillRect(l, t, f.w, f.h)
    ctx.fillStyle = '#e0a66c'
    ctx.fillRect(l, t, f.w, 4)
    return
  }
  // かべは ほんを たてて ならべた もの。
  const colors = ['#4dabf7', '#ff6b6b', '#51cf66', '#fcc419', '#9775fa']
  const n = Math.max(1, Math.round(f.w / 9))
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = colors[i % colors.length]
    const bw = f.w / n
    const dip = i % 2 ? 6 : 0
    ctx.fillRect(l + i * bw, t + dip, bw - 1, f.h - dip)
  }
  ctx.fillStyle = 'rgba(255, 255, 255, .5)'
  ctx.fillRect(l, t + f.h * .3, f.w, 3)
}

function drawBlock(ctx: CanvasRenderingContext2D, b: Block) {
  ctx.save()
  ctx.translate(b.body.position.x, b.body.position.y)
  ctx.rotate(b.body.angle)
  ctx.fillStyle = '#e8b46a'
  ctx.strokeStyle = '#a36a2c'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.roundRect(-b.w / 2, -b.h / 2, b.w, b.h, 3)
  ctx.fill()
  ctx.stroke()
  ctx.restore()
}

function drawTarget(ctx: CanvasRenderingContext2D, t: Target) {
  const { w, h } = t
  ctx.save()
  ctx.translate(t.body.position.x, t.body.position.y)
  ctx.rotate(t.body.angle)
  ctx.lineWidth = 2
  if (t.kind === 'bottle') {
    ctx.fillStyle = 'rgba(80, 200, 140, .85)'
    ctx.strokeStyle = '#1f7a4f'
    ctx.beginPath()
    ctx.moveTo(-w / 2, h / 2)
    ctx.lineTo(-w / 2, -h * .05)
    ctx.quadraticCurveTo(-w / 2, -h * .25, -w * .2, -h * .3)
    ctx.lineTo(-w * .2, -h / 2 + 6)
    ctx.lineTo(w * .2, -h / 2 + 6)
    ctx.lineTo(w * .2, -h * .3)
    ctx.quadraticCurveTo(w / 2, -h * .25, w / 2, -h * .05)
    ctx.lineTo(w / 2, h / 2)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = '#ff6b6b'
    ctx.fillRect(-w * .25, -h / 2, w * .5, 7)
    ctx.fillStyle = '#fff'
    ctx.fillRect(-w / 2 + 2, h * .05, w - 4, h * .22)
    ctx.fillStyle = 'rgba(255, 255, 255, .55)'
    ctx.fillRect(-w / 2 + 4, -h * .05, 3, h * .45)
  } else if (t.kind === 'can') {
    ctx.fillStyle = '#ff6b6b'
    ctx.strokeStyle = '#b02a2a'
    ctx.beginPath()
    ctx.roundRect(-w / 2, -h / 2, w, h, 4)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = '#fff3bf'
    ctx.fillRect(-w / 2 + 1, -h * .12, w - 2, h * .24)
    ctx.fillStyle = '#ced4da'
    ctx.fillRect(-w / 2 + 1, -h / 2 + 1, w - 2, 5)
    ctx.fillRect(-w / 2 + 1, h / 2 - 6, w - 2, 5)
    ctx.fillStyle = '#ff6b6b'
    star(ctx, 0, 0, h * .1)
  } else {
    // アヒル: からだ・あたま・くちばし。
    ctx.fillStyle = '#ffd43b'
    ctx.strokeStyle = '#d08c00'
    ctx.beginPath()
    ctx.ellipse(-2, h * .12, w / 2 - 1, h * .36, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(w * .14, -h * .2, h * .27, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = '#ff922b'
    ctx.beginPath()
    ctx.moveTo(w * .32, -h * .22)
    ctx.lineTo(w / 2, -h * .14)
    ctx.lineTo(w * .32, -h * .06)
    ctx.fill()
    ctx.fillStyle = '#212529'
    ctx.beginPath()
    ctx.arc(w * .2, -h * .27, 2.5, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
}

function drawMarble(ctx: CanvasRenderingContext2D, x: number, y: number, angle: number, r = MARBLE_R) {
  const g = ctx.createRadialGradient(x - r * .35, y - r * .35, r * .1, x, y, r)
  g.addColorStop(0, '#ffffff')
  g.addColorStop(.35, '#a5d8ff')
  g.addColorStop(1, '#1c7ed6')
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fill()
  // なかの もよう。
  ctx.strokeStyle = 'rgba(255, 120, 60, .85)'
  ctx.lineWidth = r * .22
  ctx.beginPath()
  ctx.arc(x, y, r * .45, angle, angle + Math.PI * 1.1)
  ctx.stroke()
}

function drawShooter(ctx: CanvasRenderingContext2D, s: Scene) {
  const { x, y, r } = SHOOTER
  const a = -s.angle * Math.PI / 180
  // かげ。
  ctx.fillStyle = 'rgba(60, 30, 10, .2)'
  ctx.beginPath()
  ctx.ellipse(x, TABLE_Y + 2, r * .9, 6, 0, 0, Math.PI * 2)
  ctx.fill()
  // あし。
  ctx.fillStyle = '#1864ab'
  ctx.beginPath()
  ctx.roundRect(x - r * .6, TABLE_Y - 14, r * .45, 14, 6)
  ctx.roundRect(x + r * .15, TABLE_Y - 14, r * .45, 14, 6)
  ctx.fill()
  // からだ。
  const body = ctx.createRadialGradient(x - r * .3, y - r * .4, r * .2, x, y, r)
  body.addColorStop(0, '#74c0fc')
  body.addColorStop(1, '#1c7ed6')
  ctx.fillStyle = body
  ctx.strokeStyle = '#0b4f8a'
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()
  // あたまの ボタン。
  const press = s.press * 7
  ctx.fillStyle = '#ff6b6b'
  ctx.strokeStyle = '#a61e1e'
  ctx.beginPath()
  ctx.roundRect(x - 13, y - r - 12 + press, 26, 16, 7)
  ctx.fill()
  ctx.stroke()
  // つつ（ねらう ほうへ むく）。
  ctx.save()
  ctx.translate(MUZZLE.x, MUZZLE.y)
  ctx.rotate(a)
  ctx.fillStyle = '#ffa94d'
  ctx.strokeStyle = '#c2410c'
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.roundRect(0, -MARBLE_R - 4, r * 1.15, (MARBLE_R + 4) * 2, 6)
  ctx.fill()
  ctx.stroke()
  ctx.restore()
  // おなかの まど。
  ctx.fillStyle = '#e7f5ff'
  ctx.beginPath()
  ctx.arc(MUZZLE.x, MUZZLE.y, MARBLE_R + 8, 0, Math.PI * 2)
  ctx.fill()
  if (s.loaded) drawMarble(ctx, MUZZLE.x, MUZZLE.y, s.time * 2)
  // め と ほっぺ。
  const blink = Math.sin(s.time * 1.3) > .985 ? .15 : 1
  ctx.fillStyle = '#212529'
  for (const ex of [-14, 12]) {
    ctx.beginPath()
    ctx.ellipse(x + ex, y - r * .45, 5, 7 * blink, 0, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.fillStyle = 'rgba(255, 135, 135, .7)'
  for (const cx of [-26, 26]) {
    ctx.beginPath()
    ctx.ellipse(x + cx, y - r * .2, 7, 4, 0, 0, Math.PI * 2)
    ctx.fill()
  }
  // れんしゃゲージの わ。フィーバーでは ほのおの いろで ひかる。
  if (s.heat > 0) {
    const fever = s.heat >= 1
    ctx.lineCap = 'round'
    ctx.lineWidth = 9
    ctx.strokeStyle = 'rgba(255, 255, 255, .7)'
    ctx.beginPath()
    ctx.arc(x, y, r + 14, 0, Math.PI * 2)
    ctx.stroke()
    ctx.strokeStyle = fever ? (Math.sin(s.time * 30) > 0 ? '#ff3b3b' : '#ffd43b') : `hsl(${50 - s.heat * 50} 95% 55%)`
    ctx.beginPath()
    ctx.arc(x, y, r + 14, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * s.heat)
    ctx.stroke()
    ctx.lineCap = 'butt'
  }
}

function drawPath(ctx: CanvasRenderingContext2D, s: Scene) {
  s.path.forEach((p, i) => {
    const r = Math.max(2.5, 6 - i * .3)
    ctx.fillStyle = 'rgba(40, 60, 90, .25)'
    ctx.beginPath()
    ctx.arc(p.x + 1.5, p.y + 2, r, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = s.heat >= 1 ? '#ffe066' : '#fff'
    ctx.beginPath()
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2)
    ctx.fill()
  })
}

export function drawScene(ctx: CanvasRenderingContext2D, s: Scene) {
  const { view, dpr, fx } = s
  const shakeX = fx.shake ? (Math.random() - .5) * fx.shake : 0
  const shakeY = fx.shake ? (Math.random() - .5) * fx.shake : 0
  ctx.setTransform(dpr * view.scale, 0, 0, dpr * view.scale, dpr * (view.ox + shakeX), dpr * (view.oy + shakeY))
  drawRoom(ctx, view)
  for (const f of s.fixtures) drawFixture(ctx, f)
  for (const b of s.blocks) drawBlock(ctx, b)
  for (const t of s.targets) drawTarget(ctx, t)
  for (const m of s.marbles) drawMarble(ctx, m.x, m.y, m.angle)
  if (s.loaded) drawPath(ctx, s)
  drawShooter(ctx, s)
  if (fx.flash > 0) {
    ctx.fillStyle = `rgba(255, 250, 200, ${fx.flash * .8})`
    ctx.beginPath()
    ctx.arc(MUZZLE.x + 40, MUZZLE.y, 18 + fx.flash * 16, 0, Math.PI * 2)
    ctx.fill()
  }
  for (const r of fx.rings) {
    ctx.strokeStyle = `rgba(255, 212, 59, ${r.life / 30})`
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.arc(r.x, r.y, 10 + (30 - r.life) * 2.2, 0, Math.PI * 2)
    ctx.stroke()
  }
  for (const p of fx.particles) {
    ctx.globalAlpha = p.life / p.max
    ctx.fillStyle = p.color
    if (p.star) star(ctx, p.x, p.y, p.size)
    else { ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill() }
  }
  ctx.globalAlpha = 1
}
