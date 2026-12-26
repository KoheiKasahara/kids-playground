import { expect, it } from 'vitest'
import { createWorld, paint, rotate, settle } from './world'

it('spreads water downhill, flowering a seed without wrapping across the edge', () => {
  let w = paint(createWorld(), 2, 'seed')
  for (let i = 0; i < 4; i++) w = settle(paint(w, 0, 'water'))
  expect(w[2].plant).toBe('flower')
  expect(w[14].water).toBe(0)
  expect(w.reduce((sum, t) => sum + t.water, 0)).toBe(4)
})

it('sand slides while stone holds and can be erased', () => {
  let w = createWorld()
  for (let i = 0; i < 4; i++) w = paint(paint(w, 0, 'sand'), 14, 'stone')
  for (let i = 0; i < 4; i++) w = paint(w, 0, 'sand')
  expect(settle(w)[1].sand).toBe(1.75)
  expect(settle(w)[16].sand).toBe(0.25)
  expect(settle(w)[14].stone).toBe(4)
  expect(paint(w, 14, 'erase')[14].stone).toBe(3)
  expect(rotate(rotate(14, 1), 3)).toBe(14)
})

it('holds a pool behind a stone wall and releases it through a breach', () => {
  let w = createWorld()
  for (const i of [1, 15]) {
    w = paint(paint(w, i, 'stone'), i, 'stone')
  }
  w = paint(paint(w, 0, 'water'), 0, 'water')
  expect(settle(w)).toBe(w)
  w = settle(paint(paint(w, 1, 'erase'), 1, 'erase'))
  expect(w[1].water).toBe(0.5)
  expect(w[2].water).toBe(0)
  for (let i = 0; i < 20; i++) w = settle(w)
  expect(w[2].water).toBeGreaterThan(0)
  expect(w.reduce((sum, t) => sum + t.water, 0)).toBe(2)
  expect(paint(w, 2, 'erase')[2].water).toBe(0)
  expect(settle(w)).toBe(w)
})
