import { spanOf } from './parts'
import { COLS, ROWS, colOf, rowOf, scaleOf, type Town } from './town'
import type { AirKind } from './vehicles'

export type Flight = {
  kind: AirKind
  index: number
  x: number
  z: number
  radiusX: number
  radiusZ: number
  start: number
  seconds: number
  altitude: number
}

export function flightsOf(town: Town): Flight[] {
  const flights: Flight[] = []
  const counts = { plane: 0, helicopter: 0 }
  town.forEach((tile, index) => {
    const { part, anchor } = tile
    if ((part !== 'airport' && part !== 'heliport') || (anchor !== undefined && anchor !== index)) return
    const kind = part === 'airport' ? 'plane' : 'helicopter'
    if (counts[kind] >= 4) return
    counts[kind] += 1
    const [width, depth] = spanOf(part, scaleOf(tile))
    const radius = kind === 'plane' ? 5.5 : 2.8
    // The flight starts over the runway or pad. Near an edge, the circle goes inward.
    const padX = colOf(index) + width / 2
    const padZ = rowOf(index) + depth * (kind === 'plane' ? 0.22 : 0.5)
    const turn = padZ < ROWS / 2 ? 1 : -1
    flights.push({
      kind, index, start: turn === 1 ? 0 : 180,
      radiusX: Math.min(radius, padX, COLS - padX),
      radiusZ: radius,
      x: padX,
      z: padZ + turn * radius,
      seconds: kind === 'plane' ? 19 : 15,
      altitude: kind === 'plane' ? 7.5 : 4.2,
    })
  })
  return flights
}
