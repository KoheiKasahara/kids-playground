import { expect, test } from 'vitest'
import { createBattle, DT, stepBattle } from './battle'
import { speciesById } from './species'
import { StageCamera } from './stageCamera'
import { stageById } from './stages'

function setup(id: 'branch' | 'log') {
  const stage = stageById(id)!
  const b = createBattle(speciesById('hercules')!, speciesById('caucasus')!, id, 42, stage.startU)
  const cam = new StageCamera(stage)
  function advance(calm = false) {
    for (let i = 0; i < 120; i++) cam.update(b, DT, stage.viewW, stage.viewH, calm)
  }
  return { stage, b, cam, advance }
}

test.each(['branch', 'log'] as const)('%s: 向きを保ち、組み合いで寄り、投げで引いて上昇する', id => {
  const { stage, b, cam, advance } = setup(id)
  advance()
  const opening = cam.zoom
  b.state = 'fight'
  b.f[0].u = -16
  b.f[1].u = 16
  b.f[0].state = 'clash'
  advance()
  const close = cam.zoom
  expect(close).toBeGreaterThan(opening)
  b.f[1].state = 'thrown'
  b.f[1].z = 62
  advance()
  expect(cam.height).toBeCloseTo(31)
  expect(cam.zoom).toBeLessThan(close)
  expect(cam.axis).toBe(stage.axis)
  expect(cam.elevation).toBe(stage.elevation)
  advance(true)
  expect(cam.height).toBeCloseTo(0)
  expect(cam.zoom).toBeLessThanOrEqual(1)
})

test('枝のぶら下がりから復帰し、落下は途中で勝者へ戻す', () => {
  const { b, cam, advance } = setup('branch')
  b.state = 'fight'
  const f = b.f[1]
  f.state = 'cling'
  f.pose.hang = true
  advance()
  expect(cam.height).toBeLessThan(-10)
  f.pose.hang = false
  f.state = 'approach'
  advance()
  expect(cam.height).toBeCloseTo(0)
  b.state = 'over'
  b.winner = 0
  f.state = 'fall'
  f.z = -36
  advance()
  expect(cam.height).toBeCloseTo(-18)
  f.z = -60
  advance()
  expect(cam.u).toBeCloseTo(b.f[0].u)
  expect(cam.zoom).toBeCloseTo(1.2)
})

test.each([-1, 1])('丸太の手前だけ着地まで追う v=%i', side => {
  const { b, cam, advance } = setup('log')
  b.state = 'over'
  b.winner = 0
  const f = b.f[1]
  f.state = 'out'
  f.v = side * 24
  f.z = -48
  advance()
  expect(cam.height).toBeCloseTo(side < 0 ? -24 : 0)
  f.t = .3
  advance()
  expect(cam.u).toBeCloseTo(b.f[0].u)
  // 最小画面では長い角がゲージにかからない倍率が優先される。
  expect(cam.zoom).toBeGreaterThan(1)
  expect(cam.zoom * b.f[0].front).toBeLessThanOrEqual(120 * (cam.centerY - .21) + .01)
  for (let i = 0; i < 120; i++) cam.update(b, DT, 300, 160, false)
  expect(cam.zoom).toBeCloseTo(1.2)
})

test.each(['branch', 'log'] as const)('%s: 画面の回転後も対戦中の2匹が収まる', id => {
  const { stage, b, cam } = setup(id)
  let extent = 0
  for (let i = 0; i < 5000 && b.state !== 'over'; i++) {
    stepBattle(b)
    if (b.winner !== null) break
    const [w, h] = i % 120 < 60 ? [stage.viewW, stage.viewH] : [300, 160]
    cam.update(b, DT, w, h, false)
    for (const f of b.f) {
      const u = f.u - cam.u, v = f.v - cam.v
      const x = u * Math.cos(cam.axis) - v * Math.sin(cam.axis)
      const y = (u * Math.sin(cam.axis) + v * Math.cos(cam.axis)) * Math.sin(cam.elevation)
        + (f.z - cam.height) * Math.cos(cam.elevation)
      extent = Math.max(extent, (Math.abs(x) + f.rear) * cam.zoom * 2 / w,
        (y + 30) * cam.zoom / (h * (cam.centerY - .21)), (-y + 10) * cam.zoom / (h * (.89 - cam.centerY)))
    }
  }
  expect(extent).toBeLessThan(1)
})
