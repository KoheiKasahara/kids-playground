import R from '@dimforge/rapier3d-compat'

export const bugs = [
  { name: 'ブレイズカブト', weapon: 'fork', angle: 0.42, color: '#ff2444', power: 4, speed: 3, weight: 4 },
  { name: 'アクアクワガタ', weapon: 'jaws', angle: 0.58, color: '#167aff', power: 3, speed: 5, weight: 2 },
  { name: 'ゴールドヘラクレス', weapon: 'pincer', angle: 0.72, color: '#ffad13', power: 3, speed: 2, weight: 5 },
  { name: 'リーフカマキリ', weapon: 'scythes', angle: 0.52, color: '#16cf79', power: 3, speed: 4, weight: 3 },
  { name: 'シャドウアトラス', weapon: 'trident', angle: 0.64, color: '#9945ff', power: 5, speed: 1, weight: 4 },
] as const
export type Weapon = (typeof bugs)[number]['weapon']

export function opponent(player: number, roll: number) {
  return (player + 1 + Math.floor(roll * (bugs.length - 1))) % bugs.length
}

export const radius = 5
export const step = 1 / 60
export const maxHp = 100
export const timeLimit = 60
// これ以上ためると2だん目、まんタンで ひっさつ。
export const levelTwo = 0.5
export type Outcome = 'win' | 'loss' | 'draw'
export type Result = { outcome: Outcome; reason: 'out' | 'flip' | 'ko' | 'time' }
export type Hit = {
  target: number
  damage: number
  power: 'weak' | 'good' | 'super'
  counter: boolean
  x: number
  z: number
}

export function chargeLevel(charge: number) {
  return charge >= 1 ? 3 : charge >= levelTwo ? 2 : charge > 0 ? 1 : 0
}

export function verdict(out: boolean[], flipped: boolean[], hp: number[], time: number): Result | undefined {
  const lost = out.map((v, i) => v || flipped[i] || hp[i] <= 0)
  const [a, b] = lost
  if (!a && !b) {
    if (time < timeLimit) return undefined
    return { outcome: hp[0] === hp[1] ? 'draw' : hp[0] > hp[1] ? 'win' : 'loss', reason: 'time' }
  }
  const reason = out.some(Boolean) ? 'out' : flipped.some(Boolean) ? 'flip' : 'ko'
  return { outcome: a === b ? 'draw' : a ? 'loss' : 'win', reason }
}

function wrapAngle(a: number) {
  return Math.atan2(Math.sin(a), Math.cos(a))
}

// 平らなリング上では重力と床の抗力を相殺。推進・旋回・衝突と転倒時の回転を固定刻みで解く。
export function createMatch(ids: number[]) {
  const world = new R.World({ x: 0, y: 0, z: 0 })
  world.timestep = step
  const cars = ids.map((id, i) => {
    const stats = bugs[id]
    const body = world.createRigidBody(
      R.RigidBodyDesc.dynamic()
        .setTranslation(i ? -0.45 : 0.45, 0, i ? -2.96 : 2.96)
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
    // charge はあいてが とっしん前に ためている量。見た目の予告に使う。
    return {
      body,
      stats,
      energy: 1,
      burst: 0,
      heading: i ? Math.PI + 0.15 : 0.15,
      tilt: 0,
      bank: 0,
      speed: 0,
      hp: maxHp,
      charge: 0,
      special: false,
      hold: 0,
      stun: 0,
    }
  })
  let time = 0
  let nextAttack = 2.2
  let cpuAmount = 0.7
  let lastHit = -1
  let orbitDir = 1
  let result: Result | undefined
  function dash(i: number, amount: number) {
    const car = cars[i]
    car.special = amount >= 1
    const force = amount * (2.3 + car.stats.power * 0.28) * (car.special ? 1.35 : 1)
    const a = car.body.translation()
    const other = cars[1 - i].body
    const b = other.translation()
    const bv = other.linvel()
    // 旋回中の相手を捉えやすいよう、わずかに進行方向を先読みして突進する。
    const lead = 0.12
    const angle = Math.atan2(a.x - (b.x + bv.x * lead), a.z - (b.z + bv.z * lead))
    car.heading = angle
    car.body.applyImpulse({ x: -Math.sin(angle) * force, y: 0, z: -Math.cos(angle) * force }, true)
    car.burst = amount * (car.special ? 1.3 : 1)
    car.hold = 0.7
    car.energy = 1
    car.charge = 0
    car.stun = 0
  }
  function collide(): Hit | undefined {
    const pos = cars.map((c) => c.body.translation())
    const target = cars[0].burst >= cars[1].burst ? 1 : 0
    const attacker = cars[1 - target]
    const victim = cars[target]
    const strength = Math.max(0, attacker.burst - victim.burst)
    // 突進していない同士の押し合いは、ダメージも演出も出さない。
    if (strength < 0.08) return undefined
    const counter = victim.charge > 0.15 || victim.burst > 0.15
    // 突進の差がそのままダメージ。体力が減るほど遠くへ飛ばされる。
    const damage = Math.min(
      victim.hp,
      Math.round(2 + strength * (11 + attacker.stats.power * 2.5) * (attacker.special ? 1.15 : 1)),
    )
    victim.hp -= damage
    attacker.hold = 0
    victim.stun = 0.32 + strength * 0.22
    const dx = pos[target].x - pos[1 - target].x
    const dz = pos[target].z - pos[1 - target].z
    const len = Math.hypot(dx, dz) || 1
    const nx = dx / len
    const nz = dz / len
    const knock =
      strength * (1.2 + attacker.stats.power * 0.25) * (1 + (1 - victim.hp / maxHp) * 0.9) * (attacker.special ? 1.4 : 1)
    // ぶつかった勢いで少し斜めにも弾き飛ばし、リング全体を広く使う。
    const glance = orbitDir * knock * 0.15
    victim.body.applyImpulse({ x: nx * knock - nz * glance, y: 0, z: nz * knock + nx * glance }, true)
    // 連続で強い突進を受けると、姿勢を立て直す前に転倒する（ローカルピッチ軸なので常に正方向）。
    victim.body.applyTorqueImpulse({ x: strength * 0.72, y: 0, z: 0 }, true)
    const power: Hit['power'] = attacker.special && strength > 0.3 ? 'super' : damage >= 9 ? 'good' : 'weak'
    if (power !== 'weak') orbitDir = -orbitDir
    return {
      target,
      damage,
      power,
      counter,
      x: (pos[0].x + pos[1].x) / 2,
      z: (pos[0].z + pos[1].z) / 2,
    }
  }
  function tick() {
    if (result) return undefined
    time += step
    const cpu = cars[1]
    // とっしん前の1びょうで ためて見せ、あいての こうげきを よそくできるようにする。
    cpu.charge = Math.max(0, Math.min(1, 1 - (nextAttack - time)))
    if (time >= nextAttack) {
      dash(1, cpuAmount)
      cpuAmount = 0.64 + 0.23 * Math.cos(time * 1.7)
      nextAttack = time + 2.6 + 0.5 * Math.sin(time)
    }
    cars.forEach((car, i) => {
      const p = car.body.translation()
      const other = cars[1 - i].body.translation()
      const toX = other.x - p.x
      const toZ = other.z - p.z
      const dist = Math.hypot(toX, toZ) || 1
      const ux = toX / dist
      const uz = toZ / dist
      // 相手を軸にした接線方向へ回り込み、円形リングをぐるっと広く使って戦う。
      const tx = -uz * orbitDir
      const tz = ux * orbitDir
      const dashing = car.burst > 0.12
      const baseDrive = (1.15 + car.stats.speed * 0.14) * (0.65 + car.energy * 0.5)
      const radial =
        (dashing ? baseDrive + car.burst * 4.2 : baseDrive * (dist < 2.7 ? 0.45 : 0.9)) *
        (car.stun > 0 ? 0.25 : 1)
      const orbitWave = 0.82 + 0.18 * Math.sin(time * 1.5 + i * 2.1)
      const tangent = (1.65 + car.stats.speed * 0.24) * orbitWave * (dashing ? 0.12 : 1) * (car.stun > 0 ? 0.2 : 1)
      // 旋回中に自分で場外へ出ないよう、外周付近では中央へゆるやかに引き戻す（吹き飛び中は効かせない）。
      const rFromCenter = Math.hypot(p.x, p.z)
      const edgePull =
        car.stun <= 0 && !dashing && rFromCenter > radius * 0.62
          ? ((rFromCenter - radius * 0.62) / (radius * 0.38)) * 1.9
          : 0
      const cx = rFromCenter > 0.01 ? (-p.x / rFromCenter) * edgePull : 0
      const cz = rFromCenter > 0.01 ? (-p.z / rFromCenter) * edgePull : 0

      car.body.applyImpulse(
        { x: (ux * radial + tx * tangent + cx) * step, y: 0, z: (uz * radial + tz * tangent + cz) * step },
        true,
      )
      const vel = car.body.linvel()
      car.speed = Math.hypot(vel.x, vel.z)
      const aimAngle = Math.atan2(-ux, -uz)
      const moveAngle = car.speed > 0.35 ? Math.atan2(-vel.x, -vel.z) : aimAngle
      const targetHeading =
        dashing || car.charge > 0 ? aimAngle : aimAngle + wrapAngle(moveAngle - aimAngle) * 0.38
      const turnDelta = wrapAngle(targetHeading - car.heading)
      const turnRate = dashing ? 16 : 8.5
      const stepTurn = Math.max(-turnRate * step, Math.min(turnRate * step, turnDelta))
      car.heading = wrapAngle(car.heading + stepTurn)
      // 旋回方向に合わせて車体を少し傾け、カーブの躍動感を出す。
      const targetBank = Math.max(-0.26, Math.min(0.26, -turnDelta * 0.45))
      car.bank += (targetBank - car.bank) * Math.min(1, step * 10)

      car.energy = Math.max(0, car.energy - step * 0.38)
      car.stun = Math.max(0, car.stun - step)
      // 突進の勢いは当たるか しばらく走るまで保ち、遠くからでも ちゃんと効かせる。
      car.hold = Math.max(0, car.hold - step)
      if (!car.hold) car.burst = Math.max(0, car.burst - step * 0.9)
      if (!car.burst) car.special = false
    })
    world.step()
    const [a, b] = cars.map((c) => c.body.translation())
    const hit =
      Math.hypot(a.x - b.x, a.z - b.z) < 1.97 && time - lastHit > 0.38 ? collide() : undefined
    if (hit) lastHit = time
    cars.forEach((car) => {
      const q = car.body.rotation()
      car.tilt = 2 * Math.atan2(q.x, q.w)
      car.body.applyTorqueImpulse({ x: -car.tilt * 0.24 * step, y: 0, z: 0 }, true)
    })
    result = verdict(
      [a, b].map((v) => Math.hypot(v.x, v.z) >= radius),
      cars.map((c) => Math.abs(c.tilt) >= Math.PI / 2),
      cars.map((c) => c.hp),
      time,
    )
    return hit
  }
  return {
    cars,
    tick,
    time: () => time,
    dash: (amount: number) => dash(0, amount),
    result: () => result,
    free: () => world.free(),
  }
}
export type Match = ReturnType<typeof createMatch>
