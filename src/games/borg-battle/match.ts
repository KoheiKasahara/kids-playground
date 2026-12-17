import R from '@dimforge/rapier3d-compat'

export const bugs = [
  { name: 'ブレイズカブト', color: '#ff2444', power: 4, speed: 3, weight: 4 },
  { name: 'アクアクワガタ', color: '#167aff', power: 3, speed: 5, weight: 2 },
  { name: 'ゴールドヘラクレス', color: '#ffad13', power: 3, speed: 2, weight: 5 },
]
export const radius = 5
export const step = 1 / 60
export type Outcome = 'win' | 'loss' | 'draw'
export type Result = { outcome: Outcome; reason: 'out' | 'flip' | 'time' }

export function verdict(out: boolean[], flipped: boolean[], time: number): Result | undefined {
  const [a, b] = out.map((v, i) => v || flipped[i])
  if (!a && !b) return time >= 60 ? { outcome: 'draw', reason: 'time' } : undefined
  return { outcome: a === b ? 'draw' : a ? 'loss' : 'win', reason: out.some(Boolean) ? 'out' : 'flip' }
}

// 平らなリング上では重力と床の抗力を相殺。推進・衝突と転倒時の回転を固定刻みで解く。
export function createMatch(ids: number[]) {
  const world = new R.World({ x: 0, y: 0, z: 0 })
  world.timestep = step
  const cars = ids.map((id, i) => {
    const stats = bugs[id]
    const body = world.createRigidBody(
      R.RigidBodyDesc.dynamic()
        .setTranslation(0, 0, i ? -3 : 3)
        .setLinearDamping(2.6)
        .setAngularDamping(4),
    )
    world.createCollider(
      R.ColliderDesc.ball(0.96)
        .setMass(0.8 + stats.weight * 0.06)
        .setFriction(0)
        .setRestitution(0.6),
      body,
    )
    return { body, stats, energy: 1, burst: 0, heading: i ? Math.PI : 0, tilt: 0 }
  })
  let time = 0
  let nextAttack = 0
  let lastHit = -1
  let result: Result | undefined
  function aim(i: number) {
    const a = cars[i].body.translation()
    const b = cars[1 - i].body.translation()
    return Math.atan2(a.x - b.x, a.z - b.z)
  }
  function dash(i: number, amount: number) {
    const car = cars[i]
    const force = amount * (2.3 + car.stats.power * 0.28)
    const angle = aim(i)
    car.body.applyImpulse({ x: -Math.sin(angle) * force, y: 0, z: -Math.cos(angle) * force }, true)
    car.burst = amount
    car.energy = 1
  }
  function tick() {
    if (result) return false
    time += step
    if (time >= nextAttack) {
      dash(1, 0.64 + 0.23 * Math.cos(time * 1.7))
      nextAttack = time + 2.6 + 0.5 * Math.sin(time)
    }
    cars.forEach((car, i) => {
      const angle = aim(i)
      const drive = (1.2 + car.stats.speed * 0.14) * (0.65 + car.energy * 0.5)
      const drift = Math.sin(time * 2 + i) * 0.24
      car.heading = angle
      car.body.applyImpulse(
        { x: (-Math.sin(angle) * drive + drift) * step, y: 0, z: -Math.cos(angle) * drive * step },
        true,
      )
      car.energy = Math.max(0, car.energy - step * 0.38)
      car.burst = Math.max(0, car.burst - step * 1.3)
    })
    world.step()
    const [a, b] = cars.map((c) => c.body.translation())
    const hit = Math.hypot(a.x - b.x, a.z - b.z) < 1.97 && time - lastHit > 0.38
    if (hit) {
      lastHit = time
      cars.forEach((car, i) => {
        const strength = cars[1 - i].burst - car.burst
        if (strength <= 0) return
        // 連続で強い突進を受けると、姿勢を立て直す前に転倒する。
        const sign = i ? -1 : 1
        car.body.applyTorqueImpulse({ x: sign * strength * 0.72, y: 0, z: 0 }, true)
      })
    }
    cars.forEach((car) => {
      const q = car.body.rotation()
      car.tilt = 2 * Math.atan2(q.x, q.w)
      car.body.applyTorqueImpulse({ x: -car.tilt * 0.24 * step, y: 0, z: 0 }, true)
    })
    result = verdict(
      [a, b].map((p) => Math.hypot(p.x, p.z) >= radius),
      cars.map((c) => Math.abs(c.tilt) >= Math.PI / 2),
      time,
    )
    return hit
  }
  return {
    cars,
    tick,
    dash: (amount: number) => dash(0, amount),
    result: () => result,
    free: () => world.free(),
  }
}
export type Match = ReturnType<typeof createMatch>
