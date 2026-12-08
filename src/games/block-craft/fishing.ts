import type { BiomeId } from './biomes'
import { materialDef, type EditMode, type Material, type Position, type World } from './world'

export const CATCHES = ['cod', 'salmon', 'tropical_fish'] as const
export type Catch = typeof CATCHES[number]
export const FISH_MATERIALS = [...CATCHES, 'cooked_cod', 'cooked_salmon'] as const
export type Fish = typeof FISH_MATERIALS[number]
export type FishJournal = Partial<Record<Fish, number>>
export const isFish = (material: Material): material is Fish => FISH_MATERIALS.some(fish => fish === material)

export function readFishJournal(data: unknown): FishJournal | undefined {
  if (!data || typeof data !== 'object') return
  const journal: FishJournal = {}
  for (const fish of FISH_MATERIALS) {
    const count = (data as Record<string, unknown>)[fish]
    if (typeof count === 'number' && Number.isSafeInteger(count) && count > 0) journal[fish] = Math.min(9999, count)
  }
  return Object.keys(journal).length ? journal : undefined
}

export function openWater(world: World, at: Position) {
  return world.materialAt(at) === 'water' && !world.materialAt({ ...at, y: at.y + 1 })
}

export function warmWater(world: World, at: Position, biome: BiomeId) {
  if (biome === 'island') return true
  for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) {
    if (world.materialAt({ x: at.x + dx, y: at.y, z: at.z + dz }) === 'coral') return true
  }
  return false
}

export function catchSpecies(warm: boolean, roll: number): Catch {
  if (warm && roll < 0.35) return 'tropical_fish'
  return roll < (warm ? 0.65 : 0.45) ? 'salmon' : 'cod'
}

const stockedTanks = { cod: 'cod_aquarium', salmon: 'salmon_aquarium', tropical_fish: 'tropical_aquarium' } as const

export function aquariumEdit(current: Material | undefined, brush: Material, mode: EditMode): Material | undefined {
  if (mode === 'remove' || !current) return
  if (mode === 'paint' && brush === 'water' && current === 'glass') return 'aquarium'
  if (!materialDef(current).aquarium) return
  if (mode === 'paint' && brush === 'sponge') return 'glass'
  if (brush === 'cod' || brush === 'salmon' || brush === 'tropical_fish') return stockedTanks[brush]
}

/** 水と敷物のそばに置かれた釣りざおを、村の釣り場として地図に載せる。 */
export function nearestFishingDock(world: World, from: { x: number; z: number }) {
  let nearest: Position | undefined, distance = Infinity
  for (const index of world.indicesOf('fishing_rod')) {
    const rod = world.position(index)
    if (world.topY(rod.x, rod.z) !== rod.y) continue
    const neighbors = [[1, 0], [0, 1], [-1, 0], [0, -1]].map(([dx, dz]) => ({ x: rod.x + dx, y: rod.y, z: rod.z + dz }))
    if (!neighbors.some(p => world.materialAt(p)?.startsWith('carpet_')) ||
        !neighbors.some(p => openWater(world, { ...p, y: p.y - 1 }))) continue
    const squared = (rod.x - from.x) ** 2 + (rod.z - from.z) ** 2
    if (squared < distance) { distance = squared; nearest = rod }
  }
  return nearest
}
