import { expect, test, vi } from 'vitest'
import { createBattle, drainEvents, DT, stepBattle, type BattleEvent } from './battle'
import { atEdge, BattleClock, Direction } from './direction'
import { createFx, spawnFx, updateFx } from './fx'
import { fighterMotion } from './motion'
import { SPECIES, speciesById } from './species'
import { quantizePose } from './sprite'
import { STAGES } from './stages'

const match = () => createBattle(SPECIES[1], speciesById('miyama')!, 'stump', 19)

test.each(STAGES)('$id で演出の有無によらず同じ試合になる', stage => {
  for (const seed of [12, 98, 305, 781]) {
    const make = () => createBattle(SPECIES[1], SPECIES[2], stage.id, seed, stage.startU)
    const original = make(), b = make()
    const fx = createFx(seed), scene = new Direction(), clock = new BattleClock(false)
    const expected: BattleEvent[] = [], actual: BattleEvent[] = []
    for (let i = 0; i < 5000 && original.state !== 'over'; i++) {
      stepBattle(original)
      expected.push(...drainEvents(original))
      stepBattle(b)
      scene.step(b, fx, () => {})
      updateFx(fx, DT)
      for (const e of drainEvents(b)) {
        actual.push(e)
        spawnFx(fx, e, b)
        scene.impact(b, e, fx, clock)
      }
    }
    expect(original.state).toBe('over')
    expect(actual).toEqual(expected)
    expect(b.f).toEqual(original.f)
    expect(b.random()).toBe(original.random())
  }
})

test('カットインと投げが重なっても停止やスローは重複しない', () => {
  const b = match(), scene = new Direction(), fx = createFx(), clock = new BattleClock(false)
  scene.impact(b, { type: 'clash', u: 0, v: 0 }, fx, clock)
  expect(clock.advance(.08)).toBe(0)
  expect(fx.parts.some(p => p.kind === 'sap')).toBe(true)
  b.f[1].state = 'thrown'
  scene.impact(b, { type: 'hit', move: 'lift', side: 0, big: true, u: 0, v: 0, z: 8 }, fx, clock)
  expect(clock.slow).toBe(.4)
  clock.emphasize(1.8, 1.2, true)
  expect(clock.advance(1.8)).toBe(0)
  expect(clock.advance(1.2)).toBeCloseTo(.42)
  expect(clock.advance(1)).toBe(1)
})

test('土俵際で踏ん張り、押された足の跡は残る。心拍音は離れると止まる', () => {
  const b = match(), scene = new Direction(), fx = createFx(), cue = vi.fn()
  const f = b.f[1]
  b.state = 'fight'
  f.state = 'clash'
  f.u = 94
  b.pushRun = 1
  expect(fighterMotion(f, false, { edge: atEdge(b, f) }).pose.stance).toBe('edge')
  for (let i = 0; i < 640; i++) {
    b.time += DT
    scene.step(b, fx, cue)
  }
  expect(scene.marks).toHaveLength(96)
  expect(cue).toHaveBeenCalledWith('pulse', f)
  cue.mockClear()
  f.state = 'approach'
  for (let i = 0; i < 60; i++) scene.step(b, fx, cue)
  expect(cue).not.toHaveBeenCalled()
  expect(new Direction().marks).toHaveLength(0)
})

test('落下高度で着地の強さを変え、次の着地に持ち越さない', () => {
  const b = match(), scene = new Direction(), fx = createFx(), clock = new BattleClock(false)
  b.f[0].state = 'thrown'
  b.f[0].z = 40
  scene.step(b, fx, () => {})
  const land = { type: 'land', side: 0, flipped: true, u: 0, v: 0 } as const
  expect(scene.impact(b, land, fx, clock)).toBeGreaterThan(scene.impact(b, land, fx, clock))
})

test('威嚇のあごと勝利の羽を絵に反映し、動きを減らす設定では静止する', () => {
  const b = match(), f = b.f[1]
  const frame = (t: number, calm = false) => quantizePose(fighterMotion(f, calm, { readyTime: t }).pose)
  expect(frame(.64).jaw).not.toBe(frame(.94).jaw)
  expect(frame(.64, true)).toEqual(frame(.94, true))
  f.state = 'win'
  f.t = .4
  expect(frame(0).wing).toBeDefined()
  expect(frame(0, true).wing).toBeUndefined()
  const scene = new Direction(), fx = createFx(1, true), clock = new BattleClock(true)
  scene.impact(b, { type: 'clash', u: 0, v: 0 }, fx, clock)
  clock.emphasize(.16, .4)
  expect(clock.advance(1)).toBe(1)
  expect(scene.shake).toBe(0)
  expect(fx.parts).toEqual([])
})

test.each(['branch', 'log'] as const)('%s: 丸太に限り着地で落ち葉と音を一度だけ出す', id => {
  const b = createBattle(SPECIES[0], SPECIES[1], id, 1)
  const scene = new Direction(), fx = createFx(), play = vi.fn()
  b.f[1].state = 'out'
  scene.step(b, fx, play)
  scene.step(b, fx, play)
  expect(play).toHaveBeenCalledTimes(id === 'log' ? 1 : 0)
  expect(fx.parts.some(p => p.kind === 'leaf')).toBe(id === 'log')
})
