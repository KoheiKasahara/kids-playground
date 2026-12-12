import { materialCode, type Changes, type Position, type World } from './world'

/** たきびの あたたかさが とどく はんい（よこ・たての マス。たかさは 1つ うえ・したまで）。 */
export const CAMPFIRE_REACH = 2
const ice = materialCode('ice'), water = materialCode('water')
const snowLayer = materialCode('snow_layer')

/** たきびの まわりの こおりは みずに、つもった ゆきは とけて なくなる。 */
export function warmUp(world: World, at: Position): Changes {
  if (world.materialAt(at) !== 'campfire') return []
  const melting: Position[] = []
  for (let dy = -1; dy <= 1; dy++) for (let dz = -CAMPFIRE_REACH; dz <= CAMPFIRE_REACH; dz++) for (let dx = -CAMPFIRE_REACH; dx <= CAMPFIRE_REACH; dx++) {
    const p = { x: at.x + dx, y: at.y + dy, z: at.z + dz }
    if (world.index(p) < 0) continue
    const code = world.codeAt(p.x, p.y, p.z)
    if (code === ice || code === snowLayer) melting.push(p)
  }
  if (!melting.length) return []
  return world.change(write => {
    for (const p of melting) write(p, world.codeAt(p.x, p.y, p.z) === ice ? water : 0)
  })
}
