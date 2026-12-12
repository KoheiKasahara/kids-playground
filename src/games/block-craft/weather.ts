import { isCrop, materialCode, materialId, pollenGrowth, type Changes, type Position, type World } from './world'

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

/** あめが ふると、そらの したの はたけの さくもつが 1だんずつ そだつ（とれる ところで とまる）。 */
export function rainShower(world: World, random = Math.random, limit = WEATHER_CHANGES_PER_TICK): Changes {
  const growing = skyTops(world, code => {
    const material = materialId(code)
    return !!material && isCrop(material) && !!pollenGrowth(material)
  })
  const chosen = pick(growing, limit, random)
  if (!chosen.length) return []
  return world.change(write => {
    for (const p of chosen) write(p, materialCode(pollenGrowth(world.materialAt(p))!))
  })
}

/** ゆきが ふると、そらの したの みずの おもてが こおりに なる。 */
export function snowfall(world: World, random = Math.random, limit = WEATHER_CHANGES_PER_TICK): Changes {
  const chosen = pick(skyTops(world, code => code === water), limit, random)
  if (!chosen.length) return []
  return world.change(write => { for (const p of chosen) write(p, ice) })
}

export function weatherTick(world: World, weather: Weather, random = Math.random): Changes {
  if (weather === 'rain') return rainShower(world, random)
  if (weather === 'snow') return snowfall(world, random)
  return []
}
