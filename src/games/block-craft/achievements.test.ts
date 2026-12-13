import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ACHIEVEMENTS, ACHIEVEMENTS_KEY, metAchievements, readAchievements, writeAchievements, type Progress } from './achievements'

const store = new Map<string, string>()
const localStorage = {
  getItem: (key: string) => store.get(key) ?? null,
  setItem: (key: string, value: string) => { store.set(key, value) },
}
beforeEach(() => { store.clear(); vi.stubGlobal('localStorage', localStorage) })
afterEach(() => { vi.unstubAllGlobals() })

const start: Progress = { crafted: 0, treasuresFound: 0, treasureTotal: 5, wheat: 0, vegetables: 0, herd: [], fish: 0, sherds: 0, slept: false, riding: false }

describe('achievements', () => {
  it('has unique ids, and a label, emoji and hint for each', () => {
    expect(new Set(ACHIEVEMENTS.map(a => a.id)).size).toBe(ACHIEVEMENTS.length)
    expect(ACHIEVEMENTS.every(a => a.label && a.emoji && a.hint)).toBe(true)
  })

  it('meets nothing in a fresh world, even with its starting animals', () => {
    expect(metAchievements({ ...start, herd: [{ id: 0, kind: 'cat', x: 1, z: 1 }, { id: 1, kind: 'sheep', x: 2, z: 2, wool: 'white' }] })).toEqual([])
  })

  it('reads what the player did from the world', () => {
    expect(metAchievements({
      crafted: 1, treasuresFound: 5, treasureTotal: 5, wheat: 0, vegetables: 2, fish: 1, sherds: 1, slept: true, riding: true,
      herd: [{ id: 0, kind: 'cat', x: 1, z: 1, collar: 'red' }, { id: 1, kind: 'sheep', x: 2, z: 2, wool: 'white', love: true }, { id: 2, kind: 'dragon', x: 3, z: 3, baby: true }],
    })).toEqual(['craft', 'harvest', 'friend', 'treasure', 'all_treasure', 'sleep', 'fish', 'cat', 'ride', 'sherd', 'dragon'])
    expect(metAchievements({ ...start, wheat: 3, treasuresFound: 4 })).toEqual(['harvest', 'treasure'])
  })

  it('keeps known achievements in order and ignores broken saves', () => {
    writeAchievements(['warp', 'craft'])
    expect(readAchievements()).toEqual(['craft', 'warp'])
    localStorage.setItem(ACHIEVEMENTS_KEY, JSON.stringify(['craft', 'flying', 3]))
    expect(readAchievements()).toEqual(['craft'])
    localStorage.setItem(ACHIEVEMENTS_KEY, '{')
    expect(readAchievements()).toEqual([])
  })
})
