import { materialCode, type Material, type Position, type World } from './world'

export const SHERDS = ['sun_sherd', 'wave_sherd'] as const
export type Sherd = typeof SHERDS[number]
export const isSherd = (material: Material): material is Sherd => material === 'sun_sherd' || material === 'wave_sherd'
export function readSherds(value: unknown) {
  if (!Array.isArray(value)) return undefined
  const known = SHERDS.filter(sherd => value.includes(sherd))
  return known.length ? known : undefined
}

const stages: Partial<Record<Material, readonly [Material, number, Sherd?]>> = {
  suspicious_sand: ['brushed_sand', 1], brushed_sand: ['etched_sand', 2], etched_sand: ['sand', 3, 'sun_sherd'],
  suspicious_gravel: ['brushed_gravel', 1], brushed_gravel: ['etched_gravel', 2], etched_gravel: ['gravel', 3, 'wave_sherd'],
}

export const isDeposit = (material: Material | undefined) => !!(material && stages[material])

/** ちずからは地表に見える掘りかけの現場にも戻れる。 */
export function nearestDig(world: World, from: { x: number; z: number }) {
  let site: Position | null = null, distance = Infinity
  for (let z = 0; z < world.size; z++) for (let x = 0; x < world.size; x++) {
    const d = (from.x - x) ** 2 + (from.z - z) ** 2
    if (d >= distance) continue
    const y = world.topY(x, z)
    if (y <= 0 || !isDeposit(world.materialAt({ x, y, z }))) continue
    site = { x, y, z }
    distance = d
  }
  return site
}

export function siteHasBrush(world: World, site: Position) {
  for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) {
    const x = site.x + dx, z = site.z + dz, y = world.topY(x, z)
    if (Math.abs(dx) + Math.abs(dz) + Math.abs(y - site.y) <= 4 && world.codeAt(x, y, z) === materialCode('archaeology_brush')) return true
  }
  return false
}

export function brushDeposit(world: World, at: Position) {
  const material = world.materialAt(at), step = material && stages[material]
  if (!step || at.y <= 0) return null
  const [next, progress, sherd] = step
  return { changes: world.change(write => write(at, materialCode(next)), true), progress, sherd }
}
