import { materialCode, type Changes, type Material, type Position, type World } from './world'

/** がくぶちの え（タッチするたびに つぎの えに かわる）。 */
export const PAINTINGS = ['painting', 'painting_sea', 'painting_flower', 'painting_night'] as const satisfies readonly Material[]
export const isPainting = (material: Material | undefined) => PAINTINGS.some(id => id === material)
export function nextPainting(world: World, at: Position): Changes {
  const index = PAINTINGS.findIndex(id => id === world.materialAt(at))
  if (index < 0) return []
  return world.change(write => write(at, materialCode(PAINTINGS[(index + 1) % PAINTINGS.length])))
}

const bush = materialCode('berry_bush'), ripe = materialCode('berry_bush_ripe')
/** みの なった しげみを タッチすると たべられて、また みが なるのを まつ。 */
export function pickBerries(world: World, at: Position): Changes {
  if (world.codeAt(at.x, at.y, at.z) !== ripe) return []
  return world.change(write => write(at, bush))
}
/** みが なる（よるの あいだは ぜんぶ、あめの ときは そらの したの しげみ）。 */
export function ripenBerries(world: World, openSkyOnly = false): Changes {
  const bushes: Position[] = []
  for (const index of world.indicesOf('berry_bush')) {
    const p = world.position(index)
    if (!openSkyOnly || world.topY(p.x, p.z) === p.y) bushes.push(p)
  }
  if (!bushes.length) return []
  return world.change(write => { for (const p of bushes) write(p, ripe) })
}
