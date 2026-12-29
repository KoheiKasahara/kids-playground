import type { Material, Position, World } from './world'

type Door = { kind: 'door' | 'iron_door' | 'copper_door'; open: boolean }
type Axis = 'x' | 'z'

const DOORS = new Map<Material, Door>([
  ['door', { kind: 'door', open: false }],
  ['door_open', { kind: 'door', open: true }],
  ...(['iron_door', 'copper_door'] as const).flatMap(kind => [
    [kind, { kind, open: false }],
    [`${kind}_powered`, { kind, open: false }],
    [`${kind}_open`, { kind, open: true }],
    [`${kind}_open_powered`, { kind, open: true }],
  ] as [Material, Door][]),
])
/** 「おく」で タッチすると あけしめ できる もの（パレットの なまえ）。 */
export const HAND_DOORS: readonly Material[] = ['door', 'gate', 'iron_door', 'copper_door', 'copper_trapdoor']
export const isDoor = (material: Material | undefined) => material !== undefined && DOORS.has(material)

const doorAt = (world: World, x: number, y: number, z: number) => {
  const material = world.materialAt({ x, y, z })
  return material && DOORS.get(material)
}
const beside = ({ x, y, z }: Position, axis: Axis, by: number): Position => axis === 'x' ? { x: x + by, y, z } : { x, y, z: z + by }

/** おなじ ドアが よこに つづく むき。かさねた どれかが つながって いれば、うえも したも おなじ むきに そろえる。 */
function doorAxis(world: World, { x, y, z }: Position, kind: Door['kind']): Axis | null {
  const same = (cx: number, cy: number, cz: number) => doorAt(world, cx, cy, cz)?.kind === kind
  let bottom = y
  while (same(x, bottom - 1, z)) bottom--
  let axis: Axis | null = null
  for (let level = bottom; same(x, level, z); level++) {
    if (same(x - 1, level, z) || same(x + 1, level, z)) return 'x'
    if (same(x, level, z - 1) || same(x, level, z + 1)) axis = 'z'
  }
  return axis
}

/** くっついて 1まいの めんに なっている おなじ しゅるいの ドア。いっしょに ひらいて、いっしょに しまる。 */
export function doorCells(world: World, p: Position): Position[] {
  const door = doorAt(world, p.x, p.y, p.z)
  if (!door) return []
  const axis = doorAxis(world, p, door.kind)
  const cells: Position[] = [{ x: p.x, y: p.y, z: p.z }]
  const seen = new Set([world.index(p)])
  for (let i = 0; i < cells.length; i++) {
    const { x, y, z } = cells[i]
    const near = [{ x, y: y - 1, z }, { x, y: y + 1, z }]
    if (axis) near.push(beside(cells[i], axis, -1), beside(cells[i], axis, 1))
    for (const next of near) {
      const index = world.index(next)
      if (index < 0 || seen.has(index) || doorAt(world, next.x, next.y, next.z)?.kind !== door.kind) continue
      if (doorAxis(world, next, door.kind) !== axis) continue
      seen.add(index)
      cells.push(next)
    }
  }
  return cells
}

/** ひとつの おおきな ドアとして みせる しかく。x・y・z は いちばん ちいさい かど。 */
export type DoorPanel = Position & { width: number; height: number; axis: Axis; open: boolean }

/** その ばしょを ふくむ しかく。だんごとに はばが ちがう ところは、べつの ドアに わける。 */
export function doorPanel(world: World, p: Position): DoorPanel | null {
  const door = doorAt(world, p.x, p.y, p.z)
  if (!door) return null
  const { kind, open } = door
  const axis = doorAxis(world, p, kind)
  const same = (at: Position) => {
    const next = doorAt(world, at.x, at.y, at.z)
    return next?.kind === kind && next.open === open
  }
  const row = (y: number): readonly [number, number] | null => {
    const at = { x: p.x, y, z: p.z }
    if (!same(at)) return null
    let from = 0, to = 0
    if (axis) {
      const joins = (by: number) => same(beside(at, axis, by)) && doorAxis(world, beside(at, axis, by), kind) === axis
      while (joins(from - 1)) from--
      while (joins(to + 1)) to++
    }
    return [from, to]
  }
  const [from, to] = row(p.y)!
  const matches = (y: number) => {
    const next = row(y)
    return next !== null && next[0] === from && next[1] === to
  }
  let bottom = p.y, top = p.y
  while (matches(bottom - 1)) bottom--
  while (matches(top + 1)) top++
  // 1れつだけの ドアは、りょうわきの かべに あわせて むきを きめる
  const walls = (side: Axis) => [-1, 1].filter(by => world.materialAt(beside({ x: p.x, y: bottom, z: p.z }, side, by))).length
  const facing = axis ?? (walls('z') > walls('x') ? 'z' : 'x')
  return { ...beside({ x: p.x, y: bottom, z: p.z }, facing, from), width: to - from + 1, height: top - bottom + 1, axis: facing, open }
}
