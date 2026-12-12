import { materialCode, type Material, type Position, type World } from './world'

export const SHAPES = [
  ['floor', '🟫 ゆか'], ['frame', '🔲 わく'], ['walls', '🧱 かべ'],
  ['house', '🏠 おうち'], ['pyramid', '🔺 ピラミッド'],
  ['bridge', '🌉 はし'], ['tower', '🏰 とう'],
] as const
export const BUILDING_BLOCKS = [
  'brick', 'plank', 'stonebrick', 'glass', 'stone', 'wood', 'sandstone', 'snow', 'ice', 'sakura', 'cloud', 'terracotta',
] as const satisfies readonly Material[]
export type Plan = { shape: typeof SHAPES[number][0]; block: typeof BUILDING_BLOCKS[number]; start?: Position }

/** 最初のブロックの上を基準に、対角の2点で決めた範囲の空きマスだけに建てる。 */
export function build(world: World, plan: Plan, start: Position, end: Position) {
  const x0 = Math.min(start.x, end.x), z0 = Math.min(start.z, end.z)
  const width = Math.abs(start.x - end.x) + 1, depth = Math.abs(start.z - end.z) + 1
  const { shape, block } = plan
  if (width > 16 || depth > 16) return '16 × 16 までだよ'
  const shorter = Math.min(width, depth)
  if (shape !== 'floor' && shape !== 'frame' && shape !== 'walls' && shorter < 3) return '3 × 3 いじょうに してね'
  const height = { floor: 1, frame: 1, walls: 3, house: 4, pyramid: Math.ceil(shorter / 2), bridge: 2, tower: 6 }[shape]
  if (start.y + height >= world.height) return 'もっと ひくい ところを えらんでね'
  const changes = world.change(write => {
    for (let dx = 0; dx < width; dx++) for (let dz = 0; dz < depth; dz++) {
      const edge = Math.min(dx, dz, width - 1 - dx, depth - 1 - dz)
      const door = dz === depth - 1 && dx === Math.floor(width / 2)
      const railing = width > depth ? dz === 0 || dz === depth - 1 : dx === 0 || dx === width - 1
      for (let level = 0; level < height; level++) {
        if ((shape === 'frame' || shape === 'walls') && edge > 0) continue
        if (shape === 'pyramid' && level > edge) continue
        if (shape === 'bridge' && level === 1 && !railing) continue
        if (shape === 'tower' && level !== 4 && (edge > 0 || (door && level < 2) || (level === 5 && (dx + dz) % 2))) continue
        if (shape === 'house' && level < 3 && (edge > 0 || (door && level < 2))) continue
        const p = { x: x0 + dx, y: start.y + 1 + level, z: z0 + dz }
        const windowPane = shape === 'house' && level === 1 && (dx === 0 || dx === width - 1) && dz === Math.floor(depth / 2)
        if (!world.materialAt(p)) write(p, materialCode(windowPane ? 'glass' : block))
      }
    }
  }, true)
  return changes.length ? changes : 'あいている ところを えらんでね'
}
