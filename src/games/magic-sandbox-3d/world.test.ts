import { expect, it } from 'vitest'
import { bloomSteps, createWorld, paint, rotate, settle } from './world'

it('waits for damp, exposed sand and opens gradually before the sand dries', () => {
  let w = paint(createWorld(), 112, 'seed')
  expect(settle(w)).toBe(w)
  w = paint(w, 112, 'water')
  expect(settle(w)[112].growth).toBe(0)
  for (let i = 0; i < 16; i++) w = settle(w)
  expect(w[112].plant).toBe('seed')
  expect(w[112].growth).toBeGreaterThan(0)
  expect(w[112].moisture).toBeGreaterThan(0)
  for (let i = 0; i < bloomSteps; i++) w = settle(w)
  expect(w[112].plant).toBe('flower')
  for (let i = 0; i < 130; i++) w = settle(w)
  expect(w[112].moisture).toBe(0)
  expect(settle(w)).toBe(w)
})

it('rejects seeds on water and stone, and lets runoff soak into sand', () => {
  let w = paint(paint(createWorld(), 0, 'water'), 10, 'stone')
  expect(paint(w, 0, 'seed')[0].plant).toBeNull()
  expect(paint(w, 10, 'seed')[10].plant).toBeNull()
  w = settle(settle(w))
  expect(w[1].moisture).toBeGreaterThan(0)
  expect(w[14].water).toBe(0)
  expect(w[14].moisture).toBe(0)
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
  for (let i = 0; i < 4; i++) w = settle(w)
  expect(w[0].water).toBe(1.875)
  expect(settle(w)).toBe(w)
  w = settle(paint(paint(w, 1, 'erase'), 1, 'erase'))
  expect(w[1].water).toBe(0.0625)
  expect(w[2].water).toBe(0)
  for (let i = 0; i < 10; i++) w = settle(w)
  expect(w[2].moisture).toBeGreaterThan(0)
  expect(w.reduce((sum, t) => sum + t.water, 0)).toBeLessThan(1.875)
  expect(paint(w, 2, 'erase')[2].water).toBe(0)
})
