import { buildingCells, carriesRail, carriesRoad, colOf, DIRS, neighborIndex, rowOf, type Dir, type Town } from './town'

// みちを はしる くるまと、せんろを はしる でんしゃ。
// がめんを もたず、まちと いまの いちから つぎの いちを きめる だけ。

export const SERVICE_VEHICLES = {
  fire: { kind: 'fire-engine', color: '#e03131' },
  police: { kind: 'police-car', color: '#f1f3f5' },
  hospital: { kind: 'ambulance', color: '#fff9ef' },
  'post-office': { kind: 'mail-van', color: '#f06529' },
  station: { kind: 'bus', color: '#0ca678' },
} as const

export type ServiceKind = (typeof SERVICE_VEHICLES)[keyof typeof SERVICE_VEHICLES]['kind']
export type SurfaceKind = 'car' | 'train' | 'boat' | 'yacht' | ServiceKind
export type AirKind = 'plane' | 'helicopter'
export type VehicleKind = SurfaceKind | AirKind

export const VEHICLE_NAMES = {
  car: ['🚗', 'くるま'],
  train: ['🚃', 'でんしゃ'],
  'fire-engine': ['🚒', 'しょうぼうしゃ'],
  'police-car': ['🚓', 'パトカー'],
  ambulance: ['🚑', 'きゅうきゅうしゃ'],
  'mail-van': ['🚐', 'ゆうびんしゃ'],
  bus: ['🚌', 'バス'],
  plane: ['✈️', 'ひこうき'],
  helicopter: ['🚁', 'ヘリコプター'],
  boat: ['🚤', 'ふね'],
  yacht: ['⛵', 'ヨット'],
} as const satisfies Record<VehicleKind, readonly [string, string]>

export const SERVICE_COLORS = new Map<VehicleKind, string>(
  Object.values(SERVICE_VEHICLES).map(({ kind, color }) => [kind, color]),
)
export type Vehicle = {
  readonly id: number
  readonly kind: SurfaceKind
  readonly index: number
  /** いま すすんで いる むき。 */
  readonly dir: Dir
  readonly variant: number
  readonly source?: number
}
export type Random = () => number

/** くるまと でんしゃの いろ。2D の え と 3D で おなじ いろを つかう。 */
export const CAR_COLORS = ['#f76707', '#1c7ed6', '#fcc419', '#2f9e44', '#f1f3f5'] as const
export const TRAIN_COLORS = ['#2f9e44', '#1971c2', '#e03131', '#f08c00', '#7048e8'] as const
export const CAR_VARIANTS = 5
/** ひろい ちずでも うごきが おもく ならない だいすう。 */
const MAX_CARS = 36
const MAX_TRAINS = 8
const DIR_IDS = [0, 1, 2, 3] as const
const KINDS = ['car', 'train'] as const

function isWater(kind: SurfaceKind): boolean {
  return kind === 'boat' || kind === 'yacht'
}

function carries(kind: SurfaceKind, town: Town, index: number): boolean {
  const tile = town[index]
  if (!tile) return false
  if (isWater(kind)) return tile.ground === 'water' && tile.part === null
  return kind === 'train' ? carriesRail(tile.part) : carriesRoad(tile.part)
}

/** いまの マスに まだ みち（せんろ）が あるか。けした すぐ あとの えがきわけに つかう。 */
export function isOnTrack(town: Town, vehicle: Vehicle): boolean {
  if (!carries(vehicle.kind, town, vehicle.index)) return false
  if (vehicle.source === undefined) return true
  const { spawns, water } = findSources(town)
  return spawns.some(({ kind, source }) => vehicle.kind === kind && vehicle.source === source
    && (!isWater(kind) || water[vehicle.index] === source))
}

function exits(town: Town, kind: SurfaceKind, index: number): Dir[] {
  const result: Dir[] = []
  for (let dir = 0 as Dir; dir < 4; dir = (dir + 1) as Dir) {
    const next = neighborIndex(index, dir)
    if (next !== null && carries(kind, town, next)) result.push(dir)
  }
  return result
}

function pick<T>(items: readonly T[], random: Random): T {
  return items[Math.min(items.length - 1, Math.floor(random() * items.length))]
}

/** みち・せんろの ながさに あわせた だいすう。 */
export function vehicleTarget(town: Town, kind: 'car' | 'train'): number {
  let count = 0
  for (let index = 0; index < town.length; index += 1) if (carries(kind, town, index)) count += 1
  if (kind === 'car') return count < 2 ? 0 : Math.min(MAX_CARS, Math.ceil(count / 4))
  return count < 3 ? 0 : Math.min(MAX_TRAINS, 1 + Math.floor(count / 16))
}

type Spawn = Pick<Vehicle, 'kind' | 'index' | 'source'>
type Sources = { spawns: Spawn[]; water: Int32Array }
const sourcesByTown = new WeakMap<Town, Sources>()

/** たてものの となりの みちと、2×2 が おさまる みずべを さがす。 */
function findSources(town: Town): Sources {
  const previous = sourcesByTown.get(town)
  if (previous) return previous
  const spawns: Spawn[] = []
  const water = new Int32Array(town.length).fill(-1)
  const serviceCounts = new Map<ServiceKind, number>()
  let lakes = 0
  town.forEach(({ part, anchor }, source) => {
    if (part && Object.hasOwn(SERVICE_VEHICLES, part) && (anchor === undefined || anchor === source)) {
      const { kind } = SERVICE_VEHICLES[part as keyof typeof SERVICE_VEHICLES]
      const count = serviceCounts.get(kind) ?? 0
      if (count < 4) {
        for (const cell of buildingCells(town, source)) {
          const road = DIR_IDS.map((dir) => neighborIndex(cell, dir))
            .find((next) => next !== null && carries(kind, town, next) && exits(town, kind, next).length > 0)
          if (road === undefined || road === null) continue
          spawns.push({ kind, index: road, source })
          serviceCounts.set(kind, count + 1)
          break
        }
      }
    }
    if (lakes >= 4 || water[source] !== -1 || !carries('boat', town, source)) return
    const cells = [source]
    water[source] = source
    let corner: number | undefined
    for (let cursor = 0; cursor < cells.length; cursor += 1) {
      const cell = cells[cursor]
      const east = neighborIndex(cell, 1)
      const south = neighborIndex(cell, 2)
      const diagonal = east === null ? null : neighborIndex(east, 2)
      if (corner === undefined && east !== null && south !== null && diagonal !== null
          && carries('boat', town, east) && carries('boat', town, south) && carries('boat', town, diagonal)) {
        corner = cell
      }
      for (const dir of DIR_IDS) {
        const next = neighborIndex(cell, dir)
        if (next === null || water[next] !== -1 || !carries('boat', town, next)) continue
        water[next] = source
        cells.push(next)
      }
    }
    if (corner === undefined) return
    lakes += 1
    spawns.push({ kind: 'boat', index: corner, source }, { kind: 'yacht', index: neighborIndex(corner, 1)!, source })
  })
  const sources = { spawns, water }
  sourcesByTown.set(town, sources)
  return sources
}

/** けされた みちの くるまを のぞき、たりない ぶんを つながった みちに だす。 */
export function syncVehicles(town: Town, vehicles: readonly Vehicle[], random: Random): Vehicle[] {
  const result: Vehicle[] = []
  let nextId = vehicles.reduce((max, vehicle) => Math.max(max, vehicle.id), 0) + 1
  for (const kind of KINDS) {
    const target = vehicleTarget(town, kind)
    const kept = vehicles.filter((vehicle) => vehicle.kind === kind && carries(kind, town, vehicle.index)).slice(0, target)
    result.push(...kept)
    if (kept.length >= target) continue
    const occupied = new Set(kept.map((vehicle) => vehicle.index))
    const spawnable: number[] = []
    for (let index = 0; index < town.length; index += 1) {
      if (!occupied.has(index) && carries(kind, town, index) && exits(town, kind, index).length) spawnable.push(index)
    }
    for (let count = kept.length; count < target && spawnable.length; count += 1) {
      const [index] = spawnable.splice(Math.floor(random() * spawnable.length), 1)
      const dir = pick(exits(town, kind, index), random)
      result.push({ id: nextId, kind, index, dir, variant: Math.floor(random() * CAR_VARIANTS) })
      nextId += 1
    }
  }
  const keptBySource = new Map(vehicles.filter((vehicle) => vehicle.source !== undefined)
    .map((vehicle) => [`${vehicle.kind}:${vehicle.source}`, vehicle]))
  for (const spawn of findSources(town).spawns) {
    const kept = keptBySource.get(`${spawn.kind}:${spawn.source}`)
    if (kept && isOnTrack(town, kept) && exits(town, kept.kind, kept.index).length) {
      result.push(kept)
    } else {
      const dir = pick(exits(town, spawn.kind, spawn.index), random)
      result.push({ ...spawn, id: nextId, dir, variant: 0 })
      nextId += 1
    }
  }
  return result
}

/** となりの マスへ 1つ すすむ。ひきかえすのは いきどまり だけ。 */
export function stepVehicle(town: Town, vehicle: Vehicle, random: Random): Vehicle {
  const options = exits(town, vehicle.kind, vehicle.index)
  if (!options.length) return vehicle
  const back = ((vehicle.dir + 2) % 4) as Dir
  const forward = options.filter((dir) => dir !== back)
  const choices = forward.length ? forward : options
  const straight = choices.includes(vehicle.dir) && (vehicle.kind === 'train' || random() < 0.6)
  const dir = straight ? vehicle.dir : pick(choices, random)
  const index = neighborIndex(vehicle.index, dir)
  return index === null ? vehicle : { ...vehicle, index, dir }
}

export function stepVehicles(town: Town, vehicles: readonly Vehicle[], random: Random): Vehicle[] {
  const existing = new Set(vehicles.map(({ id }) => id))
  return syncVehicles(town, vehicles, random).map((vehicle) =>
    vehicle.source === undefined || existing.has(vehicle.id) ? stepVehicle(town, vehicle, random) : vehicle)
}

/** えがく いち（マスの たんい）と むき。くるまは ひだりがわを はしる。 */
export function vehiclePose(vehicle: Vehicle): { x: number; y: number; angle: number } {
  const lane = vehicle.kind === 'train' || isWater(vehicle.kind) ? 0 : 0.14
  const [dx, dy] = DIRS[vehicle.dir]
  return {
    x: colOf(vehicle.index) + 0.5 + dy * lane,
    y: rowOf(vehicle.index) + 0.5 - dx * lane,
    angle: vehicle.dir * 90,
  }
}
