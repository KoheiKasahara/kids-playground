import { expect, it } from 'vitest'
import { BOUNCE_HEIGHT, bounce, DEFAULT_WORLD, floatingRaft, materialCode, paddle, settleWalker, walk, World, type Block } from './world'

/** いしの ゆかに、x 0〜3 の いけ（y1 が みず）と、x 4 から さきの きし（y1 が いし）。 */
function pond() {
  const blocks: Block[] = []
  for (let x = 0; x < DEFAULT_WORLD.size; x++) for (let z = 0; z < DEFAULT_WORLD.size; z++) {
    blocks.push({ x, y: 0, z, material: 'stone' }, { x, y: 1, z, material: x < 4 ? 'water' : 'stone' })
  }
  return new World(DEFAULT_WORLD, [...blocks, { x: 1, y: 2, z: 1, material: 'raft' }])
}

it('keeps a rider on a floating raft instead of sinking into the water', () => {
  const world = pond()
  expect(floatingRaft(world, { x: 1, y: 2, z: 1 })).toBe(true)
  expect(settleWalker(world, { x: 1, y: 2, z: 1 })).toEqual({ x: 1, y: 2, z: 1 })
  // いかだの ない みずには しずむ
  expect(settleWalker(world, { x: 2, y: 2, z: 1 }).y).toBe(1)
})

it('paddles the raft across the water, stops at the shore and lets the rider step onto land', () => {
  const world = pond()
  let at = { x: 1, y: 2, z: 1 }
  for (const x of [2, 3]) {
    at = paddle(world, at, { x: 1, z: 0 })!
    expect(at).toEqual({ x, y: 2, z: 1 })
    expect(world.materialAt(at)).toBe('raft')
    expect(world.materialAt({ x: x - 1, y: 2, z: 1 })).toBeUndefined()
  }
  expect(paddle(world, at, { x: 1, z: 0 })).toBeNull()
  expect(walk(world, at, { x: 1, z: 0 })).toEqual({ x: 4, y: 2, z: 1 })
  // きしの うえでは こげない
  expect(paddle(world, { x: 4, y: 2, z: 1 }, { x: -1, z: 0 })).toBeNull()
})

it('does not paddle into something in the way', () => {
  const world = pond()
  world.change(write => write({ x: 2, y: 2, z: 1 }, 1))
  expect(paddle(world, { x: 1, y: 2, z: 1 }, { x: 1, z: 0 })).toBeNull()
  expect(world.materialAt({ x: 1, y: 2, z: 1 })).toBe('raft')
})

it('bounces up from a jelly block as high as the space above allows', () => {
  const world = pond()
  world.change(write => write({ x: 6, y: 1, z: 6 }, materialCode('jelly_block')))
  expect(bounce(world, { x: 6, y: 2, z: 6 })).toEqual({ x: 6, y: 2 + BOUNCE_HEIGHT, z: 6 })
  // あたまの うえに ブロックが あると ひくく はねる・はねない
  world.change(write => write({ x: 6, y: 6, z: 6 }, materialCode('stone')))
  expect(bounce(world, { x: 6, y: 2, z: 6 })).toEqual({ x: 6, y: 4, z: 6 })
  world.change(write => write({ x: 6, y: 4, z: 6 }, materialCode('stone')))
  expect(bounce(world, { x: 6, y: 2, z: 6 })).toBeNull()
  expect(bounce(world, { x: 7, y: 2, z: 6 })).toBeNull()
})
