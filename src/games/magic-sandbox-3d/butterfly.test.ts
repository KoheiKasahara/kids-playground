import { expect, it } from 'vitest'
import { advance, butterfly, flutter } from './butterfly'
import { bloomSteps, createWorld, paint } from './world'

function garden() {
  const world = createWorld()
  world[112] = { ...world[112], plant: 'flower', growth: bloomSteps }
  return { world, bug: { ...butterfly(), altitude: 2.7 } }
}

it('sows two seeds on damp sand first and lets them bloom through the normal simulation', () => {
  const start = garden()
  start.world[111].moisture = start.world[113].moisture = 1
  let state = advance(start)
  expect(state.bug?.perch).toBeGreaterThan(0)
  expect(state.world.filter(t => t.plant === 'seed')).toHaveLength(2)
  expect(start.world[111].plant).toBeNull()
  for (let i = 0; i < bloomSteps; i++) state = advance(state)
  expect(state.world[111].plant).toBe('flower')
  expect(state.world[113].plant).toBe('flower')
  for (let i = 0; i < 30; i++) state = advance(state)
  expect(state.bug?.last).not.toBe(112)
  expect(state.world.some(t => t.plant === 'seed')).toBe(false)
})

it('uses dry sand but skips stone, standing water and occupied ground', () => {
  const start = garden()
  start.world[111].stone = 1
  start.world[113].water = 1 / 16
  start.world[97].plant = 'seed'
  const { world } = advance(start)
  expect(world[127].plant).toBe('seed')
  expect(world[111].plant).toBeNull()
  expect(world[113].plant).toBeNull()
})

it('flies away after a tap or removal of the bloom', () => {
  const landed = advance(garden())
  const tapped = advance({ ...landed, bug: flutter(landed.bug!) })
  expect(tapped.bug?.perch).toBe(0)
  expect(tapped.bug!.altitude).toBeGreaterThan(landed.bug!.altitude)
  const cleared = advance({ ...landed, world: paint(landed.world, 112, 'erase') })
  expect(cleared.bug?.perch).toBe(0)
})
