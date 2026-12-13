import { readNotePitches, type NotePitches } from './notePitches'
import { readFishBasket, type FishBasket } from './cats'
import { compassTarget } from './compass'
import { readFlagNames, type FlagNames } from './flagMap'
import { MAX_MEAL } from './compost'
import { readBasket, type Basket } from './vegetables'
import { readSherds, type Sherd } from './archaeology'
import { readFishJournal, type FishJournal } from './fishing'
import { decodeHerd, spawnHerd, WOOL_COLORS, type Herd } from './animals'
import { CRAFTED } from './recipes'
import { biome, isBiomeId, type BiomeId } from './biomes'
import { NEW_WORLD } from './terrain'
import { materialCode, MAX_WORLD, type Dimensions, type Material, type WoolColor, type World } from './world'
import { decodeGrid, decodeLegacyWorld, encodeGrid, LEGACY_SAVE_KEY } from './saveCodec'

export const SAVE_KEY = 'kids-playground:block-craft:v2'
// 既存の地形・牧場データに加え、本棚のメモにも保存領域を確保する。
const MAX_RECORD_LENGTH = 4 * Math.ceil(MAX_WORLD.size ** 2 * MAX_WORLD.height * 2 / 3) + 8192 + 1024 * 1024

/** せかいと いっしょに ほぞんする ちけい・こむぎ・どうぶつ。 */
export const EXTRA_KEY = 'kids-playground:block-craft:extra:v1'
/** あつめた けいとの いろ（せかいを かえても のこる）。 */
export const WOOL_KEY = 'kids-playground:block-craft:wool:v1'
/** クラフトだいで つくった ブロック（せかいを かえても のこる）。 */
export const CRAFTED_KEY = 'kids-playground:block-craft:crafted:v1'
export const MAX_WHEAT = 999

/** seed は せかいの かたちを きめる かず。「はじめの せかい」で おなじ せかいに もどせる。 */
export const BOOK_LENGTH = 512
export type ShelfBooks = Readonly<Record<number, string>>
export type Game = { world: World; biome: BiomeId; wheat: number; basket?: Basket; canes?: number; shards?: number; flagNames?: FlagNames; notePitches?: NotePitches; compassAt?: number; meal?: number; herd: Herd; seed: number; books?: ShelfBooks; copiedBook?: string; fish?: FishJournal; fishBasket?: FishBasket; sherds?: readonly Sherd[] }

const isBookText = (text: unknown): text is string => typeof text === 'string' && text.length <= BOOK_LENGTH && !!text.trim()

function readBooks(value: unknown, world: World): ShelfBooks | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined
  const books: Record<number, string> = {}
  for (const [cell, text] of Object.entries(value)) {
    const index = Number(cell)
    if (Number.isInteger(index) && String(index) === cell && world.codeAtIndex(index) === materialCode('bookshelf')
      && isBookText(text)) books[index] = text
  }
  return Object.keys(books).length ? books : undefined
}
const MAX_SEED = 0xffffffff
const validSeed = (value: unknown): value is number => Number.isInteger(value) && (value as number) >= 0 && (value as number) <= MAX_SEED
export const randomSeed = () => Math.floor(Math.random() * 1_000_000)

/** あたらしい せかい。seed を わたさなければ、まいかい ちがう かたちに なる。 */
export function newGame(id: BiomeId, dimensions: Dimensions = NEW_WORLD, seed = randomSeed()): Game {
  const land = biome(id)
  const world = land.create({ size: dimensions.size, height: dimensions.height }, seed)
  const game = { world, biome: id, wheat: 0, herd: spawnHerd(world, land.animals, seed), seed }
  if (id !== 'castle') return game
  const [first, second] = world.indicesOf('bookshelf')
  if (first === undefined || second === undefined) return game
  return { ...game, books: {
    [first]: 'おしろの たからちず\nちずの ✖ の したに、たからが ねむっている。あしもとを ひとつずつ ほってみよう。',
    [second]: 'だいくさんの おぼえがき\nもんの ひだりに ドラムが 3つ。となりの オルゴールで じゅんばんに なるよ。かみを ながおしして、おんぷを タッチ！ おとを えらべるよ。\nなかにわの レバーを タッチ！ ベルが なって、てつの ドアが ひらくよ。\nあかい こなが しんごうを とどけるのは 15マスまでだよ。\nレバーを きっても となりの どうの でんきゅうは ついたまま。もういちど オンにしてみよう。\nたからぐらの やねは どうで できているよ。ベッドで ねたら、ろうを ぬった れつと いろを くらべてみてね。',
  } }
}

/** ちけいなどが ない・こわれている ときは、くさはらの はじめの どうぶつで つづける（まえの ばんの ほぞんも よめる）。 */
export function decodeExtra(raw: string | null, world: World): Omit<Game, 'world'> {
  let data: unknown = null
  try { data = raw ? JSON.parse(raw) : null } catch { /* こわれていたら はじめの ようすで */ }
  const value = (data && typeof data === 'object' ? data : {}) as Record<string, unknown>
  const id = isBiomeId(value.biome) ? value.biome : 'meadow'
  const wheat = Number.isInteger(value.wheat) && (value.wheat as number) >= 0 ? Math.min(MAX_WHEAT, value.wheat as number) : 0
  return { biome: id, wheat, herd: decodeHerd(value.herd, world.size, world.height) ?? spawnHerd(world, biome(id).animals), seed: 0 }
}

export function encodeGame({ world, ...extra }: Game) {
  return JSON.stringify({ version: 2, ...encodeGrid(world), ...extra })
}

export function decodeGame(raw: string | null): Game | null {
  if (!raw || raw.length > MAX_RECORD_LENGTH) return null
  try {
    const data = JSON.parse(raw) as Record<string, unknown> | null
    if (!data || data.version !== 2 || !isBiomeId(data.biome) || typeof data.wheat !== 'number'
      || !Number.isInteger(data.wheat) || data.wheat < 0 || data.wheat > MAX_WHEAT) return null
    const world = decodeGrid(data)
    const herd = world && decodeHerd(data.herd, world.size, world.height)
    // まえの ばんの ほぞんには seed が ない
    if (!world || !herd) return null
    const books = readBooks(data.books, world)
    const canes = typeof data.canes === 'number' && Number.isInteger(data.canes) && data.canes > 0 ? Math.min(MAX_WHEAT, data.canes) : 0
    const shards = typeof data.shards === 'number' && Number.isInteger(data.shards) && data.shards > 0 ? Math.min(MAX_WHEAT, data.shards) : 0
    const notePitches = readNotePitches(data.notePitches, world)
    const flagNames = readFlagNames(data.flagNames, world)
    const compassAt = compassTarget(world, data.compassAt)
    const meal = typeof data.meal === 'number' && Number.isInteger(data.meal) && data.meal > 0 ? Math.min(MAX_MEAL, data.meal) : 0
    const basket = readBasket(data.basket)
    const fishBasket = readFishBasket(data.fishBasket)
    const fish = readFishJournal(data.fish)
    const sherds = readSherds(data.sherds)
    return {
      world, biome: data.biome, wheat: data.wheat, herd, seed: validSeed(data.seed) ? data.seed : 0,
      ...(compassAt !== undefined && { compassAt }), ...(canes && { canes }), ...(shards && { shards }), ...(notePitches && { notePitches }), ...(flagNames && { flagNames }), ...(meal && { meal }), ...(basket && { basket }), ...(sherds && { sherds }), ...(fish && { fish }), ...(fishBasket && { fishBasket }), ...(books && { books }), ...(isBookText(data.copiedBook) && { copiedBook: data.copiedBook }),
    }
  } catch { return null }
}

export function readGame(): Game | null {
  try {
    const current = decodeGame(localStorage.getItem(SAVE_KEY))
    if (current) return current
    // Keep both old keys for recovery. A corrupt v2 can fall back to the last readable v1.
    const world = decodeLegacyWorld(localStorage.getItem(LEGACY_SAVE_KEY))
    return world && { world, ...decodeExtra(localStorage.getItem(EXTRA_KEY), world) }
  } catch { return null }
}

export function writeGame(game: Game): boolean {
  try {
    const raw = encodeGame(game)
    if (!decodeGame(raw)) return false
    localStorage.setItem(SAVE_KEY, raw)
    return true
  } catch { return false }
}

export function readWool(): WoolColor[] {
  try {
    const data: unknown = JSON.parse(localStorage.getItem(WOOL_KEY) ?? '[]')
    return Array.isArray(data) ? WOOL_COLORS.filter(color => data.includes(color)) : []
  } catch { return [] }
}

export function writeWool(colors: readonly WoolColor[]) {
  try { localStorage.setItem(WOOL_KEY, JSON.stringify(colors)) } catch { /* ほぞんできなくても このまま つかえる */ }
}

export function readCrafted(): Material[] {
  try {
    const data: unknown = JSON.parse(localStorage.getItem(CRAFTED_KEY) ?? '[]')
    return Array.isArray(data) ? CRAFTED.filter(material => data.includes(material)) : []
  } catch { return [] }
}

export function writeCrafted(materials: readonly Material[]) {
  try { localStorage.setItem(CRAFTED_KEY, JSON.stringify(materials)) } catch { /* ほぞんできなくても このまま つかえる */ }
}
