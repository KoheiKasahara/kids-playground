import { expect, it } from 'vitest'
import { course, cross, start, wrap } from './race'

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
