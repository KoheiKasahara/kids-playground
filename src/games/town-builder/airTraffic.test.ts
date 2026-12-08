import { expect, it } from 'vitest'
import { flightsOf } from './airTraffic'
import { applyTool, COLS, createEmptyTown } from './town'

it('keeps flights anchored to their own runway or pad even along the map edge', () => {
  const row = 23
  let town = applyTool(createEmptyTown(), row * COLS, 'airport')
  town = applyTool(town, row * COLS + 2, 'airport')
  town = applyTool(town, row * COLS + COLS - 1, 'heliport')
  const flights = flightsOf(town)
  expect(flights.map(({ x, kind }) => [x, kind])).toEqual([[1, 'plane'], [3, 'plane'], [COLS - 0.5, 'helicopter']])
  for (const { x, radiusX, z, radiusZ, start, kind } of flights) {
    expect(x - radiusX).toBeGreaterThanOrEqual(0)
    expect(x + radiusX).toBeLessThanOrEqual(COLS)
    expect(z - radiusZ * Math.cos(start * Math.PI / 180)).toBeCloseTo(row + (kind === 'plane' ? 0.44 : 0.5))
  }
})
