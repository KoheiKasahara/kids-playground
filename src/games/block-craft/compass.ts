import { definitionAt, type Position, type World } from './world'

const HEADINGS = [
  ['↑', 'きた'], ['↗', 'ほくとう'], ['→', 'ひがし'], ['↘', 'なんとう'],
  ['↓', 'みなみ'], ['↙', 'なんせい'], ['←', 'にし'], ['↖', 'ほくせい'],
] as const

export function compassTarget(world: World, index: unknown): number | undefined {
  if (typeof index !== 'number' || !Number.isInteger(index)) return
  const def = definitionAt(world.codeAtIndex(index))
  if (def?.id === 'lodestone' || def?.banner) return index
}

/** 地図と同じ北を上にして、水平距離と八方位を返す。 */
export function bearing(from: Pick<Position, 'x' | 'z'>, to: Pick<Position, 'x' | 'z'>, facing?: Pick<Position, 'x' | 'z'>) {
  const dx = to.x - from.x, dz = to.z - from.z
  const sector = (Math.round(Math.atan2(dx, -dz) / (Math.PI / 4)) + 8) % 8
  const rotation = facing ? Math.round(Math.atan2(facing.x, -facing.z) / (Math.PI / 4)) : 0
  const relative = (sector - rotation + 8) % 8
  const direction = facing ? ['まえ', 'みぎまえ', 'みぎ', 'みぎうしろ', 'うしろ', 'ひだりうしろ', 'ひだり', 'ひだりまえ'][relative] : HEADINGS[sector][1]
  return { arrow: HEADINGS[relative][0], direction, distance: Math.ceil(Math.hypot(dx, dz)) }
}
