import { isCrop, isPotFlower, pollenGrowth, materialCode, materialDef, type Material, type Position, type World } from './world'

const HIVES = ['beehive', 'beehive_one', 'beehive_two', 'beehive_full'] as const
function inBloom(material: Material | undefined) {
  const pot = material && materialDef(material).pot
  return material === 'flowering_azalea' || material === 'azalea_leaves' || isPotFlower(material) || (!!pot && pot !== 'empty')
}
const directions = [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0], [0, -1, 0]] as const
const STEP_MS = 270, FLOWER_MS = 650
export const hiveLevel = (material: Material | undefined) => material ? (materialDef(material).nectar ?? -1) : -1
export type BeeFlight = { path: Position[]; level: number; start: number; duration: number }
const clear = (material: Material | undefined) => !material || material === 'tallgrass' || isCrop(material) || inBloom(material)

/** 巣のどの面からでも出られる。壁や水を避けて、六歩以内で届く花を探す。 */
export function foragingFlight(world: World, hive: Position, start: number): BeeFlight | null {
  const level = hiveLevel(world.materialAt(hive))
  if (level < 0 || level >= 3 || hive.y <= 0) return null
  const queue = [{ at: hive, parent: -1, distance: 0 }]
  const seen = new Set([world.index(hive)])
  for (let i = 0; i < queue.length; i++) {
    const { at, distance } = queue[i]
    if (distance >= 6) continue
    for (const [dx, dy, dz] of directions) {
      const next = { x: at.x + dx, y: at.y + dy, z: at.z + dz }
      const index = world.index(next)
      if (index < 0 || next.y <= 0 || seen.has(index)) continue
      seen.add(index)
      const material = world.materialAt(next)
      if (!clear(material)) continue
      if (material && inBloom(material)) {
        const path = [next]
        for (let parent = i; parent >= 0; parent = queue[parent].parent) path.push(queue[parent].at)
        path.reverse()
        return { path, level, start, duration: (path.length - 1) * STEP_MS * 2 + FLOWER_MS }
      }
      queue.push({ at: next, parent: i, distance: distance + 1 })
    }
  }
  return null
}

export function flightIsOpen(world: World, flight: BeeFlight) {
  const { path, level } = flight
  const flower = world.materialAt(path[path.length - 1])
  return hiveLevel(world.materialAt(path[0])) === level && !!flower && inBloom(flower)
    && path.slice(1, -1).every(p => clear(world.materialAt(p)))
}

export function beePose(flight: BeeFlight, now: number) {
  const { path } = flight, last = path.length - 1, leg = last * STEP_MS
  const elapsed = Math.max(0, Math.min(flight.duration, now - flight.start))
  const returning = elapsed >= leg + FLOWER_MS
  const progress = returning ? last - (elapsed - leg - FLOWER_MS) / STEP_MS : Math.min(last, elapsed / STEP_MS)
  const i = Math.max(0, Math.min(last - 1, Math.floor(progress))), t = progress - i
  const a = path[i], b = path[i + 1]
  return {
    x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t + 0.12 + Math.sin(elapsed / 110) * 0.07,
    z: a.z + (b.z - a.z) * t, yaw: Math.atan2(b.x - a.x, b.z - a.z) + (returning ? Math.PI : 0), returning,
  }
}

/** 戻ったときだけ蜜が増える。花粉は帰り道の足元の作物を一株だけ育てる。 */
export function deliverNectar(world: World, flight: BeeFlight) {
  if (!flightIsOpen(world, flight)) return []
  return world.change(write => {
    write(flight.path[0], materialCode(HIVES[flight.level + 1]))
    for (let i = flight.path.length - 1; i > 0; i--) {
      const p = flight.path[i]
      for (const y of [p.y - 1, p.y]) {
        const crop = { ...p, y }, kind = world.materialAt(crop)
        const next = pollenGrowth(kind)
        if (!next) continue
        write(crop, materialCode(next))
        return
      }
    }
  })
}

export function harvestHive(world: World, at: Position, harvest: 'honey' | 'honeycomb') {
  if (at.y <= 0 || hiveLevel(world.materialAt(at)) !== 3) return []
  const output = { ...at, y: at.y + 1 }
  if (world.index(output) < 0 || world.materialAt(output)) return []
  return world.change(write => {
    write(at, materialCode('beehive'))
    write(output, materialCode(harvest))
  })
}
