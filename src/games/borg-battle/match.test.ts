import { beforeAll, expect, test } from 'vitest'
import { initializeRapier } from '../../physics/rapierLoader'
import { bugs, chargeLevel, createMatch, opponent, verdict, type Hit } from './match'

beforeAll(initializeRapier)

test('場外、転倒、ノックアウト、同時決着と時間切れの体力判定', () => {
  const full = [100, 100]
  expect(verdict([false, true], [false, false], full, 1)).toEqual({ outcome: 'win', reason: 'out' })
  expect(verdict([false, false], [true, false], full, 1)).toEqual({ outcome: 'loss', reason: 'flip' })
  expect(verdict([false, false], [false, false], [40, 0], 1)).toEqual({ outcome: 'win', reason: 'ko' })
  expect(verdict([true, true], [false, false], full, 1)?.outcome).toBe('draw')
  expect(verdict([false, false], [false, false], full, 59)).toBeUndefined()
  expect(verdict([false, false], [false, false], [30, 50], 60)).toEqual({ outcome: 'loss', reason: 'time' })
  expect(verdict([false, false], [false, false], full, 60)).toEqual({ outcome: 'draw', reason: 'time' })
})

test('ためる段階は1・2・ひっさつの3つ', () => {
  expect([0, 0.2, 0.5, 0.99, 1].map(chargeLevel)).toEqual([0, 1, 2, 2, 3])
})

test('あいては とっしん前に ためて見せ、ひっさつは ふつうより大きく 体力を けずる', () => {
  const first = (amount: number) => {
    const match = createMatch([0, 1])
    try {
      match.dash(amount)
      for (let i = 0; i < 600; i++) {
        const hit = match.tick()
        if (hit) return { hit, hp: match.cars[1].hp }
      }
    } finally {
      match.free()
    }
  }
  const normal = first(0.9)!
  const special = first(1)!
  expect(normal.hit).toMatchObject<Partial<Hit>>({ target: 1 })
  expect(special.hit).toMatchObject<Partial<Hit>>({ target: 1, power: 'super' })
  expect(special.hit.damage).toBeGreaterThan(normal.hit.damage * 2)
  expect(special.hp).toBe(100 - special.hit.damage)
  // 最初の当たりはプレイヤーの突進が先。あいての予告は1回目の突進の前から出る。
  const match = createMatch([0, 1])
  try {
    let warnedAt = -1
    for (let i = 0; i < 200 && warnedAt < 0; i++) {
      match.tick()
      if (match.cars[1].charge > 0) warnedAt = match.time()
    }
    expect(warnedAt).toBeGreaterThan(0.5)
    expect(match.cars[1].burst).toBe(0)
  } finally {
    match.free()
  }
})

test('どの機体でも自分以外の全機体が対戦相手になる', () => {
  const ids = bugs.map((_, i) => i)
  for (const player of ids) {
    const others = ids.filter((id) => id !== player)
    const opponents = others.map((_, i) => opponent(player, (i + 0.5) / others.length))
    expect(opponents.sort((a, b) => a - b)).toEqual(others)
  }
})

test('円形リングを縦1列ではなく横方向にも広く旋回して動く', () => {
  const match = createMatch([1, 3])
  try {
    const maxAbsX = [0, 0]
    const angles = new Set<number>()
    for (let i = 0; i < 240 && !match.result(); i++) {
      match.tick()
      match.cars.forEach((car, idx) => {
        const p = car.body.translation()
        maxAbsX[idx] = Math.max(maxAbsX[idx], Math.abs(p.x))
        if (idx === 0) angles.add(Math.floor(((Math.atan2(p.z, p.x) + Math.PI) / (Math.PI * 2)) * 8))
      })
    }
    expect(maxAbsX[0]).toBeGreaterThan(1.4)
    expect(maxAbsX[1]).toBeGreaterThan(1.4)
    expect(angles.size).toBeGreaterThanOrEqual(3)
  } finally {
    match.free()
  }
})

for (const player of bugs.keys()) {
  for (const cpu of bugs.keys()) {
    if (player === cpu) continue
    test(`${bugs[player].name} 対 ${bugs[cpu].name} は再チャージで押し返せ、放置すると負ける`, () => {
      for (const recharge of [false, true]) {
        const match = createMatch([player, cpu])
        try {
          match.dash(1)
          for (let i = 1; i <= 3602 && !match.result(); i++) {
            if (recharge && i % 120 === 0) match.dash(1)
            match.tick()
          }
          expect(match.result()?.outcome).toBe(recharge ? 'win' : 'loss')
        } finally {
          match.free()
        }
      }
    })
  }
}
