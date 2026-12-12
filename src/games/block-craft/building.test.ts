import { expect, it } from 'vitest'
import { build, type Plan } from './building'
import { World, materialCode } from './world'

const start = { x: 6, y: 2, z: 6 }, end = { x: 2, y: 4, z: 2 }
const plan: Plan = { shape: 'house', block: 'brick' }

it.each([['floor', 25], ['frame', 16], ['walls', 48], ['pyramid', 35], ['bridge', 35], ['tower', 95]] as const)(
  'builds %s from reversed corners at the first height', (shape, count) => {
    const world = new World({ size: 32, height: 12 })
    expect(build(world, { ...plan, shape }, start, end)).toHaveLength(count)
    expect(world.materialAt({ ...end, y: 3 })).toBe('brick')
  })

it('keeps existing blocks and leaves a doorway, windows and a hollow room under the roof', () => {
  const world = new World({ size: 32, height: 12 })
  const corner = { ...start, y: 3 }
  world.change(write => write(corner, materialCode('lamp')))
  build(world, plan, start, end)
  expect(world.materialAt(corner)).toBe('lamp')
  expect(world.materialAt({ x: 2, y: 4, z: 4 })).toBe('glass')
  expect(world.materialAt({ x: 4, y: 4, z: 6 })).toBeUndefined()
  expect(world.materialAt({ x: 4, y: 3, z: 4 })).toBeUndefined()
  expect(world.materialAt({ x: 4, y: 6, z: 4 })).toBe('brick')
})

it('rejects tiny, oversized and too tall houses without partial changes', () => {
  const world = new World({ size: 32, height: 12 })
  expect(typeof build(world, plan, start, start)).toBe('string')
  expect(typeof build(world, plan, start, { ...end, x: 22 })).toBe('string')
  expect(typeof build(world, plan, { ...start, y: world.height - 2 }, end)).toBe('string')
  expect([...world.indicesOf('brick')]).toHaveLength(0)
})
