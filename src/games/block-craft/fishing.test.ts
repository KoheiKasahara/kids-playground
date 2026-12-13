import { expect, it } from 'vitest'
import { catchSpecies, openWater, readFishJournal, warmWater } from './fishing'
import { DEFAULT_WORLD, World } from './world'

it('finds open water and only catches tropical fish in warm seas or by coral', () => {
  const at = { x: 5, y: 2, z: 8 }, material = 'water' as const
  const pool = new World(DEFAULT_WORLD, [{ ...at, material }, { ...at, x: 6, material }, { ...at, x: 6, y: 3, material: 'glass' }])
  expect(openWater(pool, at)).toBe(true)
  expect(openWater(pool, { ...at, x: 6 })).toBe(false)
  expect(warmWater(pool, at, 'snow')).toBe(false)
  expect(warmWater(pool, at, 'island')).toBe(true)
  const reef = new World(DEFAULT_WORLD, [...pool.blocks(), { ...at, x: 7, material: 'coral' }])
  expect(warmWater(reef, at, 'adventure')).toBe(true)
  expect([0.1, 0.5, 0.9].map(roll => catchSpecies(true, roll))).toEqual(['tropical_fish', 'salmon', 'cod'])
  expect([0.1, 0.9].map(roll => catchSpecies(false, roll))).toEqual(['salmon', 'cod'])
})

it('keeps valid fish records from a save and ignores unknown species or broken counts', () => {
  expect(readFishJournal({ cod: 100000, salmon: -1, tropical_fish: 2.5, kelp: 50, cooked_salmon: 1 })).toEqual({ cod: 9999, cooked_salmon: 1 })
  expect(readFishJournal({ cod: '8' })).toBeUndefined()
  expect(readFishJournal(null)).toBeUndefined()
})
