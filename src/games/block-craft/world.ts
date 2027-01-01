import { FREIGHT_BLOCKS, STOCK_SENSOR_BLOCKS, type Stock } from './freight'
import { COMPOST_BLOCKS } from './compost'
import { cropStages, VEGETABLES, VEGETABLE_BLOCKS, type Vegetable } from './vegetables'
import { BEDS, JEWEL_BED_BLOCKS } from './beds'
import { BANNER_BLOCKS, type Banner } from './banners'
import { CLASSIC_FLEECE, MORE_FLEECE, FLEECE, carpetMaterial, woolMaterial, type WoolColor } from './textiles'
import { doorCells } from './doors'
import { isRedstonePart, manualDoor, updateRedstone } from './redstone'

export const WAYMARKS = ['waymark_north', 'waymark_east', 'waymark_south', 'waymark_west'] as const
const WAYMARK_LABELS = ['きた', 'ひがし', 'みなみ', 'にし'] as const
const WAYMARK_ARROWS = ['↑', '→', '↓', '←'] as const

export const DEFAULT_WORLD = { size: 16, height: 12 }
export const MAX_WORLD = { size: 128, height: 64 }
export type Dimensions = { readonly size: number; readonly height: number }

export const POT_FLOWERS = ['flower', 'poppy', 'cornflower', 'oxeye_daisy', 'sunflower'] as const
type PotFlower = typeof POT_FLOWERS[number]
const potLabels: Record<PotFlower, string> = {
  flower: 'はなの はち', poppy: 'ポピーの はち', cornflower: 'ヤグルマギクの はち', oxeye_daisy: 'ヒナギクの はち', sunflower: 'ひまわりの はち',
}
export const isPotFlower = (material: Material | undefined): material is PotFlower =>
  POT_FLOWERS.some(flower => flower === material)
export const plantedPot = (flower: PotFlower) => `potted_${flower}` as const

export { woolMaterial, type WoolColor } from './textiles'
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
  depth?: number
  offsetX?: number
  offsetZ?: number
  climbable?: boolean
  pot?: 'empty' | PotFlower
  glass?: 'block' | 'pane'
  compost?: number
  banner?: Banner
  rail?: boolean
  cart?: boolean
  stock?: Stock
  nectar?: 0 | 1 | 2 | 3
  aquarium?: 'empty' | 'cod' | 'salmon' | 'tropical_fish'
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
type CopperDecoration = 'cut_copper' | 'chiseled_copper' | 'copper_grate'

function decorativeFinishes<T extends CopperDecoration>(id: T, label: string, emoji: string, color: string) {
  const finishes = [
    ['waxed_', 'ろうびきの ', color],
    ['exposed_', 'くすんだ ', '#a47f61'], ['waxed_exposed_', 'ろうびきの くすんだ ', '#a47f61'],
    ['weathered_', 'まだらの ', '#708e73'], ['waxed_weathered_', 'ろうびきの まだらの ', '#708e73'],
    ['oxidized_', 'あおさびの ', '#55a48c'], ['waxed_oxidized_', 'ろうびきの あおさびの ', '#55a48c'],
  ] as const
  return finishes.map(([prefix, text, tint]) => ({
    id: `${prefix}${id}` as const, label: text + label, color: tint, emoji, hidden: true, pickAs: id, cutout: id === 'copper_grate',
  }))
}
function woolBlock({ id, label, tint }: typeof FLEECE[number]) {
  return { id: woolMaterial(id), label, color: tint, emoji: '🧶', wool: id }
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
  { id: 'glass', label: 'ガラス', color: '#d9f4ff', emoji: '🪟', opacity: 0.4, glass: 'block' },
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
  ...CLASSIC_FLEECE.map(woolBlock),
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
  { id: 'ladder', label: 'はしご', color: '#b48149', emoji: '🪜', passable: true, climbable: true, ladder: 0 },
  { id: 'ladder_1', label: 'はしご', color: '#b48149', emoji: '🪜', passable: true, ladder: 1, hidden: true, pickAs: 'ladder' },
  { id: 'ladder_2', label: 'はしご', color: '#b48149', emoji: '🪜', passable: true, ladder: 2, hidden: true, pickAs: 'ladder' },
  { id: 'ladder_3', label: 'はしご', color: '#b48149', emoji: '🪜', passable: true, ladder: 3, hidden: true, pickAs: 'ladder' },
  { id: 'gate', label: 'さくの とびら', color: '#bd8b50', emoji: '🚧', cutout: true, tall: true },
  { id: 'gate_open', label: 'ひらいた さくの とびら', color: '#bd8b50', emoji: '🚧', cutout: true, passable: true, hidden: true, pickAs: 'gate' },
  { id: 'sea_lantern', label: 'うみの あかり', color: '#b9f5e5', emoji: '🐚', glow: true },
  { id: 'basalt', label: 'げんぶがん', color: '#565764', emoji: '🪨' },
  { id: 'prismarine', label: 'うみの れんが', color: '#58a99c', emoji: '🌊' },
  { id: 'quartz', label: 'しろい はしら', color: '#e8dfd4', emoji: '🏛️' },
  { id: 'gravel', label: 'じゃり', color: '#918783', emoji: '⛰️', falls: true },
  { id: 'bread', label: 'パン', color: '#c58642', emoji: '🍞', width: 0.72, height: 0.36, hidden: true, pickAs: 'seed' },
  { id: 'wood_x', label: 'き', color: '#bf894c', emoji: '🪵', hidden: true, pickAs: 'wood' },
  { id: 'wood_z', label: 'き', color: '#bf894c', emoji: '🪵', hidden: true, pickAs: 'wood' },
  { id: 'lamp_off', label: 'きえた ひかり', color: '#856540', emoji: '💡', hidden: true, pickAs: 'lamp' },
  { id: 'furnace', label: 'かまど', color: '#73777a', emoji: '♨️' },
  { id: 'clay', label: 'ねんど', color: '#a5b2c5', emoji: '🩶' },
  { id: 'terracotta', label: 'テラコッタ', color: '#c27c58', emoji: '🏺' },
  { id: 'smooth_stone', label: 'みがきいし', color: '#bdc2c4', emoji: '◻️' },
  { id: 'cracked_brick', label: 'ひびれんが', color: '#9198a4', emoji: '🏚️' },
  { id: 'charcoal', label: 'もくたん', color: '#3d3937', emoji: '⬛' },
  { id: 'iron_ore', label: 'てっこうせき', color: '#c69e87', emoji: '⛏️' },
  { id: 'copper_ore', label: 'どうこうせき', color: '#ce825e', emoji: '⛏️' },
  { id: 'gold_ore', label: 'きんこうせき', color: '#f4c430', emoji: '⛏️' },
  { id: 'diamond_ore', label: 'ダイヤの げんせき', color: '#5ee3e0', emoji: '💎' },
  { id: 'iron_block', label: 'てつ', color: '#d2d8dd', emoji: '🔩' },
  { id: 'copper_block', label: 'どう', color: '#bd7656', emoji: '🟠' },
  { id: 'exposed_copper', label: 'くすんだ どう', color: '#a47f61', emoji: '🟤', hidden: true, pickAs: 'copper_block' },
  { id: 'weathered_copper', label: 'まだらの どう', color: '#708e73', emoji: '🟢', hidden: true, pickAs: 'copper_block' },
  { id: 'oxidized_copper', label: 'あおさびの どう', color: '#55a48c', emoji: '🟩', hidden: true, pickAs: 'copper_block' },
  { id: 'home_bed', label: 'わがやの ベッド', color: '#cb4b49', emoji: '🛏️', height: 0.56, hidden: true, pickAs: 'bed' },
  { id: 'ladder_east', label: 'はしご', color: '#be8b50', emoji: '🪜', width: 0.16, depth: 0.86, offsetX: -0.42, cutout: true, passable: true, climbable: true, hidden: true, pickAs: 'ladder' },
  { id: 'ladder_west', label: 'はしご', color: '#be8b50', emoji: '🪜', width: 0.16, depth: 0.86, offsetX: 0.42, cutout: true, passable: true, climbable: true, hidden: true, pickAs: 'ladder' },
  { id: 'ladder_north', label: 'はしご', color: '#be8b50', emoji: '🪜', width: 0.86, depth: 0.16, offsetZ: 0.42, cutout: true, passable: true, climbable: true, hidden: true, pickAs: 'ladder' },
  { id: 'ladder_south', label: 'はしご', color: '#be8b50', emoji: '🪜', width: 0.86, depth: 0.16, offsetZ: -0.42, cutout: true, passable: true, climbable: true, hidden: true, pickAs: 'ladder' },
  { id: 'scaffolding', label: 'あしば', color: '#d6b16b', emoji: '🎋', cutout: true, passable: true, climbable: true },
  { id: 'chain', label: 'くさり', color: '#667382', emoji: '⛓️', width: 0.22, cutout: true, passable: true },
  { id: 'iron_bars', label: 'てつごうし', color: '#a7b2bf', emoji: '🔩', cutout: true, tall: true },
  { id: 'mossy_brick', label: 'こけれんが', color: '#799069', emoji: '🌿' },
  { id: 'chiseled_brick', label: 'ほりいし', color: '#9398a3', emoji: '🗿' },
  { id: 'redstone_wire', label: 'あかい こな', color: '#893032', emoji: '🔴', height: 0.06, passable: true },
  { id: 'redstone_wire_on', label: 'ひかる こな', color: '#ff493d', emoji: '🔴', height: 0.06, passable: true, glow: true, hidden: true, pickAs: 'redstone_wire' },
  { id: 'lever', label: 'レバー', color: '#967449', emoji: '🎚️', width: 0.44, height: 0.55, passable: true },
  { id: 'lever_on', label: 'オンの レバー', color: '#bf955b', emoji: '🎚️', width: 0.44, height: 0.55, passable: true, hidden: true, pickAs: 'lever' },
  { id: 'redstone_lamp', label: 'かいろランプ', color: '#8b6647', emoji: '💡' },
  { id: 'redstone_lamp_on', label: 'ついた かいろランプ', color: '#ffc766', emoji: '💡', glow: true, hidden: true, pickAs: 'redstone_lamp' },
  { id: 'redstone_block', label: 'レッドストーン', color: '#c33636', emoji: '🟥' },
  { id: 'iron_door', label: 'てつの ドア', color: '#aeb9bf', emoji: '🚪', tall: true },
  { id: 'iron_door_open', label: 'ひらいた てつの ドア', color: '#aeb9bf', emoji: '🚪', width: 0.15, depth: 1, offsetX: -0.42, passable: true, hidden: true, pickAs: 'iron_door' },
  { id: 'iron_trapdoor', label: 'てつの はねぶた', color: '#8498a4', emoji: '🔩', height: 0.18, cutout: true },
  { id: 'iron_trapdoor_open', label: 'ひらいた はねぶた', color: '#8498a4', emoji: '🔩', width: 0.16, depth: 1, offsetX: -0.42, cutout: true, passable: true, hidden: true, pickAs: 'iron_trapdoor' },
  { id: 'note_on', label: 'しんごうの おんぷ', color: '#a16847', emoji: '🎵', hidden: true, pickAs: 'note' },
  { id: 'waxed_copper', label: 'ろうびきの どう', color: '#bd7656', emoji: '🟠', hidden: true, pickAs: 'copper_block' },
  { id: 'waxed_exposed_copper', label: 'ろうびきの くすんだ どう', color: '#a47f61', emoji: '🟤', hidden: true, pickAs: 'copper_block' },
  { id: 'waxed_weathered_copper', label: 'ろうびきの まだらの どう', color: '#708e73', emoji: '🟢', hidden: true, pickAs: 'copper_block' },
  { id: 'waxed_oxidized_copper', label: 'ろうびきの あおさびの どう', color: '#55a48c', emoji: '🟩', hidden: true, pickAs: 'copper_block' },
  { id: 'cut_copper', label: 'きりだしどう', color: '#c67b5c', emoji: '🟧' },
  { id: 'chiseled_copper', label: 'もようの どう', color: '#b97650', emoji: '🔶' },
  { id: 'copper_grate', label: 'どうの あみ', color: '#bc795b', emoji: '🟫', cutout: true },
  { id: 'copper_bulb', label: 'どうの でんきゅう', color: '#92674d', emoji: '💡' },
  { id: 'copper_bulb_powered', label: 'しんごうの でんきゅう', color: '#92674d', emoji: '💡', hidden: true, pickAs: 'copper_bulb' },
  { id: 'copper_bulb_lit', label: 'ついた どうの でんきゅう', color: '#ffd077', emoji: '💡', glow: true, hidden: true, pickAs: 'copper_bulb' },
  { id: 'copper_bulb_lit_powered', label: 'しんごうで ひかる でんきゅう', color: '#ffd077', emoji: '💡', glow: true, hidden: true, pickAs: 'copper_bulb' },
  { id: 'copper_door', label: 'どうの ドア', color: '#b77754', emoji: '🚪', cutout: true, tall: true },
  { id: 'copper_door_open', label: 'ひらいた どうの ドア', color: '#b77754', emoji: '🚪', width: 0.15, depth: 1, offsetX: -0.42, cutout: true, passable: true, hidden: true, pickAs: 'copper_door' },
  { id: 'copper_door_powered', label: 'しんごうの どうの ドア', color: '#b77754', emoji: '🚪', cutout: true, tall: true, hidden: true, pickAs: 'copper_door' },
  { id: 'copper_door_open_powered', label: 'ひらいた どうの ドア', color: '#b77754', emoji: '🚪', width: 0.15, depth: 1, offsetX: -0.42, cutout: true, passable: true, hidden: true, pickAs: 'copper_door' },
  { id: 'copper_trapdoor', label: 'どうの はねぶた', color: '#b37857', emoji: '🔩', height: 0.18, cutout: true },
  { id: 'copper_trapdoor_open', label: 'ひらいた どうの はねぶた', color: '#b37857', emoji: '🔩', width: 0.16, depth: 1, offsetX: -0.42, cutout: true, passable: true, hidden: true, pickAs: 'copper_trapdoor' },
  { id: 'copper_trapdoor_powered', label: 'しんごうの どうの はねぶた', color: '#b37857', emoji: '🔩', height: 0.18, cutout: true, hidden: true, pickAs: 'copper_trapdoor' },
  { id: 'copper_trapdoor_open_powered', label: 'ひらいた どうの はねぶた', color: '#b37857', emoji: '🔩', width: 0.16, depth: 1, offsetX: -0.42, cutout: true, passable: true, hidden: true, pickAs: 'copper_trapdoor' },
  ...decorativeFinishes('cut_copper', 'きりだしどう', '🟧', '#c67b5c'),
  ...decorativeFinishes('chiseled_copper', 'もようの どう', '🔶', '#b97650'),
  ...decorativeFinishes('copper_grate', 'どうの あみ', '🟫', '#bc795b'),
  { id: 'rail', label: 'レール', color: '#898782', emoji: '🛤️', rail: true, height: 0.92 },
  { id: 'station_rail', label: 'えきの レール', color: '#c39550', emoji: '🚉', rail: true, height: 0.92 },
  { id: 'crossing_rail', label: 'こうさ レール', color: '#9c9290', emoji: '✚', rail: true, height: 0.92 },
  { id: 'switch_rail', label: 'ぶんき レール', color: '#aa8053', emoji: '🔀', rail: true, height: 0.92 },
  { id: 'switch_rail_on', label: 'きりかえた レール', color: '#dba859', emoji: '🔀', rail: true, height: 0.92, hidden: true, pickAs: 'switch_rail' },
  { id: 'signal_rail', label: 'しんごう レール', color: '#99453c', emoji: '🚦', rail: true, height: 0.92 },
  { id: 'signal_rail_on', label: 'あおの レール', color: '#53935c', emoji: '🚦', rail: true, height: 0.92, hidden: true, pickAs: 'signal_rail' },
  { id: 'minecart', cart: true, label: 'トロッコ', color: '#757f8c', emoji: '🛒', width: 0.88, height: 0.62, passable: true },
  { id: 'detector_rail', label: 'かんち レール', color: '#a06d55', emoji: '🔔', rail: true, height: 0.92, hidden: true, pickAs: 'rail' },
  { id: 'detector_rail_on', label: 'かんちした レール', color: '#ec7058', emoji: '🔔', rail: true, height: 0.92, hidden: true, pickAs: 'rail' },
  { id: 'powered_rail', label: 'かそく レール', color: '#af903f', emoji: '⚡', rail: true, height: 0.92, hidden: true, pickAs: 'rail' },
  { id: 'powered_rail_on', label: 'つうでんした かそく レール', color: '#ffd858', emoji: '⚡', rail: true, height: 0.92, hidden: true, pickAs: 'rail' },
  { id: 'detector_station_rail', label: 'かんちする えき', color: '#bb8756', emoji: '🚉', rail: true, height: 0.92, hidden: true, pickAs: 'station_rail' },
  { id: 'detector_station_rail_on', label: 'ていしゃちゅうの えき', color: '#e88854', emoji: '🚉', rail: true, height: 0.92, hidden: true, pickAs: 'station_rail' },
  { id: 'wet_sponge', label: 'ぬれた スポンジ', color: '#99973f', emoji: '🧽', hidden: true, pickAs: 'sponge' },
  { id: 'prismarine_bricks', label: 'うみの タイル', color: '#5cae9c', emoji: '🟩' },
  { id: 'dark_prismarine', label: 'こいろの うみいし', color: '#30645c', emoji: '🟢' },
  { id: 'prismarine_slab', label: 'うみの ハーフ', color: '#65b5a7', emoji: '🧱', height: 0.5 },
  { id: 'kelp', label: 'コンブ', color: '#4a8251', emoji: '🌿', plant: true, cross: true, height: 0.95 },
  { id: 'sea_pickle', label: 'シーピクルス', color: '#bdd66b', emoji: '🪸', plant: true, cross: true, glow: true, height: 0.5 },
  { id: 'conduit', label: 'コンジット', color: '#47a9a2', emoji: '🐚', glow: true },
  { id: 'dried_kelp', label: 'ほしコンブ', color: '#535840', emoji: '🌿', height: 0.14, width: 0.8, passable: true, hidden: true, pickAs: 'kelp' },
  { id: 'kelp_block', label: 'ほしコンブの たば', color: '#545a3e', emoji: '📦', hidden: true, pickAs: 'kelp' },
  { id: 'kelp_block_two', label: 'コンブの たば（あと 2かい）', color: '#4c4f38', emoji: '📦', hidden: true, pickAs: 'kelp' },
  { id: 'kelp_block_one', label: 'コンブの たば（あと 1かい）', color: '#434534', emoji: '📦', hidden: true, pickAs: 'kelp' },
  { id: 'fishing_rod', label: 'つりざお', color: '#b68b54', emoji: '🎣', cross: true, passable: true, height: 1 },
  { id: 'cod', label: 'タラ', color: '#c4a37e', emoji: '🐟', cross: true, passable: true, height: 0.62 },
  { id: 'salmon', label: 'サケ', color: '#e07f69', emoji: '🐟', cross: true, passable: true, height: 0.62 },
  { id: 'tropical_fish', label: 'ねったいぎょ', color: '#f7a64f', emoji: '🐠', cross: true, passable: true, height: 0.7 },
  { id: 'cooked_cod', label: 'やきタラ', color: '#ddb781', emoji: '🍽️', cross: true, passable: true, height: 0.45 },
  { id: 'cooked_salmon', label: 'やきザケ', color: '#f0a486', emoji: '🍽️', cross: true, passable: true, height: 0.45 },
  { id: 'aquarium', label: 'すいそう', color: '#76cfdd', emoji: '🫧', opacity: 0.35, hidden: true, pickAs: 'glass', aquarium: 'empty' },
  { id: 'cod_aquarium', label: 'タラの すいそう', color: '#76cfdd', emoji: '🐟', opacity: 0.35, hidden: true, pickAs: 'glass', aquarium: 'cod' },
  { id: 'salmon_aquarium', label: 'サケの すいそう', color: '#76cfdd', emoji: '🐟', opacity: 0.35, hidden: true, pickAs: 'glass', aquarium: 'salmon' },
  { id: 'tropical_aquarium', label: 'ねったいぎょの すいそう', color: '#76cfdd', emoji: '🐠', opacity: 0.35, hidden: true, pickAs: 'glass', aquarium: 'tropical_fish' },
  { id: 'beehive', nectar: 0, label: 'ハチの すばこ', color: '#d3a357', emoji: '🐝' },
  { id: 'honeycomb', label: 'ハニカム', color: '#f6b749', emoji: '🍯', height: 0.36, width: 0.72 },
  { id: 'honeycomb_block', label: 'ハニカムブロック', color: '#e7a53c', emoji: '🟨' },
  { id: 'poppy', label: 'ポピー', color: '#ef5446', emoji: '🌺', plant: true, cross: true },
  { id: 'cornflower', label: 'ヤグルマギク', color: '#6697f3', emoji: '🪻', plant: true, cross: true },
  { id: 'oxeye_daisy', label: 'ヒナギク', color: '#fff7d9', emoji: '🌼', plant: true, cross: true },
  { id: 'beehive_one', nectar: 1, label: 'みつ 1の すばこ', color: '#dbab55', emoji: '🐝', hidden: true, pickAs: 'beehive' },
  { id: 'beehive_two', nectar: 2, label: 'みつ 2の すばこ', color: '#e4b34d', emoji: '🐝', hidden: true, pickAs: 'beehive' },
  { id: 'beehive_full', nectar: 3, label: 'みつ いっぱいの すばこ', color: '#edb844', emoji: '🍯', hidden: true, pickAs: 'beehive' },
  { id: 'hive_sensor', label: 'みつセンサー', color: '#a9906b', emoji: '📶', height: 0.26, hidden: true, pickAs: 'quartz' },
  { id: 'hive_sensor_on', label: 'ひかる みつセンサー', color: '#ffc351', emoji: '📶', height: 0.26, glow: true, hidden: true, pickAs: 'quartz' },
  { id: 'pink_glass', label: 'ピンクの ガラス', color: '#ee80af', emoji: '🪟', opacity: 0.55, glass: 'block' },
  { id: 'red_glass', label: 'あかの ガラス', color: '#dc5047', emoji: '🪟', opacity: 0.55, glass: 'block' },
  { id: 'blue_glass', label: 'あおの ガラス', color: '#557fdb', emoji: '🪟', opacity: 0.55, glass: 'block' },
  { id: 'white_glass', label: 'しろの ガラス', color: '#e9e7df', emoji: '🪟', opacity: 0.55, glass: 'block' },
  { id: 'glass_pane', label: 'いたガラス', color: '#d9f4ff', emoji: '🪟', opacity: 0.4, glass: 'pane' },
  { id: 'pink_glass_pane', label: 'ピンクの いたガラス', color: '#ee80af', emoji: '🪟', opacity: 0.55, glass: 'pane' },
  { id: 'red_glass_pane', label: 'あかの いたガラス', color: '#dc5047', emoji: '🪟', opacity: 0.55, glass: 'pane' },
  { id: 'blue_glass_pane', label: 'あおの いたガラス', color: '#557fdb', emoji: '🪟', opacity: 0.55, glass: 'pane' },
  { id: 'white_glass_pane', label: 'しろの いたガラス', color: '#e9e7df', emoji: '🪟', opacity: 0.55, glass: 'pane' },
  { id: 'sunflower', label: 'ひまわり', color: '#ffce3f', emoji: '🌻', plant: true, cross: true, height: 0.98 },
  { id: 'yellow_glass', label: 'きいろの ガラス', color: '#edbf3e', emoji: '🪟', opacity: 0.55, glass: 'block' },
  { id: 'yellow_glass_pane', label: 'きいろの いたガラス', color: '#edbf3e', emoji: '🪟', opacity: 0.55, glass: 'pane' },
  { id: 'flower_pot', pot: 'empty', label: 'うえきばち', color: '#bb795c', emoji: '🪴', height: 0.38, width: 0.48, plant: true },
  ...POT_FLOWERS.map(flower => ({
    id: plantedPot(flower), pot: flower, label: potLabels[flower],
    color: '#bb795c', emoji: '🪴', height: 0.38, width: 0.48, plant: true,
  })),
  { id: 'archaeology_brush', label: 'はっくつブラシ', color: '#ca986d', emoji: '🖌️', cross: true, passable: true, height: 0.75 },
  { id: 'sun_sherd', label: 'たいようの かけら', color: '#cf794d', emoji: '🌞', cross: true, passable: true, height: 0.45 },
  { id: 'wave_sherd', label: 'なみの かけら', color: '#ad674d', emoji: '🌊', cross: true, passable: true, height: 0.45 },
  { id: 'clay_urn', label: 'おおきな つぼ', color: '#b76f52', emoji: '🏺', width: 0.78, height: 0.87 },
  { id: 'sun_urn', label: 'たいようの つぼ', color: '#cb8056', emoji: '🌞', width: 0.78, height: 0.87 },
  { id: 'wave_urn', label: 'なみの つぼ', color: '#ae684e', emoji: '🌊', width: 0.78, height: 0.87 },
  { id: 'suspicious_sand', label: 'あやしい すな', color: '#dfbd80', emoji: '🏺', hidden: true, pickAs: 'sand' },
  { id: 'brushed_sand', label: 'もようが みえる すな', color: '#dfbd80', emoji: '🏺', hidden: true, pickAs: 'sand' },
  { id: 'etched_sand', label: 'かけらが みえる すな', color: '#dfbd80', emoji: '🏺', hidden: true, pickAs: 'sand' },
  { id: 'suspicious_gravel', label: 'あやしい じゃり', color: '#938b86', emoji: '🏺', hidden: true, pickAs: 'gravel' },
  { id: 'brushed_gravel', label: 'もようが みえる じゃり', color: '#938b86', emoji: '🏺', hidden: true, pickAs: 'gravel' },
  { id: 'etched_gravel', label: 'かけらが みえる じゃり', color: '#938b86', emoji: '🏺', hidden: true, pickAs: 'gravel' },
  ...MORE_FLEECE.map(woolBlock),
  ...FLEECE.map(({ id, label, tint }) => ({
    id: carpetMaterial(id), label: label + 'の カーペット', color: tint, emoji: '🟫', height: 0.07, passable: true,
  })),
  { id: 'lapis', label: 'ラピスラズリ', color: '#3b63bd', emoji: '🔷' },
  { id: 'ink_sac', label: 'イカスミ', color: '#45404c', emoji: '🦑', cross: true, passable: true, height: 0.45 },
  { id: 'loom', label: 'はたおりき', color: '#b68a58', emoji: '🧵' },
  ...BANNER_BLOCKS,
  ...VEGETABLE_BLOCKS,
  ...COMPOST_BLOCKS,
  { id: 'moss', label: 'こけブロック', color: '#64893d', emoji: '🌿' },
  { id: 'moss_carpet', label: 'こけの カーペット', color: '#739943', emoji: '🌱', height: 0.07, passable: true },
  { id: 'azalea', label: 'ツツジ', color: '#59934c', emoji: '🌳', cross: true, plant: true, width: 0.83, height: 0.7 },
  { id: 'flowering_azalea', label: 'はなさく ツツジ', color: '#6d995b', emoji: '🌸', cross: true, plant: true, width: 0.83, height: 0.7 },
  { id: 'azalea_leaves', label: 'ツツジの はっぱ', color: '#67884e', emoji: '🌸', hidden: true, pickAs: 'leaf' },
  { id: 'bone_meal', label: 'こっぷん', color: '#ece8d5', emoji: '🦴', height: 0.36, cross: true, passable: true },
  { id: 'beetroot_soup', label: 'ビートスープ', color: '#b64254', emoji: '🥣', width: 0.6, height: 0.32, passable: true, hidden: true, pickAs: 'beetroot_start' },
  { id: 'baked_potato', label: 'ベイクドポテト', color: '#dca667', emoji: '🥔', width: 0.72, height: 0.5, passable: true, cross: true, hidden: true, pickAs: 'potato' },
  ...FREIGHT_BLOCKS,
  ...STOCK_SENSOR_BLOCKS,
  { id: 'sugar_cane', label: 'サトウキビ', color: '#92b950', emoji: '🎋', plant: true, cross: true, height: 1, width: 0.74 },
  { id: 'paper', label: 'かみ', color: '#ede4ca', emoji: '📄', height: 0.06, width: 0.7, depth: 0.84, passable: true },
  { id: 'sugar', label: 'さとう', color: '#f1ecdb', emoji: '🧂', width: 0.6, height: 0.35, passable: true, cross: true },
  { id: 'cartography_table', label: 'せいずだい', color: '#aa845a', emoji: '🗺️' },
  { id: 'map_sheet', label: 'ちずの かみ', color: '#bcc891', emoji: '🗺️', height: 0.07, width: 0.85, passable: true },
  { id: 'pumpkin_pie', label: 'かぼちゃパイ', color: '#d78a42', emoji: '🥧', height: 0.28, width: 0.74 },
  { id: 'compass', label: 'コンパス', emoji: '🧭', color: '#986751', height: 0.15, width: 0.63, depth: 0.63, passable: true },
  { id: 'lodestone', label: 'ロードストーン', emoji: '🧲', color: '#91959c' },
  { id: 'smooth_basalt', label: 'なめらかな げんぶがん', color: '#50505a', emoji: '🌑' },
  { id: 'calcite', label: 'ほうかいせき', color: '#e0dfd5', emoji: '🤍' },
  { id: 'amethyst_block', label: 'アメジストブロック', color: '#8966af', emoji: '🟪' },
  { id: 'budding_amethyst', label: 'めばえた アメジスト', color: '#9679ba', emoji: '🔮' },
  { id: 'amethyst_bud', label: 'アメジストの め', color: '#ae91d4', emoji: '🔹', cross: true, plant: true, width: 0.5, height: 0.35, hidden: true, pickAs: 'budding_amethyst' },
  { id: 'amethyst_sprout', label: 'そだつ アメジスト', color: '#9e77c8', emoji: '🔹', cross: true, plant: true, width: 0.72, height: 0.57, hidden: true, pickAs: 'budding_amethyst' },
  { id: 'amethyst_cluster', label: 'アメジストの けっしょう', color: '#a57ad5', emoji: '💎', cross: true, plant: true, glow: true, width: 0.9, height: 0.85, hidden: true, pickAs: 'budding_amethyst' },
  { id: 'amethyst_shard', label: 'アメジストの かけら', color: '#b591db', emoji: '💜', cross: true, passable: true, height: 0.47, width: 0.48 },
  { id: 'spyglass', label: 'ぼうえんきょう', color: '#c98556', emoji: '🔭', cross: true, passable: true, width: 0.85, height: 0.75 },
  ...WAYMARKS.map((id, i) => ({ id, label: WAYMARK_LABELS[i] + 'の みちしるべ', emoji: WAYMARK_ARROWS[i], color: '#c59961', height: 0.09, width: 0.9, depth: 0.9, passable: true })),
  // あめが ふると みずが たまる おけ（いっぱいで タッチすると まわりの はたけに みずを まく）
  { id: 'rain_barrel', label: 'あまみずおけ', color: '#8b6a44', emoji: '🛢️', width: 0.84, height: 0.92 },
  { id: 'rain_barrel_one', label: 'みずが すこしの あまみずおけ', color: '#8b6a44', emoji: '🛢️', width: 0.84, height: 0.92, hidden: true, pickAs: 'rain_barrel' },
  { id: 'rain_barrel_two', label: 'みずが はんぶんの あまみずおけ', color: '#8b6a44', emoji: '🛢️', width: 0.84, height: 0.92, hidden: true, pickAs: 'rain_barrel' },
  { id: 'rain_barrel_full', label: 'みずが いっぱいの あまみずおけ', color: '#8b6a44', emoji: '💧', width: 0.84, height: 0.92, hidden: true, pickAs: 'rain_barrel' },
  // みずに うかべて のる。のっている あいだは いっしょに みずの うえを すすむ
  { id: 'raft', label: 'いかだ', color: '#c49a5a', emoji: '🛶', width: 0.96, height: 0.18, passable: true },
  // タッチすると けむりが あがり、まわりの こおりや つもった ゆきが とける
  { id: 'campfire', label: 'たきび', color: '#e8762b', emoji: '🔥', glow: true, width: 0.9, height: 0.45 },
  // ゆきの ひに じめんに うすく つもる（たきびで とける）
  { id: 'snow_layer', label: 'つもった ゆき', color: '#f4f8fd', emoji: '🌨️', height: 0.12, passable: true },
  // がくぶち：タッチすると え が かわる
  { id: 'painting', label: 'がくぶち', color: '#8a5a34', emoji: '🖼️' },
  { id: 'painting_sea', label: 'うみの え', color: '#8a5a34', emoji: '🖼️', hidden: true, pickAs: 'painting' },
  { id: 'painting_flower', label: 'はなの え', color: '#8a5a34', emoji: '🖼️', hidden: true, pickAs: 'painting' },
  { id: 'painting_night', label: 'よぞらの え', color: '#8a5a34', emoji: '🖼️', hidden: true, pickAs: 'painting' },
  // あるいて のると ぽーんと はねる
  { id: 'jelly_block', label: 'ぷるぷるブロック', color: '#7fd36b', emoji: '🟩', opacity: 0.85 },
  // あめや よるの あいだに みが なる しげみ（タッチで たべる）
  { id: 'berry_bush', label: 'ベリーの しげみ', color: '#3f7f3a', emoji: '🌿', plant: true, cross: true, width: 0.9, height: 0.8 },
  { id: 'berry_bush_ripe', label: 'みの なった しげみ', color: '#3f7f3a', emoji: '🍒', plant: true, cross: true, width: 0.9, height: 0.8, hidden: true, pickAs: 'berry_bush' },
  { id: 'train', cart: true, label: 'でんしゃ', color: '#ece6d2', emoji: '🚃', width: 0.92, height: 0.86, passable: true },
  { id: 'crossing_gate', label: 'ふみきり', color: '#f3f0ea', emoji: '🚧', height: 1, passable: true },
  { id: 'crossing_gate_down', label: 'しまった ふみきり', color: '#e0463a', emoji: '🚧', height: 1, tall: true, glow: true, hidden: true, pickAs: 'crossing_gate' },
  { id: 'switch', label: 'スイッチ', color: '#975367', emoji: '🔘' },
  { id: 'switch_on', label: 'オン', color: '#29c994', emoji: '🔘', hidden: true, pickAs: 'switch' },
  { id: 'wire', label: 'でんせん', color: '#794338', emoji: '🔌' },
  { id: 'wire_on', label: 'ひかる でんせん', color: '#ff7233', emoji: '🔌', hidden: true, pickAs: 'wire' },
  { id: 'bulb', label: 'でんき', color: '#67758e', emoji: '🔦' },
  { id: 'bulb_on', label: 'ついた でんき', color: '#ffce65', emoji: '🔦', glow: true, hidden: true, pickAs: 'bulb' },
  { id: 'bulb_red', label: 'あかライト', color: '#984753', emoji: '🔴' },
  { id: 'bulb_red_on', label: 'ついた あかライト', color: '#ff4656', emoji: '🔴', glow: true, hidden: true, pickAs: 'bulb_red' },
  { id: 'bulb_green', label: 'みどりライト', color: '#367b5e', emoji: '🟢' },
  { id: 'bulb_green_on', label: 'ついた みどりライト', color: '#43f28f', emoji: '🟢', glow: true, hidden: true, pickAs: 'bulb_green' },
  { id: 'bulb_blue', label: 'あおライト', color: '#385e96', emoji: '🔵' },
  { id: 'bulb_blue_on', label: 'ついた あおライト', color: '#479fff', emoji: '🔵', glow: true, hidden: true, pickAs: 'bulb_blue' },
  { id: 'iron_door_powered', label: 'しんごうの てつの ドア', color: '#aeb9bf', emoji: '🚪', tall: true, hidden: true, pickAs: 'iron_door' },
  { id: 'iron_door_open_powered', label: 'ひらいた てつの ドア', color: '#aeb9bf', emoji: '🚪', width: 0.15, depth: 1, offsetX: -0.42, passable: true, hidden: true, pickAs: 'iron_door' },
  { id: 'kitchen', label: 'キッチン', color: '#50ada3', emoji: '🍳' },
  ...JEWEL_BED_BLOCKS,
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
  { id: 'nature', label: 'しぜん', emoji: '🌱', items: ['grass', 'dirt', 'stone', 'sand', 'sandstone', 'snow', 'ice', 'water', 'lava', 'obsidian', 'cloud', 'sponge',
    'basalt', 'prismarine', 'quartz', 'gravel', 'clay', 'snow_layer', 'iron_ore', 'copper_ore', 'gold_ore',
    'diamond_ore', 'lapis', 'moss', 'smooth_basalt', 'calcite', 'amethyst_block', 'budding_amethyst', 'amethyst_shard'] },
  { id: 'plants', label: 'き・はな', emoji: '🌳', items: ['wood', 'leaf', 'sakura', 'bamboo', 'cactus', 'sapling', 'flower', 'tallgrass', 'seed', 'mushroom', 'mushcap', 'hay', 'coral', 'shell',
    'kelp', 'sea_pickle', 'beehive', 'poppy', 'cornflower', 'oxeye_daisy', 'sunflower', 'carrot_start',
    'potato_start', 'beetroot_start', 'composter', 'azalea', 'flowering_azalea', 'bone_meal', 'sugar_cane', 'berry_bush'] },
  { id: 'build', label: 'たてもの', emoji: '🧱', items: ['plank', 'brick', 'stonebrick', 'glass', 'slab', 'stairs', 'ladder', 'fence', 'door', 'bookshelf', 'carpet',
    'gate', 'terracotta', 'smooth_stone', 'cracked_brick', 'iron_block', 'copper_block', 'scaffolding', 'chain',
    'iron_bars', 'mossy_brick', 'chiseled_brick', 'iron_door', 'iron_trapdoor', 'cut_copper', 'chiseled_copper', 'copper_grate',
    'copper_door', 'copper_trapdoor', 'prismarine_bricks', 'dark_prismarine', 'prismarine_slab', 'pink_glass', 'red_glass', 'blue_glass',
    'white_glass', 'glass_pane', 'pink_glass_pane', 'red_glass_pane', 'blue_glass_pane', 'white_glass_pane', 'yellow_glass', 'yellow_glass_pane'] },
  { id: 'decor', label: 'かざり', emoji: '💡', items: ['lamp', 'torch', 'jack', 'candle', 'bed', 'gold_bed', 'emerald_bed', 'diamond_bed', 'gold', 'diamond', 'emerald', 'crystal', 'rainbow', 'wool_white', 'wool_pink', 'wool_yellow', 'wool_blue', 'snowman',
    'sea_lantern', 'honeycomb_block', 'flower_pot', 'potted_flower', 'potted_poppy', 'potted_cornflower', 'potted_oxeye_daisy', 'potted_sunflower',
    'sun_sherd', 'wave_sherd', 'clay_urn', 'sun_urn', 'wave_urn', 'wool_red', 'wool_orange', 'wool_magenta',
    'wool_purple', 'wool_navy', 'wool_cyan', 'wool_green', 'wool_lime', 'wool_brown', 'wool_black', 'wool_gray',
    'wool_light_gray', 'carpet_white', 'carpet_pink', 'carpet_yellow', 'carpet_blue', 'carpet_red', 'carpet_orange', 'carpet_magenta',
    'carpet_purple', 'carpet_navy', 'carpet_cyan', 'carpet_green', 'carpet_lime', 'carpet_brown', 'carpet_black', 'carpet_gray',
    'carpet_light_gray', 'banner_plain', 'banner_stripe', 'banner_cross', 'banner_diamond', 'banner_flower', 'moss_carpet', 'painting'] },
  { id: 'food', label: 'たべもの', emoji: '🎂', items: ['pumpkin', 'melon', 'honey', 'cake', 'chocolate', 'cookie',
    'cod', 'salmon', 'tropical_fish', 'cooked_cod', 'cooked_salmon', 'honeycomb', 'carrot', 'potato',
    'beetroot', 'sugar', 'pumpkin_pie'] },
  { id: 'gadgets', label: 'しかけ', emoji: '✨', items: ['workbench', 'note', 'musicbox', 'bell', 'bomb', 'fireworks', 'portal', 'gift', 'dragon_egg',
    'kitchen', 'furnace', 'charcoal', 'redstone_wire', 'lever', 'switch', 'wire', 'bulb', 'bulb_red', 'bulb_green', 'bulb_blue', 'redstone_lamp', 'redstone_block', 'copper_bulb', 'rail',
    'station_rail', 'crossing_rail', 'switch_rail', 'signal_rail', 'minecart', 'conduit', 'fishing_rod', 'archaeology_brush',
    'ink_sac', 'loom', 'loading_rail', 'freight_cart', 'crate_wheat', 'crate_carrot', 'crate_potato', 'crate_beetroot',
    'paper', 'cartography_table', 'map_sheet', 'compass', 'lodestone', 'spyglass', 'waymark_north', 'waymark_east',
    'waymark_south', 'waymark_west', 'rain_barrel', 'raft', 'campfire', 'jelly_block', 'train', 'crossing_gate'] },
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
export function ladderOnFace(normal: { x: number; z: number }, support?: Material): Material {
  if (normal.x) return normal.x > 0 ? 'ladder_east' : 'ladder_west'
  if (normal.z) return normal.z > 0 ? 'ladder_south' : 'ladder_north'
  return support && pickAs(support) === 'ladder' ? support : 'ladder'
}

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
/** たね → め → こむぎ。タッチするたびに そだち、こむぎは とれて また たねに なる。 */
export const CROP_STAGES = ['seed', 'sprout', 'wheat'] as const satisfies readonly Material[]
const crops = new Map<Material, { stages: readonly Material[]; stage: number; harvest: Vegetable | 'wheat' }>()
for (const [harvest, stages] of [['wheat', CROP_STAGES], ...VEGETABLES.map(v => [v.id, cropStages(v.id)] as const)] as const) {
  stages.forEach((id, stage) => crops.set(id, { stages, stage, harvest }))
}
export const isCrop = (material: Material) => crops.has(material)
export function fertilize(world: World, p: Position): Changes {
  const material = world.materialAt(p)
  if (material === 'sapling' || material === 'flowering_azalea') return growTree(world, p)
  if (material === 'azalea') return world.change(write => write(p, materialCode('flowering_azalea')))
  if (material === 'moss') {
    return world.change(write => {
      for (const d of [{ x: 0, z: 0 }, ...SIDES]) {
        const floor = { x: p.x + d.x, y: p.y, z: p.z + d.z }, above = { ...floor, y: floor.y + 1 }
        if (!inside(world, above) || world.materialAt(above)) continue
        const ground = world.materialAt(floor)
        if (ground !== 'moss' && ground !== 'grass' && ground !== 'dirt') continue
        write(floor, materialCode('moss'))
        write(above, materialCode(d.x || d.z ? 'moss_carpet' : 'azalea'))
      }
    })
  }
  const crop = material && crops.get(material)
  if (!crop || crop.stage === crop.stages.length - 1) return []
  return world.change(write => write(p, materialCode(crop.stages[crop.stages.length - 1])))
}
export function pollenGrowth(id: Material | undefined) {
  const crop = id && crops.get(id)
  return crop?.stages[crop.stage + 1]
}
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
const FALLS = Uint8Array.from([0, ...MATERIAL_DEFS.map(m => Number(!!m.falls))])
const CART = Uint8Array.from([0, ...MATERIAL_DEFS.map(m => Number(!!m.cart))])
const STOCK = Uint8Array.from([0, ...MATERIAL_DEFS.map(m => m.stock?.count ?? 0)])
const NECTAR = Int8Array.from([-1, ...MATERIAL_DEFS.map(def => def.nectar ?? -1)])
const DETECTOR_CODES = new Set(['detector_rail', 'detector_rail_on', 'detector_station_rail', 'detector_station_rail_on'].map(materialCode))
const CIRCUIT = Uint8Array.from([0, ...MATERIALS.map(m => Number(isRedstonePart(m.id)))])
const crossingGate = materialCode('crossing_gate'), crossingGateDown = materialCode('crossing_gate_down')
export const isCrossingGateCode = (code: number) => code === crossingGate || code === crossingGateDown
/** 踏切は、ここまで近くに車両がいるあいだ下りる（横と前後のブロック数）。 */
export const CROSSING_REACH = 3
const CROSSING_RISE = 2
const water = materialCode('water')
const lava = materialCode('lava')
const snow = materialCode('snow')
const ice = materialCode('ice')
const raft = materialCode('raft')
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
  readonly #cells: Uint16Array
  readonly #tops: Int8Array
  readonly #surfaces: Int8Array
  readonly #treasureByIndex = new Map<number, Block>()
  readonly #missing = new Set<Block>()
  readonly #reactions = new Map<number, number>()
  readonly #falling = new Set<number>()
  readonly #carts = new Set<number>()
  readonly #listeners = new Set<ChangeListener>()

  constructor(dimensions: Dimensions, blocks: Iterable<Block> = []) {
    if (!validDimensions(dimensions)) throw new RangeError('Invalid world dimensions')
    this.size = dimensions.size
    this.height = dimensions.height
    this.area = this.size ** 2
    this.volume = this.area * this.height
    this.#cells = new Uint16Array(this.volume)
    this.#tops = new Int8Array(this.area).fill(-1)
    this.#surfaces = new Int8Array(this.area).fill(-1)
    this.treasures = treasuresFor(this.size)
    for (const t of this.treasures) this.#treasureByIndex.set(this.index(t), t)
    const circuits: number[] = []
    for (const block of blocks) {
      const index = this.index(block)
      const code = materialCode(block.material)
      if (index < 0 || !code || this.#cells[index]) throw new RangeError('Invalid or duplicate block')
      this.#cells[index] = code
      if (CIRCUIT[code]) circuits.push(index)
    }
    if (circuits.length) updateRedstone(this, circuits, (p, material) => { this.#cells[this.index(p)] = materialCode(material) })
    // Initial generation and decoding are the only operations that build the indexes from scratch.
    for (let column = 0; column < this.area; column++) this.updateHeight(column)
    for (let i = 0; i < this.volume; i++) {
      const code = this.#cells[i]
      if (code === water || code === ice || code === lava) this.updateReaction(this.position(i))
      if (FALLS[code]) this.updateFalling(i)
      if (CART[code]) this.#carts.add(i)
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
  #visitNear(index: number, visit: (near: number) => void) {
    const { x, y, z } = this.position(index)
    for (let dy = -CROSSING_RISE; dy <= CROSSING_RISE; dy++) for (let dz = -CROSSING_REACH; dz <= CROSSING_REACH; dz++) for (let dx = -CROSSING_REACH; dx <= CROSSING_REACH; dx++) {
      const near = this.index({ x: x + dx, y: y + dy, z: z + dz })
      if (near >= 0) visit(near)
    }
  }
  cartIndices() { return this.#carts.values() }
  hasCart(index: number) { return CART[this.codeAtIndex(index)] === 1 }
  stockAt(index: number) { return STOCK[this.codeAtIndex(index)] }
  nectarAt(index: number) { return NECTAR[this.codeAtIndex(index)] }
  materialAt(p: Position) { return materialId(this.codeAtIndex(this.index(p))) }

  *indicesOf(material: Material): IterableIterator<number> {
    const code = materialCode(material)
    for (let i = this.#cells.indexOf(code); i >= 0; i = this.#cells.indexOf(code, i + 1)) yield i
  }

  homeBed(): Position | null {
    for (const { home } of BEDS) {
      const index = this.#cells.indexOf(materialCode(home))
      if (index >= 0) return this.position(index)
    }
    return null
  }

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
    if (index >= 2 * this.area && FALLS[this.codeAtIndex(index)] && !this.codeAtIndex(index - this.area)) this.#falling.add(index)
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
          if (!FALLS[code]) destination = index
          else if (destination !== index) {
            write(this.position(index), 0)
            write(this.position(destination), code)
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
    const circuits: number[] = []
    for (const [index, original] of before) {
      const current = this.#cells[index]
      if (CIRCUIT[original] || CIRCUIT[current] || NECTAR[original] !== NECTAR[current] || STOCK[original] !== STOCK[current]) circuits.push(index)
      if ((CART[original] !== CART[current]) && DETECTOR_CODES.has(this.codeAtIndex(index - this.area))) {
        circuits.push(index - this.area)
      }
    }
    if (circuits.length) updateRedstone(this, circuits, (p, material) => write(p, materialCode(material)))
    // 車両が動いた近くの踏切と、新しく置いた踏切だけを、同じ変更の中で開け閉めする。
    const crossings = new Set<number>()
    for (const [index, original] of before) {
      const current = this.#cells[index]
      if (CART[original] !== CART[current]) this.#visitNear(index, near => { if (isCrossingGateCode(this.#cells[near])) crossings.add(near) })
      if (isCrossingGateCode(current) && !isCrossingGateCode(original)) crossings.add(index)
    }
    for (const index of crossings) {
      let train = false
      this.#visitNear(index, near => { train ||= CART[this.#cells[near]] === 1 })
      write(this.position(index), train ? crossingGateDown : crossingGate)
    }
    for (const column of columns) this.updateHeight(column)
    const changes: CellChange[] = []
    for (const [index, previous] of before) {
      const after = this.#cells[index]
      if (previous === after) continue
      if (CART[after]) this.#carts.add(index)
      else if (CART[previous]) this.#carts.delete(index)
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
  // 今回の水の流れが届いた乾いたスポンジは、一度だけ水を吸う。
  for (const { p } of queue) {
    if (world.codeAt(p.x, p.y, p.z) !== water) continue
    for (const d of AROUND) {
      const neighbor = { x: p.x + d.x, y: p.y + d.y, z: p.z + d.z }
      if (world.materialAt(neighbor) === 'sponge') absorb(world, write, neighbor)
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
  const cart = materialDef(material).cart
  const valid = targets.filter(p => inside(world, p) && p.y > 0
    && (mode === 'place' || !definitionAt(world.codeAt(p.x, p.y, p.z))?.stock?.count)
    && (!cart || mode === 'remove' || definitionAt(world.codeAt(p.x, p.y - 1, p.z))?.rail))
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
        if (get(above) === materialCode('sugar_cane')) {
          for (let y = above.y; world.codeAt(p.x, y, p.z) === materialCode('sugar_cane'); y++) write({ ...p, y }, 0)
        } else if (definitionAt(get(above))?.plant) write(above, 0)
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
    const fired = SMELTED[material]
    for (const p of valid) {
      const existing = get(p)
      if (existing && (existing !== water || code === water)) continue
      if (!AROUND.some(d => world.codeAt(p.x + d.x, p.y + d.y, p.z + d.z))) continue
      const facing = definitionAt(code).ladder
      if (facing !== undefined) {
        const wall = LADDER_WALLS[facing]
        if (!supportsLadder(world.codeAt(p.x + wall.x, p.y, p.z + wall.z))) continue
      }
      if (definitionAt(code).pot) {
        const support = definitionAt(world.codeAt(p.x, p.y - 1, p.z))
        if (!support || support.plant || support.passable || support.id === 'water' || support.id === 'lava') continue
      }
      if (material === 'sugar_cane' && !caneSoil(world, { ...p, y: p.y - 1 })) continue
      if (crops.get(material)?.stage === 0) {
        const ground = { ...p, y: p.y - 1 }
        const soil = world.materialAt(ground)
        if (!soil || !TILLABLE.includes(soil)) continue
        write(ground, materialCode('farmland'))
      }
      const fuel = fired && p.y > 2 && world.codeAt(p.x, p.y - 1, p.z) === materialCode('furnace')
        ? FUEL_REMAINDER.get(world.codeAt(p.x, p.y - 2, p.z)) : undefined
      if (fired && fuel !== undefined) {
        write({ ...p, y: p.y - 2 }, fuel)
        write(p, materialCode(fired))
      } else {
        write(p, existing === water && material === 'sponge' ? materialCode('wet_sponge') : code)
      }
      placed.push(p)
    }
    if (code === water) flow(world, write, placed)
    if (material === 'sponge') for (const p of placed) absorb(world, write, p)
  }, true)
}

/** 根元の土か砂の横に水があると、最大3段まで伸びる。 */
function caneSoil(world: World, p: Position) {
  const soil = world.materialAt(p)
  return !!soil && (TILLABLE.includes(soil) || soil === 'sand') && SIDES.some(d => world.codeAt(p.x + d.x, p.y, p.z + d.z) === water)
}
export function tendCane(world: World, at: Position) {
  if (at.y <= 0 || world.materialAt(at) !== 'sugar_cane') return
  let bottom = at.y, top = at.y
  const cane = materialCode('sugar_cane')
  while (bottom > 1 && world.codeAt(at.x, bottom - 1, at.z) === cane) bottom--
  while (world.codeAt(at.x, top + 1, at.z) === cane) top++
  if (top - bottom >= 2) {
    const changes = world.change(write => {
      for (let y = bottom + 1; y <= top; y++) write({ ...at, y }, 0)
    })
    return { changes, cut: top - bottom }
  }
  const bud = { ...at, y: top + 1 }
  if (!caneSoil(world, { ...at, y: bottom - 1 }) || !inside(world, bud) || world.materialAt(bud)) return
  return { changes: world.change(write => write(bud, cane)), cut: 0 }
}

/** 一晩に一段だけ伸びる。育った茎は収穫するまでそのまま残る。 */
export function growCaneOvernight(world: World) {
  const shoots: Position[] = []
  const cane = materialCode('sugar_cane')
  for (const index of world.indicesOf('sugar_cane')) {
    const root = world.position(index)
    if (!caneSoil(world, { ...root, y: root.y - 1 })) continue
    const bud = { ...root, y: root.y + 1 }
    if (world.codeAt(bud.x, bud.y, bud.z) === cane) bud.y++
    if (inside(world, bud) && !world.materialAt(bud)) shoots.push(bud)
  }
  return world.change(write => {
    for (const bud of shoots) write(bud, cane)
  })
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
  if (absorbed) write(sponge, materialCode('wet_sponge'))
}

/** ドアを ひらく・しめる。くっつけた ドアは おおきな 1まいとして いっしょに うごく。 */
export function toggleDoor(world: World, p: Position): Changes {
  const clicked = world.materialAt(p)
  if (!clicked) return []
  const kind = pickAs(clicked)
  const open = !materialDef(clicked).passable
  if (kind === 'gate') return world.change(write => write(p, materialCode(open ? 'gate_open' : 'gate')))
  if (kind === 'copper_trapdoor') return world.change(write => write(p, materialCode(manualDoor(clicked, open))))
  const cells = doorCells(world, p)
  if (!cells.length) return []
  return world.change(write => {
    for (const cell of cells) {
      write(cell, materialCode(kind === 'door' ? (open ? 'door_open' : 'door') : manualDoor(world.materialAt(cell)!, open)))
    }
  })
}

/** たべた あとに のこる もの（ケーキは 2かい、クッキーは 1かいで なくなる）。 */
const BITES: Partial<Record<Material, number>> = { cake: materialCode('cake_half'), cake_half: 0, cookie: 0, bread: 0, dried_kelp: 0, cooked_cod: 0, cooked_salmon: 0, carrot: 0, potato: 0, beetroot: 0, baked_potato: 0, beetroot_soup: 0, pumpkin_pie: 0 }
/** ケーキや クッキーを ひとくち たべる。 */
export function eatFood(world: World, p: Position): Changes {
  const left = BITES[world.materialAt(p) as Material]
  if (left === undefined) return []
  return world.change(write => write(p, left), true)
}

export function toggleLever(world: World, at: Position): Changes {
  const material = world.materialAt(at)
  if (material === 'switch' || material === 'switch_on') {
    return world.change(write => write(at, materialCode(material === 'switch' ? 'switch_on' : 'switch')))
  }
  if (material !== 'lever' && material !== 'lever_on') return []
  return world.change(write => write(at, materialCode(material === 'lever' ? 'lever_on' : 'lever')))
}

export function extendScaffold(world: World, base: Position): Changes {
  if (world.materialAt(base) !== 'scaffolding') return []
  let y = base.y + 1
  while (world.codeAt(base.x, y, base.z) === materialCode('scaffolding')) y++
  const top = { ...base, y }
  if (y >= world.height || world.materialAt(top)) return []
  return world.change(write => write(top, materialCode('scaffolding')))
}

export function markHomeBed(world: World, at: Position): Changes {
  const bed = BEDS.find(b => b.id === world.materialAt(at))
  if (!bed) return []
  const old = world.homeBed()
  return world.change(write => {
    // まえに ねた ベッドは、もとの しゅるいの ベッドに もどす
    if (old) write(old, materialCode(pickAs(world.materialAt(old)!)))
    write(at, materialCode(bed.home))
  })
}

function decorativeStages<T extends CopperDecoration>(id: T) {
  return [
    [id, `waxed_${id}`], [`exposed_${id}`, `waxed_exposed_${id}`],
    [`weathered_${id}`, `waxed_weathered_${id}`], [`oxidized_${id}`, `waxed_oxidized_${id}`],
  ] as const
}
const copperFamilies = [
  [['copper_block', 'waxed_copper'], ['exposed_copper', 'waxed_exposed_copper'],
    ['weathered_copper', 'waxed_weathered_copper'], ['oxidized_copper', 'waxed_oxidized_copper']],
  decorativeStages('cut_copper'), decorativeStages('chiseled_copper'), decorativeStages('copper_grate'),
] as const satisfies readonly (readonly (readonly [Material, Material])[])[]

const stages = new Map<Material, number>()
const unwaxed = new Map<Material, Material>()
export const copperStage = (material: Material) => stages.get(material)
export const unwaxedCopper = (material: Material) => unwaxed.get(material)

const copperBrushes = {
  honey: new Map<Material, Material>(),
  water: new Map<Material, Material>(),
  sponge: new Map<Material, Material>(),
}
for (const family of copperFamilies) {
  family.forEach(([bare, waxed], stage) => {
    stages.set(bare, stage)
    stages.set(waxed, stage)
    unwaxed.set(waxed, bare)
    copperBrushes.honey.set(bare, waxed)
    copperBrushes.sponge.set(waxed, bare)
    if (stage > 0) {
      const previous = family[stage - 1][0]
      copperBrushes.water.set(previous, bare)
      copperBrushes.sponge.set(bare, previous)
    }
  })
}

/** はちみつで今の色を保護する。スポンジはまずろうを外し、その後は一段ずつ磨く。 */
export function brushCopper(world: World, cells: readonly Position[], brush: keyof typeof copperBrushes): Changes {
  return world.change(write => {
    for (const p of cells) {
      if (p.y <= 0) continue
      const material = world.materialAt(p)
      const next = material && copperBrushes[brush].get(material)
      if (next) write(p, materialCode(next))
    }
  })
}

/** 一晩で、屋根におおわれていない銅だけ一段階変色する。 */
export function weatherOutdoorCopper(world: World): Changes {
  const exposed: Position[] = []
  for (let z = 0; z < world.size; z++) for (let x = 0; x < world.size; x++) {
    const y = world.topY(x, z)
    if (y <= 0) continue
    const material = materialId(world.codeAt(x, y, z))
    if (material && copperBrushes.water.has(material)) exposed.push({ x, y, z })
  }
  return brushCopper(world, exposed, 'water')
}

export const SMELTING_RECIPES = [
  ['sand', 'glass'], ['clay', 'terracotta'], ['stone', 'smooth_stone'],
  ['stonebrick', 'cracked_brick'], ['wood', 'charcoal'],
  ['iron_ore', 'iron_block'], ['copper_ore', 'copper_block'], ['gold_ore', 'gold'], ['diamond_ore', 'diamond'], ['wet_sponge', 'sponge'], ['kelp', 'dried_kelp'], ['cod', 'cooked_cod'], ['salmon', 'cooked_salmon'], ['potato', 'baked_potato'],
] as const satisfies readonly (readonly [Material, Material])[]
const FUEL_REMAINDER = new Map([
  [materialCode('charcoal'), 0], [materialCode('kelp_block'), materialCode('kelp_block_two')],
  [materialCode('kelp_block_two'), materialCode('kelp_block_one')], [materialCode('kelp_block_one'), 0],
])

export function firingMessage(changes: Changes): string | undefined {
  const fuel = changes.find(c => FUEL_REMAINDER.get(c.before) === c.after)
  if (!fuel) return
  if (fuel.before === materialCode('charcoal')) return '♨️ もくたんで やけたよ！'
  const left = fuel.after === materialCode('kelp_block_two') ? 2 : fuel.after ? 1 : 0
  return left ? `♨️ コンブで やけたよ！ あと ${left}かい` : '♨️ コンブを つかいきったよ！'
}
const SMELTED: Partial<Record<Material, Material>> = {
  ...Object.fromEntries(SMELTING_RECIPES), wood_x: 'charcoal', wood_z: 'charcoal',
}

/** かまどの上の素材を、その場で焼き上げる。横向きの丸太も木炭になる。 */
export function smeltBlock(world: World, at: Position): Changes {
  const input = world.materialAt(at)
  if (!input || world.materialAt({ ...at, y: at.y - 1 }) !== 'furnace') return []
  const result = SMELTED[input]
  if (!result) return []
  return world.change(write => write(at, materialCode(result)))
}

/** 同じ種類のハーフを二つ重ねて、もとの石材のブロックにする。 */
export function stackSlabs(world: World, cells: readonly Position[], material: 'slab' | 'prismarine_slab' = 'slab'): Changes {
  const full = materialCode(material === 'slab' ? 'stone' : 'prismarine_bricks')
  return world.change(write => {
    for (const cell of cells) if (world.materialAt(cell) === material) write(cell, full)
  }, true)
}

export function nearestConduit(world: World, from: Position): Position | null {
  let nearest: Position | null = null, distance = Infinity
  for (const index of world.indicesOf('conduit')) {
    const at = world.position(index), d = (at.x - from.x) ** 2 + (at.z - from.z) ** 2
    if (d < distance) { nearest = at; distance = d }
  }
  return nearest
}

/** プレゼントを あけると でてくる ブロック（クラフトで つくる ものは でない）。 */
export const GIFT_SURPRISES = ['diamond', 'gold', 'emerald', 'crystal', 'rainbow', 'chocolate', 'melon', 'pumpkin', 'sakura', 'honey'] as const satisfies readonly Material[]
/** プレゼントを あける。なかの ブロックに かわる。 */
export function openGift(world: World, p: Position, surprise: Material): Changes {
  if (world.materialAt(p) !== 'gift') return []
  return world.change(write => write(p, materialCode(surprise)), true)
}

const portal = materialCode('portal')
const isPortal = (code: number) => code === portal
/** 面でつながった対象ブロックを group に集める。 */
function collectConnected(world: World, start: number, group: Set<number>, accepts: (code: number) => boolean) {
  group.add(start)
  const queue = [start]
  for (let i = 0; i < queue.length; i++) {
    const p = world.position(queue[i])
    for (const d of AROUND) {
      const index = world.index({ x: p.x + d.x, y: p.y + d.y, z: p.z + d.z })
      if (index < 0 || group.has(index) || !accepts(world.codeAtIndex(index))) continue
      group.add(index)
      queue.push(index)
    }
  }
}

const lampOn = materialCode('lamp'), lampOff = materialCode('lamp_off')
const isLamp = (code: number) => code === lampOn || code === lampOff

/** たいまつで タッチした あかりに あわせて、つながった あかりを まとめて きりかえる。 */
export function toggleLamps(world: World, at: Position): Changes {
  const start = world.index(at)
  const code = world.codeAtIndex(start)
  if (!isLamp(code)) return []
  const group = new Set<number>()
  collectConnected(world, start, group, isLamp)
  const next = code === lampOn ? lampOff : lampOn
  return world.change(write => {
    for (const index of group) write(world.position(index), next)
  })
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
    collectConnected(world, index, seen, isPortal)
  }
  return gates
}

export function portalColor(world: World, gate: Position) {
  return definitionAt(world.codeAt(gate.x, gate.y - 1, gate.z))?.wool
}

/** ゲートの底のけいとが同じ色のワープを順にめぐる。けいとがなければ、印のないゲート同士をつなぐ。 */
export function nextPortal(world: World, from: Position): Position | null {
  if (world.codeAt(from.x, from.y, from.z) !== portal) return null
  const gates = portalGates(world)
  if (gates.length < 2) return null
  const here = new Set<number>()
  collectConnected(world, world.index(from), here, isPortal)
  const origin = gates.findIndex(gate => here.has(world.index(gate)))
  const color = portalColor(world, gates[origin])
  for (let step = 1; step < gates.length; step++) {
    const next = gates[(origin + step) % gates.length]
    if (portalColor(world, next) === color) return next
  }
  return null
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
  const vegetables: Vegetable[] = []
  const changes = world.change(write => {
    for (const p of targets) {
      const material = world.materialAt(p), crop = material && crops.get(material)
      if (!crop) continue
      const { stage, stages, harvest } = crop
      if (stage === stages.length - 1) {
        if (harvest === 'wheat') harvested++
        else vegetables.push(harvest)
      }
      const irrigated = stage === 0 && SIDES.some(d => world.codeAt(p.x + d.x, p.y - 1, p.z + d.z) === water)
      write(p, materialCode(irrigated ? stages[stages.length - 1] : stages[(stage + 1) % stages.length]))
    }
  })
  return { changes, harvested, vegetables }
}

/** こわすと とれる こむぎの かず。足場がなくなって消えたものは含めない。 */
export function wheatAt(world: World, targets: readonly Position[]) {
  const wheat = materialCode('wheat')
  return [...new Set(targets.map(p => world.index(p)))].filter(i => world.codeAtIndex(i) === wheat).length
}

export function growTree(world: World, sapling: Position): Changes {
  const tree = world.materialAt(sapling)
  if (tree !== 'sapling' && tree !== 'flowering_azalea') return []
  const trunk = [1, 2].map(dy => ({ ...sapling, y: sapling.y + dy }))
  if (!trunk.every(p => inside(world, p) && !world.materialAt(p))) return []
  return world.change(write => {
    for (const block of treeBlocks(sapling)) {
      const existing = world.materialAt(block)
      if (!existing || (block.x === sapling.x && block.y === sapling.y && block.z === sapling.z) || existing === 'sapling') {
        write(block, materialCode(tree === 'flowering_azalea' && block.material === 'leaf' ? 'azalea_leaves' : block.material))
      }
    }
  })
}

const solidAt = (world: World, x: number, y: number, z: number) => {
  const code = world.codeAt(x, y, z)
  return code !== 0 && code !== water && !isPassable(code)
}

const CLIMBABLE = Uint8Array.from([0, ...MATERIAL_DEFS.map(m => Number(!!m.climbable))])
const rungAt = (world: World, x: number, y: number, z: number) => !!CLIMBABLE[world.codeAt(x, y, z)]

function fall(world: World, p: Position): Position {
  let y = p.y
  while (y > 1 && definitionAt(world.codeAt(p.x, y, p.z))?.ladder === undefined && world.codeAt(p.x, y, p.z) !== raft && !solidAt(world, p.x, y - 1, p.z)
    && !rungAt(world, p.x, y, p.z) && !rungAt(world, p.x, y - 1, p.z)) y--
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

export function climb(world: World, at: Position, dy: 1 | -1): Position | null {
  const next = { ...at, y: at.y + dy }
  if (!inside(world, next) || !rungAt(world, at.x, Math.min(at.y, next.y), at.z) || !bodyFree(world, next)) return null
  return next
}

export function bedArrival(world: World, bed: Position): Position | null {
  return BEDS.some(b => b.home === world.materialAt(bed)) ? landingNear(world, bed) : null
}

/** 目印の上か周囲から、足場と頭上の空間がある場所を選ぶ。 */
export function landingNear(world: World, anchor: Position, beside = false): Position | null {
  const center = { x: 0, z: 0 }
  for (const dir of beside ? [...SIDES, center] : [center, ...SIDES]) {
    for (const y of [anchor.y + 1, anchor.y]) {
      const at = { x: anchor.x + dir.x, y, z: anchor.z + dir.z }
      const ground = world.codeAt(at.x, y - 1, at.z)
      if (inside(world, at) && bodyFree(world, at) && solidAt(world, at.x, y - 1, at.z)
        && ground !== lava && !isTall(ground)) return at
    }
  }
  return null
}

export function settleWalker(world: World, walker: Position): Position {
  let y = walker.y
  while (y < world.height - 1 && !bodyFree(world, { ...walker, y })) y++
  return fall(world, { ...walker, y })
}

/** とんでいる ときは おちない。ブロックに うまったら うえへ でるだけ。 */
export function hoverWalker(world: World, walker: Position): Position {
  let y = walker.y
  while (y < world.height - 1 && !bodyFree(world, { ...walker, y })) y++
  return y === walker.y ? walker : { ...walker, y }
}

/** とんで まえへ すすむ。おちずに おなじ たかさを すすみ、かべは 2だんまで こえる。すすめなければ from。 */
export function fly(world: World, from: Position, dir: { x: number; z: number }): Position {
  const next = { x: from.x + dir.x, y: from.y, z: from.z + dir.z }
  if (!inside(world, next)) return from
  for (const rise of [0, 1, 2]) {
    const up = { ...next, y: from.y + rise }
    if (up.y >= world.height || (rise > 0 && solidAt(world, from.x, from.y + rise + 1, from.z))) break
    if (bodyFree(world, up)) return up
  }
  return from
}

/** とんで まっすぐ うえ・したへ 1だん うごく。ブロックや せかいの はしで とまる（null）。 */
export function flyStep(world: World, from: Position, dy: 1 | -1): Position | null {
  const next = { ...from, y: from.y + dy }
  return next.y >= 1 && next.y < world.height && bodyFree(world, next) ? next : null
}

/** その れつの いちばん うえの じめんに たつ（そらの しまや やねの うえでも、みえている ばしょから はじまる）。 */
export function startWalker(world: World, x: number, z: number): Position {
  return settleWalker(world, { x, y: Math.max(1, world.topY(x, z, true) + 1), z })
}

/** みずの うえに うかんだ いかだ（その うえに のっていると こげる）。 */
export const floatingRaft = (world: World, at: Position) => world.codeAt(at.x, at.y, at.z) === raft && world.codeAt(at.x, at.y - 1, at.z) === water
/** のっている いかだを となりの みずの うえへ こぐ。すすめなければ null（きしへは walk で おりる）。 */
export function paddle(world: World, from: Position, dir: { x: number; z: number }): Position | null {
  if (!floatingRaft(world, from)) return null
  const next = { x: from.x + dir.x, y: from.y, z: from.z + dir.z }
  if (!inside(world, next) || world.codeAt(next.x, next.y, next.z) || world.codeAt(next.x, next.y - 1, next.z) !== water
    || solidAt(world, next.x, next.y + 1, next.z)) return null
  world.change(write => { write(from, 0); write(next, raft) })
  return next
}

/** ぷるぷるブロックで はねる たかさ。 */
export const BOUNCE_HEIGHT = 3
/** ぷるぷるブロックの うえに いると、あたまの うえが あいている ぶんだけ（BOUNCE_HEIGHT まで）とびあがる。はねなければ null。 */
export function bounce(world: World, at: Position): Position | null {
  if (world.materialAt({ ...at, y: at.y - 1 }) !== 'jelly_block') return null
  let top = at
  for (let rise = 1; rise <= BOUNCE_HEIGHT; rise++) {
    const up = { ...at, y: at.y + rise }
    if (!inside(world, up) || !bodyFree(world, up)) break
    top = up
  }
  return top === at ? null : top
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
