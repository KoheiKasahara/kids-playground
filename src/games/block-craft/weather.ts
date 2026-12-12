import { ripenBerries } from './decor'
import { definitionAt, isCrop, materialCode, materialId, pollenGrowth, type Changes, type Material, type Position, type World } from './world'

/** そらの ようす。はれ → あめ → ゆき → はれ… と じゅんに かわる。 */
export const WEATHERS = ['clear', 'rain', 'snow'] as const
export type Weather = typeof WEATHERS[number]
export const WEATHER_INFO: Record<Weather, { emoji: string; label: string; sky?: string }> = {
  clear: { emoji: '🌤️', label: 'はれ' },
  rain: { emoji: '🌧️', label: 'あめ', sky: '#9fb1c0' },
  snow: { emoji: '🌨️', label: 'ゆき', sky: '#dde7ef' },
}
export const nextWeather = (weather: Weather): Weather => WEATHERS[(WEATHERS.indexOf(weather) + 1) % WEATHERS.length]
/** あめや ゆきが せかいを かえる まで の じかん [ms]。 */
export const WEATHER_TICK_MS = 6000
/** 1かいに かわる ブロックの かずの じょうげん（ぜんぶ いっぺんに かわると おどろくので すこしずつ）。 */
export const WEATHER_CHANGES_PER_TICK = 4

/** そらが みえる ところ（その はしらで いちばん うえ）に ある ブロック。 */
function skyTops(world: World, accept: (code: number) => boolean): Position[] {
  const found: Position[] = []
  for (let z = 0; z < world.size; z++) for (let x = 0; x < world.size; x++) {
    const y = world.topY(x, z)
    if (y >= 0 && accept(world.codeAt(x, y, z))) found.push({ x, y, z })
  }
  return found
}
function pick<T>(list: readonly T[], count: number, random: () => number) {
  const pool = [...list], chosen: T[] = []
  while (pool.length && chosen.length < count) chosen.push(pool.splice(Math.floor(random() * pool.length), 1)[0])
  return chosen
}

const water = materialCode('water'), ice = materialCode('ice')

/** あまみずおけ：からっぽ → 1 → 2 → いっぱい。 */
export const RAIN_BARRELS = ['rain_barrel', 'rain_barrel_one', 'rain_barrel_two', 'rain_barrel_full'] as const satisfies readonly Material[]
export const RAIN_FULL = RAIN_BARRELS.length - 1
const barrelCodes: readonly number[] = RAIN_BARRELS.map(materialCode)
/** あまみずおけに たまった みずの かず（おけで なければ -1）。 */
export const rainLevel = (material: Material | undefined) => RAIN_BARRELS.findIndex(id => id === material)
/** いっぱいの おけで みずを まくと とどく はんい（よこ・たての マス）。 */
export const SPRINKLE_REACH = 2
const growable = (material: Material | undefined) => !!material && isCrop(material) && !!pollenGrowth(material)

/**
 * あめが ふると、そらの したの はたけの さくもつが 1だんずつ そだつ（とれる ところで とまる）。
 * そらの したの あまみずおけには みずが 1つずつ たまる。
 */
export function rainShower(world: World, random = Math.random, limit = WEATHER_CHANGES_PER_TICK): Changes {
  const chosen = pick(skyTops(world, code => growable(materialId(code))), limit, random)
  const barrels = skyTops(world, code => { const level = barrelCodes.indexOf(code); return level >= 0 && level < RAIN_FULL })
  if (!chosen.length && !barrels.length) return []
  return world.change(write => {
    for (const p of chosen) write(p, materialCode(pollenGrowth(world.materialAt(p))!))
    for (const p of barrels) write(p, barrelCodes[rainLevel(world.materialAt(p)) + 1])
  })
}

/** いっぱいの あまみずおけで まわりの はたけに みずを まく（そだつ ものが なければ なにも しない）。 */
export function sprinkle(world: World, at: Position): Changes {
  if (rainLevel(world.materialAt(at)) !== RAIN_FULL) return []
  const crops: Position[] = []
  for (let dz = -SPRINKLE_REACH; dz <= SPRINKLE_REACH; dz++) for (let dx = -SPRINKLE_REACH; dx <= SPRINKLE_REACH; dx++) {
    for (let dy = -1; dy <= 1; dy++) {
      const p = { x: at.x + dx, y: at.y + dy, z: at.z + dz }
      if (world.index(p) >= 0 && growable(world.materialAt(p))) crops.push(p)
    }
  }
  if (!crops.length) return []
  return world.change(write => {
    for (const p of crops) write(p, materialCode(pollenGrowth(world.materialAt(p))!))
    write(at, barrelCodes[0])
  })
}

const snowLayer = materialCode('snow_layer'), lava = materialCode('lava')
/** ゆきが つもる じめん：ふつうの おおきさの かたい ブロック（みず・ようがん・こおり・くさばな・ガラスなどには つもらない）。 */
function snowyGround(code: number) {
  const def = definitionAt(code)
  return !!def && code !== water && code !== lava && code !== ice && !def.plant && !def.passable && !def.cutout && !def.glass && !def.glow
    && def.height === undefined && def.width === undefined && def.stairs === undefined && def.opacity === undefined
}

/** ゆきが ふると、そらの したの みずの おもてが こおりに なり、じめんには うすく ゆきが つもる。 */
export function snowfall(world: World, random = Math.random, limit = WEATHER_CHANGES_PER_TICK): Changes {
  const freezing = pick(skyTops(world, code => code === water), limit, random)
  // ひろい せかいでも つもるのが わかるように、ひろさに あわせて ふやす（いちばん ちいさい せかいで limit こ）
  const covering = pick(skyTops(world, snowyGround).filter(p => p.y + 1 < world.height), Math.max(limit, Math.ceil(limit * world.size ** 2 / 256)), random)
  if (!freezing.length && !covering.length) return []
  return world.change(write => {
    for (const p of freezing) write(p, ice)
    for (const p of covering) write({ ...p, y: p.y + 1 }, snowLayer)
  })
}

export function weatherTick(world: World, weather: Weather, random = Math.random): Changes {
  if (weather === 'rain') return [...rainShower(world, random), ...ripenBerries(world, true)]
  if (weather === 'snow') return snowfall(world, random)
  return []
}
