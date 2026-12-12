import { describe, expect, it } from 'vitest'
import { nextWeather, rainShower, snowfall, WEATHER_CHANGES_PER_TICK, weatherTick, WEATHERS } from './weather'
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
    expect(changes).toHaveLength(WEATHER_CHANGES_PER_TICK)
    expect(changes.every(c => w.materialAt(c) === 'ice')).toBe(true)
    for (let i = 0; i < 5; i++) snowfall(w, Math.random)
    expect(pond.every(p => w.materialAt(p) === 'ice')).toBe(true)
    expect(w.materialAt({ x: 0, y: 1, z: 3 })).toBe('water')
  })

  it('does nothing on a clear day', () => {
    const w = world([{ x: 0, y: 1, z: 0, material: 'water' }, { x: 1, y: 1, z: 0, material: 'seed' }])
    expect(weatherTick(w, 'clear')).toEqual([])
    expect(weatherTick(w, 'snow', () => 0)).toHaveLength(1)
    expect(weatherTick(w, 'rain', () => 0)).toHaveLength(1)
  })
})
