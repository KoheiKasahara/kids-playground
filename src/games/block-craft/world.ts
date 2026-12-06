export const DEFAULT_WORLD = { size: 16, height: 12 }
export const MAX_WORLD = { size: 128, height: 64 }
export type Dimensions = { readonly size: number; readonly height: number }

export type WoolColor = 'white' | 'pink' | 'yellow' | 'blue'
export type MaterialDef = {
  id: string; label: string; color: string; emoji: string
  opacity?: number; glow?: boolean; falls?: boolean
  /** くさばなのように ちいさく、とおりぬけられる。じめんが なくなると いっしょに きえる。 */
  plant?: boolean
  /** ひらいた ドアのように、おおきさは そのままで とおりぬけられる。 */
  passable?: boolean
  /** みえる はこの たかさ（ブロック 1つぶんが 1）。くさばなは 0.6、ほかは 1。 */
  height?: number
  /** みえる はこの よこはば（ブロック 1つぶんが 1）。くさばなは 0.45、ほかは 1。 */
  width?: number
  /** さくのように すきまから むこうが みえる（もようの すきまは えがかない）。 */
  cutout?: boolean
  /** さく・ドアのように のりこえられない（うえに のれない）。 */
  tall?: boolean
  /** パレットには ださない（はたけや そだつ とちゅうの さくもつ）。ながおしでは pickAs を えらぶ。 */
  hidden?: boolean
  pickAs?: string
  /** ひつじの けを とると つかえる けいと。 */
  wool?: WoolColor
  /** はなや なえぎのように、2まいの えを ばってんに くみあわせて えがく。 */
  cross?: boolean
  /** かいだんの むき（たかい ほうが 0:+z・1:+x・2:-z・3:-x）。 */
  stairs?: 0 | 1 | 2 | 3
  /** はしごを支える壁の向き（かいだんと同じ順）。 */
  ladder?: 0 | 1 | 2 | 3
}
export const MATERIALS = [
  { id: 'grass', label: 'くさ', color: '#78ba50', emoji: '🌱' },
  { id: 'dirt', label: 'つち', color: '#ae7950', emoji: '🟫' },
  { id: 'stone', label: 'いし', color: '#9da9b5', emoji: '🪨' },
  { id: 'wood', label: 'き', color: '#bf894c', emoji: '🪵' },
  { id: 'leaf', label: 'はっぱ', color: '#398d56', emoji: '🌳' },
  { id: 'sand', label: 'すな', color: '#efd58d', emoji: '🏖️', falls: true },
  { id: 'brick', label: 'れんが', color: '#d46e59', emoji: '🧱' },
  { id: 'water', label: 'みず', color: '#53b9e4', emoji: '💧' },
  { id: 'plank', label: 'いた', color: '#e0b46c', emoji: '🪚' },
  { id: 'glass', label: 'ガラス', color: '#d9f4ff', emoji: '🪟', opacity: 0.4 },
  { id: 'snow', label: 'ゆき', color: '#f7fbff', emoji: '❄️' },
  { id: 'cactus', label: 'サボテン', color: '#4f9a3c', emoji: '🌵' },
  { id: 'pumpkin', label: 'かぼちゃ', color: '#ef8a1f', emoji: '🎃' },
  { id: 'lamp', label: 'ひかり', color: '#ffd84d', emoji: '💡', glow: true },
  { id: 'gold', label: 'きん', color: '#f4c430', emoji: '🪙' },
  { id: 'diamond', label: 'ダイヤ', color: '#5ee3e0', emoji: '💎' },
  { id: 'sapling', label: 'なえぎ', color: '#5fae3e', emoji: '🌿', plant: true, cross: true },
  { id: 'flower', label: 'はな', color: '#f06fa4', emoji: '🌷', plant: true, cross: true },
  { id: 'lava', label: 'ようがん', color: '#ff6a1a', emoji: '🌋', glow: true },
  { id: 'obsidian', label: 'くろいし', color: '#3d3150', emoji: '⬛' },
  { id: 'ice', label: 'こおり', color: '#a9dcf6', emoji: '🧊', opacity: 0.8 },
  { id: 'sandstone', label: 'さばくいし', color: '#e2c07e', emoji: '🏜️' },
  { id: 'seed', label: 'たね', color: '#9cc25a', emoji: '🌾', plant: true, cross: true, height: 0.25 },
  { id: 'mushroom', label: 'きのこ', color: '#dc4a3c', emoji: '🍄', plant: true, cross: true, height: 0.45 },
  { id: 'coral', label: 'さんご', color: '#ff7f8f', emoji: '🪸' },
  { id: 'shell', label: 'かいがら', color: '#fbe0cc', emoji: '🐚', plant: true, height: 0.3 },
  { id: 'cloud', label: 'くも', color: '#f3f8ff', emoji: '☁️' },
  { id: 'crystal', label: 'クリスタル', color: '#b98cf5', emoji: '🔮', glow: true },
  { id: 'stonebrick', label: 'いしれんが', color: '#8f97a3', emoji: '🏰' },
  { id: 'mushcap', label: 'あかきのこ', color: '#e2513f', emoji: '🔴' },
  { id: 'melon', label: 'すいか', color: '#58a845', emoji: '🍉' },
  { id: 'honey', label: 'はちみつ', color: '#f2a93b', emoji: '🍯', opacity: 0.8 },
  { id: 'wool_white', label: 'しろ', color: '#f4f1ea', emoji: '🧶', wool: 'white' },
  { id: 'wool_pink', label: 'ピンク', color: '#f5a8c8', emoji: '🧶', wool: 'pink' },
  { id: 'wool_yellow', label: 'きいろ', color: '#f3d75e', emoji: '🧶', wool: 'yellow' },
  { id: 'wool_blue', label: 'みずいろ', color: '#8fcdf2', emoji: '🧶', wool: 'blue' },
  { id: 'sprout', label: 'め', color: '#79c94c', emoji: '🌱', plant: true, cross: true, height: 0.5, hidden: true, pickAs: 'seed' },
  { id: 'wheat', label: 'こむぎ', color: '#e8c25a', emoji: '🌾', plant: true, cross: true, height: 0.85, hidden: true, pickAs: 'seed' },
  { id: 'farmland', label: 'はたけ', color: '#7b5233', emoji: '🟫', hidden: true, pickAs: 'dirt' },
  { id: 'workbench', label: 'クラフト', color: '#b07a43', emoji: '🛠️' },
  { id: 'sakura', label: 'さくら', color: '#f6b6d2', emoji: '🌸' },
  { id: 'sponge', label: 'スポンジ', color: '#e3d14f', emoji: '🧽' },
  { id: 'emerald', label: 'エメラルド', color: '#38c172', emoji: '💚' },
  { id: 'torch', label: 'たいまつ', color: '#ffb347', emoji: '🔥', plant: true, glow: true, width: 0.18, height: 0.62 },
  { id: 'fence', label: 'さく', color: '#a9773f', emoji: '🚧', cutout: true, tall: true },
  { id: 'door', label: 'ドア', color: '#9a6534', emoji: '🚪', tall: true },
  { id: 'bed', label: 'ベッド', color: '#d9463e', emoji: '🛏️', height: 0.56 },
  { id: 'note', label: 'おんぷ', color: '#7a5233', emoji: '🎵' },
  { id: 'bomb', label: 'ばくだん', color: '#d8322c', emoji: '💣' },
  { id: 'cake', label: 'ケーキ', color: '#f6e3cf', emoji: '🎂', width: 0.86, height: 0.5 },
  { id: 'jack', label: 'ランタン', color: '#f39a2b', emoji: '🏮', glow: true },
  { id: 'door_open', label: 'ひらいた ドア', color: '#9a6534', emoji: '🚪', cutout: true, passable: true, hidden: true, pickAs: 'door' },
  { id: 'cake_half', label: 'たべかけの ケーキ', color: '#f6e3cf', emoji: '🍰', width: 0.6, height: 0.5, hidden: true, pickAs: 'cake' },
  { id: 'rainbow', label: 'にじ', color: '#f28cb1', emoji: '🌈' },
  { id: 'chocolate', label: 'チョコ', color: '#6b3f26', emoji: '🍫' },
  { id: 'bamboo', label: 'たけ', color: '#7fb850', emoji: '🎋' },
  // クラフトで つくる：タッチすると ドラゴンが うまれる・つぎの ワープへ とぶ・はなびが あがる
  { id: 'dragon_egg', label: 'たまご', color: '#c8432f', emoji: '🥚', width: 0.66, height: 0.8 },
  { id: 'portal', label: 'ワープ', color: '#9b5cf6', emoji: '🌀', glow: true },
  { id: 'fireworks', label: 'はなび', color: '#3d5bd9', emoji: '🎆' },
  { id: 'slab', label: 'はんぶん', color: '#aab3bd', emoji: '➖', height: 0.5 },
  { id: 'stairs', label: 'かいだん', color: '#d6a862', emoji: '📶', stairs: 0 },
  { id: 'stairs_1', label: 'かいだん', color: '#d6a862', emoji: '📶', stairs: 1, hidden: true, pickAs: 'stairs' },
  { id: 'stairs_2', label: 'かいだん', color: '#d6a862', emoji: '📶', stairs: 2, hidden: true, pickAs: 'stairs' },
  { id: 'stairs_3', label: 'かいだん', color: '#d6a862', emoji: '📶', stairs: 3, hidden: true, pickAs: 'stairs' },
  { id: 'tallgrass', label: 'くさむら', color: '#6dbb45', emoji: '☘️', plant: true, cross: true, height: 0.7 },
  { id: 'carpet', label: 'じゅうたん', color: '#c94f6d', emoji: '🟥', height: 0.07, passable: true },
  { id: 'bookshelf', label: 'ほんだな', color: '#a8743f', emoji: '📚' },
  { id: 'hay', label: 'ほしくさ', color: '#d9b83a', emoji: '🟨' },
  // クラフトで つくる：タッチすると あいさつ・おとが なる・なかから なにか でてくる・たべられる
  { id: 'snowman', label: 'ゆきだるま', color: '#f4f8fc', emoji: '⛄', width: 0.8 },
  { id: 'bell', label: 'ベル', color: '#f2c230', emoji: '🔔', width: 0.72, height: 0.78 },
  { id: 'musicbox', label: 'オルゴール', color: '#8b5a3c', emoji: '🎶' },
  { id: 'gift', label: 'プレゼント', color: '#e8505b', emoji: '🎁', width: 0.82, height: 0.82 },
  { id: 'candle', label: 'ろうそく', color: '#fbefd0', emoji: '🕯️', plant: true, glow: true, width: 0.26, height: 0.45 },
  { id: 'cookie', label: 'クッキー', color: '#d9a35f', emoji: '🍪', width: 0.72, height: 0.22 },
  { id: 'ladder', label: 'はしご', color: '#b48149', emoji: '🪜', passable: true, ladder: 0 },
  { id: 'ladder_1', label: 'はしご', color: '#b48149', emoji: '🪜', passable: true, ladder: 1, hidden: true, pickAs: 'ladder' },
  { id: 'ladder_2', label: 'はしご', color: '#b48149', emoji: '🪜', passable: true, ladder: 2, hidden: true, pickAs: 'ladder' },
  { id: 'ladder_3', label: 'はしご', color: '#b48149', emoji: '🪜', passable: true, ladder: 3, hidden: true, pickAs: 'ladder' },
] as const satisfies readonly MaterialDef[]
export const MATERIAL_DEFS: readonly MaterialDef[] = MATERIALS
export type Material = typeof MATERIALS[number]['id']
export type Position = { x: number; y: number; z: number }
export type Block = Position & { material: Material }
export const key = ({ x, y, z }: Position) => `${x},${y},${z}`
const ids = [undefined, ...MATERIALS.map(m => m.id)]
const codes = new Map<string, number>(MATERIALS.map((m, index) => [m.id, index + 1]))
export const materialCode = (id: unknown) => typeof id === 'string' ? codes.get(id) ?? 0 : 0
export const materialId = (code: number) => ids[code]
export const materialDef = (id: Material): MaterialDef => MATERIAL_DEFS[materialCode(id) - 1]
export const definitionAt = (code: number) => MATERIAL_DEFS[code - 1]
/** あるく ひとや どうぶつが とおりぬけられる（くさばな・ひらいた ドア）。 */
const PASSABLE = Uint8Array.from([0, ...MATERIAL_DEFS.map(m => Number(!!(m.plant || m.passable)))])
export const isPassable = (code: number) => PASSABLE[code] === 1
/** さく・しまった ドア：うえに のれない。 */
const TALL = Uint8Array.from([0, ...MATERIAL_DEFS.map(m => Number(!!m.tall))])
export const isTall = (code: number) => TALL[code] === 1

export function validDimensions({ size, height }: Dimensions) {
  return Number.isInteger(size) && size >= DEFAULT_WORLD.size && size <= MAX_WORLD.size
    && Number.isInteger(height) && height >= DEFAULT_WORLD.height && height <= MAX_WORLD.height
}

export function inside({ size, height }: Dimensions, { x, y, z }: Position) {
  return Number.isInteger(x) && x >= 0 && x < size && Number.isInteger(z) && z >= 0 && z < size
    && Number.isInteger(y) && y >= 0 && y < height
}

/** パレットに ならぶ ブロック（けいとは ひつじの けを とるまで、クラフトで つくる ものは つくるまで「？」）。クラフトだいを さいしょに おく。 */
export const PALETTE = MATERIALS.filter(m => !('hidden' in m)).sort((a, b) => Number(b.id === 'workbench') - Number(a.id === 'workbench'))
export type BlockCategoryId = 'nature' | 'plants' | 'build' | 'decor' | 'food' | 'gadgets'
export type BlockCategory = {
  readonly id: BlockCategoryId
  readonly label: string
  readonly emoji: string
  readonly items: readonly Material[]
}
/** ブロックいちらんの カテゴリ（ぜんぶの PALETTE ブロックを 1つずつ ふくむ）。 */
export const BLOCK_CATEGORIES: readonly BlockCategory[] = [
  { id: 'nature', label: 'しぜん', emoji: '🌱', items: ['grass', 'dirt', 'stone', 'sand', 'sandstone', 'snow', 'ice', 'water', 'lava', 'obsidian', 'cloud', 'sponge'] },
  { id: 'plants', label: 'き・はな', emoji: '🌳', items: ['wood', 'leaf', 'sakura', 'bamboo', 'cactus', 'sapling', 'flower', 'tallgrass', 'seed', 'mushroom', 'mushcap', 'hay', 'coral', 'shell'] },
  { id: 'build', label: 'たてもの', emoji: '🧱', items: ['plank', 'brick', 'stonebrick', 'glass', 'slab', 'stairs', 'ladder', 'fence', 'door', 'bookshelf', 'carpet'] },
  { id: 'decor', label: 'かざり', emoji: '💡', items: ['lamp', 'torch', 'jack', 'candle', 'bed', 'gold', 'diamond', 'emerald', 'crystal', 'rainbow', 'wool_white', 'wool_pink', 'wool_yellow', 'wool_blue', 'snowman'] },
  { id: 'food', label: 'たべもの', emoji: '🎂', items: ['pumpkin', 'melon', 'honey', 'cake', 'chocolate', 'cookie'] },
  { id: 'gadgets', label: 'しかけ', emoji: '✨', items: ['workbench', 'note', 'musicbox', 'bell', 'bomb', 'fireworks', 'portal', 'gift', 'dragon_egg'] },
]
/** したの バーに ならべる ブロックの かず。 */
export const QUICK_PALETTE_SIZE = 10
/** はじめに したの バーへ ならべる よく つかう ブロック。 */
export const DEFAULT_QUICK_MATERIALS: readonly Material[] = ['workbench', 'wood', 'grass', 'dirt', 'stone', 'brick', 'plank', 'glass', 'water', 'lamp']
/** ブロックを えらんだ とき、したの バーに なければ クラフトだいの つぎへ いれる（すでにあれば ならびを かえない）。 */
export function pushQuickMaterial(current: readonly Material[], picked: Material): readonly Material[] {
  if (current.includes(picked)) return current
  const head = current[0] === 'workbench' ? ['workbench' as const] : []
  const rest = current.filter(id => id !== 'workbench' && id !== picked)
  return [...head, picked, ...rest].slice(0, QUICK_PALETTE_SIZE)
}
/** ながおしで えらぶ ざいりょう（そだつ とちゅうの さくもつは たね、はたけは つち）。 */
export const pickAs = (id: Material): Material => (materialDef(id).pickAs ?? id) as Material
/** みている ほうへ のぼる かいだん（てまえが ひくく、おくが たかい）。 */
export function stairsToward(direction: { x: number; z: number }): Material {
  const facing = Math.abs(direction.x) > Math.abs(direction.z) ? (direction.x > 0 ? 1 : 3) : direction.z >= 0 ? 0 : 2
  return MATERIALS.find(m => 'stairs' in m && m.stairs === facing)!.id
}
// 向きは、はしごのマスから支えの壁へ向かう方向。
export const LADDER_WALLS = [{ x: 0, z: 1 }, { x: 1, z: 0 }, { x: 0, z: -1 }, { x: -1, z: 0 }] as const
export function ladderForFace(normal: Position): Material | undefined {
  const facing = LADDER_WALLS.findIndex(d => d.x === -normal.x && d.z === -normal.z)
  return MATERIALS.find(m => 'ladder' in m && m.ladder === facing)?.id
}
function supportsLadder(code: number) {
  const def = definitionAt(code)
  return !!def && !isPassable(code) && def.id !== 'water' && def.id !== 'lava' && !def.tall
    && def.width === undefined && def.height === undefined && def.stairs === undefined
}
export const woolMaterial = (color: WoolColor): Material => MATERIALS.find(m => 'wool' in m && m.wool === color)!.id
/** たね → め → こむぎ。タッチするたびに そだち、こむぎは とれて また たねに なる。 */
export const CROP_STAGES = ['seed', 'sprout', 'wheat'] as const satisfies readonly Material[]
export const isCrop = (material: Material) => (CROP_STAGES as readonly Material[]).includes(material)
/** たねを うえられる じめん（うえると はたけに なる）。 */
const TILLABLE: readonly Material[] = ['dirt', 'grass', 'farmland']

/** Scale landmarks from the original meadow coordinates. */
export const landmark = (coordinate: number, size: number) => Math.round(coordinate * (size - 1) / (DEFAULT_WORLD.size - 1))

export const TREASURES: readonly Block[] = ([
  [4, 9, 'diamond'], [11, 14, 'diamond'], [7, 4, 'diamond'],
  [2, 13, 'gold'], [9, 10, 'gold'], [14, 9, 'gold'], [5, 5, 'gold'],
] as const).map(([x, z, material]) => ({ x, y: 1, z, material }))

/** ひろい せかいで たからを ふやす ます目の おおきさ。 */
const TREASURE_GRID = 16
const mix = (a: number, b: number, c: number) => {
  let h = Math.imul(a + 1, 374761393) ^ Math.imul(b + 1, 668265263) ^ Math.imul(c + 1, 1274126177)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return (h ^ (h >>> 16)) >>> 0
}
/** もとの 7こに くわえて、ひろい せかいでは ます目ごとに 1こずつ かくす（おおきさだけで きまる）。 */
function treasuresFor(size: number): Block[] {
  const treasures = TREASURES.map(t => ({ ...t, x: landmark(t.x, size), z: landmark(t.z, size) }))
  const cells = Math.floor(size / TREASURE_GRID)
  if (cells < 2) return treasures
  const taken = new Set(treasures.map(t => t.x + t.z * size))
  const center = Math.floor(size / 2)
  for (let gx = 0; gx < cells; gx++) for (let gz = 0; gz < cells; gz++) {
    if ((gx + gz) % 2) continue
    const roll = mix(gx, gz, size)
    const x = gx * TREASURE_GRID + 2 + roll % (TREASURE_GRID - 4)
    const z = gz * TREASURE_GRID + 2 + (roll >>> 8) % (TREASURE_GRID - 4)
    if (taken.has(x + z * size) || (Math.abs(x - center) < 3 && Math.abs(z - center) < 3)) continue
    taken.add(x + z * size)
    treasures.push({ x, y: 1, z, material: (roll >>> 16) % 3 ? 'gold' : 'diamond' })
  }
  return treasures
}
export const treasureColumns = (size: number) => new Map(treasuresFor(size).map(t => [t.x + t.z * size, t.material]))

export function flatColumn(x: number, z: number, shore = 2, treasure: Material | null | undefined = TREASURES.find(t => t.x === x && t.z === z)?.material): Block[] {
  return [
    { x, y: 0, z, material: 'stone' },
    { x, y: 1, z, material: z <= shore ? 'sand' : treasure ?? 'dirt' },
    { x, y: 2, z, material: z < shore ? 'water' : z === shore ? 'sand' : 'grass' },
  ]
}

export function createWorld(dimensions = DEFAULT_WORLD): World {
  const { size } = dimensions
  const blocks: Block[] = []
  const at = (n: number) => landmark(n, size)
  const treasures = treasureColumns(size)
  const hillX = at(12), hillZ = at(6)
  for (let x = 0; x < size; x++) for (let z = 0; z < size; z++) {
    const column = flatColumn(x, z, at(2), treasures.get(x + z * size) ?? null)
    const rise = Math.max(0, 3 - Math.max(Math.abs(x - hillX), Math.abs(z - hillZ)))
    if (rise) {
      column[2] = { x, y: 2, z, material: 'dirt' }
      for (let y = 3; y <= 2 + rise; y++) column.push({ x, y, z, material: y === 2 + rise ? (rise === 3 ? 'snow' : 'grass') : 'dirt' })
    }
    blocks.push(...column)
  }
  for (const [x, z] of [[3, 11], [13, 13], [2, 6]]) blocks.push(...treeBlocks({ x: at(x), y: 3, z: at(z) }))
  for (const [x, y, z, material] of [
    [14, 3, 2, 'cactus'], [14, 4, 2, 'cactus'], [7, 3, 12, 'pumpkin'],
    [6, 3, 9, 'flower'], [10, 3, 12, 'flower'], [5, 3, 7, 'sapling'],
  ] as const) blocks.push({ x: at(x), y, z: at(z), material })
  return new World(dimensions, blocks)
}

/** みきが 3だん、そのうえに はっぱ。 */
export function treeBlocks({ x, y, z }: Position): Block[] {
  const blocks: Block[] = []
  for (let dy = 0; dy < 3; dy++) blocks.push({ x, y: y + dy, z, material: 'wood' })
  for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) blocks.push({ x: x + dx, y: y + 3, z: z + dz, material: 'leaf' })
  blocks.push({ x, y: y + 4, z, material: 'leaf' })
  return blocks
}

const SIDES = [{ x: 1, y: 0, z: 0 }, { x: -1, y: 0, z: 0 }, { x: 0, y: 0, z: 1 }, { x: 0, y: 0, z: -1 }] as const
const AROUND = [...SIDES, { x: 0, y: 1, z: 0 }, { x: 0, y: -1, z: 0 }]
const sand = materialCode('sand')
const water = materialCode('water')
const lava = materialCode('lava')
const snow = materialCode('snow')
const ice = materialCode('ice')
const obsidian = materialCode('obsidian')

export type CellChange = Readonly<Position & { before: number; after: number }>
export type Changes = readonly CellChange[]
type WriteCell = (p: Position, code: number) => void
type ChangeListener = (changes: Changes) => void

/** One mutable grid per game. Edits are synchronous and publish their net changes once. */
export class World implements Dimensions {
  readonly size: number
  readonly height: number
  readonly area: number
  readonly volume: number
  readonly treasures: readonly Block[]
  readonly #cells: Uint8Array
  readonly #tops: Int8Array
  readonly #surfaces: Int8Array
  readonly #treasureByIndex = new Map<number, Block>()
  readonly #missing = new Set<Block>()
  readonly #reactions = new Map<number, number>()
  readonly #falling = new Set<number>()
  readonly #listeners = new Set<ChangeListener>()

  constructor(dimensions: Dimensions, blocks: Iterable<Block> = []) {
    if (!validDimensions(dimensions)) throw new RangeError('Invalid world dimensions')
    this.size = dimensions.size
    this.height = dimensions.height
    this.area = this.size ** 2
    this.volume = this.area * this.height
    this.#cells = new Uint8Array(this.volume)
    this.#tops = new Int8Array(this.area).fill(-1)
    this.#surfaces = new Int8Array(this.area).fill(-1)
    this.treasures = treasuresFor(this.size)
    for (const t of this.treasures) this.#treasureByIndex.set(this.index(t), t)
    for (const block of blocks) {
      const index = this.index(block)
      const code = materialCode(block.material)
      if (index < 0 || !code || this.#cells[index]) throw new RangeError('Invalid or duplicate block')
      this.#cells[index] = code
    }
    // Initial generation and decoding are the only operations that build the indexes from scratch.
    for (let column = 0; column < this.area; column++) this.updateHeight(column)
    for (let i = 0; i < this.volume; i++) {
      const code = this.#cells[i]
      if (code === water || code === ice || code === lava) this.updateReaction(this.position(i))
      if (code === sand) this.updateFalling(i)
    }
    for (const [i, t] of this.#treasureByIndex) if (this.#cells[i] !== materialCode(t.material)) this.#missing.add(t)
  }

  index(p: Position) {
    return inside(this, p) ? p.x + p.z * this.size + p.y * this.area : -1
  }

  position(index: number): Position {
    return { x: index % this.size, y: Math.floor(index / this.area), z: Math.floor(index / this.size) % this.size }
  }

  codeAt(x: number, y: number, z: number) {
    if (!Number.isInteger(x) || !Number.isInteger(y) || !Number.isInteger(z)
      || x < 0 || x >= this.size || z < 0 || z >= this.size || y < 0 || y >= this.height) return 0
    return this.#cells[x + z * this.size + y * this.area] ?? 0
  }

  codeAtIndex(index: number) { return this.#cells[index] ?? 0 }
  materialAt(p: Position) { return materialId(this.codeAtIndex(this.index(p))) }

  *blocks(): IterableIterator<Block> {
    for (let i = 0; i < this.volume; i++) {
      const material = materialId(this.#cells[i])
      if (material) yield { ...this.position(i), material }
    }
  }

  topY(x: number, z: number, surface = false) {
    if (!Number.isInteger(x) || !Number.isInteger(z) || x < 0 || x >= this.size || z < 0 || z >= this.size) return -1
    return (surface ? this.#surfaces : this.#tops)[x + z * this.size] ?? -1
  }

  private updateHeight(column: number) {
    let y = this.height - 1
    while (y >= 0 && !this.codeAtIndex(column + y * this.area)) y--
    this.#tops[column] = y
    while (y >= 0) {
      const code = this.codeAtIndex(column + y * this.area)
      if (code && !isPassable(code)) break
      y--
    }
    this.#surfaces[column] = y
  }

  get foundCount() { return this.#missing.size }
  get stable() { return this.#reactions.size === 0 }
  isFound(treasure: Block) { return this.#missing.has(treasure) }

  discovered(changes: Changes) {
    const found = new Set<Block>()
    for (const change of changes) {
      const t = this.#treasureByIndex.get(this.index(change))
      if (t && change.before === materialCode(t.material) && this.#missing.has(t)) found.add(t)
    }
    return found.size ? this.treasures.filter(t => found.has(t)) : []
  }

  subscribe(listener: ChangeListener) {
    this.#listeners.add(listener)
    return () => { this.#listeners.delete(listener) }
  }

  private updateReaction(p: Position) {
    const index = this.index(p)
    const code = this.codeAtIndex(index)
    if (code !== lava && code !== ice && code !== water) {
      this.#reactions.delete(index)
      return
    }
    const touches = (match: number) => AROUND.some(d => this.codeAt(p.x + d.x, p.y + d.y, p.z + d.z) === match)
    const next = code === lava && (touches(water) || touches(ice)) ? obsidian
      : code === ice && touches(lava) ? water : code === water && touches(snow) ? ice : 0
    if (next) this.#reactions.set(index, next)
    else this.#reactions.delete(index)
  }

  private updateFalling(index: number) {
    if (index >= 2 * this.area && this.codeAtIndex(index) === sand && !this.codeAtIndex(index - this.area)) this.#falling.add(index)
    else this.#falling.delete(index)
  }

  /** Also indexes unstable cells in imported saves, which the old full scan processed on the next edit. */
  change(apply: (write: WriteCell) => void, simulate = false): Changes {
    const before = new Map<number, number>()
    const columns = new Set<number>()
    const write: WriteCell = (p, code) => {
      const index = this.index(p)
      if (index < 0 || code === this.#cells[index]) return
      if (!before.has(index)) before.set(index, this.#cells[index])
      this.#cells[index] = code
      columns.add(index % this.area)
      this.updateReaction(p)
      for (const d of AROUND) this.updateReaction({ x: p.x + d.x, y: p.y + d.y, z: p.z + d.z })
      this.updateFalling(index)
      this.updateFalling(index + this.area)
    }
    apply(write)
    if (simulate && before.size) {
      // Snapshot only the active reactions. Each pass reads one state and applies its changes together.
      for (let pass = 0; pass < 4 && this.#reactions.size; pass++) {
        for (const [index, next] of [...this.#reactions]) write(this.position(index), next)
      }
      const fallingColumns = new Set<number>()
      for (const index of this.#falling) fallingColumns.add(index % this.area)
      for (const column of fallingColumns) {
        let destination = column + this.area
        for (let index = destination; index < this.volume; index += this.area) {
          const code = this.codeAtIndex(index)
          if (!code) continue
          if (code !== sand) destination = index
          else if (destination !== index) {
            write(this.position(index), 0)
            write(this.position(destination), sand)
          }
          destination += this.area
        }
      }
    }
    // 支えと同じ変更履歴に記録して、一緒にもどせるようにする。
    for (const [index, previous] of before) {
      if (!supportsLadder(previous) || supportsLadder(this.codeAtIndex(index))) continue
      const wall = this.position(index)
      for (const [facing, d] of LADDER_WALLS.entries()) {
        const x = wall.x - d.x, z = wall.z - d.z
        if (definitionAt(this.codeAt(x, wall.y, z))?.ladder === facing) write({ x, y: wall.y, z }, 0)
      }
    }
    for (const column of columns) this.updateHeight(column)
    const changes: CellChange[] = []
    for (const [index, previous] of before) {
      const after = this.#cells[index]
      if (previous === after) continue
      const treasure = this.#treasureByIndex.get(index)
      if (treasure) {
        if (after === materialCode(treasure.material)) this.#missing.delete(treasure)
        else this.#missing.add(treasure)
      }
      changes.push({ ...this.position(index), before: previous, after })
    }
    if (changes.length) for (const listener of this.#listeners) listener(changes)
    return changes
  }
}

export function blockAt(world: World, position: Position): Block | undefined {
  const material = world.materialAt(position)
  return material && { ...position, material }
}

export function topBlock(world: World, x: number, z: number): Block {
  return blockAt(world, { x, y: world.topY(x, z), z })!
}

export const surfaceOf = (world: World) => (x: number, z: number) => blockAt(world, { x, y: world.topY(x, z, true), z })
export const isStable = (world: World) => world.stable
export const foundTreasures = (world: World) => world.treasures.filter(t => world.isFound(t))

export function undoChanges(world: World, changes: Changes) {
  world.change(write => { for (const cell of changes) write(cell, cell.before) })
}

export function netMaterialChange(changes: Changes, code: number) {
  return changes.reduce((net, c) => net + Number(c.after === code) - Number(c.before === code), 0)
}

/** みずが よこへ ひろがる マスの かず。 */
export const FLOW_REACH = 3
export const FLOW_LIMIT = 60

function flow(world: World, write: WriteCell, sources: readonly Position[]) {
  const open = (p: Position) => p.y > 0 && inside(world, p) && !world.codeAt(p.x, p.y, p.z)
  const queue = sources.map(p => ({ p, reach: 0 }))
  let added = 0
  const fill = (p: Position, reach: number) => {
    write(p, water)
    queue.push({ p, reach })
    added++
  }
  for (let i = 0; i < queue.length && added < FLOW_LIMIT; i++) {
    const { p, reach } = queue[i]
    const below = { ...p, y: p.y - 1 }
    if (open(below)) { fill(below, 0); continue }
    if (reach >= FLOW_REACH) continue
    for (const side of SIDES) {
      const next = { x: p.x + side.x, y: p.y, z: p.z + side.z }
      if (added < FLOW_LIMIT && open(next)) fill(next, reach + 1)
    }
  }
}

/** 「ひろく」の ときは、さわった めんに そった 3×3 を まとめて おく・こわす。 */
export function brushCells(center: Position, normal: Position, wide: boolean): Position[] {
  if (!wide) return [center]
  const cells = [center]
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
    if (!a && !b) continue
    if (normal.x) cells.push({ x: center.x, y: center.y + a, z: center.z + b })
    else if (normal.z) cells.push({ x: center.x + a, y: center.y + b, z: center.z })
    else cells.push({ x: center.x + a, y: center.y, z: center.z + b })
  }
  return cells
}

/** おく・こわす・ぬる（さわった ブロックを えらんだ ブロックに かえる）。 */
export type EditMode = 'place' | 'remove' | 'paint'

export function editWorld(world: World, target: Position | readonly Position[], material: Material, mode: EditMode): Changes {
  const targets: readonly Position[] = Array.isArray(target) ? target : [target as Position]
  const valid = targets.filter(p => inside(world, p) && p.y > 0)
  const get = (p: Position) => world.codeAt(p.x, p.y, p.z)
  return world.change(write => {
    if (mode === 'remove') {
      const removed = valid.filter(p => get(p))
      const holes = removed.filter(p => get(p) !== water)
      for (const p of removed) write(p, 0)
      const flooded = holes.filter(p => world.codeAt(p.x, p.y + 1, p.z) === water || SIDES.some(s => world.codeAt(p.x + s.x, p.y, p.z + s.z) === water))
      for (const p of flooded) write(p, water)
      flow(world, write, flooded)
      // じめんが なくなった くさばなは いっしょに なくなる
      for (const p of removed) {
        const above = { ...p, y: p.y + 1 }
        if (definitionAt(get(above))?.plant) write(above, 0)
      }
      return
    }
    const code = materialCode(material)
    if (mode === 'paint') {
      // くさばなと みずは ぬれない（ブロックを べつの ブロックに かえるだけ）
      if (code === water || definitionAt(code).plant || definitionAt(code).ladder !== undefined) return
      const painted: Position[] = []
      for (const p of valid) {
        const existing = get(p)
        if (!existing || existing === code || existing === water || definitionAt(existing).plant) continue
        write(p, code)
        painted.push(p)
      }
      if (material === 'sponge') for (const p of painted) absorb(world, write, p)
      return
    }
    const placed: Position[] = []
    for (const p of valid) {
      const existing = get(p)
      if (existing && (existing !== water || code === water)) continue
      if (!AROUND.some(d => world.codeAt(p.x + d.x, p.y + d.y, p.z + d.z))) continue
      const facing = definitionAt(code).ladder
      if (facing !== undefined) {
        const wall = LADDER_WALLS[facing]
        if (!supportsLadder(world.codeAt(p.x + wall.x, p.y, p.z + wall.z))) continue
      }
      if (material === 'seed') {
        const ground = { ...p, y: p.y - 1 }
        const soil = world.materialAt(ground)
        if (!soil || !TILLABLE.includes(soil)) continue
        write(ground, materialCode('farmland'))
      }
      write(p, code)
      placed.push(p)
    }
    if (code === water) flow(world, write, placed)
    if (material === 'sponge') for (const p of placed) absorb(world, write, p)
  }, true)
}

/** スポンジが すいとる みずの かずと、とどく きょり。 */
export const SPONGE_LIMIT = 65
export const SPONGE_REACH = 5

/** スポンジに つながっている みずを すいとる。 */
function absorb(world: World, write: WriteCell, sponge: Position) {
  const queue: Position[] = [sponge]
  const seen = new Set([world.index(sponge)])
  let absorbed = 0
  for (let i = 0; i < queue.length && absorbed < SPONGE_LIMIT; i++) {
    for (const d of AROUND) {
      const p = { x: queue[i].x + d.x, y: queue[i].y + d.y, z: queue[i].z + d.z }
      const index = world.index(p)
      if (index < 0 || seen.has(index) || world.codeAtIndex(index) !== water) continue
      seen.add(index)
      if (Math.abs(p.x - sponge.x) + Math.abs(p.y - sponge.y) + Math.abs(p.z - sponge.z) > SPONGE_REACH) continue
      write(p, 0)
      queue.push(p)
      if (++absorbed >= SPONGE_LIMIT) break
    }
  }
}

const DOORS: readonly number[] = [materialCode('door'), materialCode('door_open')]
/** ドアを ひらく・しめる。かさねた ドアは いっしょに うごく。 */
export function toggleDoor(world: World, p: Position): Changes {
  const code = world.codeAt(p.x, p.y, p.z)
  if (!DOORS.includes(code)) return []
  const next = code === DOORS[0] ? DOORS[1] : DOORS[0]
  return world.change(write => {
    let bottom = p.y
    while (DOORS.includes(world.codeAt(p.x, bottom - 1, p.z))) bottom--
    for (let y = bottom; DOORS.includes(world.codeAt(p.x, y, p.z)); y++) write({ ...p, y }, next)
  })
}

/** たべた あとに のこる もの（ケーキは 2かい、クッキーは 1かいで なくなる）。 */
const BITES: Partial<Record<Material, number>> = { cake: materialCode('cake_half'), cake_half: 0, cookie: 0 }
/** ケーキや クッキーを ひとくち たべる。 */
export function eatFood(world: World, p: Position): Changes {
  const left = BITES[world.materialAt(p) as Material]
  if (left === undefined) return []
  return world.change(write => write(p, left), true)
}

const SLAB = materialCode('slab'), STONE = materialCode('stone')
/** はんぶんの うえに はんぶんを かさねると、ぴったり 1つの いしに なる（ひろく でも はんぶんの ところだけ）。 */
export function stackSlabs(world: World, cells: readonly Position[]): Changes {
  const slabs = cells.filter(p => world.codeAt(p.x, p.y, p.z) === SLAB)
  if (!slabs.length) return []
  return world.change(write => { for (const p of slabs) write(p, STONE) }, true)
}

/** プレゼントを あけると でてくる ブロック（クラフトで つくる ものは でない）。 */
export const GIFT_SURPRISES = ['diamond', 'gold', 'emerald', 'crystal', 'rainbow', 'chocolate', 'melon', 'pumpkin', 'sakura', 'honey'] as const satisfies readonly Material[]
/** プレゼントを あける。なかの ブロックに かわる。 */
export function openGift(world: World, p: Position, surprise: Material): Changes {
  if (world.materialAt(p) !== 'gift') return []
  return world.change(write => write(p, materialCode(surprise)), true)
}

const portal = materialCode('portal')
/** start から つながっている ワープブロックを ぜんぶ group に いれる。 */
function joinPortals(world: World, start: number, group: Set<number>) {
  group.add(start)
  const queue = [start]
  for (let i = 0; i < queue.length; i++) {
    const p = world.position(queue[i])
    for (const d of AROUND) {
      const index = world.index({ x: p.x + d.x, y: p.y + d.y, z: p.z + d.z })
      if (index < 0 || group.has(index) || world.codeAtIndex(index) !== portal) continue
      group.add(index)
      queue.push(index)
    }
  }
}

/**
 * せかいに ある ワープゲート。つながった ワープブロックは 1つの ゲートで、
 * いちばん したの ブロック（ほぞんの じゅんで さいしょ）を ゲートの ばしょと する。
 */
export function portalGates(world: World): Position[] {
  const gates: Position[] = []
  const seen = new Set<number>()
  for (let index = 0; index < world.volume; index++) {
    if (world.codeAtIndex(index) !== portal || seen.has(index)) continue
    gates.push(world.position(index))
    joinPortals(world, index, seen)
  }
  return gates
}

/** さわった ワープの つぎの ゲート（ばしょの じゅんに めぐる）。ほかに ゲートが なければ null。 */
export function nextPortal(world: World, from: Position): Position | null {
  if (world.codeAt(from.x, from.y, from.z) !== portal) return null
  const gates = portalGates(world)
  if (gates.length < 2) return null
  const here = new Set<number>()
  joinPortals(world, world.index(from), here)
  return gates[(gates.findIndex(gate => here.has(world.index(gate))) + 1) % gates.length]
}

/** ワープした さきで、ゲートの うえに たつ。 */
export const arriveAt = (world: World, gate: Position) => settleWalker(world, { ...gate, y: Math.min(world.height - 1, gate.y + 1) })

/** ばくだんが こわす はんい（ブロックの まんなかからの きょり）。 */
export const BLAST_RADIUS = 2.5
/** いっしょに ばくはつする ばくだんの かずの じょうげん。 */
export const MAX_BLAST_CHAIN = 8
const bomb = materialCode('bomb')

/** ばくだんの まわりの こわれる ブロック。はんいの なかの ばくだんも いっしょに ばくはつする（くろいしは こわれない）。 */
export function blastArea(world: World, center: Position): { cells: Position[]; bombs: Position[] } {
  const bombs: Position[] = []
  if (world.codeAt(center.x, center.y, center.z) !== bomb) return { cells: [], bombs }
  bombs.push(center)
  const lit = new Set([world.index(center)])
  const cells = new Map<number, Position>()
  const r = Math.ceil(BLAST_RADIUS)
  for (let i = 0; i < bombs.length; i++) {
    const c = bombs[i]
    for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) for (let dz = -r; dz <= r; dz++) {
      if (dx * dx + dy * dy + dz * dz > BLAST_RADIUS ** 2) continue
      const p = { x: c.x + dx, y: c.y + dy, z: c.z + dz }
      const index = world.index(p)
      const code = world.codeAtIndex(index)
      if (index < 0 || p.y <= 0 || !code || code === obsidian) continue
      cells.set(index, p)
      if (code === bomb && !lit.has(index) && bombs.length < MAX_BLAST_CHAIN) {
        lit.add(index)
        bombs.push(p)
      }
    }
  }
  return { cells: [...cells.values()], bombs }
}

/** ばくだんを ばくはつさせる。こわれた ばしょに みずが あれば ながれこむ。 */
export function explode(world: World, center: Position): { changes: Changes; bombs: Position[] } {
  const { cells, bombs } = blastArea(world, center)
  return { changes: cells.length ? editWorld(world, cells, 'bomb', 'remove') : [], bombs }
}

/** さくもつを タッチすると 1だん そだち、こむぎは とれて たねに もどる。 */
export function tendCrops(world: World, targets: readonly Position[]) {
  let harvested = 0
  const changes = world.change(write => {
    for (const p of targets) {
      const material = world.materialAt(p)
      if (!material || !isCrop(material)) continue
      const stage = (CROP_STAGES as readonly Material[]).indexOf(material)
      if (material === 'wheat') harvested++
      write(p, materialCode(CROP_STAGES[(stage + 1) % CROP_STAGES.length]))
    }
  })
  return { changes, harvested }
}

/** こわすと とれる こむぎの かず。足場がなくなって消えたものは含めない。 */
export function wheatAt(world: World, targets: readonly Position[]) {
  const wheat = materialCode('wheat')
  return [...new Set(targets.map(p => world.index(p)))].filter(i => world.codeAtIndex(i) === wheat).length
}

export function growTree(world: World, sapling: Position): Changes {
  if (world.materialAt(sapling) !== 'sapling') return []
  const trunk = [1, 2].map(dy => ({ ...sapling, y: sapling.y + dy }))
  if (!trunk.every(p => inside(world, p) && !world.materialAt(p))) return []
  return world.change(write => {
    for (const block of treeBlocks(sapling)) {
      const existing = world.materialAt(block)
      if (!existing || existing === 'sapling') write(block, materialCode(block.material))
    }
  })
}

const solidAt = (world: World, x: number, y: number, z: number) => {
  const code = world.codeAt(x, y, z)
  return code !== 0 && code !== water && !isPassable(code)
}

function fall(world: World, p: Position): Position {
  let y = p.y
  while (y > 1 && definitionAt(world.codeAt(p.x, y, p.z))?.ladder === undefined && !solidAt(world, p.x, y - 1, p.z)) y--
  return { ...p, y }
}

/** あしもとの ブロックが ひくい（はんぶんなど）ぶんだけ、ブロック 1つぶんより したに たつ。 */
export function sinkAt(world: World, x: number, y: number, z: number) {
  const code = world.codeAt(x, y, z)
  if (!code || code === water || isPassable(code)) return 0
  return 1 - (definitionAt(code).height ?? 1)
}

const bodyFree =(world: World, { x, y, z }: Position) => !solidAt(world, x, y, z) && !solidAt(world, x, y + 1, z)

/** 次の一段、または同じはしごと壁の上端の間を移動する。 */
export function ladderStep(world: World, from: Position, dy: 1 | -1): Position | undefined {
  const { x, y, z } = from
  const facing = definitionAt(world.codeAt(x, y, z))?.ladder
  const next = { x, y: y + dy, z }
  if (!inside(world, next)) return
  if (facing !== undefined) {
    if (!bodyFree(world, next)) return
    if (definitionAt(world.codeAt(x, next.y, z))?.ladder === facing) return next
    if (dy < 0) {
      const ground = world.codeAt(x, next.y - 1, z)
      if (solidAt(world, x, next.y - 1, z) && ground !== lava && !isTall(ground)) return next
      return
    }
    const wall = LADDER_WALLS[facing]
    const ledge = { ...next, x: x + wall.x, z: z + wall.z }
    if (bodyFree(world, ledge)) return ledge
  } else if (dy > 0) {
    if (definitionAt(world.codeAt(x, next.y, z))?.ladder !== undefined && bodyFree(world, next)) return next
  } else {
    for (const [side, wall] of LADDER_WALLS.entries()) {
      const rung = { ...next, x: x - wall.x, z: z - wall.z }
      if (definitionAt(world.codeAt(rung.x, rung.y, rung.z))?.ladder === side &&
          bodyFree(world, rung) && !solidAt(world, rung.x, y + 1, rung.z)) return rung
    }
  }
}

export function settleWalker(world: World, walker: Position): Position {
  let y = walker.y
  while (y < world.height - 1 && !bodyFree(world, { ...walker, y })) y++
  return fall(world, { ...walker, y })
}

/** その れつの いちばん うえの じめんに たつ（そらの しまや やねの うえでも、みえている ばしょから はじまる）。 */
export function startWalker(world: World, x: number, z: number): Position {
  return settleWalker(world, { x, y: Math.max(1, world.topY(x, z, true) + 1), z })
}

export function walk(world: World, from: Position, dir: { x: number; z: number }): Position {
  const ground = ({ x, y, z }: Position) => world.codeAt(x, y - 1, z)
  const step = (at: Position, climb: boolean): Position | null => {
    const next = { x: at.x + dir.x, y: at.y, z: at.z + dir.z }
    if (!inside(world, next)) return null
    let to: Position | null = null
    if (bodyFree(world, next)) to = fall(world, next)
    else if (climb) {
      // だんさは 2だんまで じどうで のぼれる（さく・しまった ドアは のりこえない）
      for (const rise of [1, 2] as const) {
        if (isTall(world.codeAt(next.x, at.y + rise - 1, next.z))) break
        if (solidAt(world, at.x, at.y + rise + 1, at.z)) break
        const up = { ...next, y: at.y + rise }
        if (up.y < world.height && bodyFree(world, up)) { to = up; break }
      }
    }
    // ようがんの うえや、さく・ドアの うえには のらない
    return to && ground(to) !== lava && !isTall(ground(to)) ? to : null
  }
  let at = step(from, true)
  if (!at) return from
  for (let i = 0; i < world.size && ground(at) === ice; i++) {
    const next = step(at, false)
    if (!next) break
    at = next
  }
  return at
}
