import { crateId, FREIGHT_GOODS } from './freight'
import { startCrop } from './vegetables'
import { carpetMaterial, woolMaterial, WOOL_COLORS } from './textiles'
import { plantedPot, POT_FLOWERS, type Material } from './world'

/** クラフトだいで つくる ブロック。ざいりょうの ならびは じゅんばんを とわない。 */
export type Recipe = { result: Material; ingredients: readonly Material[] }

export const RECIPES = [
  { result: 'torch', ingredients: ['wood', 'lamp'] },
  { result: 'fence', ingredients: ['wood', 'wood', 'plank'] },
  { result: 'door', ingredients: ['plank', 'plank', 'plank'] },
  { result: 'bed', ingredients: ['plank', 'cloud', 'cloud'] },
  // ベッドに ほうせきを かざって ごうかに する
  { result: 'gold_bed', ingredients: ['bed', 'gold'] },
  { result: 'emerald_bed', ingredients: ['bed', 'emerald'] },
  { result: 'diamond_bed', ingredients: ['bed', 'diamond'] },
  { result: 'note', ingredients: ['plank', 'plank', 'crystal'] },
  { result: 'bomb', ingredients: ['sand', 'sand', 'lava'] },
  { result: 'cake', ingredients: ['honey', 'snow', 'melon'] },
  { result: 'slab', ingredients: ['stone', 'stone'] },
  { result: 'stairs', ingredients: ['plank', 'plank', 'wood'] },
  // つくった たいまつも ざいりょうに なる
  { result: 'jack', ingredients: ['pumpkin', 'torch'] },
  // ようがんと ひ（たいまつ）と ようがんで、ドラゴンが うまれる たまご
  { result: 'dragon_egg', ingredients: ['lava', 'torch', 'lava'] },
  { result: 'portal', ingredients: ['obsidian', 'crystal', 'obsidian'] },
  { result: 'fireworks', ingredients: ['bomb', 'lamp', 'crystal'] },
  { result: 'snowman', ingredients: ['snow', 'snow', 'snow'] },
  { result: 'bell', ingredients: ['gold', 'gold', 'wood'] },
  // おんぷ ブロックに ダイヤを はめると、きょくを ならす はこに なる
  { result: 'musicbox', ingredients: ['plank', 'note', 'diamond'] },
  { result: 'gift', ingredients: ['plank', 'plank', 'gold'] },
  // いたを てつの わで しめた あまみずおけ
  { result: 'rain_barrel', ingredients: ['plank', 'plank', 'iron_block'] },
  // まるたと いたを たけで むすんだ いかだ
  { result: 'raft', ingredients: ['wood', 'plank', 'bamboo'] },
  // まるたを くんで たいまつで ひを つける
  { result: 'campfire', ingredients: ['wood', 'wood', 'torch'] },
  // はちみつと はっぱを ねりあわせた ぷるぷる
  { result: 'jelly_block', ingredients: ['honey', 'honey', 'leaf'] },
  // はちみつの ろうに たいまつで ひを つける
  { result: 'candle', ingredients: ['honey', 'torch'] },
  { result: 'cookie', ingredients: ['chocolate', 'honey'] },
  { result: 'gate', ingredients: ['fence', 'plank'] },
  { result: 'sea_lantern', ingredients: ['shell', 'crystal', 'glass'] },
  { result: 'kitchen', ingredients: ['plank', 'stone', 'iron_block'] },
  { result: 'furnace', ingredients: ['stone', 'stone', 'torch'] },
  { result: 'scaffolding', ingredients: ['bamboo', 'bamboo', 'plank'] },
  { result: 'iron_bars', ingredients: ['iron_block', 'iron_block'] },
  { result: 'chain', ingredients: ['iron_bars', 'iron_block'] },
  { result: 'mossy_brick', ingredients: ['stonebrick', 'leaf'] },
  { result: 'chiseled_brick', ingredients: ['slab', 'slab'] },
  { result: 'lever', ingredients: ['wood', 'stone'] },
  { result: 'redstone_lamp', ingredients: ['lamp', 'redstone_wire'] },
  { result: 'redstone_block', ingredients: ['redstone_wire', 'redstone_wire', 'redstone_wire'] },
  { result: 'iron_door', ingredients: ['iron_block', 'iron_block', 'iron_block'] },
  { result: 'iron_trapdoor', ingredients: ['iron_bars', 'plank'] },
  { result: 'cut_copper', ingredients: ['copper_block', 'copper_block'] },
  { result: 'chiseled_copper', ingredients: ['cut_copper', 'cut_copper'] },
  { result: 'copper_grate', ingredients: ['copper_block', 'iron_bars'] },
  { result: 'copper_bulb', ingredients: ['copper_block', 'redstone_wire', 'torch'] },
  { result: 'copper_door', ingredients: ['copper_block', 'copper_block', 'copper_block'] },
  { result: 'copper_trapdoor', ingredients: ['cut_copper', 'plank'] },
  { result: 'rail', ingredients: ['iron_block', 'wood', 'iron_block'] },
  { result: 'minecart', ingredients: ['iron_block', 'iron_bars', 'iron_block'] },
  { result: 'station_rail', ingredients: ['rail', 'bell'] },
  { result: 'crossing_rail', ingredients: ['rail', 'rail'] },
  { result: 'switch_rail', ingredients: ['rail', 'lever'] },
  { result: 'signal_rail', ingredients: ['rail', 'redstone_lamp'] },
  { result: 'train', ingredients: ['iron_block', 'glass'] },
  { result: 'crossing_gate', ingredients: ['iron_block', 'lamp'] },
  { result: 'prismarine_bricks', ingredients: ['prismarine', 'prismarine'] },
  { result: 'dark_prismarine', ingredients: ['prismarine', 'charcoal'] },
  { result: 'prismarine_slab', ingredients: ['prismarine_bricks', 'prismarine_bricks'] },
  { result: 'conduit', ingredients: ['shell', 'diamond', 'shell'] },
  { result: 'fishing_rod', ingredients: ['bamboo', 'kelp', 'iron_block'] },
  { result: 'beehive', ingredients: ['plank', 'honeycomb', 'plank'] },
  { result: 'honeycomb_block', ingredients: ['honeycomb', 'honeycomb'] },
  { result: 'pink_glass', ingredients: ['glass', 'flower'] },
  { result: 'red_glass', ingredients: ['glass', 'poppy'] },
  { result: 'blue_glass', ingredients: ['glass', 'cornflower'] },
  { result: 'white_glass', ingredients: ['glass', 'oxeye_daisy'] },
  { result: 'glass_pane', ingredients: ['glass', 'glass'] },
  { result: 'pink_glass_pane', ingredients: ['pink_glass', 'pink_glass'] },
  { result: 'red_glass_pane', ingredients: ['red_glass', 'red_glass'] },
  { result: 'blue_glass_pane', ingredients: ['blue_glass', 'blue_glass'] },
  { result: 'white_glass_pane', ingredients: ['white_glass', 'white_glass'] },
  { result: 'yellow_glass', ingredients: ['glass', 'sunflower'] },
  { result: 'yellow_glass_pane', ingredients: ['yellow_glass', 'yellow_glass'] },
  { result: 'flower_pot', ingredients: ['brick', 'brick', 'brick'] },
  ...POT_FLOWERS.map(flower => ({ result: plantedPot(flower), ingredients: ['flower_pot', flower] as const })),
  ...WOOL_COLORS.map(color => ({ result: carpetMaterial(color), ingredients: [woolMaterial(color), woolMaterial(color)] as const })),
  { result: 'moss_carpet', ingredients: ['moss', 'moss'] },
  ...FREIGHT_GOODS.map(({ id }) => ({ result: crateId(id), ingredients: ['plank', id === 'wheat' ? 'hay' : startCrop(id), 'plank'] as const })),
  { result: 'loading_rail', ingredients: ['rail', 'plank', 'hay'] },
  { result: 'freight_cart', ingredients: ['minecart', 'plank'] },
  { result: 'amethyst_block', ingredients: ['amethyst_shard', 'amethyst_shard', 'amethyst_shard'] },
  { result: 'spyglass', ingredients: ['copper_block', 'copper_block', 'amethyst_shard'] },
  { result: 'compass', ingredients: ['iron_block', 'redstone_wire', 'iron_block'] },
  { result: 'lodestone', ingredients: ['stonebrick', 'iron_block', 'stonebrick'] },
  { result: 'paper', ingredients: ['sugar_cane', 'sugar_cane', 'sugar_cane'] },
  { result: 'sugar', ingredients: ['sugar_cane'] },
  { result: 'pumpkin_pie', ingredients: ['pumpkin', 'sugar'] },
  { result: 'cartography_table', ingredients: ['paper', 'plank', 'plank'] },
  { result: 'map_sheet', ingredients: ['paper', 'paper', 'ink_sac'] },
  { result: 'composter', ingredients: ['plank', 'fence', 'plank'] },
  { result: 'loom', ingredients: ['plank', 'plank', 'bamboo'] },
  { result: 'banner_plain', ingredients: ['wool_white', 'bamboo'] },
  { result: 'banner_stripe', ingredients: ['banner_plain', 'lapis'] },
  { result: 'banner_cross', ingredients: ['banner_plain', 'poppy'] },
  { result: 'banner_diamond', ingredients: ['banner_plain', 'crystal'] },
  { result: 'banner_flower', ingredients: ['banner_plain', 'flower'] },
  { result: 'archaeology_brush', ingredients: ['bamboo', 'copper_block', 'leaf'] },
  { result: 'clay_urn', ingredients: ['terracotta', 'brick', 'terracotta'] },
  { result: 'sun_urn', ingredients: ['clay_urn', 'sun_sherd'] },
  { result: 'wave_urn', ingredients: ['clay_urn', 'wave_sherd'] },
  // かみに はなで いろを つけて、いたの わくに いれる
  { result: 'painting', ingredients: ['plank', 'paper', 'flower'] },
  { result: 'switch', ingredients: ['stone', 'wood', 'stone'] },
  { result: 'wire', ingredients: ['gold', 'stone'] },
  { result: 'bulb', ingredients: ['glass', 'lamp'] },
  { result: 'bulb_red', ingredients: ['bulb', 'flower'] },
  { result: 'bulb_green', ingredients: ['bulb', 'emerald'] },
  { result: 'bulb_blue', ingredients: ['bulb', 'diamond'] },
] as const satisfies readonly Recipe[]

/** クラフトだいに ならべられる かず。 */
export const CRAFT_SLOTS = 3
export type CraftedMaterial = typeof RECIPES[number]['result']
/** つくるまで パレットで「？」に なる ブロック。 */
export const CRAFTED: readonly Material[] = RECIPES.map(r => r.result)
export const isCrafted = (material: Material): material is CraftedMaterial => CRAFTED.includes(material)
/** クラフトだいの ざいりょうの ならび（レシピに でてくる じゅん）。 */
export const INGREDIENTS: readonly Material[] = [...new Set(RECIPES.flatMap(r => r.ingredients))]

const sorted = (materials: readonly Material[]) => [...materials].sort().join(',')
/** ならべた ざいりょうで できる ブロック。ぴったり あう レシピが なければ null。 */
export function craftResult(slots: readonly Material[]): CraftedMaterial | null {
  const wanted = sorted(slots)
  return RECIPES.find(r => sorted(r.ingredients) === wanted)?.result ?? null
}

export const caneCost = (result: Material) => result === 'paper' ? 3 : result === 'sugar' ? 1 : 0

export const shardCost = (result: Material) => result === 'spyglass' ? 1 : result === 'amethyst_block' ? 3 : 0

const RECIPE_OF = new Map<Material, Recipe>(RECIPES.map(r => [r.result, r]))
/**
 * ざいりょうに まだ つくっていない ブロックが あっても、その ばで つくれる なら いっしょに つくる。
 * さきに つくる じゅんに ならべて かえす。サトウキビや かけらが いる もの、
 * つかえない ざいりょう（usable が false）が いる ものは まとめて つくれないので null。
 */
export function craftSteps(ingredients: readonly Material[], crafted: readonly Material[], usable: (material: Material) => boolean): CraftedMaterial[] | null {
  const steps: CraftedMaterial[] = []
  const visit = (material: Material, path: readonly Material[]): boolean => {
    if (!isCrafted(material)) return usable(material)
    if (crafted.includes(material) || steps.includes(material)) return true
    if (caneCost(material) || shardCost(material) || path.includes(material)) return false
    if (!RECIPE_OF.get(material)!.ingredients.every(m => visit(m, [...path, material]))) return false
    steps.push(material)
    return true
  }
  return ingredients.every(m => visit(m, [])) ? steps : null
}
