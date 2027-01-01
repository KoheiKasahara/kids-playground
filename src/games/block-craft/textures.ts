import { bedMotif } from './beds'
import { bannerThread } from './banners'
import { RAIN_BARRELS, rainLevel } from './weather'
import { plantedPot, POT_FLOWERS, copperStage, MATERIAL_DEFS, WAYMARKS, pickAs, unwaxedCopper, type Material } from './world'

/** ブロックの もようの おおきさ（ドット）。 */
export const TEXTURE_SIZE = 16

type Rgb = readonly [number, number, number]
function hex(color: string): Rgb {
  const value = Number.parseInt(color.slice(1), 16)
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255]
}
const shade = ([r, g, b]: Rgb, amount: number): Rgb => {
  const f = (c: number) => Math.round(Math.max(0, Math.min(255, amount >= 0 ? c + (255 - c) * amount : c * (1 + amount))))
  return [f(r), f(g), f(b)]
}

/** いつも おなじ もようになる らんすう。 */
function seeded(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** ざいりょうごとの ドットの こさ（-1 くらい〜+1 くらい）。0 が もとの いろ。 */
function pattern(material: Material, x: number, y: number, noise: number): number {
  const n = (noise - 0.5) * 0.16
  switch (material) {
    case 'grass': return noise > 0.86 ? 0.22 : noise < 0.1 ? -0.18 : n
    case 'moss': case 'moss_carpet': return noise > 0.7 ? 0.24 : (x + y) % 4 === 0 ? -0.2 : n
    case 'dirt': return noise > 0.88 ? -0.3 : noise < 0.12 ? 0.15 : n
    case 'paper': return x === 1 || y === 1 ? -0.13 : n * 0.7
    case 'compass': return y > 11 || y < 5 ? 0.3 + n : -0.28 + n
    case 'lodestone': return y % 6 === 0 || (x + (y < 7 ? 4 : 0)) % 8 === 0 ? -0.24 + n : n
    case 'cartography_table': return y > 11 ? -0.35 + n : (x % 6 === 0 || y % 5 === 0 ? -0.2 : n)
    case 'map_sheet': return (x + y) % 7 === 0 ? -0.28 : n
    case 'pumpkin_pie': return y > 11 || y < 3 ? -0.24 + n : 0.17 + n
    case 'loom': {
      if (x < 2 || x >= 14 || y < 2 || y > 13) return -0.36 + n
      if (y >= 5 && y <= 10) return (x + y) % 2 === 0 ? 0.7 : 0.47
      return x % 2 === 0 ? 0.65 : -0.43
    }
    case 'furnace': {
      if (y >= 3 && y <= 8 && x >= 3 && x <= 12) return y < 5 && x % 3 ? 0.35 : -0.8
      return y === 10 || x === 0 || y === 0 ? -0.33 : n
    }
    case 'iron_block':
    case 'cut_copper': return x % 8 === 0 || y % 8 === 0 ? -0.34 + n : x % 8 === 1 || y % 8 === 1 ? 0.2 + n : n
    case 'chiseled_copper': {
      const ring = Math.abs(x - 7.5) + Math.abs(y - 7.5)
      return ring === 4 || ring === 7 || ring === 10 ? -0.35 + n : n
    }
    case 'copper_door':
    case 'copper_door_open':
    case 'copper_door_powered':
    case 'copper_door_open_powered': {
      if (x >= 11 && x <= 13 && y === 6) return 0.48 + n
      return x === 1 || x === 14 || y === 1 || y === 8 || y === 14 ? -0.34 + n : n
    }
    case 'copper_trapdoor':
    case 'copper_trapdoor_open':
    case 'copper_trapdoor_powered':
    case 'copper_trapdoor_open_powered': return x % 7 === 1 && y % 7 === 1 ? 0.42 + n : x === 0 || y === 0 ? -0.3 + n : n
    case 'copper_grate': return (x + y) % 6 === 0 ? 0.22 + n : -0.12 + n
    case 'copper_block':
    case 'exposed_copper':
    case 'weathered_copper':
    case 'oxidized_copper': {
      if (x === 0 || y === 0) return -0.24
      if (x === 15 || y === 15) return 0.2
      return y % 6 === 2 ? 0.08 : n * 0.45
    }
    case 'smooth_stone': return x === 0 || y === 0 ? -0.18 : n * 0.3
    case 'charcoal': return (x + Math.floor(y / 4)) % 6 === 0 ? -0.45 : noise > 0.9 ? 0.2 : n
    case 'flower_pot': return y >= 13 ? 0.17 + n : y === 12 || y === 1 ? -0.27 + n : n
    case 'clay_urn': case 'sun_urn': case 'wave_urn': {
      if (y === 1 || y === 11 || y > 13) return -0.38 + n
      if (y === 2 || y === 10) return 0.32 + n
      const dx = x - 7.5, dy = y - 6
      const sun = Math.abs(Math.hypot(dx, dy) - 2) < 0.8 || (Math.abs(dx) < 1 || dy === 0) && Math.hypot(dx, dy) < 4
      const wave = Math.abs(dy - Math.round(Math.sin(x * 0.75) * 1.6)) < 1 || dy === -3
      return (material === 'sun_urn' && sun || material === 'wave_urn' && wave) ? -0.54 : n
    }
    case 'suspicious_sand': case 'suspicious_gravel':
    case 'brushed_sand': case 'brushed_gravel':
    case 'etched_sand': case 'etched_gravel': {
      const level = material.startsWith('etched') ? 3 : material.startsWith('brushed') ? 2 : 1
      if (Math.abs(x - 8) + Math.abs(y - 8) < level + 2) return -0.52 + n
      if ((x + 2 * y) % 11 < 2 && x > 2 && x < 13) return -0.24 + n
      return noise < 0.25 ? -0.14 : noise > 0.85 ? 0.19 : n
    }
    case 'terracotta': return (y + Math.floor(x / 6)) % 9 === 0 ? -0.09 : n * 0.5
    case 'clay': return noise < 0.13 ? -0.12 : n * 0.4
    case 'cracked_brick':
      if (x === 7 + Math.floor(y / 3) % 3 || (y === 7 && x > 8 && x < 13)) return -0.5
      return pattern('stonebrick', x, y, noise)
    case 'mossy_brick': return noise > 0.65 ? -0.27 : pattern('stonebrick', x, y, noise)
    case 'chiseled_brick': {
      const ring = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5))
      return ring === 5.5 || ring === 2.5 || ring === 7.5 ? -0.38 : n
    }
    case 'stone': return (x + y * 3) % 11 === 0 || noise < 0.08 ? -0.28 : noise > 0.9 ? 0.15 : n
    case 'wood': return x % 4 === 0 ? -0.3 : (x + y) % 7 === 0 ? -0.15 : n
    case 'leaf': return noise < 0.2 ? -0.35 : noise > 0.85 ? 0.2 : n
    case 'sand': return noise > 0.8 ? 0.18 : noise < 0.15 ? -0.1 : n * 0.5
    case 'brick': {
      const row = Math.floor(y / 4)
      const mortar = y % 4 === 3 || (x + (row % 2) * 4) % 8 === 7
      return mortar ? 0.55 : n
    }
    case 'water': return (y + Math.round(Math.sin(x / 2.5) * 1.5)) % 5 === 0 ? 0.3 : n * 0.5
    case 'plank': return y % 4 === 3 ? -0.3 : x === (Math.floor(y / 4) * 5 + 3) % TEXTURE_SIZE ? -0.25 : n
    case 'glass_pane': return y === 0 || y === 15 ? -0.32 : x + y === 11 && x < 8 ? 0.45 : 0
    case 'glass': return x === 0 || y === 0 || x === TEXTURE_SIZE - 1 || y === TEXTURE_SIZE - 1 ? 0.5 : x === y || x === y + 1 ? 0.7 : 0
    case 'snow': return noise > 0.9 ? -0.08 : 0
    case 'cactus': return x % 5 === 2 ? -0.3 : noise > 0.93 ? 0.5 : n
    case 'pumpkin': return x % 5 === 0 ? -0.3 : n
    case 'sea_lantern': {
      const edge = Math.min(x, y, TEXTURE_SIZE - 1 - x, TEXTURE_SIZE - 1 - y)
      return edge < 2 ? -0.32 + n : edge === 2 ? -0.12 : 0.35 + n
    }
    case 'redstone_wire':
    case 'redstone_wire_on': return noise > 0.65 ? 0.34 : n
    case 'redstone_block': return x === 0 || y === 0 ? -0.28 : (x + y) % 7 === 0 ? 0.18 : n
    case 'redstone_lamp':
    case 'redstone_lamp_on': return x % 8 < 2 || y % 8 < 2 ? -0.55 : noise > 0.88 ? 0.3 : n
    case 'lever':
    case 'lever_on': {
      if (y < 5) return -0.32 + n
      const stem = material === 'lever' ? 4 + Math.floor(y / 3) : 12 - Math.floor(y / 3)
      return Math.abs(x - stem) < 2 ? 0.4 : -0.12 + n
    }
    case 'iron_door':
    case 'iron_door_powered':
    case 'iron_door_open':
    case 'iron_door_open_powered': return x === 1 || x === 14 || y % 7 === 0 ? -0.33 : y > 9 && x > 4 && x < 11 ? -0.5 : n
    case 'iron_trapdoor':
    case 'iron_trapdoor_open': return x === 1 || y === 1 ? -0.4 : n
    case 'lamp_off': return x % 5 === 0 || y % 5 === 0 ? -0.45 : n
    case 'lamp': return x % 5 === 0 || y % 5 === 0 ? -0.35 : 0.25 + n
    case 'gold':
    case 'diamond': return noise > 0.9 ? 0.6 : (x + y) % 6 === 0 ? -0.2 : n
    case 'lapis': return (x * 2 + y) % 11 < 2 ? 0.28 : noise > 0.9 ? -0.32 : n
    case 'lava': return (x + Math.round(Math.sin(y / 2) * 2)) % 6 === 0 ? 0.45 : noise < 0.15 ? -0.25 : n
    case 'obsidian': return noise > 0.9 ? 0.35 : (x * 3 + y) % 13 === 0 ? 0.2 : n
    case 'ice': return x === y || x === y + 5 ? 0.45 : noise > 0.9 ? 0.25 : 0
    case 'sandstone': return y % 5 === 4 ? -0.18 : noise > 0.85 ? 0.12 : n * 0.5
    case 'farmland': return x % 4 === 0 ? -0.35 : noise > 0.85 ? 0.12 : n
    case 'coral': return noise > 0.8 ? 0.35 : noise < 0.2 ? -0.25 : n
    case 'wool_white':
    case 'wool_pink':
    case 'wool_yellow':
    case 'wool_blue': return (x + y) % 4 === 0 ? -0.12 : n * 0.5
    case 'wheat':
    case 'sprout':
    case 'seed': return x % 3 === 0 ? -0.25 : noise > 0.85 ? 0.2 : n
    case 'cloud': return noise > 0.82 ? -0.07 : noise < 0.2 ? 0.5 : 0
    case 'smooth_basalt': return Math.sin(x * 0.45 + Math.floor(y / 4)) * 0.07 + n
    case 'calcite': return Math.abs(y - (x >> 1) - 2) < 2 || (x + 2 * y) % 17 === 0 ? -0.16 + n : n
    case 'budding_amethyst':
      if (Math.abs(x - 7) < 1 + Math.abs(y - 7) / 5 && Math.abs(y - 7) < 6 || (x - y === 2 || x + y === 14) && x > 3 && x < 12) return -0.42 + n
      return ((x + (y >> 1)) % 6 === 0 ? 0.32 : -0.04) + n
    case 'amethyst_block': return (x + (y >> 1)) % 6 === 0 ? 0.38 + n : (x >> 2) % 2 ? -0.13 + n : n
    case 'crystal': return (x + y) % 5 === 0 ? 0.6 : (x * 2 + y) % 7 === 0 ? -0.25 : noise > 0.88 ? 0.75 : n
    case 'basalt': return (x * 3 + Math.floor(y / 7)) % 5 === 0 ? -0.3 : n
    case 'quartz': return y === 0 || y === 15 ? -0.2 : x % 4 === 1 ? -0.13 : n * 0.4
    case 'stock_sensor': case 'stock_sensor_on': case 'full_stock_sensor': case 'full_stock_sensor_on': {
      const full = material.startsWith('full_')
      if (x < 2 || x > 13 || y < 2 || y > 13) return -0.38 + n
      if ((y === 4 || y === 11 || x === 4 || x === 11) && (full || y < x)) return 0.53 + n
      return y % 4 === 0 && x > 4 && x < 11 ? -0.26 + n : n
    }
    case 'minecart': return y % 5 === 0 ? -0.32 + n : (x === 2 || x === 13) && y % 5 === 2 ? 0.42 : n
    case 'powered_rail':
    case 'powered_rail_on': return (x + y) % 6 < 2 ? 0.25 + n : y % 5 === 0 ? -0.3 : n
    case 'detector_rail':
    case 'detector_rail_on': return Math.min(x, y, 15 - x, 15 - y) === 3 ? -0.36 : n
    case 'detector_station_rail':
    case 'detector_station_rail_on':
    case 'station_rail': return (x + y) % 8 < 2 ? -0.28 + n : n
    case 'signal_rail':
    case 'signal_rail_on': return Math.abs(x - 7.5) + Math.abs(y - 7.5) < 4 ? 0.35 + n : n
    case 'switch_rail':
    case 'switch_rail_on': return x === y || x + y === 15 ? 0.35 : n
    case 'crossing_rail': return x % 8 === 0 || y % 8 === 0 ? -0.28 : n
    case 'rail':
    case 'gravel': return noise < 0.28 ? -0.32 : noise > 0.75 ? 0.25 : n
    case 'aquarium': case 'cod_aquarium': case 'salmon_aquarium': case 'tropical_aquarium':
      return x === 0 || x === 15 || y === 0 || y === 15 ? -0.42 : y === 13 || (x + y === 18 && x < 6) ? 0.65 : n
    case 'conduit': {
      const ring = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5))
      if (ring < 1.5) return -0.7
      if (ring < 3.5) return 0.78
      return ring < 4.5 || ring === 7.5 ? -0.38 : n
    }
    case 'prismarine_bricks':
    case 'prismarine_slab': return x % 8 === 0 || y % 8 === 0 ? -0.37 : (x + y) % 8 === 0 ? 0.17 : n
    case 'dried_kelp': return (x + Math.floor(y / 4)) % 5 === 0 ? 0.23 : n - 0.08
    case 'kelp_block':
    case 'kelp_block_two':
    case 'kelp_block_one': {
      const band = y === 4 || (y === 8 && material !== 'kelp_block_one') || (y === 12 && material === 'kelp_block')
      return band ? 0.52 : x % 5 === 0 ? -0.23 : n
    }
    case 'dark_prismarine': return x % 4 === 0 || y % 4 === 0 ? -0.28 : n
    case 'prismarine':
    case 'stonebrick': {
      const row = Math.floor(y / 4)
      return y % 4 === 3 || (x + (row % 2) * 4) % 8 === 7 ? -0.35 : noise > 0.9 ? 0.12 : n
    }
    case 'mushcap': return ((x + 2) % 6 < 2 && (y + (Math.floor(x / 6) % 2) * 3) % 6 < 2) ? 0.85 : n
    case 'melon': return x % 4 === 0 ? -0.4 : x % 4 === 2 && noise > 0.5 ? 0.25 : n
    case 'hive_sensor': case 'hive_sensor_on':
      return x >= 4 && x <= 11 && y >= 3 && y <= 12 && (x % 3 === 1) && y < x + 2 ? 0.65 : n - 0.12
    // いたの すじと、てつの わ。まんなかの めもりが みずの かず
    case 'rain_barrel': case 'rain_barrel_one': case 'rain_barrel_two': case 'rain_barrel_full': {
      if (y === 3 || y === 12) return -0.5 + n
      if (x >= 7 && x <= 8 && y >= 5 && y <= 10) return 10 - y < rainLevel(material) * 2 ? 0.75 : -0.25
      return x % 4 === 0 ? -0.3 + n : n
    }
    // ならべた いたと、むすんだ たけの ひも
    // したは くんだ まるた、うえは ゆらめく ほのお
    case 'campfire': return y >= 9 ? ((x + y) % 5 === 0 ? -0.4 : 0.15 + n) : y % 3 === 0 ? -0.55 : -0.3 + n
    // ふわふわの ゆき（ところどころ あおみがかる）
    case 'snow_layer': return noise > 0.85 ? -0.12 : n * 0.5
    // ぷるぷるの なかに ちいさな かたまり
    case 'jelly_block': return x >= 5 && x <= 10 && y >= 5 && y <= 10 ? -0.2 + n : x === 0 || y === 0 || x === 15 || y === 15 ? -0.12 : 0.12 + n * 0.5
    case 'raft': return x % 4 === 0 ? -0.35 + n : y === 3 || y === 12 ? 0.3 : n
    case 'beehive': case 'beehive_one': case 'beehive_two': case 'beehive_full': {
      if (y >= 5 && y <= 7 && x >= 4 && x <= 11) return -0.8
      const level = material === 'beehive_full' ? 3 : material === 'beehive_two' ? 2 : material === 'beehive_one' ? 1 : 0
      if (x >= 3 && x < 3 + level * 3 && y >= 3 - (x % 3) && y <= 4) return 0.6
      return y % 4 === 0 ? -0.35 : n + ((x + y) % 7 === 0 ? 0.12 : 0)
    }
    case 'honeycomb':
    case 'honeycomb_block': {
      const cell = (x + (Math.floor(y / 4) % 2) * 3) % 6
      return cell === 0 || (y % 4 === 0 && cell < 4) ? 0.46 : n - 0.19
    }
    case 'honey': return (x + y * 2) % 8 === 0 ? 0.5 : noise > 0.9 ? 0.4 : 0
    case 'mushroom': return noise > 0.8 && y < 10 ? 0.75 : y >= 10 ? 0.6 : n
    case 'workbench': return x % 5 === 0 || y % 5 === 0 ? -0.38 : (x + y) % 9 === 0 ? 0.2 : n
    case 'sakura': return noise < 0.2 ? -0.18 : noise > 0.8 ? 0.45 : n
    case 'wet_sponge': return noise < 0.25 ? -0.46 : (x % 5 === 1 && y % 7 < 3) ? -0.21 : n
    case 'sponge': return noise < 0.22 ? -0.35 : noise > 0.9 ? 0.2 : n
    case 'emerald': return noise > 0.88 ? 0.6 : (x * 2 + y) % 7 === 0 ? -0.25 : n
    // した（y が ちいさい）は えだ、うえは ほのお
    case 'beetroot_soup': return y >= 14 ? 0.25 + n : -0.45 + (y % 5 === 0 ? 0.15 : n)
    case 'torch': return y >= 11 ? 0.35 + n : -0.55 + n
    case 'fence': return n - (x % 6 === 2 ? 0.15 : 0)
    case 'door': {
      if (x === 0 || x === TEXTURE_SIZE - 1 || y === 0 || y === TEXTURE_SIZE - 1) return -0.35
      if (x >= 4 && x <= 11 && y >= 9 && y <= 13) return 0.55 + n
      if (x === 12 && y === 6) return -0.65
      return x % 4 === 0 ? -0.15 : n
    }
    case 'door_open': return -0.2 + n
    case 'home_bed':
      if (Math.abs(x - 7) + Math.abs(y - 6) <= 2) return 0.8
      return pattern('bed', x, y, noise)
    case 'bed': return y >= 11 ? 0.8 + n * 0.3 : y % 4 === 1 ? -0.2 : n
    case 'home_gold_bed':
    case 'home_emerald_bed':
    case 'home_diamond_bed':
      if (Math.abs(x - 7) + Math.abs(y - 6) <= 2) return 0.8
      return pattern(pickAs(material), x, y, noise)
    // しろい まくらと、ななめに ひかる かけぶとん
    case 'gold_bed':
    case 'emerald_bed':
    case 'diamond_bed':
      if (y >= 11) return 0.85 + n * 0.3
      if (bedMotif(material, x, y)) return 0.65
      if (x === 0 || x === 15 || y === 0 || y === 10) return -0.32 + n
      return (x + y) % 8 === 0 ? 0.35 : n - 0.08
    case 'note_on': return x > 11 && y > 11 ? 0.55 : pattern('note', x, y, noise)
    case 'note': return x === 0 || y === 0 || x === TEXTURE_SIZE - 1 || y === TEXTURE_SIZE - 1 ? -0.4 : x % 4 === 2 && y % 4 === 2 ? 0.5 : n
    case 'bomb': return y >= 6 && y <= 9 ? (x % 3 === 1 ? -0.45 : 0.8) : x % 5 === 0 ? -0.2 : n
    case 'carpet': return (x + y) % 4 === 0 ? -0.15 : x % 8 === 3 ? 0.18 : n * 0.5
    // たての わらに あかい ひも
    case 'hay': return y >= 5 && y <= 6 || y >= 11 && y <= 12 ? -0.45 : x % 3 === 0 ? -0.18 : noise > 0.85 ? 0.2 : n
    // つるつるの いしに ふちどり
    case 'slab': return y === 0 || y === TEXTURE_SIZE - 1 || x === 0 || x === TEXTURE_SIZE - 1 ? -0.25 : n * 0.6
    case 'ladder':
    case 'stairs': return y % 4 === 3 ? -0.3 : x === (Math.floor(y / 4) * 7 + 2) % TEXTURE_SIZE ? -0.25 : n
    case 'bread': return (x + Math.floor(y / 2)) % 6 === 2 ? 0.4 : n - 0.08
    case 'cake':
    case 'cake_half': return y >= 11 ? (noise > 0.92 ? -0.5 : 0.6) : y === 10 ? -0.2 : y % 3 === 0 ? -0.35 : n
    case 'jack': {
      // ひかる かお（め・くち）
      const face = ((x === 4 || x === 5 || x === 10 || x === 11) && y >= 9 && y <= 11) || (y >= 3 && y <= 5 && x >= 3 && x <= 12 && (y !== 5 || x % 3))
      return face ? 0.75 : x % 5 === 0 ? -0.3 : n
    }
    // いたチョコの みぞ
    case 'chocolate': return x % 4 === 3 || y % 4 === 3 ? -0.35 : x % 4 === 0 || y % 4 === 0 ? 0.18 : n * 0.5
    // たけの ふし
    case 'bamboo': return y % 6 === 5 ? -0.4 : y % 6 === 4 ? 0.25 : x % 5 === 1 ? 0.15 : n
    // ドラゴンの たまごの もよう
    case 'dragon_egg': return (x * 7 + y * 3) % 11 === 0 || noise > 0.93 ? 0.7 : (x + y * 5) % 13 === 0 ? -0.35 : n
    // うずまき（まんなかへ むかう わ）
    case 'portal': {
      const ring = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5))
      return Math.floor(ring) % 3 === 0 ? 0.55 : Math.floor(ring) % 3 === 1 ? -0.25 : n
    }
    // つつに まいた かみと、ちいさな ほし
    case 'fireworks': return noise > 0.92 ? 0.85 : y % 5 === 2 ? 0.5 : n
    // かねの ふちと、ひかりの すじ
    case 'bell': return y === 2 || y === 3 || y === 12 ? -0.3 : x === 4 || x === 5 ? 0.45 : n
    default: return n
  }
}

/** にじの いろ（うえから した）。 */
const RAINBOW: readonly Rgb[] = ['#ff5f6d', '#ffa24c', '#ffe066', '#7ed957', '#5ec8f2', '#8c7cf0', '#d77cf0'].map(hex)

/** すきまの ある ブロックで、むこうが みえる ドット。 */
function hole(material: Material, x: number, y: number) {
  switch (material) {
    // たての くいが 2ほん、よこの いたが 2まい
    case 'copper_grate': return x > 0 && x < 15 && y > 0 && y < 15 && (x + y) % 6 > 1 && (x - y + 18) % 6 > 1
    case 'copper_door':
    case 'copper_door_powered':
    case 'copper_door_open':
    case 'copper_door_open_powered': return y >= 9 && y <= 13 && (x >= 3 && x <= 6 || x >= 9 && x <= 12)
    case 'copper_trapdoor':
    case 'copper_trapdoor_powered':
    case 'copper_trapdoor_open':
    case 'copper_trapdoor_open_powered':
    case 'iron_trapdoor':
    case 'iron_trapdoor_open': return x % 7 >= 3 && x % 7 <= 5 && y % 7 >= 3 && y % 7 <= 5
    case 'ladder_east':
    case 'ladder_west':
    case 'ladder_north':
    case 'ladder_south': return !(x >= 2 && x <= 3 || x >= 12 && x <= 13 || x > 3 && x < 12 && y % 6 < 2)
    case 'scaffolding': return x > 1 && x < 14 && y < 13 && x !== y && x !== 15 - y
    case 'chain': return Math.abs(x - 7.5) + Math.abs(y % 8 - 3.5) < 3 || Math.abs(x - 7.5) + Math.abs(y % 8 - 3.5) > 5
    case 'iron_bars': return x % 5 > 1 && y % 8 > 1
    case 'gate_open': return x > 1 && x < 14
    case 'gate': return x > 1 && x < 14 && y !== 5 && y !== 6 && y !== 11 && y !== 12 && x !== y
    case 'fence': return !(x >= 2 && x <= 4) && !(x >= 11 && x <= 13) && !(y >= 4 && y <= 6) && !(y >= 10 && y <= 12)
    // わくだけ のこる
    case 'door_open': return x > 1 && x < TEXTURE_SIZE - 2 && y < TEXTURE_SIZE - 2
    default: return false
  }
}

const STEM = hex('#4f9a3c')
const BULB_SIGNAL = hex('#ec4538')
const BULB_LIGHT = hex('#ffe283')
const COPPER = hex('#bd7656')
const PATINA = hex('#55a48c')
const ORE_STONE = hex('#838891')
const TRUNK = hex('#8a5a2b')
const DIRT = hex('#ae7950')
const PLANK = hex('#e0b46c')
const WATER = hex('#53b9e4')
const PUMPKIN = hex('#ef8a1f')
const MUSHROOM_STEM = hex('#f2e6d0')
const COAL = hex('#2f3440')
const CARROT = hex('#f28a2e')
const DIAMOND = hex('#5ee3e0')
const RIBBON = hex('#ffd23f')
const FLAME = hex('#ffb347')
const CHOCOLATE = hex('#6b3f26')
const TRAIN_STRIPE = hex('#3f9d58')
const TRAIN_WINDOW = hex('#7fc4e8')
const CROSSING_RED = hex('#d8342b')
const CROSSING_WHITE = hex('#f6f3ee')

/**
 * ばってんに えがく くさばなの え（y が おおきい ほうが うえ）。
 * えの そとは null（すきとおる）。くさばなで なければ undefined。
 */
function sprite(material: Material, x: number, y: number, noise: number, base: Rgb): Rgb | null | undefined {
  const n = (noise - 0.5) * 0.2
  switch (material) {
    case 'sunflower': {
      const dx = x - 7.5, dy = y - 11, radius = Math.hypot(dx, dy)
      if (radius <= 2.5) return shade([104, 68, 40], n)
      if (radius < 4.8 && (Math.abs(dx) < 1.6 || Math.abs(dy) < 1.6 || Math.abs(Math.abs(dx) - Math.abs(dy)) < 1.2)) return shade(base, n)
      return (x === 7 && y < 9) || (y >= 2 && y <= 5 && (x === y + 5 || x === 9 - y)) ? shade(STEM, n) : null
    }
    case 'poppy': case 'cornflower': case 'oxeye_daisy': {
      const dx = x - 7.5, dy = y - 11
      const petals = material === 'poppy' ? Math.hypot(dx, dy) < 3.8 && dy < 2.6
        : Math.abs(dx) + Math.abs(dy) < 4.5 || (Math.abs(dx) < 3 && Math.abs(dy) < 3)
      if (petals) return Math.hypot(dx, dy) < 1.6 ? shade(PUMPKIN, 0.15) : shade(base, n)
      return ((x === 7 || x === 8) && y < 9) || (y === 4 && x >= 5 && x <= 10) ? shade(STEM, n) : null
    }
    case 'flower': {
      if (Math.hypot(x - 7.5, y - 11.5) < 3.4) return shade(base, Math.hypot(x - 7.5, y - 11.5) < 1.3 ? 0.55 : n)
      const stem = (x === 7 || x === 8) && y <= 9
      const leaf = ((y === 4 || y === 5) && (x === 5 || x === 6)) || ((y === 6 || y === 7) && (x === 9 || x === 10))
      return stem || leaf ? shade(STEM, n) : null
    }
    case 'ink_sac': {
      const body = ((x - 7.5) / 4) ** 2 + ((y - 7) / 5) ** 2 < 1
      if (y === 12 && x > 5 && x < 10) return shade(base, 0.45)
      return body ? shade(base, x === 6 && y > 6 ? 0.45 : n) : null
    }
    case 'archaeology_brush': {
      if (x >= 8 && x <= 13 && y >= 9 && y <= 13 && Math.abs(x - y) <= 3) return shade([225, 205, 159], (x + y) % 3 ? n : -0.3)
      if (x >= 6 && x <= 10 && Math.abs(x - y) < 2.5) return shade([184, 112, 68], n)
      return x >= 2 && x < 8 && Math.abs(x - y) < 1.5 ? shade(PLANK, n) : null
    }
    case 'sun_sherd': case 'wave_sherd': {
      if (y < 3 || y > 12 || x < 3 + (y < 7 ? 7 - y : 0) || x > 12 - (y < 6 ? 6 - y : 0)) return null
      const mark = material === 'sun_sherd' ? Math.abs(Math.hypot(x - 7.5, y - 8.5) - 2) < 0.7 : y === 8 + Math.round(Math.sin(x))
      return shade(base, mark ? -0.58 : n)
    }
    case 'fishing_rod': {
      const rod = y > 0 && Math.abs(x - 2 - y * 0.65) < 1
      if (rod) return shade(base, n)
      if (x === 12 && y >= 5 && y <= 14) return shade(base, 0.75)
      return y >= 3 && y <= 5 && Math.abs(x - 12) <= 1 ? shade(PUMPKIN, n) : null
    }
    case 'cod': case 'salmon': case 'tropical_fish': case 'cooked_cod': case 'cooked_salmon': {
      const tail = x >= 1 && x <= 4 && Math.abs(y - 7.5) <= 5 - x
      if (tail) return shade(base, -0.27 + n)
      if (((x - 8.5) / 5.8) ** 2 + ((y - 7.5) / (material === 'tropical_fish' ? 5 : 3.8)) ** 2 > 1) return null
      if (x === 12 && y === 9) return COAL
      if (material === 'tropical_fish' && (x === 6 || x === 10)) return shade(base, 0.85)
      if ((material === 'cooked_cod' || material === 'cooked_salmon') && (x + y) % 5 === 0) return shade(base, -0.55)
      return shade(base, y < 7 ? 0.32 + n : n)
    }
    case 'kelp': {
      const stem = 7 + Math.round(1.6 * Math.sin(y / 3))
      const leaf = Math.abs(x - stem - (y % 6 - 2)) < 1.5 && y % 6 >= 2
      return Math.abs(x - stem) <= 1 || leaf ? shade(base, x === stem ? -0.22 : 0.22 + n) : null
    }
    case 'sea_pickle': {
      for (const [center, tip] of [[4, 9], [8, 14], [12, 7]]) {
        if (Math.abs(x - center) <= 1 && y <= tip) return shade(base, y >= tip - 1 ? 0.77 : n - 0.13)
      }
      return null
    }
    // まるい しげみ。みが なると あかい つぶ
    case 'berry_bush': case 'berry_bush_ripe': {
      const r = Math.hypot((x - 7.5) / 7.5, (y - 6.5) / 6.5)
      if (r > 1 || (r > 0.8 && noise > 0.6)) return null
      if (material === 'berry_bush_ripe' && (x * 5 + y * 3) % 7 === 0 && y > 1) return shade([206, 44, 64], n)
      return shade(base, noise > 0.7 ? 0.18 : -0.1 + n)
    }
    case 'azalea': case 'flowering_azalea': case 'azalea_leaves': {
      if (material !== 'azalea_leaves' && y < 5) return x === 7 || x === 8 ? shade(TRUNK, n) : null
      if (material !== 'azalea_leaves' && (y === 15 || x < 1 || x > 14 || (y === 5 && x % 4 === 0))) return null
      const flower = material !== 'azalea' && ((x + 1) % 7 - 3) ** 2 + ((y + Math.floor(x / 6) * 3) % 6 - 3) ** 2 < 3
      return shade(flower ? [224, 128, 179] : base, noise > 0.65 ? 0.2 : -0.12 + n)
    }
    case 'sugar':
    case 'bone_meal': {
      const pile = y < 9 && Math.abs(x - 7.5) < 7 - y * 0.7 && y > 1
      const crumb = (x === 3 && y === 9) || ((x === 11 || x === 12) && y === 10)
      return pile || crumb ? shade(base, (x + 2 * y) % 5 < 2 ? -0.22 : n) : null
    }
    case 'carrot': {
      const along = x + y, across = x - y
      if (along >= 19 && along <= 26 && (Math.abs(across) <= 1 || Math.abs(across) === along - 19)) return shade([85, 146, 58], n)
      return along >= 3 && along <= 20 && Math.abs(across) <= (along - 2) / 4 ? shade(base, along % 5 === 0 ? -0.2 : n) : null
    }
    case 'beetroot': {
      if (y > 8 && (x === 7 || Math.abs(x - 7.5) < 1 + (y - 9) / 2)) return shade([71, 134, 55], n)
      const radius = Math.hypot(x - 7.5, y - 6)
      return radius < 5 || (y < 4 && x === 7) ? shade(base, radius < 4 && x < 7 ? 0.22 : n) : null
    }
    case 'potato': case 'baked_potato': {
      if ((x - 7.5) ** 2 / 42 + (y - 7) ** 2 / 23 >= 1) return null
      const split = material === 'baked_potato' && Math.abs(y - 8 - (x - 8) / 3) + Math.abs(x - 8) / 3 < 2
      return shade(base, split ? 0.48 : (x * 7 + y * 11) % 29 < 2 ? -0.32 : n)
    }
    case 'amethyst_shard':
    case 'amethyst_bud':
    case 'amethyst_sprout':
    case 'amethyst_cluster': {
      const middle = x - 7 - Math.floor(y / 6)
      const spike = y < 15 && Math.abs(middle) <= Math.min(2.5, (16 - y) / 2)
      const left = material !== 'amethyst_shard' && y < 10 && Math.abs(x - 5 + y / 3) <= Math.min(2, (10 - y) / 2)
      const right = material !== 'amethyst_shard' && y < 8 && Math.abs(x - 10 - y / 2) <= Math.min(2, (9 - y) / 2)
      if (!(spike || left || right)) return null
      return shade(base, (spike && middle === -1 || left && x < 4 ? 0.5 : middle >= 1 ? -0.29 : 0.08) + n)
    }
    case 'spyglass': {
      const length = x + y, cross = x - y
      if (length < 4 || length > 26 || Math.abs(cross) > (length > 16 ? 4 : 2)) return null
      return shade(length > 23 ? [106, 196, 205] : length < 7 || length > 17 && length < 20 ? [236, 184, 86] : base, (cross < 0 ? 0.24 : -0.16) + n)
    }
    case 'sugar_cane': {
      const stalk = x === 3 || x === 4 || (x >= 8 && x <= 10) || ((x === 13 || x === 14) && y < 11)
      if (stalk) return shade(base, y % 6 === 0 ? -0.38 : x === 4 || x === 9 ? 0.24 : n)
      const blade = (x < 8 && y >= 7 && y < 13 && x + y === 15) || (x > 10 && y - x === -1)
      return blade ? shade([77, 142, 55], n) : null
    }
    case 'carrot_start': case 'potato_start': case 'beetroot_start':
    case 'carrot_leaf': case 'potato_leaf': case 'beetroot_leaf':
    case 'carrot_ripe': case 'potato_ripe': case 'beetroot_ripe': {
      const dx = Math.abs(x - 7.5), ripe = material.endsWith('_ripe')
      const root = material === 'carrot_ripe' ? y < 6 && dx < 0.8 + y * 0.55
        : material === 'potato_ripe' ? (x - 7) ** 2 / 28 + (y - 3) ** 2 / 9 < 1
        : material === 'beetroot_ripe' && (x - 7.5) ** 2 + (y - 3.5) ** 2 < 12
      if (root) return shade(base, n + (x < 7 ? 0.15 : -0.12))
      const stem = ripe ? 5 : 0, h = y - stem
      const leaf = h >= 0 && (dx <= 0.6 || (h < 9 && Math.abs(dx - h / 1.8) < 1.5) || (h > 3 && Math.abs(dx - (h - 4) / 2) < 1))
      return leaf ? shade([89, 151, 57], n + (x % 3 === 0 ? -0.18 : 0.06)) : null
    }
    case 'sapling': {
      if ((x === 7 || x === 8) && y <= 6) return shade(TRUNK, n)
      return Math.hypot(x - 7.5, y - 10.5) < 4.8 && noise > 0.12 ? shade(base, noise > 0.8 ? 0.2 : n) : null
    }
    case 'tallgrass':
    case 'seed':
    case 'sprout':
    case 'wheat': {
      // ななめに のびる ほそい は
      const blade = (x + Math.floor(y / 5)) % 4 === 1
      if (material === 'wheat' && y >= 10 && x % 4 !== 3) return shade(base, 0.25 + n)
      return blade ? shade(base, y < 4 ? -0.25 : n) : null
    }
    case 'mushroom': {
      if (x >= 6 && x <= 9 && y <= 6) return shade(MUSHROOM_STEM, n)
      const half = 7 - Math.max(0, y - 10) * 1.4
      if (y >= 7 && y <= 13 && Math.abs(x - 7.5) <= half) return shade(base, (x + y) % 5 === 0 && noise > 0.3 ? 0.85 : n)
      return null
    }
    default: return undefined
  }
}

/** うえと よこで もようが ちがう ブロック（くさは うえが みどりで よこが つち、きは うえに ねんりん）。 */
export const FACED: readonly Material[] = ['grass', 'wood', 'wood_x', 'wood_z', 'pumpkin', 'jack', 'cactus', 'workbench', 'bomb', 'melon', 'sandstone', 'bookshelf', 'hay', 'gift', 'cookie', 'kitchen', 'furnace', 'flower_pot', 'cartography_table', 'map_sheet', 'pumpkin_pie', 'compass', 'lodestone', ...WAYMARKS, 'beetroot_soup', 'train', ...POT_FLOWERS.map(plantedPot), ...RAIN_BARRELS]
export type Face = 'side' | 'top' | 'bottom'
const FACE_SEEDS: Record<Face, number> = { side: 0, top: 101, bottom: 211 }

/** うえ・したの めんの もよう。 */
function cap(material: Material, face: Face, x: number, y: number, noise: number, base: Rgb): Rgb {
  if (material === 'beetroot_soup' && face === 'top') {
    const rim = Math.min(x, y, 15 - x, 15 - y)
    return shade(rim < 2 ? [149, 98, 53] : (x + y * 3) % 13 < 2 ? [234, 138, 122] : base, (noise - 0.5) * 0.18)
  }
  const n = (noise - 0.5) * 0.16
  const ring = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5))
  switch (material) {
    // うえから みると、ふちの なかに たまった みず（たまるほど あかるい みずいろ）
    case 'rain_barrel':
    case 'rain_barrel_one':
    case 'rain_barrel_two':
    case 'rain_barrel_full': {
      if (face === 'bottom' || ring >= 6.5) return shade(base, (face === 'bottom' ? -0.2 : 0.1) + n)
      const level = rainLevel(material)
      return level ? shade(WATER, (level - 2) * 0.12 + ((x + y * 2) % 9 === 0 ? 0.25 : n)) : shade(base, -0.55 + n)
    }
    // でんしゃの やね：ふちが こく、まんなかに パンタグラフ
    case 'train': {
      if (face === 'bottom') return shade(COAL, n)
      const pantograph = ring < 3 && (x === y || x === 15 - y)
      return shade(pantograph ? COAL : [178, 182, 186], n - (ring > 6.5 ? 0.18 : 0))
    }
    case 'waymark_north':
    case 'waymark_east':
    case 'waymark_south':
    case 'waymark_west': {
      if (face === 'bottom') return shade(PLANK, n - 0.2)
      const eastWest = material === 'waymark_east' || material === 'waymark_west'
      const across = Math.abs((eastWest ? y : x) - 7.5)
      const along = material === 'waymark_north' ? y : material === 'waymark_south' ? 15 - y : material === 'waymark_east' ? x : 15 - x
      const arrow = along >= 2 && along <= 13 && (along >= 8 ? across <= 14 - along : across <= 1.5)
      return shade(arrow ? [55, 56, 48] : PLANK, n - (ring > 6.5 ? 0.2 : 0))
    }
    case 'compass': {
      if (face === 'bottom') return shade(base, n)
      const radius = Math.hypot(x - 7.5, y - 7.5)
      const needle = radius < 6 && Math.abs(x - 7.5) <= 2.4 - Math.abs(y - 7.5) / 3
      return shade(radius >= 6.5 ? base : needle ? (y >= 8 ? [199, 61, 48] : [67, 73, 81]) : [232, 221, 188], n)
    }
    case 'lodestone': return shade(base, (ring >= 6.5 || ring >= 3 && ring <= 4.5 || ring < 1 ? -0.32 : 0.23) + n)
    case 'map_sheet':
    case 'cartography_table': {
      if (face === 'bottom' || (material === 'cartography_table' && ring >= 6.5)) return shade(PLANK, n - 0.12)
      const river = 6 + Math.round(2 * Math.sin(y / 3))
      return shade(x === 11 && y >= 8 && y < 12 ? [176, 66, 50] : Math.abs(x - river) < 1.5 ? [94, 157, 175]
        : ((x >> 2) + (y >> 2)) % 3 === 1 ? [142, 162, 97] : [226, 206, 159], n)
    }
    case 'pumpkin_pie': return shade(base, face === 'bottom' ? -0.28 + n : ring >= 6 || (x + y) % 7 === 0 || (x - y + 21) % 7 === 0 ? 0.35 + n : n - 0.1)
    case 'flower_pot': return face === 'bottom' ? shade(base, -0.2 + n)
      : ring >= 6 ? shade(base, 0.18 + n) : shade([91, 61, 42], n)
    case 'kitchen': {
      if (face === 'bottom') return shade(base, -0.25 + n)
      // 白い天板に、左右のコンロと奥のつまみ。
      const radius = Math.hypot(x % 8 - 3.5, y - 6.5)
      if (radius < 3.3) return shade(radius < 2 ? [242, 116, 65] : [53, 64, 75], n)
      return shade(y >= 12 && y <= 13 && (x === 6 || x === 9) ? base : [245, 240, 220], n * 0.5)
    }
    case 'furnace': return shade(base, ring > 6.5 ? -0.22 : n)
    case 'grass': return face === 'top' ? shade(base, pattern('grass', x, y, noise)) : shade(DIRT, pattern('dirt', x, y, noise))
    case 'wood': return ring > 6.5 ? shade(base, -0.3 + n) : shade(PLANK, Math.floor(ring) % 2 ? -0.2 : 0.05 + n)
    case 'pumpkin':
    case 'jack': return ring < 1.5 ? shade(STEM, -0.2 + n) : shade(PUMPKIN, Math.floor(ring) % 3 === 0 ? -0.22 : n)
    case 'cactus': return ring > 6.5 ? shade(base, -0.3) : x % 4 === 1 && y % 4 === 1 ? shade(base, -0.4) : shade(base, 0.15 + n)
    case 'workbench': return x % 5 === 0 || y % 5 === 0 ? shade(base, -0.38) : shade(base, (x + y) % 9 === 0 ? 0.2 : n)
    case 'bomb': return ring < 1.5 ? shade(base, -0.75) : shade(base, ring > 6.5 ? -0.2 : 0.15 + n)
    case 'melon': return ring < 1.5 ? shade(STEM, -0.35) : shade(base, (x + y) % 4 === 0 ? -0.25 : n)
    case 'sandstone': return shade(base, n * 0.4 + (ring > 6.5 ? -0.12 : 0))
    case 'bookshelf': return shade(PLANK, y % 4 === 3 ? -0.3 : n)
    // たばねた わらの きりくち
    case 'hay': return shade(base, ring > 6.5 ? -0.25 : (x * 3 + y * 5) % 7 === 0 ? -0.3 : 0.1 + n)
    // うえは じゅうじの リボンと まんなかの ちょうちょ むすび、したは はこの いろ
    case 'gift': {
      if (face === 'bottom') return shade(base, -0.15 + n)
      if (ring < 2) return shade(RIBBON, ring < 1 ? -0.2 : 0.15)
      return x === 7 || x === 8 || y === 7 || y === 8 ? shade(RIBBON, n) : shade(base, n)
    }
    // うえに チョコの つぶ、したは こんがり
    case 'cookie': {
      if (face === 'bottom') return shade(base, -0.25 + n)
      if (ring > 6.5) return shade(base, -0.2 + n)
      return noise > 0.86 ? shade(CHOCOLATE, n) : shade(base, 0.08 + n)
    }
    default: return shade(base, pattern(material, x, y, noise))
  }
}
const BOOKS = ['#c8473c', '#3f6fc4', '#3f9a55', '#e0b23a', '#8a4fb5'].map(hex)

function hasPatina(x: number, y: number, stage: number) {
  const patch = (Math.floor(x / 3) * 5 + Math.floor((y + x % 3) / 3) * 3) % 11
  return patch < [0, 3, 7, 11][stage]
}

/** よこの めんの もよう。 */
/** がくぶちの え（y は したから うえ）。 */
function paintingPixel(material: Material, x: number, y: number, noise: number): Rgb {
  const n = (noise - 0.5) * 0.12
  if (x === 0 || y === 0 || x === 15 || y === 15) return shade([111, 72, 41], n - 0.1)
  if (x === 1 || y === 1 || x === 14 || y === 14) return shade([178, 128, 74], n)
  switch (material) {
    case 'painting_sea': {
      if (y < 7) return shade([46, 116, 186], (x + y) % 4 === 0 ? 0.3 : n)
      if (y < 9 && x >= 6 && x <= 10) return shade([140, 86, 46], n)
      if (x === 8 && y < 13) return shade([241, 236, 222], n)
      return shade([150, 205, 238], n)
    }
    case 'painting_flower': {
      if (x >= 7 && x <= 8 && y < 9) return shade([67, 140, 64], n)
      const petals = Math.hypot(x - 7.5, y - 10.5)
      if (petals < 1.5) return shade([244, 206, 64], n)
      if (petals < 3.6) return shade([234, 104, 152], n)
      return shade([246, 233, 205], n)
    }
    case 'painting_night': {
      if (Math.hypot(x - 10.5, y - 10.5) < 2.2 && Math.hypot(x - 11.5, y - 11.5) >= 2) return shade([250, 236, 160], n)
      if ((x * 7 + y * 3) % 11 === 0) return [255, 255, 236]
      return shade(y < 4 ? [38, 54, 92] : [24, 32, 66], n)
    }
    default: {
      if (Math.hypot(x - 11, y - 11) < 2) return shade([250, 214, 72], n)
      if (y < 5 + Math.round(2 * Math.sin(x / 2.5))) return shade([96, 168, 82], n)
      return shade([160, 214, 240], n)
    }
  }
}

function side(material: Material, x: number, y: number, noise: number, base: Rgb): Rgb {
  switch (material) {
    case 'kitchen': {
      if (y >= 14 || (y === 11 && x >= 4 && x <= 11)) return [245, 240, 220]
      if (x >= 3 && x <= 12 && y >= 3 && y <= 9) return shade([44, 60, 77], x + y === 13 ? 0.3 : 0)
      return shade(base, y === 0 || x === 0 ? -0.28 : (noise - 0.5) * 0.1)
    }
    case 'painting':
    case 'painting_sea':
    case 'painting_flower':
    case 'painting_night': return paintingPixel(material, x, y, noise)
    // でんしゃ：まどが ならび、その したに みどりの おび。いちばん したは しゃりん
    case 'train': {
      const n = (noise - 0.5) * 0.08
      if (y <= 2) return shade(COAL, x % 5 === 2 && y === 1 ? 0.35 : n)
      if (y >= 4 && y <= 5) return shade(TRAIN_STRIPE, n)
      if (y >= 8 && y <= 12 && x % 5 >= 1) return shade(TRAIN_WINDOW, y === 12 || x % 5 === 1 ? -0.2 : 0.12 + n)
      return shade(base, y === 15 ? -0.12 : n)
    }
    // ふみきり：あかと しろの しましま
    case 'crossing_gate':
    case 'crossing_gate_down': return shade(((x + y) >> 2) % 2 ? CROSSING_RED : CROSSING_WHITE, (noise - 0.5) * 0.08)
    case 'copper_bulb':
    case 'copper_bulb_lit':
    case 'copper_bulb_powered':
    case 'copper_bulb_lit_powered': {
      const lit = material === 'copper_bulb_lit' || material === 'copper_bulb_lit_powered'
      const powered = material === 'copper_bulb_powered' || material === 'copper_bulb_lit_powered'
      if ((x === 7 || x === 8) && (y === 2 || y === 3)) return shade(powered ? BULB_SIGNAL : COAL, noise * 0.12)
      if (Math.abs(x - 7.5) + Math.abs(y - 8.5) < 6) return shade(lit ? BULB_LIGHT : COAL, noise * 0.18)
      return shade(COPPER, x % 14 < 2 || y % 14 < 2 ? -0.28 : (noise - 0.5) * 0.15)
    }
    case 'exposed_copper':
    case 'weathered_copper':
    case 'oxidized_copper': {
      const stage = material === 'exposed_copper' ? 1 : material === 'weathered_copper' ? 2 : 3
      return shade(hasPatina(x, y, stage) ? PATINA : COPPER, pattern(material, x, y, noise))
    }
    case 'iron_ore':
    case 'copper_ore':
    case 'gold_ore':
    case 'diamond_ore': {
      // 岩の中に数粒ずつ固まった鉱物。石肌と同じ粒模様を残す。
      const grainX = (x + 3 * Math.floor(y / 5)) % 8
      const grainY = (y + 2 * Math.floor(x / 8)) % 6
      if (grainX + grainY < 4) return shade(base, grainY === 0 ? 0.25 : -0.12 + noise * 0.15)
      return shade(ORE_STONE, pattern('stone', x, y, noise))
    }
    case 'switch':
    case 'switch_on': {
      const r = Math.hypot(x - 7.5, y - 7.5)
      if (r > 6) return shade(PLANK, -0.45 + noise * 0.1)
      if (r > 5) return shade(base, -0.6)
      const mark = material === 'switch' ? Math.abs(r - 2.6) < 0.65 : Math.abs(x - 7.5) < 1 && Math.abs(y - 7.5) < 3
      return mark ? shade(base, 0.85) : shade(base, y > 10 ? 0.2 : 0)
    }
    case 'wire':
    case 'wire_on': {
      const line = Math.min(Math.abs(x - 7.5), Math.abs(y - 7.5))
      return line > 2 ? shade(PLANK, -0.62 + noise * 0.1) : shade(base, line < 1 ? 0.28 : -0.15)
    }
    case 'bulb_red':
    case 'bulb_red_on':
    case 'bulb_green':
    case 'bulb_green_on':
    case 'bulb_blue':
    case 'bulb_blue_on':
    case 'bulb':
    case 'bulb_on': {
      const edge = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5))
      return edge > 5 ? shade(PLANK, -0.5) : shade(base, edge < 3 ? 0.5 : noise * 0.15)
    }
    // うえの ふちだけ くさが たれる
    case 'grass': return y >= 12 + (x * 5 + 3) % 3 ? shade(base, pattern('grass', x, y, noise)) : shade(DIRT, pattern('dirt', x, y, noise))
    // いたの うえに のこぎりと かなづち
    case 'workbench': {
      const tool = (x >= 3 && x <= 4 && y >= 3 && y <= 11) || (x >= 2 && x <= 5 && y >= 10 && y <= 12) || (x >= 9 && x <= 13 && y >= 5 && y <= 9 && x - 9 <= y - 5)
      return tool ? shade(base, -0.55) : shade(PLANK, y % 4 === 3 ? -0.3 : (noise - 0.5) * 0.16)
    }
    // ゆきだるま：うえの たまに め・はな、したの たまに ボタン。あいだは くびれの かげ
    case 'snowman': {
      const n = (noise - 0.5) * 0.06
      if (y === 7 || y === 8) return shade(base, -0.14 + n)
      if (y >= 11 && y <= 12 && (x === 5 || x === 10)) return shade(COAL, n)
      if (y === 10 && x >= 7 && x <= 9) return shade(CARROT, n)
      if (y <= 5 && y % 3 === 1 && (x === 7 || x === 8)) return shade(COAL, n)
      return shade(base, n)
    }
    // きの はこの まんなかに ダイヤが はまっている
    case 'musicbox': {
      const n = (noise - 0.5) * 0.16
      if (x === 0 || y === 0 || x === TEXTURE_SIZE - 1 || y === TEXTURE_SIZE - 1) return shade(base, -0.4)
      const gem = Math.abs(x - 7.5) + Math.abs(y - 7.5)
      if (gem < 3.5) return shade(DIAMOND, gem < 1.5 ? 0.4 : n)
      return shade(base, y % 4 === 3 ? -0.2 : n)
    }
    // たての リボン
    case 'gift': return shade(x === 7 || x === 8 ? RIBBON : base, (noise - 0.5) * 0.12)
    // うえに ほのお、その したに しん、のこりは ろう
    case 'candle': {
      const n = (noise - 0.5) * 0.12
      if (y >= 12) return shade(FLAME, (x === 7 || x === 8) && y <= 13 ? 0.6 : n)
      if (y === 11) return shade(COAL, n)
      return shade(base, y === 10 && x % 5 === 2 ? -0.15 : n)
    }
    // にじは だんごとに いろを かえる
    case 'rainbow': return shade(RAINBOW[Math.floor((TEXTURE_SIZE - 1 - y) * RAINBOW.length / TEXTURE_SIZE)], (noise - 0.5) * 0.1)
    // たなに いろとりどりの ほんが 2だん
    case 'bookshelf': {
      if (y === 0 || y === 7 || y === 8 || y === TEXTURE_SIZE - 1 || x === 0 || x === TEXTURE_SIZE - 1) return shade(PLANK, -0.2)
      const book = BOOKS[(Math.floor(x / 2) + (y > 7 ? 3 : 0)) % BOOKS.length]
      return x % 2 === 1 && noise > 0.7 ? shade(book, -0.45) : shade(book, (y === 2 || y === 11) ? 0.3 : (noise - 0.5) * 0.16)
    }
    default: return shade(base, pattern(material, x, y, noise))
  }
}

/**
 * ざいりょうの いろに もようを つけた RGBA のドット（テクスチャ用）。face で うえ・よこ・したの めんを えらぶ。
 * すきまの ある ブロックと くさばなは、すきまを すきとおらせる。むきだけ ちがう かいだんは おなじ もよう。
 */
export function blockPixels(material: Material, face: Face = 'side'): Uint8Array {
  const def = MATERIAL_DEFS.find(m => m.id === material)
  const bare = unwaxedCopper(material)
  const family = pickAs(material)
  const decorated = family === 'cut_copper' || family === 'chiseled_copper' || family === 'copper_grate'
  const stage = decorated ? copperStage(material) ?? 0 : 0
  const look = decorated ? family : bare ?? (def?.pickAs === 'wood' ? 'wood' : def?.ladder !== undefined ? 'ladder' : def?.stairs !== undefined ? 'stairs' : material)
  const motif = def?.wool ? 'wool_white' : material.startsWith('carpet_') ? 'carpet' : def?.pot ? 'flower_pot' : def?.glass === 'pane' ? 'glass_pane' : def?.glass === 'block' ? 'glass' : look
  const index = MATERIAL_DEFS.findIndex(m => m.id === look)
  const base = hex(MATERIAL_DEFS[index].color)
  const random = seeded(index * 977 + 13 + FACE_SEEDS[face])
  const data = new Uint8Array(TEXTURE_SIZE * TEXTURE_SIZE * 4)
  for (let y = 0; y < TEXTURE_SIZE; y++) for (let x = 0; x < TEXTURE_SIZE; x++) {
    const noise = random()
    const copperTint = stage && hasPatina(x, y, stage) ? PATINA : base
    if (def?.banner) {
      const thread = bannerThread(def.banner.motif, x, y)
      if (thread === 'air') continue
      const light = base[0] * 0.3 + base[1] * 0.59 + base[2] * 0.11
      const yarn: Rgb = light > 160 ? [61, 63, 82] : [254, 233, 174]
      const rgb = shade(thread === 'wood' ? PLANK : thread === 'motif' ? yarn : base, (noise - 0.5) * 0.12 + (x % 4 === 0 ? -0.09 : 0))
      data.set([...rgb, 255], (y * TEXTURE_SIZE + x) * 4)
      continue
    }
    if (def?.stock) {
      const { carrier, count } = def.stock
      const border = x < 2 || y < 2 || x > 13 || y > 13
      const badge = x > 4 && x < 11 && y > 4 && y < 11
      const marker = y === 3 && x >= 4 && x < 4 + count
      const tint = carrier === 'cart' ? (y < 3 || y > 12 ? [75, 82, 84] as const : PLANK)
        : marker || badge ? base : border ? TRUNK : PLANK
      const pixel = shade(tint, (noise - 0.5) * 0.15 - (!badge && (y % 4 === 1 || x === y) ? 0.25 : 0))
      data.set([...pixel, 255], (y * TEXTURE_SIZE + x) * 4)
      continue
    }
    if (def?.compost !== undefined) {
      const aged = def.compost === 3
      const soil = aged && (x + y) % 5 === 0 ? [220, 216, 181] as const : [101, 80, 46] as const
      const wood = y % 3 === 0 ? [102, 69, 44] as const : PLANK
      const pixel = shade(y >= 12 ? soil : wood, (noise - 0.5) * 0.27)
      data.set([...pixel, 255], (y * TEXTURE_SIZE + x) * 4)
      continue
    }
    const plant = material === 'beetroot_soup' && face !== 'top'
      ? shade(PLANK, y === 13 || y === 3 ? -0.32 : (noise - 0.5) * 0.14)
      : sprite(look, x, y, noise, copperTint)
    const color = plant !== undefined ? plant
      : hole(look, x, y) ? null
        : face === 'side' ? side(motif, x, y, noise, copperTint) : cap(motif, face, x, y, noise, copperTint)
    const i = (y * TEXTURE_SIZE + x) * 4
    if (!color) continue
    // ろうに光が当たる部分だけ明るくし、下の銅の色とまだら模様を保つ。
    const pixel = bare && x + y === 12 && x >= 8 && x <= 11 ? shade(color, 0.4) : color
    data[i] = pixel[0]
    data[i + 1] = pixel[1]
    data[i + 2] = pixel[2]
    data[i + 3] = 255
  }
  return data
}
