import { walkable, type Animal, type Cell, type Herd } from './animals'
import type { FishJournal } from './fishing'
import { blockAt, settleWalker, startWalker, walk, type Position, type World } from './world'

export type CatFish = 'cod' | 'salmon'
export type FishBasket = Record<CatFish, number>
export const isCatFish = (id: string): id is CatFish => id === 'cod' || id === 'salmon'

export function fishForCats(stock: FishBasket | undefined, journal?: FishJournal): FishBasket {
  return stock ?? { cod: journal?.cod ?? 0, salmon: journal?.salmon ?? 0 }
}

export function readFishBasket(raw: unknown): FishBasket | undefined {
  if (!raw || typeof raw !== 'object' || !('cod' in raw) || !('salmon' in raw)) return
  const { cod, salmon } = raw
  if (typeof cod === 'number' && typeof salmon === 'number' &&
      [cod, salmon].every(n => Number.isSafeInteger(n) && n >= 0 && n <= 9999)) return { cod, salmon }
}

const STEPS = [[0, 1], [-1, 0], [1, 0], [0, -1]] as const
const distance = (a: Cell, b: Cell) => Math.abs(a.x - b.x) + Math.abs(a.z - b.z)

/** 一歩で越えられる地面だけをたどる。遠くへワープした時は飼い主の横の安全な足場を探す。 */
function followStep(world: World, cat: Animal, owner: Position, occupied: Set<number>): Position | undefined {
  const start = cat.y === undefined ? startWalker(world, cat.x, cat.z) : settleWalker(world, { x: cat.x, y: cat.y, z: cat.z })
  const near = (p: Position) => distance(p, owner) === 1 && Math.abs(p.y - owner.y) <= 1
  if (near(start)) return
  const safe = (p: Position) => {
    if (occupied.has(p.x + world.size * p.z) || !walkable(blockAt(world, { ...p, y: p.y - 1 }))) return false
    const feet = world.materialAt(p)
    return feet !== 'water' && feet !== 'lava'
  }
  if (distance(start, owner) > 12 || Math.abs(start.y - owner.y) > 4 || !distance(start, owner)) {
    return STEPS.map(([x, z]) => walk(world, owner, { x, z })).find(p => near(p) && safe(p))
  }
  const seen = new Set([world.index(start)])
  const queue: { cell: Position; first?: Position }[] = [{ cell: start }]
  for (let i = 0; i < queue.length; i++) {
    const { cell, first } = queue[i]
    for (const [x, z] of STEPS) {
      const next = walk(world, cell, { x, z }), key = world.index(next)
      if (seen.has(key) || distance(next, owner) > 14 || !distance(next, owner) || Math.abs(next.y - cell.y) > 1 || !safe(next)) continue
      if (near(next)) return first ?? next
      seen.add(key)
      queue.push({ cell: next, first: first ?? next })
    }
  }
}

export function followCats(world: World, herd: Herd, owner: Position): Herd {
  if (!herd.some(a => a.kind === 'cat' && a.collar && !a.sitting)) return herd
  const pos = (p: Cell) => p.x + p.z * world.size
  const occupied = new Set(herd.filter(a => a.kind === 'cat').map(pos))
  let moved = false
  const next = herd.map(cat => {
    if (cat.kind !== 'cat' || !cat.collar || cat.sitting) return cat
    occupied.delete(pos(cat))
    const cell = followStep(world, cat, owner, occupied)
    occupied.add(pos(cell ?? cat))
    if (!cell) return cat
    moved = true
    return { ...cat, ...cell }
  })
  return moved ? next : herd
}
