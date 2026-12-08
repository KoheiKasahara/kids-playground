import type { BuildingId, TilePart } from './parts'
import type { Ground, Tile, Town } from './town'

// 「ちず」に かく いろ。1マスを 1つの いろで あらわす。

const GROUND_COLORS: Record<Ground, string> = { grass: '#93cf67', water: '#5bbde8', sand: '#f0d9a0', snow: '#f4f8fc' }
const NATURE_COLORS: Partial<Record<BuildingId, string>> = {
  watermill: '#bc895d', 'flower-clock': '#d990aa', 'town-map-board': '#80aa84', 'bike-rack': '#538b84', 'shopping-arch': '#c75e56', 'flower-bucket': '#db83a0', taiko: '#bb6651', 'music-stand': '#a99c7d', 'street-piano': '#698f91', 'music-shop': '#9179a8', 'photo-shop': '#8493a9', barbershop: '#b87167', 'stationery-shop': '#749fab', bookshop: '#ab7760', newsstand: '#558773', 'phone-booth': '#c05147', 'taxi-stand': '#e5ac40', 'bus-timetable': '#47798c', 'bus-stop': '#5496ae', 'picnic-table': '#c7915b', observatory: '#737aaa', 'lookout-deck': '#cb9c66', turtle: '#748846', dragonfly: '#cf5946', frog: '#82ba58', cattails: '#879653', duck: '#fff0a0', 'water-lily': '#dd9db9', 'lifebuoy-stand': '#e57c4f', 'harbor-bell': '#c7994f', 'floating-dock': '#bd9667', buoy: '#e65d50', sailboat: '#fff7db', 'clock-tower': '#bd805c',
  'bread-cart': '#d59b5c', 'flower-cart': '#d68cab', 'vegetable-stall': '#80a34f', 'apple-juice-stand': '#c96a54', 'lemonade-stand': '#e6bf51', 'yoyo-fishing': '#499ab9', 'ekiben-stall': '#508579', 'candy-apple-stall': '#cc525a', 'shaved-ice': '#eb91a4', 'beach-hut': '#5aa6a4', 'fruit-stand': '#ee9855', chalet: '#51999a', seesaw: '#f4a553', streetlamp: '#e8c774', 'drinking-fountain': '#62a9aa', signpost: '#d29a56', 'vending-machine': '#548abb', postbox: '#d74a3e', 'ema-rack': '#ac784b', 'festival-lantern': '#db6654', 'camp-lantern': '#efbf70', telescope: '#848dbd', 'beach-pail': '#e58a68', 'path-light': '#c5a862', 'star-chart': '#556589', 'trail-marker': '#487f68', 'hiking-pack': '#b8654d', bedroll: '#89996d', 'water-jug': '#75aaa2', 'camp-chair': '#d28352', 'camp-cooler': '#67a6b9', 'orchard-sign': '#bc7953', 'orchard-ladder': '#be915c', 'apple-wagon': '#ad7353', beehive: '#d9a64d', birdhouse: '#ba7355', birdbath: '#83bec7', 'garden-hedge': '#55834d', 'brick-gateposts': '#b67560', 'flower-planter': '#cc836d', 'platform-shelter': '#638eae', 'departure-board': '#435661', 'route-board': '#6a9099', 'stamp-board': '#c69349', 'station-stamp': '#a75c52', 'lost-property-box': '#598d91', 'coin-locker': '#82abc0', 'ticket-gate': '#439d94', 'ticket-machine': '#65a28d', 'station-clock': '#517d79', 'carrot-crate': '#e98d49', 'milk-can': '#8cabb7', 'beach-kite': '#f09c49', windsock: '#e77c48', 'sand-flag': '#df9767', 'changing-hut': '#9e88c4', 'beach-towel': '#ee9478', 'beach-chair': '#62a9bb', surfboard: '#eb9178', 'beach-ball': '#f5b353', 'swim-ring': '#ea806a', sandcastle: '#e4bd7a', hammock: '#54aea2', 'sunflower-bed': '#eab83d', 'tulip-bed': '#ec857c', 'flower-arch': '#d98aac', 'parasol-table': '#e69b63', 'apple-basket': '#c87657', scarecrow: '#c48756', wheelbarrow: '#539b84', 'watering-can': '#5cadd1', 'hay-bale': '#d9ae54', 'tool-shed': '#648a76', 'hand-pump': '#4887a1', 'lifeguard-chair': '#e67d69', 'beach-shower': '#69adc2', silo: '#b97965', 'water-tub': '#76aeb8', seashell: '#e6a6a0', 'beach-crab': '#d96d55', seagull: '#c5d3d9', starfish: '#ef926a', woodpile: '#a57650', 'flower-bench': '#bd846b', bench: '#ae7646', tree: '#3f9d48', willow: '#83b65f', 'apple-tree': '#639840', pine: '#2f7d4a', palm: '#4fae5b', cactus: '#5fa55a', sakura: '#f6a8c4', flowers: '#ff9fc0',
  farm: '#b07a4a', park: '#7cc35a', fountain: '#8fd3f4', snowman: '#dfe9f2', pyramid: '#d9a441', tent: '#ff922b',
  forest: '#357f3c', mountain: '#7c9a5e', ranch: '#b2e08a', beach: '#f6dfa0', pool: '#4dc3f0',
}

function partColor(part: TilePart, bridge: boolean): string {
  if (part === 'road') return bridge ? '#8d6e52' : '#6b7280'
  if (part === 'rail') return '#8b5a2b'
  if (part === 'crossing') return '#3d3d3d'
  return NATURE_COLORS[part] ?? '#e8590c'
}

export function mapColor(tile: Tile): string {
  return tile.part ? partColor(tile.part, tile.ground === 'water') : GROUND_COLORS[tile.ground]
}

export function drawTownMap(context: CanvasRenderingContext2D, town: Town, cols: number, scale: number): void {
  town.forEach((tile, index) => {
    context.fillStyle = mapColor(tile)
    context.fillRect((index % cols) * scale, Math.floor(index / cols) * scale, scale, scale)
  })
}
