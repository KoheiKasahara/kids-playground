import { describe, expect, test } from 'vitest'
import { createBattle, stepBattle } from './battle'
import { SPECIES } from './species'
import { stageById } from './stages'
import { StumpCamera } from './stumpCamera'

const stage = stageById('stump')!
const battle = () => createBattle(SPECIES[0], SPECIES[1], 'stump', 12)

describe('きりかぶのカメラ', () => {
  test('組み合いで寄り、投げで低くなり、決着後は勝者で止まる', () => {
    const b = battle()
    const cam = new StumpCamera(stage)
    const advance = () => {
      for (let i = 0; i < 120; i++) cam.update(b, 1 / 60, 200, 132, false)
    }
    advance()
    expect(cam.axis).toBeGreaterThan(stage.axis)
    b.state = 'fight'
    b.f[0].u = -20
    b.f[1].u = 20
    b.f[0].state = 'clash'
    advance()
    expect(cam.zoom).toBeCloseTo(1.2)
    expect(cam.elevation).toBeCloseTo(Math.PI / 6)
    b.f[1].state = 'thrown'
    b.f[1].z = 70
    advance()
    expect(cam.zoom).toBeLessThan(1)
    expect(cam.elevation).toBeLessThan(Math.PI / 6)
    b.state = 'over'
    b.winner = 0
    advance()
    const axis = cam.axis
    advance()
    expect(cam.axis).toBeCloseTo(axis)
    expect(cam.u).toBeCloseTo(b.f[0].u)
  })

  test('動きを抑える設定で視点の向きと俯角が固定される', () => {
    const cam = new StumpCamera(stage)
    const b = battle()
    b.f[0].state = 'thrown'
    for (let i = 0; i < 100; i++) cam.update(b, .05, 200, 132, true)
    expect(cam.axis).toBe(stage.axis)
    expect(cam.elevation).toBe(stage.elevation)
    expect(cam.zoom).toBe(1)
  })

  test.each([[200, 132], [290, 132], [200, 360]])('%i × %i で急旋回せず2匹を追う', (w, h) => {
    const cam = new StumpCamera(stage)
    const b = battle()
    let maxTurn = 0, extent = 0
    for (let i = 0; i < 3600 && b.state !== 'over'; i++) {
      stepBattle(b)
      const prev = cam.axis
      cam.update(b, 1 / 60, w, h, false)
      maxTurn = Math.max(maxTurn, Math.abs(cam.axis - prev))
      for (const f of b.f) {
        if (b.winner !== null || f.state === 'fall' || f.state === 'out') continue
        const u = f.u - cam.u, v = f.v - cam.v
        const x = u * Math.cos(cam.axis) - v * Math.sin(cam.axis)
        const y = (u * Math.sin(cam.axis) + v * Math.cos(cam.axis)) * Math.sin(cam.elevation)
          + (f.z - cam.height) * Math.cos(cam.elevation)
        extent = Math.max(extent, (Math.abs(x) + f.rear) * cam.zoom / w, (Math.abs(y) + 30) * cam.zoom / h)
      }
    }
    expect(maxTurn).toBeLessThan(.011)
    expect(extent).toBeLessThan(.5)
  })
})

test('手前の草むらに着くまで追い、着いた後に勝者へ寄る', () => {
  const b = battle()
  b.state = 'over'
  b.winner = 0
  const cam = new StumpCamera(stage)
  const f = b.f[1]
  f.state = 'fall'
  f.u = 108
  f.v = -20
  f.z = -58
  for (let i = 0; i < 25; i++) cam.update(b, 1 / 60, 200, 132, false)
  expect(cam.height).toBeLessThan(-18)
  expect(cam.u).toBeGreaterThan(0)
  f.state = 'out'
  f.t = .3
  for (let i = 0; i < 120; i++) cam.update(b, 1 / 60, 200, 132, false)
  expect(cam.u).toBeCloseTo(b.f[0].u)
  expect(cam.height).toBeCloseTo(0)
})
