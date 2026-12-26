import { height, neighbors, paint, settle, size, type Tile } from './world'

const center = (size - 1) / 2
export function butterfly() {
  return { x: center, z: center, altitude: 5, perch: 0, cooldown: 0, last: -1, phase: 0, flee: 0, sleep: 0, awake: 20 }
}
export type Butterfly = ReturnType<typeof butterfly>
type Garden = { world: Tile[], bug: Butterfly | null }

export function flutter(bug: Butterfly) {
  return { ...bug, sleep: 0, awake: 50, flee: 12, perch: 0, phase: bug.phase + Math.PI }
}

function sow(world: Tile[], i: number) {
  const sites = neighbors(i).filter(j => {
    const t = world[j]
    return !t.plant && !t.water && !t.stone && Math.abs(t.sand - world[i].sand) <= 1
  }).sort((a, b) => world[b].moisture - world[a].moisture)
  return sites.slice(0, 2).reduce((tiles, j) => paint(tiles, j, world[i].tulip ? 'tulip' : 'seed'), world)
}

export function advance(garden: Garden, night = false): Garden {
  let world = settle(garden.world)
  if (!garden.bug) return world === garden.world ? garden : { world, bug: null }
  const bug = { ...garden.bug }
  const below = Math.round(bug.z) * size + Math.round(bug.x)
  if (night && !bug.awake && !world[below].stone && !world[below].water) {
    bug.perch = 0
    bug.altitude = Math.max(height(world[below]) + 1.2, bug.altitude - 0.55)
    if (++bug.sleep >= 40) { bug.sleep = 0; bug.awake = 65 }
    return { world, bug }
  }
  bug.sleep = 0
  if (night && bug.awake) bug.awake--
  bug.cooldown = Math.max(0, bug.cooldown - 1)
  const blooming = (i: number) => world[i]?.plant === 'flower' && !world[i].water
  if (bug.perch && blooming(bug.last)) {
    bug.perch--
    return { world, bug }
  }
  bug.perch = 0
  bug.phase += 0.07
  // Visit each exposed flower in turn, with a flight between visits to a lone bloom.
  let target = -1
  if (!bug.flee) {
    for (let k = 1; k <= world.length; k++) {
      const i = (bug.last + k) % world.length
      if (blooming(i) && (i !== bug.last || !bug.cooldown)) {
        target = i
        break
      }
    }
  }
  const dx = (target < 0 ? center + 5 * Math.cos(bug.phase) : target % size) - bug.x
  const dz = (target < 0 ? center + 5 * Math.sin(bug.phase) : Math.floor(target / size)) - bug.z
  const distance = Math.hypot(dx, dz)
  const speed = bug.flee ? 0.65 : 0.45
  bug.flee = Math.max(0, bug.flee - 1)
  const fraction = speed / Math.max(speed, distance)
  bug.x += dx * fraction
  bug.z += dz * fraction
  const ground = height(world[Math.round(bug.z) * size + Math.round(bug.x)])
  const landing = target >= 0 && distance <= speed
  const goal = ground + (landing ? 2.7 : 5 + Math.sin(bug.phase * 5))
  bug.altitude = Math.max(ground + 2.7, Math.min(bug.altitude + 0.8, Math.max(goal, bug.altitude - 0.6)))
  if (landing && bug.altitude <= goal) {
    bug.last = target
    bug.perch = 12
    if (!bug.cooldown) {
      world = sow(world, target)
      bug.cooldown = 60
    }
  }
  return { world, bug }
}
