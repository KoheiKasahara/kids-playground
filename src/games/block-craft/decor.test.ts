import { expect, it } from 'vitest'
import { nextPainting, PAINTINGS, pickBerries, ripenBerries } from './decor'
import { blockPixels } from './textures'
import { DEFAULT_WORLD, World, type Block } from './world'

const floor = (): Block[] => {
  const blocks: Block[] = []
  for (let x = 0; x < DEFAULT_WORLD.size; x++) for (let z = 0; z < DEFAULT_WORLD.size; z++) blocks.push({ x, y: 0, z, material: 'grass' })
  return blocks
}

it('turns a frame through each picture and back to the first', () => {
  const at = { x: 2, y: 1, z: 2 }
  const world = new World(DEFAULT_WORLD, [...floor(), { ...at, material: 'painting' }])
  for (const picture of [...PAINTINGS.slice(1), PAINTINGS[0]]) {
    expect(nextPainting(world, at)).toHaveLength(1)
    expect(world.materialAt(at)).toBe(picture)
  }
  expect(nextPainting(world, { x: 3, y: 1, z: 3 })).toEqual([])
  expect(new Set(PAINTINGS.map(p => blockPixels(p).join(','))).size).toBe(PAINTINGS.length)
})

it('ripens bushes overnight or in the rain under the open sky, and eats ripe berries', () => {
  const open = { x: 2, y: 1, z: 2 }, covered = { x: 5, y: 1, z: 5 }
  const world = new World(DEFAULT_WORLD, [...floor(), { ...open, material: 'berry_bush' }, { ...covered, material: 'berry_bush' }, { x: 5, y: 3, z: 5, material: 'plank' }])
  expect(pickBerries(world, open)).toEqual([])
  expect(ripenBerries(world, true)).toHaveLength(1)
  expect(world.materialAt(open)).toBe('berry_bush_ripe')
  expect(world.materialAt(covered)).toBe('berry_bush')
  expect(ripenBerries(world)).toHaveLength(1)
  expect(world.materialAt(covered)).toBe('berry_bush_ripe')
  expect(pickBerries(world, open)).toHaveLength(1)
  expect(world.materialAt(open)).toBe('berry_bush')
})
