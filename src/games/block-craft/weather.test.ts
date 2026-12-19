import { describe, expect, it } from 'vitest'
import { nextWeather, RAIN_BARRELS, rainShower, snowfall, SPRINKLE_REACH, sprinkle, WEATHER_CHANGES_PER_TICK, weatherTick, WEATHERS } from './weather'
import { DEFAULT_WORLD, World, type Block } from './world'

const ground = (size = DEFAULT_WORLD.size): Block[] => {
  const blocks: Block[] = []
  for (let x = 0; x < size; x++) for (let z = 0; z < size; z++) blocks.push({ x, y: 0, z, material: 'stone' })
  return blocks
}
const world = (blocks: Block[]) => new World(DEFAULT_WORLD, [...ground(), ...blocks])

describe('weather', () => {
  it('cycles clear, rain and snow', () => {
    expect(WEATHERS.map(nextWeather)).toEqual(['rain', 'snow', 'clear'])
  })

  it('grows crops under the open sky by one stage, but not under a roof or once ripe', () => {
    const w = world([
      { x: 0, y: 1, z: 0, material: 'farmland' }, { x: 0, y: 2, z: 0, material: 'seed' },
      { x: 1, y: 1, z: 0, material: 'farmland' }, { x: 1, y: 2, z: 0, material: 'seed' }, { x: 1, y: 4, z: 0, material: 'plank' },
      { x: 2, y: 1, z: 0, material: 'farmland' }, { x: 2, y: 2, z: 0, material: 'wheat' },
    ])
    const changes = rainShower(w, () => 0)
    expect(changes).toHaveLength(1)
    expect(w.materialAt({ x: 0, y: 2, z: 0 })).toBe('sprout')
    expect(w.materialAt({ x: 1, y: 2, z: 0 })).toBe('seed')
    expect(w.materialAt({ x: 2, y: 2, z: 0 })).toBe('wheat')
    rainShower(w, () => 0)
    expect(w.materialAt({ x: 0, y: 2, z: 0 })).toBe('wheat')
    expect(rainShower(w, () => 0)).toEqual([])
  })

  it('freezes open water a few blocks at a time and leaves covered water alone', () => {
    const pond: Block[] = []
    for (let x = 0; x < 4; x++) for (let z = 0; z < 3; z++) pond.push({ x, y: 1, z, material: 'water' })
    const w = world([...pond, { x: 0, y: 1, z: 3, material: 'water' }, { x: 0, y: 3, z: 3, material: 'glass' }])
    const changes = snowfall(w, Math.random)
    const frozen = changes.filter(c => w.materialAt(c) === 'ice')
    expect(frozen).toHaveLength(WEATHER_CHANGES_PER_TICK)
    expect(changes.filter(c => w.materialAt(c) === 'snow_layer')).toHaveLength(WEATHER_CHANGES_PER_TICK)
    for (let i = 0; i < 5; i++) snowfall(w, Math.random)
    expect(pond.every(p => w.materialAt(p) === 'ice')).toBe(true)
    expect(w.materialAt({ x: 0, y: 1, z: 3 })).toBe('water')
  })

  it('does nothing on a clear day', () => {
    const w = world([{ x: 0, y: 1, z: 0, material: 'water' }, { x: 1, y: 1, z: 0, material: 'seed' }])
    expect(weatherTick(w, 'clear')).toEqual([])
    expect(weatherTick(w, 'snow', () => 0).filter(c => w.materialAt(c) === 'ice')).toHaveLength(1)
    expect(weatherTick(w, 'rain', () => 0)).toHaveLength(1)
  })

  it('fills open rain barrels one step per shower until full, but not barrels under a roof', () => {
    const w = world([{ x: 3, y: 1, z: 3, material: 'rain_barrel' }, { x: 5, y: 1, z: 5, material: 'rain_barrel' }, { x: 5, y: 3, z: 5, material: 'plank' }])
    for (const level of RAIN_BARRELS.slice(1)) {
      rainShower(w, () => 0)
      expect(w.materialAt({ x: 3, y: 1, z: 3 })).toBe(level)
    }
    expect(rainShower(w, () => 0)).toEqual([])
    expect(w.materialAt({ x: 5, y: 1, z: 5 })).toBe('rain_barrel')
  })

  it('waters nearby crops from a full barrel and empties it, and keeps the water when nothing can grow', () => {
    const barrel = { x: 6, y: 1, z: 6 }
    const near = { x: 6 + SPRINKLE_REACH, y: 1, z: 6 - SPRINKLE_REACH }
    const far = { x: 6 + SPRINKLE_REACH + 1, y: 1, z: 6 }
    const w = world([{ ...barrel, material: 'rain_barrel_full' }, { ...near, material: 'seed' }, { ...far, material: 'seed' }, { x: 7, y: 2, z: 6, material: 'carrot_start' }])
    expect(sprinkle(world([{ ...barrel, material: 'rain_barrel_two' }, { ...near, material: 'seed' }]), barrel)).toEqual([])
    expect(sprinkle(w, barrel)).toHaveLength(3)
    expect(w.materialAt(barrel)).toBe('rain_barrel')
    expect(w.materialAt(near)).toBe('sprout')
    expect(w.materialAt(far)).toBe('seed')
    expect(w.materialAt({ x: 7, y: 2, z: 6 })).not.toBe('carrot_start')
    const dry = world([{ ...barrel, material: 'rain_barrel_full' }, { ...near, material: 'wheat' }])
    expect(sprinkle(dry, barrel)).toEqual([])
    expect(dry.materialAt(barrel)).toBe('rain_barrel_full')
  })

  it('lays thin snow on open solid ground, but not on water, plants, glass or under a roof', () => {
    const w = world([
      { x: 0, y: 1, z: 0, material: 'grass' }, { x: 1, y: 1, z: 0, material: 'seed' }, { x: 2, y: 1, z: 0, material: 'glass' },
      { x: 3, y: 1, z: 0, material: 'lava' }, { x: 4, y: 1, z: 0, material: 'grass' }, { x: 4, y: 4, z: 0, material: 'plank' },
    ])
    for (let i = 0; i < 200; i++) snowfall(w, Math.random)
    expect(w.materialAt({ x: 0, y: 2, z: 0 })).toBe('snow_layer')
    expect(w.materialAt({ x: 4, y: 5, z: 0 })).toBe('snow_layer')
    expect(w.materialAt({ x: 4, y: 2, z: 0 })).toBeUndefined()
    for (const x of [1, 2, 3]) expect(w.materialAt({ x, y: 2, z: 0 })).toBeUndefined()
    // つもった ゆきの うえには もう つもらない
    expect(snowfall(w, Math.random)).toEqual([])
  })
})
