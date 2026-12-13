import { describe, expect, test } from 'vitest'
import { LEVELS, MUZZLE, SHOOTER, starsFor, TABLE_RIGHT, TABLE_Y, TARGET_SIZE, targetCount } from './levels'

describe('bidama-shooter levels', () => {
  test('every stage has targets, enough marbles and a unique name', () => {
    expect(new Set(LEVELS.map(l => l.name)).size).toBe(LEVELS.length)
    for (const level of LEVELS) {
      expect(targetCount(level), level.name).toBeGreaterThan(0)
      expect(level.par, level.name).toBeGreaterThanOrEqual(1)
      expect(level.marbles, level.name).toBeGreaterThan(level.par)
      expect(level.hint.length, level.name).toBeGreaterThan(0)
    }
  })

  test('everything sits on the table, in front of the shooter', () => {
    for (const level of LEVELS) {
      for (const piece of level.pieces) {
        const half = piece.type === 'target' ? TARGET_SIZE[piece.kind].w / 2 : piece.w / 2
        expect(piece.x - half, level.name).toBeGreaterThan(SHOOTER.x + SHOOTER.r + 40)
        expect(piece.x + half, level.name).toBeLessThanOrEqual(TABLE_RIGHT)
        expect(piece.y, level.name).toBeLessThanOrEqual(TABLE_Y)
        expect(piece.y, level.name).toBeLessThan(MUZZLE.y + 100)
      }
    }
  })

  test('fewer marbles earn more stars', () => {
    const level = LEVELS[1]
    expect(starsFor(level, level.par)).toBe(3)
    expect(starsFor(level, level.par + 1)).toBe(2)
    expect(starsFor(level, level.marbles)).toBe(1)
  })
})
