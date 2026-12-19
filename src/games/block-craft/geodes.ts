import { inside, materialCode, type Material, type Position, type World } from './world'

const GROWTH = ['amethyst_bud', 'amethyst_sprout', 'amethyst_cluster'] as const
export const isAmethystBud = (id?: Material) => GROWTH.some(stage => stage === id)

function nextBud(id: Material | undefined) {
  if (!id) return GROWTH[0]
  if (id === GROWTH[0]) return GROWTH[1]
  if (id === GROWTH[1]) return GROWTH[2]
}

export function tendAmethyst(world: World, at: Position) {
  const bud = world.materialAt(at) === 'budding_amethyst' ? { ...at, y: at.y + 1 } : at
  if (!inside(world, bud) || world.materialAt({ ...bud, y: bud.y - 1 }) !== 'budding_amethyst') return
  const previous = world.materialAt(bud), harvest = previous === GROWTH[2]
  const next = nextBud(previous)
  if (!harvest && !next) return
  return { changes: world.change(write => write(bud, materialCode(next))), shards: harvest ? 2 : 0 }
}

export function growAmethystOvernight(world: World) {
  return world.change(write => {
    for (const index of world.indicesOf('budding_amethyst')) {
      const cell = world.position(index)
      cell.y++
      if (!inside(world, cell)) continue
      const next = nextBud(world.materialAt(cell))
      if (next) write(cell, materialCode(next))
    }
  })
}

export function nearestAmethyst(world: World, from: { x: number; z: number }) {
  let nearest: Position | undefined, distance = Infinity
  for (const index of world.indicesOf('budding_amethyst')) {
    const at = world.position(index)
    if (at.y + 2 >= world.height || world.topY(at.x, at.z) > at.y + (isAmethystBud(world.materialAt({ ...at, y: at.y + 1 })) ? 1 : 0)) continue
    const squared = (at.x - from.x) ** 2 + (at.z - from.z) ** 2
    if (squared < distance) { nearest = at; distance = squared }
  }
  return nearest
}
