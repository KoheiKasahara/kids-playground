// どうぶつえんを ブラウザに ほぞんする。ほぞん できなくても あそべる。

import { GRID, MAX_FOODS, OBJECTS, SPECIES, speciesDef, type FoodKind, type ObjectKind, type SpeciesId } from './data'
import { addAnimal, addObject, checkAnimal, checkFood, checkObject, createWorld, isNightClock, isWater, type World } from './sim'

const KEY = 'dot-zoo-v1'
const MUSIC_KEY = 'dot-zoo-music-v1'

type SavedMeal = { kind: FoodKind; x: number; z: number; age: number; left: number; eating?: boolean }

type Saved = {
  animals: { s: SpeciesId; x: number; z: number; h: number; mood: number; nickname?: string; meals?: SavedMeal[]; perchFlight?: { x: number; z: number; alt: number } }[]
  objects: { k: ObjectKind; x: number; z: number; seed: number; wheelStartFrame?: number }[]
  clock: number
}

const speciesIds = new Set<string>(SPECIES.map(s => s.id))
const objectKinds = new Set<string>(OBJECTS.map(o => o.kind))

export function serialize(world: World): Saved {
  return {
    animals: world.animals.map(a => {
      // とんでいる ときは おりる ところで ほぞんする。
      const [x, z] = a.fly ? [a.fly.x, a.fly.z] : [a.x, a.z]
      const meals = world.foods.filter(f => f.recipient === a.id).map(f => ({
        kind: f.kind, x: f.x, z: f.z, age: f.age, left: f.left,
        eating: a.state === 'eat' && a.food === f.id && f.eater === a.id || undefined,
      }))
      const perchFlight = a.fly?.invited ? { x: a.x, z: a.z, alt: a.alt } : undefined
      return { perchFlight, meals: meals.length ? meals : undefined, s: a.species, nickname: a.nickname, x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100, h: Math.round(a.hunger * 100) / 100, mood: Math.round(a.mood * 100) / 100 }
    }),
    objects: world.objects.map(o => ({ k: o.kind, x: o.x, z: o.z, seed: o.seed, wheelStartFrame: o.wheelStartFrame })),
    clock: Math.round(world.clock * 1000) / 1000,
  }
}

/** ほぞんした ものを もどす。へんな データは すてて、ルールに あう ものだけ ならべる。 */
export function restore(data: unknown, seed = 1): World {
  const world = createWorld(seed)
  if (!data || typeof data !== 'object') return world
  const { animals, objects, clock } = data as Record<string, unknown>
  if (typeof clock === 'number' && clock >= 0 && clock < 1) {
    world.clock = clock
    world.night = isNightClock(clock)
  }
  if (Array.isArray(objects)) {
    for (const o of objects) {
      if (!o || typeof o !== 'object') continue
      const { k, x, z, seed: s } = o as Record<string, unknown>
      if (typeof k !== 'string' || !objectKinds.has(k) || !Number.isInteger(x) || !Number.isInteger(z)) continue
      const kind = k as ObjectKind
      if (!checkObject(world, kind, x as number, z as number).ok) continue
      const placed = addObject(world, kind, x as number, z as number, Number.isInteger(s) ? (s as number) : undefined)
      const frame = o.wheelStartFrame
      if (kind === 'wheel' && Number.isInteger(frame) && frame >= 0 && frame < 12) placed.wheelStartFrame = frame
    }
  }
  if (Array.isArray(animals)) {
    for (const a of animals) {
      if (!a || typeof a !== 'object') continue
      const { s, x, z, h, mood, nickname, meals, perchFlight } = a as Record<string, unknown>
      if (typeof s !== 'string' || !speciesIds.has(s) || typeof x !== 'number' || typeof z !== 'number') continue
      if (!(x >= 0 && x < GRID && z >= 0 && z < GRID)) continue
      const id = s as SpeciesId
      const tx = Math.floor(x), tz = Math.floor(z)
      const overWater = speciesDef(id).flies && isWater(world, tx, tz)
      if (!checkAnimal(world, id, tx, tz, overWater ? 'restoreFlying' : 'restore').ok) continue
      const animal = addAnimal(world, id, tx, tz, { x, z, hunger: typeof h === 'number' && h >= 0 && h <= 1 ? h : .4, bubble: null, bubbleTime: 0, hop: 0 })
      if (perchFlight && typeof perchFlight === 'object' && animal.perch !== null &&
          world.objects.some(o => o.id === animal.perch && o.kind === 'perch')) {
        const { x: flightX, z: flightZ, alt } = perchFlight as Record<string, unknown>
        if (typeof flightX === 'number' && flightX >= 0 && flightX < GRID &&
            typeof flightZ === 'number' && flightZ >= 0 && flightZ < GRID &&
            typeof alt === 'number' && Number.isFinite(alt) && alt >= 0) {
          animal.fly = { x: animal.x, z: animal.z, alt: animal.alt, perch: animal.perch, invited: true }
          animal.perch = null
          animal.state = 'fly'
          animal.pose = 'fly'
          animal.x = flightX
          animal.z = flightZ
          animal.alt = alt
        }
      }
      if (overWater) {
        animal.alt = .3
        animal.state = 'fly'
        animal.fly = { x, z, alt: .3, perch: null }
      }
      if (Array.isArray(meals)) {
        for (const meal of meals.slice(0, MAX_FOODS)) {
          if (!meal || typeof meal !== 'object') continue
          const { kind, x, z, age, left } = meal
          if (!speciesDef(id).eats.includes(kind) || !Number.isFinite(x) || !Number.isFinite(z)) continue
          if (!Number.isFinite(age) || age < 0 || !(left > 0 && left <= 1) || typeof left !== 'number') continue
          if (!checkFood(world, kind, x, z).ok) continue
          const foodId = world.nextId++
          const eating = meal.eating === true && animal.food === null
          world.foods.push({ id: foodId, recipient: animal.id, kind, x, z, left, age, eater: eating ? animal.id : null, drop: 0 })
          if (eating) {
            animal.food = foodId
            animal.state = 'eat'
            animal.pose = overWater ? 'fly' : 'eat'
            animal.fly = null
            animal.timer = 2.6 * left
          }
        }
      }
      if (typeof nickname === 'string') animal.nickname = nickname.trim().slice(0, 16) || undefined
      if (typeof mood === 'number' && mood >= 0 && mood <= 1) animal.mood = mood
    }
  }
  return world
}

export function readZoo(): World | null {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return null
    return restore(JSON.parse(raw))
  } catch { return null }
}

export function writeZoo(world: World) {
  try { localStorage.setItem(KEY, JSON.stringify(serialize(world))) } catch { /* ほぞん できなくても つづけられる。 */ }
}

export function clearZoo() {
  try { localStorage.removeItem(KEY) } catch { /* つづけられる。 */ }
}

export function readMusic(): boolean {
  try { return localStorage.getItem(MUSIC_KEY) !== 'off' } catch { return true }
}

export function writeMusic(on: boolean) {
  try { localStorage.setItem(MUSIC_KEY, on ? 'on' : 'off') } catch { /* つづけられる。 */ }
}

/** はじめての ひとむけの おてほん（すこしだけ おいておく）。 */
export function starterZoo(): World {
  const world = createWorld(7)
  const put = (k: ObjectKind, x: number, z: number) => { if (checkObject(world, k, x, z).ok) addObject(world, k, x, z) }
  put('pond', 7, 5)
  put('tree', 2, 2); put('tree', 9, 2); put('bush', 3, 8); put('rock', 8, 9); put('flowers', 5, 3); put('flowers', 4, 9); put('palm', 10, 5); put('lamp', 6, 1)
  const add = (s: SpeciesId, x: number, z: number) => { if (checkAnimal(world, s, x, z).ok) addAnimal(world, s, x, z, { bubble: null, bubbleTime: 0, hop: 0 }) }
  add('elephant', 5, 6); add('zebra', 3, 4); add('penguin', 8, 6); add('lion', 9, 9)
  return world
}
