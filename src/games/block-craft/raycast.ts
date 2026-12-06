import { LADDER_WALLS, definitionAt, type MaterialDef, type Position, type World } from './world'

export const BLOCK_WIDTH = 0.97
export const LADDER_WIDTH = 0.74
export const LADDER_DEPTH = 0.12
export const LADDER_OFFSET = (1 - LADDER_DEPTH) / 2
export const PLANT_WIDTH_SCALE = 0.45
/** ばってんに えがく くさばなは、さわりやすいよう ひろめに する。 */
export const CROSS_WIDTH_SCALE = 0.8
export const plantCenterY = (y: number, height: number) => y - BLOCK_WIDTH / 2 * (1 - height)
/** えがく はこの よこはばと たかさ（ブロック 1つぶんが 1）。ひくい ものは じめんに つける。 */
export function blockShape(def: MaterialDef) {
  return { width: def.width ?? (def.cross ? CROSS_WIDTH_SCALE : def.plant ? PLANT_WIDTH_SCALE : 1), height: def.height ?? (def.plant ? 0.6 : 1) }
}
const HALF = Math.fround(BLOCK_WIDTH / 2)
const AXES = ['x', 'y', 'z'] as const
type Axis = typeof AXES[number]
export type BlockHit = { position: Position; normal: Position; distance: number }

/** Grid DDA followed by a front-face test against the same scaled box as the renderer. */
export function hitBlock(world: World, origin: Position, direction: Position, far = Infinity): BlockHit | null {
  let enter = 0, exit = far
  for (const axis of AXES) {
    const max = (axis === 'y' ? world.height : world.size) - 0.5
    const from = origin[axis], delta = direction[axis]
    if (!delta) {
      if (from < -0.5 || from > max) return null
    } else {
      const a = (-0.5 - from) / delta, b = (max - from) / delta
      enter = Math.max(enter, Math.min(a, b))
      exit = Math.min(exit, Math.max(a, b))
    }
  }
  if (enter > exit) return null

  const cell = { x: 0, y: 0, z: 0 }
  const step = { x: 0, y: 0, z: 0 }
  const next = { x: Infinity, y: Infinity, z: Infinity }
  const interval = { ...next }
  for (const axis of AXES) {
    const delta = direction[axis]
    const coordinate = origin[axis] + enter * delta + 0.5
    const limit = (axis === 'y' ? world.height : world.size) - 1
    cell[axis] = Math.max(0, Math.min(limit, delta < 0 ? Math.ceil(coordinate) - 1 : Math.floor(coordinate)))
    if (!delta) continue
    step[axis] = Math.sign(delta)
    next[axis] = (cell[axis] + step[axis] / 2 - origin[axis]) / delta
    interval[axis] = 1 / Math.abs(delta)
  }
  while (true) {
    const code = world.codeAt(cell.x, cell.y, cell.z)
    if (code) {
      const def = definitionAt(code)
      const wall = def.ladder === undefined ? undefined : LADDER_WALLS[def.ladder]
      const { width, height } = blockShape(def)
      // Instanced matrices store scale and translation in Float32.
      const horizontal = HALF * Math.fround(width)
      const vertical = HALF * Math.fround(height)
      const centerY = Math.fround(plantCenterY(cell.y, height))
      let near = -Infinity, end = exit
      let face: Axis = 'x'
      for (const axis of AXES) {
        const offset = wall && axis !== 'y' ? wall[axis] * LADDER_OFFSET : 0
        const half = axis === 'y' ? vertical : wall ? (offset ? LADDER_DEPTH : LADDER_WIDTH) / 2 : horizontal
        const relative = origin[axis] - (axis === 'y' ? centerY : cell[axis] + offset)
        const delta = direction[axis]
        if (!delta) {
          if (Math.abs(relative) > half) { end = -Infinity; break }
          continue
        }
        const a = (-half - relative) / delta, b = (half - relative) / delta
        const start = Math.min(a, b)
        if (start > near) { near = start; face = axis }
        end = Math.min(end, Math.max(a, b))
      }
      if (near >= 0 && near <= end) {
        const normal = { x: 0, y: 0, z: 0 }
        normal[face] = -step[face]
        return { position: cell, normal, distance: near }
      }
    }
    const boundary = Math.min(next.x, next.y, next.z)
    if (boundary > exit || boundary === Infinity) return null
    for (const axis of AXES) {
      if (next[axis] !== boundary) continue
      cell[axis] += step[axis]
      next[axis] += interval[axis]
    }
  }
}
