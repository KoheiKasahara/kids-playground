import { expect, it } from 'vitest'
import { CAMPFIRE_REACH, warmUp } from './campfire'
import { DEFAULT_WORLD, World, type Block } from './world'

const floor = (): Block[] => {
  const blocks: Block[] = []
  for (let x = 0; x < DEFAULT_WORLD.size; x++) for (let z = 0; z < DEFAULT_WORLD.size; z++) blocks.push({ x, y: 0, z, material: 'stone' })
  return blocks
}

it('melts ice into water and snow cover away around a campfire, but nothing out of reach', () => {
  const fire = { x: 6, y: 1, z: 6 }
  const near = { x: 6 + CAMPFIRE_REACH, y: 1, z: 6 }, far = { x: 6 + CAMPFIRE_REACH + 1, y: 1, z: 6 }
  const world = new World(DEFAULT_WORLD, [...floor(), { ...fire, material: 'campfire' },
    { ...near, material: 'ice' }, { ...far, material: 'ice' }, { x: 6, y: 1, z: 7, material: 'snow_layer' }, { x: 5, y: 1, z: 6, material: 'snow' }])
  expect(warmUp(world, fire)).toHaveLength(2)
  expect(world.materialAt(near)).toBe('water')
  expect(world.materialAt(far)).toBe('ice')
  expect(world.materialAt({ x: 6, y: 1, z: 7 })).toBeUndefined()
  // ゆきの ブロックは たてものに つかうので とかさない
  expect(world.materialAt({ x: 5, y: 1, z: 6 })).toBe('snow')
  expect(warmUp(world, fire)).toEqual([])
  expect(warmUp(world, { x: 1, y: 1, z: 1 })).toEqual([])
})
