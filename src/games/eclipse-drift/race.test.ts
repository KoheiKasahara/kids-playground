import { expect, it } from 'vitest'
import { course, cross, spin, start, wrap } from './race'

it('turns one lane per 45 degrees circled, across the -180/180 seam', () => {
  expect(spin(0, 90, 120)).toEqual({ steps: 0, turned: 30 })
  expect(spin(30, 120, 140)).toEqual({ steps: 1, turned: 5 })
  expect(spin(0, 170, -100)).toEqual({ steps: 2, turned: 0 })
  expect(spin(0, 0, -100)).toEqual({ steps: -2, turned: -10 })
})

it('wraps both ways and distinguishes bypass and impact', () => {
  expect(wrap(-1)).toBe(7)
  expect(wrap(8)).toBe(0)
  expect(cross({ ...start, chain: 4 }, 4)).toMatchObject({ life: 3, score: 100, chain: 0 })
  expect(cross(start, 7)).toMatchObject({ life: 2, score: 0 })
})

it('can complete a perfect run with capped multiplier', () => {
  const result = course().reduce((r, lane) => cross({ ...r, lane }, lane), start)
  expect(result).toMatchObject({ gate: 36, life: 3, chain: 8, score: 29600 })
})
