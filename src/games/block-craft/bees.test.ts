import { expect, it } from 'vitest'
import { beePose, deliverNectar, flightIsOpen, foragingFlight, harvestHive, hiveLevel } from './bees'
import { DEFAULT_WORLD, materialCode, undoChanges, World, type Block, type Material } from './world'

const at = { x: 7, y: 3, z: 8 }, flower = { ...at, x: 9 }, crop = { ...at, x: 8 }
const block = (p: typeof at, material: Material): Block => ({ ...p, material })
const garden = () => new World(DEFAULT_WORLD, [block(at, 'beehive'), block(flower, 'poppy'), block(crop, 'seed')])

it('pollinates the crop on the trip home and preserves nectar until a harvest has space', () => {
  const world = garden()
  for (let lap = 0; lap < 3; lap++) {
    const trip = foragingFlight(world, at, 10)!
    expect(trip.path).toEqual([at, crop, flower])
    expect(beePose(trip, 10)).toMatchObject({ x: at.x, returning: false })
    expect(beePose(trip, 10 + trip.duration / 2).x).toBe(flower.x)
    expect(beePose(trip, 10 + trip.duration)).toMatchObject({ x: at.x, returning: true })
    const changes = deliverNectar(world, trip)
    expect(hiveLevel(world.materialAt(at))).toBe(lap + 1)
    expect(world.materialAt(crop)).toBe(lap === 0 ? 'sprout' : 'wheat')
    expect(deliverNectar(world, trip)).toEqual([])
    if (lap === 0) {
      undoChanges(world, changes)
      expect(world.materialAt(crop)).toBe('seed')
      deliverNectar(world, trip)
    }
  }
  expect(foragingFlight(world, at, 0)).toBeNull()
  const restored = new World(DEFAULT_WORLD, world.blocks()), top = { ...at, y: 4 }
  const cover = restored.change(write => write(top, materialCode('glass')))
  expect(harvestHive(restored, at, 'honey')).toEqual([])
  expect(restored.materialAt(at)).toBe('beehive_full')
  undoChanges(restored, cover)
  for (const product of ['honey', 'honeycomb'] as const) {
    const harvest = harvestHive(restored, at, product)
    expect(restored.materialAt(top)).toBe(product)
    expect(restored.materialAt(at)).toBe('beehive')
    undoChanges(restored, harvest)
  }
})

it('detours around water and walls, and abandons a trip if the path or flower disappears', () => {
  const world = garden(), direct = foragingFlight(world, at, 0)!
  world.change(write => write(crop, materialCode('water')))
  expect(flightIsOpen(world, direct)).toBe(false)
  const detour = foragingFlight(world, at, 0)!
  expect(detour.path).not.toContainEqual(crop)
  expect(detour.path.length).toBeGreaterThan(direct.path.length)
  world.change(write => write(flower, 0))
  expect(deliverNectar(world, detour)).toEqual([])
  expect(foragingFlight(world, at, 0)).toBeNull()
  world.change(write => {
    write(flower, materialCode('cornflower'))
    for (const [dx, dy, dz] of [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]]) {
      write({ x: at.x + dx, y: at.y + dy, z: at.z + dz }, materialCode('glass'))
    }
  })
  expect(foragingFlight(world, at, 0)).toBeNull()
})

it('lights one wire and lamp per nectar level, preserving a stronger source when signals merge', () => {
  const sensor = { ...at, z: 7 }, lever = { ...at, x: 3, z: 6 }
  const wires = [1, 2, 3, 4].map(d => ({ ...sensor, x: at.x - d }))
  const lamps = wires.slice(0, 3).map(wire => ({ ...wire, z: wire.z - 1 }))
  const world = new World(DEFAULT_WORLD, [...garden().blocks(), block(sensor, 'hive_sensor'),
    ...wires.map(p => block(p, 'redstone_wire')), ...lamps.map(p => block(p, 'redstone_lamp')), block(lever, 'lever')])
  for (let level = 1; level <= 3; level++) {
    deliverNectar(world, foragingFlight(world, at, 0)!)
    expect(world.materialAt(sensor)).toBe('hive_sensor_on')
    expect(wires.map(p => world.materialAt(p))).toEqual(wires.map((_, i) => i < level ? 'redstone_wire_on' : 'redstone_wire'))
    expect(lamps.map(p => world.materialAt(p))).toEqual(lamps.map((_, i) => i < level ? 'redstone_lamp_on' : 'redstone_lamp'))
  }
  const full = new World(DEFAULT_WORLD, world.blocks())
  expect(full.materialAt(lamps[2])).toBe('redstone_lamp_on')
  harvestHive(world, at, 'honey')
  expect(world.materialAt(sensor)).toBe('hive_sensor')
  expect(lamps.every(p => world.materialAt(p) === 'redstone_lamp')).toBe(true)
  world.change(write => write(lever, materialCode('lever_on')))
  deliverNectar(world, foragingFlight(world, at, 0)!)
  expect(wires.every(p => world.materialAt(p) === 'redstone_wire_on')).toBe(true)
  world.change(write => write(lever, materialCode('lever')))
  expect(world.materialAt(wires[0])).toBe('redstone_wire_on')
  expect(world.materialAt(wires[1])).toBe('redstone_wire')
})

it('visits flowers in pots and stops the trip if the pot is emptied', () => {
  const world = new World(DEFAULT_WORLD, [block(at, 'beehive'), block(flower, 'potted_cornflower')])
  const trip = foragingFlight(world, at, 0)!
  expect(trip.path.at(-1)).toEqual(flower)
  const removed = world.change(write => write(flower, materialCode('flower_pot')))
  expect(flightIsOpen(world, trip)).toBe(false)
  expect(foragingFlight(world, at, 0)).toBeNull()
  expect(deliverNectar(world, trip)).toEqual([])
  undoChanges(world, removed)
  expect(deliverNectar(world, trip)).not.toHaveLength(0)
})

it('carries pollen through a vegetable row and leaves ripe roots for the player to harvest', () => {
  for (const type of ['carrot', 'potato', 'beetroot'] as const) {
    const world = new World(DEFAULT_WORLD, [block(at, 'beehive'), block(flower, 'poppy'), block(crop, `${type}_start`)])
    for (const expected of ['leaf', 'ripe', 'ripe']) {
      const trip = foragingFlight(world, at, 0)!
      expect(trip.path).toEqual([at, crop, flower])
      deliverNectar(world, trip)
      expect(world.materialAt(crop)).toBe(`${type}_${expected}`)
    }
  }
})
