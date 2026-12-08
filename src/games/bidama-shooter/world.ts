import Matter from 'matter-js'
import { shotVelocity } from './rapid'
import { MARBLE_R, MUZZLE, SHELF_H, TABLE_RIGHT, TABLE_Y, TARGET_SIZE, WORLD, type Level, type Point, type TargetKind } from './levels'

const { Bodies, Body, Composite, Engine, Events, Sleeping } = Matter

/** 1フレームを こまかく わけて、はやい ビーだまが うすい たなを すりぬけないようにする。 */
const SUBSTEPS = 3
const STEP_MS = 1000 / 60 / SUBSTEPS
/** とまった ビーだまを かたづけるまでの フレーム数。 */
const MARBLE_REST_FRAMES = 45
/** ころがりつづける ビーだまも この フレーム数で かたづける。 */
const MARBLE_LIFE = 60 * 6
/** たまぎれの あと、ものが しずかに なってから おわりに するまでの フレーム数。 */
const QUIET_FRAMES = 40
/** これだけ かたむいたら たおれた（ラジアン）。 */
const FALL_TILT = .9
/** さいごの まとが たおれてから おいわいまでの ま。 */
const CLEAR_DELAY = 40

const TARGET_BODY: Record<TargetKind, { density: number; friction: number; chamfer: number }> = {
  bottle: { density: .0012, friction: .5, chamfer: 6 },
  can: { density: .001, friction: .6, chamfer: 4 },
  duck: { density: .0008, friction: .7, chamfer: 12 },
}

export type Material = TargetKind | 'wood' | 'table'
export type Target = { id: number; kind: TargetKind; body: Matter.Body; w: number; h: number; startY: number; down: boolean }
export type Block = { id: number; body: Matter.Body; w: number; h: number }
export type Fixture = { id: number; kind: 'shelf' | 'wall'; x: number; y: number; w: number; h: number }
export type Marble = { id: number; body: Matter.Body; age: number; rest: number }

/** 画面が 絵や 音に つかう できごと。 */
export type GameEvent =
  | { type: 'shoot'; power: number }
  | { type: 'hit'; x: number; y: number; strength: number; material: Material }
  | { type: 'down'; x: number; y: number; kind: TargetKind }

export type GameState = 'play' | 'clear' | 'fail'

function makeEngine(sleeping: boolean) {
  return Engine.create({ enableSleeping: sleeping, positionIterations: 10, velocityIterations: 8 })
}

function marbleBody(at: Point) {
  // ビーだま どうしは ぶつからない（れんしゃで つまらない）。
  return Bodies.circle(at.x, at.y, MARBLE_R, { density: .01, restitution: .45, friction: .2, frictionAir: .002, label: 'marble', collisionFilter: { group: -1 } })
}

/**
 * うった ときの みちすじ。本物と おなじ きざみで ビーだまだけを うごかすので、
 * なにかに ぶつかるまでは 本当の うごきと かさなる。
 */
export function predictPath(angle: number, power: number, frames = 36, every = 3): Point[] {
  const engine = makeEngine(false)
  const ball = marbleBody(MUZZLE)
  Composite.add(engine.world, ball)
  Body.setVelocity(ball, shotVelocity(angle, power))
  const points: Point[] = []
  for (let i = 1; i <= frames; i++) {
    for (let s = 0; s < SUBSTEPS; s++) Engine.update(engine, STEP_MS)
    if (i % every === 0) points.push({ x: ball.position.x, y: ball.position.y })
    if (ball.position.y > TABLE_Y || ball.position.x > WORLD.w) break
  }
  Engine.clear(engine)
  return points
}

export function createGame(level: Level) {
  const engine = makeEngine(true)
  const targets: Target[] = []
  const blocks: Block[] = []
  const fixtures: Fixture[] = []
  const marbles: Marble[] = []
  const events: GameEvent[] = []
  let nextId = 1
  let state: GameState = 'play'
  let left = level.marbles
  let used = 0
  let quietFrames = 0
  let clearDelay = 0

  // テーブルは みぎの はしで おわる。そこから おちた ものは たおれた ことに なる。
  const tableW = TABLE_RIGHT + 400
  const table = Bodies.rectangle(TABLE_RIGHT - tableW / 2, TABLE_Y + 60, tableW, 120, { isStatic: true, friction: .8, label: 'table' })
  Composite.add(engine.world, table)

  for (const piece of level.pieces) {
    if (piece.type === 'target') {
      const size = TARGET_SIZE[piece.kind]
      const spec = TARGET_BODY[piece.kind]
      const body = Bodies.rectangle(piece.x, piece.y - size.h / 2, size.w, size.h, { density: spec.density, friction: spec.friction, frictionStatic: .9, restitution: .1, chamfer: { radius: spec.chamfer }, label: piece.kind })
      targets.push({ id: nextId++, kind: piece.kind, body, w: size.w, h: size.h, startY: body.position.y, down: false })
    } else if (piece.type === 'block') {
      const body = Bodies.rectangle(piece.x, piece.y, piece.w, piece.h, { density: .002, friction: .8, frictionStatic: 1, restitution: .05, chamfer: { radius: 2 }, label: 'wood' })
      blocks.push({ id: nextId++, body, w: piece.w, h: piece.h })
    } else {
      const h = piece.type === 'shelf' ? SHELF_H : piece.h
      const y = piece.type === 'shelf' ? piece.y + SHELF_H / 2 : piece.y
      const body = Bodies.rectangle(piece.x, y, piece.w, h, { isStatic: true, friction: .7, restitution: .2, label: 'wood' })
      Composite.add(engine.world, body)
      fixtures.push({ id: nextId++, kind: piece.type, x: piece.x, y, w: piece.w, h })
    }
  }
  const movable = [...targets.map(t => t.body), ...blocks.map(b => b.body)]
  Composite.add(engine.world, movable)
  // なにかが ぶつかるまで ぴくりとも しない。
  for (const body of movable) Sleeping.set(body, true)

  Events.on(engine, 'collisionStart', event => {
    for (const pair of event.pairs) {
      const a = pair.bodyA, b = pair.bodyB
      const va = a.isStatic || a.isSleeping ? { x: 0, y: 0 } : Body.getVelocity(a)
      const vb = b.isStatic || b.isSleeping ? { x: 0, y: 0 } : Body.getVelocity(b)
      const n = pair.collision.normal
      const speed = Math.abs((va.x - vb.x) * n.x + (va.y - vb.y) * n.y)
      if (speed < 2.5) continue
      // ビーだま でない ほうの ざいりょうの おとを ならす。
      const other = a.label === 'marble' ? b : a
      const material = (other.label === 'marble' ? 'table' : other.label) as Material
      const at = pair.collision.supports[0] ?? a.position
      events.push({ type: 'hit', x: at.x, y: at.y, strength: Math.min(1, speed / 14), material })
    }
  })

  function knockedOver(t: Target) {
    const p = t.body.position
    const tilt = Math.abs(Math.atan2(Math.sin(t.body.angle), Math.cos(t.body.angle)))
    return tilt > FALL_TILT || p.y > t.startY + t.h * .6 || p.x > TABLE_RIGHT + 10 || !Number.isFinite(p.x) || !Number.isFinite(p.y)
  }

  function standing() {
    return targets.filter(t => !t.down).length
  }

  function outOfWorld(body: Matter.Body) {
    const p = body.position
    return p.x < -100 || p.x > WORLD.w + 120 || p.y > WORLD.h + 120 || !Number.isFinite(p.x) || !Number.isFinite(p.y)
  }

  function removeMarble(m: Marble) {
    Composite.remove(engine.world, m.body)
    marbles.splice(marbles.indexOf(m), 1)
  }

  return {
    level,
    targets,
    blocks,
    fixtures,
    marbles,
    get state() { return state },
    get left() { return left },
    get used() { return used },
    get standing() { return standing() },
    /** うてたら true。power は れんしゃゲージ（0〜1）。 */
    fire(angle: number, power: number) {
      if (state !== 'play' || left <= 0) return false
      const body = marbleBody(MUZZLE)
      Composite.add(engine.world, body)
      Body.setVelocity(body, shotVelocity(angle, power))
      marbles.push({ id: nextId++, body, age: 0, rest: 0 })
      left--
      used++
      quietFrames = 0
      events.push({ type: 'shoot', power })
      return true
    },
    step() {
      for (let s = 0; s < SUBSTEPS; s++) Engine.update(engine, STEP_MS)
      for (const t of targets) {
        if (t.down || !knockedOver(t)) continue
        t.down = true
        events.push({ type: 'down', x: t.body.position.x, y: t.body.position.y, kind: t.kind })
      }
      for (const body of movable) {
        if (!body.isStatic && outOfWorld(body)) { Body.setStatic(body, true); Body.setPosition(body, { x: WORLD.w + 300, y: WORLD.h + 300 }) }
      }
      for (const m of [...marbles]) {
        m.age++
        m.rest = m.body.speed < .3 ? m.rest + 1 : 0
        if (outOfWorld(m.body) || m.rest > MARBLE_REST_FRAMES || m.age > MARBLE_LIFE) removeMarble(m)
      }
      if (state !== 'play') return
      if (standing() === 0) {
        if (++clearDelay > CLEAR_DELAY) state = 'clear'
        return
      }
      if (left > 0) return
      // たまぎれ: ぜんぶ とまって しずかに なったら おしまい。
      const moving = marbles.length > 0 || movable.some(b => !b.isStatic && !b.isSleeping && b.speed > .25)
      quietFrames = moving ? 0 : quietFrames + 1
      if (quietFrames > QUIET_FRAMES) state = 'fail'
    },
    /** たまった できごとを とりだす（とりだすと からっぽに なる）。 */
    drainEvents() { return events.splice(0) },
    destroy() {
      Events.off(engine, 'collisionStart')
      Composite.clear(engine.world, false)
      Engine.clear(engine)
    },
  }
}

export type Game = ReturnType<typeof createGame>
