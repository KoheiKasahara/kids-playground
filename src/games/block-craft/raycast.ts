import { doorPanel, type DoorPanel } from './doors'
import { isRedstonePart } from './redstone'
import { LADDER_WALLS, definitionAt, materialCode, MATERIAL_DEFS, MATERIALS, type MaterialDef, type Position, type World } from './world'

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
  const width = def.width ?? (def.cross ? CROSS_WIDTH_SCALE : def.plant ? PLANT_WIDTH_SCALE : 1)
  return { width, depth: def.depth ?? width, offsetX: def.offsetX ?? 0, offsetZ: def.offsetZ ?? 0, height: def.height ?? (def.plant ? 0.6 : 1) }
}
const wire = materialCode('redstone_wire'), litWire = materialCode('redstone_wire_on')
const circuitPart = [false, ...MATERIALS.map(m => isRedstonePart(m.id))]
const isWireCode = (code: number) => code === wire || code === litWire
const WIRE_WIDTH = 0.22
const WIRE_HEIGHT = 0.06
const WIRE_SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const

/** 粉の中心から接続先のある方向へだけ線を引く。上の段につながるときは縦線を立てる。 */
function wirePieces(grid: World, x: number, y: number, z: number,
  draw: DrawBox) {
  const base = plantCenterY(y, WIRE_HEIGHT)
  draw(x, base, z, WIRE_WIDTH, WIRE_HEIGHT * BLOCK_WIDTH, WIRE_WIDTH)
  for (const [dx, dz] of WIRE_SIDES) {
    const neighbor = grid.codeAt(x + dx, y, z + dz)
    if (!circuitPart[neighbor]) continue
    const length = (1 - WIRE_WIDTH) / 2
    const middle = (1 + WIRE_WIDTH) / 4
    draw(x + dx * middle, base, z + dz * middle, dx ? length : WIRE_WIDTH, WIRE_HEIGHT * BLOCK_WIDTH, dz ? length : WIRE_WIDTH)
  }
  if (circuitPart[grid.codeAt(x, y + 1, z)]) {
    const bottom = base + WIRE_HEIGHT * BLOCK_WIDTH / 2
    const top = y + 1 - BLOCK_WIDTH / 2
    draw(x, (bottom + top) / 2, z, WIRE_WIDTH, top - bottom, WIRE_WIDTH)
  }
}

type DrawBox = (x: number, y: number, z: number, width: number, height: number, depth: number) => void
const joinsPane = [false, ...MATERIAL_DEFS.map(def => def.glass === 'pane' || (
  !def.plant && !def.passable && !def.rail && !def.cutout && !def.cross && def.stairs === undefined
  && def.width === undefined && def.depth === undefined && def.height === undefined && def.id !== 'water' && def.id !== 'lava'
))]
const PANE_WIDTH = 0.14

/** ガラス板は隣の壁や板までのびる。直線は一枚で描き、角では重ならないように接ぐ。 */
function panePieces(grid: World, x: number, y: number, z: number, draw: DrawBox) {
  const half = PANE_WIDTH / 2
  const left = joinsPane[grid.codeAt(x - 1, y, z)], right = joinsPane[grid.codeAt(x + 1, y, z)]
  const back = joinsPane[grid.codeAt(x, y, z - 1)], front = joinsPane[grid.codeAt(x, y, z + 1)]
  const zMin = back ? -0.5 : -half, zMax = front ? 0.5 : half
  if (!left && !right) {
    draw(x, y, z + (zMin + zMax) / 2, PANE_WIDTH, BLOCK_WIDTH, zMax - zMin)
    return
  }
  const xMin = left ? -0.5 : -half, xMax = right ? 0.5 : half
  draw(x + (xMin + xMax) / 2, y, z, xMax - xMin, BLOCK_WIDTH, PANE_WIDTH)
  if (back) draw(x, y, z + (zMin - half) / 2, PANE_WIDTH, BLOCK_WIDTH, -half - zMin)
  if (front) draw(x, y, z + (zMax + half) / 2, PANE_WIDTH, BLOCK_WIDTH, zMax - half)
}

const railNeighbor = [false, ...MATERIAL_DEFS.map(def => !!def.rail)]
const gateDown = materialCode('crossing_gate_down')
const GATE_POST = 0.14
/**
 * 踏切は柱と遮断かんで描く。となりのレールに沿って、かんを横にたおす（レールが見つからなければ東西むき）。
 * あいている ときは、かんを柱の となりに 立てる。
 */
export function crossingPieces(grid: World, x: number, y: number, z: number, draw: DrawBox) {
  const alongZ = railNeighbor[grid.codeAt(x - 1, y, z)] || railNeighbor[grid.codeAt(x + 1, y, z)]
  const box = (along: number, cy: number, across: number, length: number, height: number, thickness: number) =>
    alongZ ? draw(x + across, cy, z + along, thickness, height, length) : draw(x + along, cy, z + across, length, height, thickness)
  const bottom = y - BLOCK_WIDTH / 2, post = -0.5 + GATE_POST / 2 + 0.03
  box(post, bottom + 0.04, 0, 0.3, 0.08, 0.3)
  box(post, bottom + 0.42, 0, GATE_POST, 0.76, GATE_POST)
  box(post, bottom + 0.86, 0, 0.24, 0.16, 0.24)
  if (grid.codeAt(x, y, z) === gateDown) box(0.07, bottom + 0.6, 0, 0.86, 0.09, 0.09)
  else box(post + 0.13, bottom + 0.48, 0, 0.09, 0.86, 0.09)
}

const LEAF_WIDTH = 0.15
const LEAF_OFFSET = 0.42
/** ひらいた 鉄・銅のドア。はばの ある ドアは りょうはしへ ひらき、まんなかを あける。 */
export function doorLeaves({ x, y, z, width, height, axis }: DoorPanel, draw: DrawBox) {
  const middle = y + (height - 1) / 2, tall = height - 1 + BLOCK_WIDTH, thin = LEAF_WIDTH * BLOCK_WIDTH
  const leaf = (along: number) => axis === 'x'
    ? draw(x + along, middle, z, thin, tall, BLOCK_WIDTH)
    : draw(x, middle, z + along, BLOCK_WIDTH, tall, thin)
  leaf(-LEAF_OFFSET)
  if (width > 1) leaf(width - 1 + LEAF_OFFSET)
}
/** タッチ判定では、その マスに ある とびらだけを しらべる。 */
function leafPieces(grid: World, x: number, y: number, z: number, draw: DrawBox) {
  const panel = doorPanel(grid, { x, y, z })
  if (!panel) return
  const at = panel.axis === 'x' ? x : z
  doorLeaves({ ...panel, y, height: 1 }, (cx, cy, cz, width, height, depth) => {
    if (Math.round(panel.axis === 'x' ? cx : cz) === at) draw(cx, cy, cz, width, height, depth)
  })
}

/** 描画とタッチ判定で同じ接続形状を使う。 */
export const connectedBoxes = [undefined, ...MATERIAL_DEFS.map((def, i) =>
  def.glass === 'pane' ? panePieces : isWireCode(i + 1) ? wirePieces : def.id.startsWith('crossing_gate') ? crossingPieces
    : /^(iron|copper)_door_open/.test(def.id) ? leafPieces : undefined)]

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
  let closest: BlockHit | null = null
  const intersectBox = (cx: number, cy: number, cz: number, width: number, height: number, depth: number) => {
    let near = -Infinity, end = exit
    let face: Axis = 'x'
    for (const axis of AXES) {
      const half = (axis === 'y' ? height : axis === 'z' ? depth : width) / 2
      const center = axis === 'y' ? cy : axis === 'z' ? cz : cx
      const relative = origin[axis] - center
      const delta = direction[axis]
      if (!delta) {
        if (Math.abs(relative) > half) return
        continue
      }
      const a = (-half - relative) / delta, b = (half - relative) / delta
      const start = Math.min(a, b)
      if (start > near) { near = start; face = axis }
      end = Math.min(end, Math.max(a, b))
    }
    if (near >= 0 && near <= end && (!closest || near < closest.distance)) {
      const normal = { x: 0, y: 0, z: 0 }
      normal[face] = -step[face]
      closest = { position: cell, normal, distance: near }
    }
  }
  while (true) {
    const code = world.codeAt(cell.x, cell.y, cell.z)
    const pieces = connectedBoxes[code]
    if (pieces) {
      pieces(world, cell.x, cell.y, cell.z, intersectBox)
    } else if (code) {
      const def = definitionAt(code)
      const wall = def.ladder === undefined ? undefined : LADDER_WALLS[def.ladder]
      if (wall) {
        intersectBox(cell.x + wall.x * LADDER_OFFSET, cell.y, cell.z + wall.z * LADDER_OFFSET,
          wall.x ? LADDER_DEPTH : LADDER_WIDTH, 2 * HALF, wall.z ? LADDER_DEPTH : LADDER_WIDTH)
      } else {
        if (def.pot && def.pot !== 'empty') intersectBox(cell.x, cell.y + 0.12, cell.z, 0.5, 0.5, 0.5)
        const { width, depth, height, offsetX, offsetZ } = blockShape(def)
        // Instanced matrices store scale and translation in Float32.
        intersectBox(Math.fround(cell.x + offsetX), Math.fround(plantCenterY(cell.y, height)), Math.fround(cell.z + offsetZ),
          2 * HALF * Math.fround(width), 2 * HALF * Math.fround(height), 2 * HALF * Math.fround(depth))
      }
    }
    if (closest) return closest
    const boundary = Math.min(next.x, next.y, next.z)
    if (boundary > exit || boundary === Infinity) return null
    for (const axis of AXES) {
      if (next[axis] !== boundary) continue
      cell[axis] += step[axis]
      next[axis] += interval[axis]
    }
  }
}
