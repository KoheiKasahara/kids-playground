import { TRACK_DIRECTIONS } from './rails'
import { materialCode } from './world'

type Point = { x: number; z: number }
type Piece = { x: number; y: number; z: number; width: number; height: number; depth: number; angle: number; code: number }
const steel = materialCode('iron_block'), timber = materialCode('plank')
const midpoint = (a: number, b: number) => (a + b) / 2

/** 線路のつながり方は16通り。枕木と二本のレールの位置は描画前に一度だけ作る。 */
function makeTrack(mask: number): Piece[] {
  const sides = TRACK_DIRECTIONS.filter((_, i) => mask & (1 << i))
  const pieces: Piece[] = []
  const section = (a: Point, b: Point, startNormal?: Point, endNormal?: Point) => {
    const dx = b.x - a.x, dz = b.z - a.z
    const length = Math.hypot(dx, dz)
    const angle = Math.atan2(dx, dz)
    const x = midpoint(a.x, b.x), z = midpoint(a.z, b.z)
    for (const offset of [-0.21, 0.21]) {
      const normal = { x: dz / length, z: -dx / length }
      const start = startNormal ?? normal, end = endNormal ?? normal
      const ax = a.x + start.x * offset, az = a.z + start.z * offset
      const bx = b.x + end.x * offset, bz = b.z + end.z * offset
      pieces.push({ x: midpoint(ax, bx), y: 0.463, z: midpoint(az, bz), angle: Math.atan2(bx - ax, bz - az), code: steel,
        width: 0.055, height: 0.046, depth: Math.hypot(bx - ax, bz - az) + 0.012 })
    }
    pieces.push({ x, y: 0.424, z, angle, code: timber, width: 0.7, height: 0.035, depth: 0.105 })
  }
  const arm = (dir: Point) => section({ x: 0, z: 0 }, { x: dir.x * 0.5, z: dir.z * 0.5 })
  const [a, b] = sides
  if (sides.length === 2 && a.x * b.x + a.z * b.z === 0) {
    const point = (t: number) => ({ x: 0.5 * (a.x * (1 - t) ** 2 + b.x * t ** 2), z: 0.5 * (a.z * (1 - t) ** 2 + b.z * t ** 2) })
    const normal = (t: number) => {
      const dx = b.x * t - a.x * (1 - t), dz = b.z * t - a.z * (1 - t)
      const length = Math.hypot(dx, dz)
      return { x: dz / length, z: -dx / length }
    }
    for (let i = 0; i < 4; i++) section(point(i / 4), point((i + 1) / 4), normal(i / 4), normal((i + 1) / 4))
  } else {
    const dirs = sides.length > 1 ? sides : [a ?? TRACK_DIRECTIONS[0], a ? { x: -a.x, z: -a.z } : TRACK_DIRECTIONS[2]]
    for (const dir of dirs) arm(dir)
  }
  return pieces
}
const trackPieces = Array.from({ length: 16 }, (_, mask) => makeTrack(mask))

const golden = trackPieces.map(parts => parts.map(part => part.code === steel ? { ...part, code: materialCode('gold') } : part))
const pad = { x: 0, y: 0.448, z: 0, width: 0.3, height: 0.028, depth: 0.3, angle: 0 }
const sensor = trackPieces.map(parts => [...parts, { ...pad, code: steel }])
const activeSensor = trackPieces.map(parts => [...parts, { ...pad, code: materialCode('redstone_wire_on') }])
const loading = trackPieces.map(parts => [...parts, { ...pad, code: materialCode('hay') }])
const variants = new Map([
  [materialCode('loading_rail'), loading],
  [materialCode('detector_rail'), sensor], [materialCode('detector_rail_on'), activeSensor],
  [materialCode('detector_station_rail'), sensor], [materialCode('detector_station_rail_on'), activeSensor],
  [materialCode('powered_rail'), golden], [materialCode('powered_rail_on'), golden],
])
export const piecesForTrack = (code: number, mask: number) => (variants.get(code) ?? trackPieces)[mask]
