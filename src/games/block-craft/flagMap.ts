import { readMapName } from './mapNames'
import { definitionAt, type Position, type World } from './world'
import { type WoolColor } from './textiles'

export type FlagNames = Readonly<Record<number, string>>

export function readFlagNames(raw: unknown, world: World): FlagNames | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return
  const names: Record<number, string> = {}
  for (const [key, value] of Object.entries(raw)) {
    const i = Number(key)
    if (!Number.isInteger(i) || String(i) !== key || !definitionAt(world.codeAtIndex(i))?.banner) continue
    const name = readMapName(value)
    if (name) names[i] = name
  }
  return Object.keys(names).length ? names : undefined
}
type FlagMarker = Position & { color: WoolColor; tint: string; label: string; name?: string; distance: number }

/** 空から見える名前つきの旗と各色で最も近い無名の旗を拾う。製図台には全て表示する。 */
export function mapFlags(world: World, from: { x: number; z: number }, names?: FlagNames, all = false): FlagMarker[] {
  const listed: FlagMarker[] = []
  const nearest = new Map<WoolColor, FlagMarker>()
  for (let z = 0; z < world.size; z++) {
    for (let x = 0; x < world.size; x++) {
      const y = world.topY(x, z)
      const def = definitionAt(world.codeAt(x, y, z))
      if (!def?.banner) continue
      const color = def.banner.color, distance = (x - from.x) ** 2 + (z - from.z) ** 2
      const name = names?.[world.index({ x, y, z })]
      if (name || all) {
        listed.push({ x, y, z, color, tint: def.color, label: def.label, name, distance })
        continue
      }
      if (distance >= (nearest.get(color)?.distance ?? Infinity)) continue
      nearest.set(color, { x, y, z, color, tint: def.color, label: def.label, distance })
    }
  }
  return [...listed, ...nearest.values()].sort((a, b) => a.distance - b.distance)
}
