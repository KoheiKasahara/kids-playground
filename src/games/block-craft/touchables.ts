import { isAmethystBud } from './geodes'
import { isDeposit } from './archaeology'
import { isBed } from './beds'
import { hiveLevel } from './bees'
import { HAND_DOORS } from './doors'
import { stockSensorMode } from './freight'
import { isCrop, materialDef, pickAs, WAYMARKS, type Material } from './world'

const FOODS: readonly Material[] = ['cooked_cod', 'cooked_salmon', 'carrot', 'potato', 'beetroot', 'beetroot_soup', 'baked_potato', 'pumpkin_pie', 'bread', 'cake', 'cake_half', 'cookie']
const PICK_UP: readonly Material[] = ['spyglass', 'compass', 'archaeology_brush', 'fishing_rod']
const ALWAYS: Partial<Record<Material, string>> = {
  kitchen: '🍳 りょうり',
  workbench: '🛠️ クラフト',
  loom: '🧵 はたおり',
  switch: '🔘 タッチか のって オン・オフ',
  switch_on: '🔘 タッチか のって オン・オフ',
  lever: '🎚️ オン・オフ',
  lever_on: '🎚️ オン・オフ',
  bomb: '💣 ひを つける',
  note: '🎵 ならす',
  note_on: '🎵 ならす',
  gift: '🎁 あける',
  snowman: '⛄ あいさつ',
  bell: '🔔 ならす',
  musicbox: '🎶 ならす',
  dragon_egg: '🥚 かえす',
  portal: '🌀 ワープ',
  fireworks: '🎆 うちあげる',
  cartography_table: '🗺️ ちず',
  map_sheet: '🗺️ ちず',
  sapling: '🌳 そだてる',
  sugar_cane: '🎋 そだてる',
  budding_amethyst: '🔮 そだてる',
}

/**
 * 「おく」で タッチすると、ブロックを おかずに うごく ものの あんない（なにも おきない ものは undefined）。
 * holding は もっている ブロック。おなじ ブロックを もっていると つめる ものや、どうぐで うごく ものが ある。
 */
export function touchHint(touched: Material | undefined, holding: Material): string | undefined {
  // はしごは どこを タッチしても かべに つける
  if (!touched || holding === 'ladder') return undefined
  const always = ALWAYS[touched]
  if (always) return always
  if (isBed(touched)) return '🛏️ ねる'
  const def = materialDef(touched)
  if (FOODS.includes(touched)) return '😋 たべる'
  if (touched === 'dried_kelp') return holding === 'dried_kelp' ? '📦 たばねる' : '😋 たべる'
  if (PICK_UP.includes(touched)) return `${def.emoji} もつ`
  if (HAND_DOORS.includes(pickAs(touched))) return '🚪 あける・しめる'
  if (touched === 'bookshelf') return holding === 'bookshelf' ? undefined : '📚 よむ'
  // ひかりは たいまつで つく・きえる。おなじ ひかりを もっている ときだけ くっつけて おける。
  if (touched === 'lamp' || touched === 'lamp_off') return holding === 'lamp' || holding === 'lamp_off' ? undefined : '💡 たいまつで つく・きえる'
  // かまどは うえに のせて やくので、たいまつを もっていない ときは ふつうに おける。
  if (touched === 'furnace') return holding === 'torch' ? '🔥 やく' : undefined
  if (touched === 'scaffolding') return holding === 'bamboo' ? '🎋 あしばを のばす' : undefined
  if (isCrop(touched)) return '🌾 そだてる・とる'
  if (isAmethystBud(touched)) return '🔮 そだてる'
  if (isDeposit(touched)) return '🏺 はらう'
  if (hiveLevel(touched) >= 0) return '🐝 すばこ'
  if (def.compost !== undefined) return '🪣 コンポスト'
  if (def.cart) return '🛒 のる'
  if (def.stock?.carrier === 'crate') return '📦 にもつ'
  if (stockSensorMode(touched)) return '📶 きりかえ'
  if (WAYMARKS.some(id => id === touched)) return `${def.emoji} かえる`
  return undefined
}
