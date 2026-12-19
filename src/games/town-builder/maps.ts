import { isLarge, scalesOf, spanOf, type BuildingId, type Scale } from './parts'
import { centerTown, COLS, createEmptyTown, GRASS, ROWS, type Ground, type Tile, type Town } from './town'
import { createWorld, STARTER_SEED, WORLDS, type WorldId } from './worlds'

// えらべる ちず（マスタデータ）。どの ちずも まっさらも ふくめ、さいしょから せんろの わと えきが あり でんしゃが はしる。
// - てがきの ちず: もじの ちずを ひろい ちずの まんなかに おき、まわりは ふちの かわ・うみ・みちを のばして しぜんを ちらす。
//   おおきさは ちずごとに ちがって よい（ひろい ちずより ちいさければ よい）。
// - せかい: worlds.ts が たね（seed）から ひろい ちず ぜんぶを つくる。「さいしょから」の たびに かたちが かわる。

type StampId = 'starter' | 'seaside' | 'island' | 'lake' | 'city' | 'station-plaza' | 'shopping-street' | 'music-plaza' | 'summer-festival' | 'amusement' | 'garden' | 'duck-pond' | 'orchard' | 'marina' | 'stargazing' | 'market' | 'millstream' | 'flower-market' | 'harvest' | 'beach' | 'empty'
export type MapId = StampId | `world-${WorldId}`

type MapBase = { readonly id: MapId; readonly name: string; readonly emoji: string }

/** おおきな たてもの。[たてもの, おおきさ, じめん]。おおきさは ちいさい（1）、じめんは くさはらが きまり。 */
export type BigPart = readonly [part: BuildingId, scale?: Scale, ground?: Exclude<Ground, 'water'>]

export type StampMap = MapBase & {
  readonly kind: 'stamp'
  /** 1もじ 1マスの ちず。どの ぎょうも おなじ ながさ。 */
  readonly rows: readonly string[]
  /**
   * LEGEND に ない もじ（すうじ など）で かいた しかくに おく おおきな たてもの。
   * おなじ もじの しかく 1つ（たてものの マスかず × おおきさ）が たてもの 1つ に なる。
   */
  readonly big?: Readonly<Record<string, BigPart>>
  /** まわりに きや はなを ちらさない（まっさら）。 */
  readonly plain?: boolean
}

export type WorldMap = MapBase & { readonly kind: 'world'; readonly world: WorldId }
export type MapDefinition = StampMap | WorldMap

const LEGEND: Record<string, Tile> = {
  '.': GRASS,
  '~': { ground: 'water', part: null },
  z: { ground: 'sand', part: null },
  '=': { ground: 'grass', part: 'road' },
  ':': { ground: 'sand', part: 'road' },
  '#': { ground: 'grass', part: 'rail' },
  '+': { ground: 'grass', part: 'crossing' },
  b: { ground: 'water', part: 'road' },
  B: { ground: 'water', part: 'rail' },
  h: { ground: 'grass', part: 'house' },
  H: { ground: 'grass', part: 'house-blue' },
  a: { ground: 'grass', part: 'apartment' },
  T: { ground: 'grass', part: 'tower' },
  s: { ground: 'grass', part: 'shop' },
  c: { ground: 'grass', part: 'cake' },
  i: { ground: 'grass', part: 'icecream' },
  n: { ground: 'grass', part: 'bakery' },
  o: { ground: 'grass', part: 'office' },
  d: { ground: 'grass', part: 'depart' },
  S: { ground: 'grass', part: 'school' },
  P: { ground: 'grass', part: 'hospital' },
  f: { ground: 'grass', part: 'fire' },
  p: { ground: 'grass', part: 'police' },
  e: { ground: 'grass', part: 'station' },
  y: { ground: 'grass', part: 'heliport' },
  j: { ground: 'grass', part: 'shrine' },
  l: { ground: 'sand', part: 'lighthouse' },
  A: { ground: 'grass', part: 'seesaw' },
  D: { ground: 'grass', part: 'chalet' },
  救: { ground: 'sand', part: 'lifebuoy-stand' },
  鐘: { ground: 'sand', part: 'harbor-bell' },
  桟: { ground: 'water', part: 'floating-dock' },
  U: { ground: 'water', part: 'buoy' },
  I: { ground: 'grass', part: 'observatory' },
  O: { ground: 'grass', part: 'flower-clock' },
  憩: { ground: 'grass', part: 'flower-bench' },
  覧: { ground: 'grass', part: 'town-map-board' },
  駐: { ground: 'grass', part: 'bike-rack' },
  街: { ground: 'grass', part: 'shopping-arch' },
  蕾: { ground: 'grass', part: 'flower-bucket' },
  舗: { ground: 'grass', part: 'flower-shop' },
  鼓: { ground: 'grass', part: 'taiko' },
  譜: { ground: 'grass', part: 'music-stand' },
  琴: { ground: 'grass', part: 'street-piano' },
  奏: { ground: 'grass', part: 'music-shop' },
  写: { ground: 'grass', part: 'photo-shop' },
  髪: { ground: 'grass', part: 'barbershop' },
  筆: { ground: 'grass', part: 'stationery-shop' },
  本: { ground: 'grass', part: 'bookshop' },
  紙: { ground: 'grass', part: 'newsstand' },
  話: { ground: 'grass', part: 'phone-booth' },
  乗: { ground: 'grass', part: 'taxi-stand' },
  時: { ground: 'grass', part: 'bus-timetable' },
  M: { ground: 'grass', part: 'bus-stop' },
  N: { ground: 'grass', part: 'picnic-table' },
  E: { ground: 'sand', part: 'lookout-deck' },
  X: { ground: 'grass', part: 'willow' },
  飲: { ground: 'grass', part: 'drinking-fountain' },
  標: { ground: 'grass', part: 'signpost' },
  販: { ground: 'grass', part: 'vending-machine' },
  郵: { ground: 'grass', part: 'postbox' },
  葵: { ground: 'grass', part: 'sunflower-bed' },
  苑: { ground: 'grass', part: 'tulip-bed' },
  傘: { ground: 'grass', part: 'parasol-table' },
  門: { ground: 'grass', part: 'flower-arch' },
  花: { ground: 'grass', part: 'flower-cart' },
  菜: { ground: 'grass', part: 'vegetable-stall' },
  絵: { ground: 'grass', part: 'ema-rack' },
  提: { ground: 'grass', part: 'festival-lantern' },
  灯: { ground: 'grass', part: 'camp-lantern' },
  星: { ground: 'grass', part: 'telescope' },
  玩: { ground: 'sand', part: 'beach-pail' },
  椅: { ground: 'sand', part: 'beach-chair' },
  波: { ground: 'sand', part: 'surfboard' },
  球: { ground: 'water', part: 'beach-ball' },
  浮: { ground: 'water', part: 'swim-ring' },
  貝: { ground: 'sand', part: 'seashell' },
  海: { ground: 'sand', part: 'starfish' },
  蟹: { ground: 'sand', part: 'beach-crab' },
  鴎: { ground: 'sand', part: 'seagull' },
  釣: { ground: 'grass', part: 'yoyo-fishing' },
  弁: { ground: 'grass', part: 'ekiben-stall' },
  飴: { ground: 'grass', part: 'candy-apple-stall' },
  氷: { ground: 'grass', part: 'shaved-ice' },
  凧: { ground: 'sand', part: 'beach-kite' },
  風: { ground: 'sand', part: 'windsock' },
  旗: { ground: 'sand', part: 'sand-flag' },
  箱: { ground: 'grass', part: 'carrot-crate' },
  林: { ground: 'grass', part: 'orchard-sign' },
  汁: { ground: 'grass', part: 'apple-juice-stand' },
  梯: { ground: 'grass', part: 'orchard-ladder' },
  荷: { ground: 'grass', part: 'apple-wagon' },
  路: { ground: 'grass', part: 'path-light' },
  座: { ground: 'grass', part: 'star-chart' },
  峠: { ground: 'grass', part: 'trail-marker' },
  背: { ground: 'grass', part: 'hiking-pack' },
  寝: { ground: 'grass', part: 'bedroll' },
  給: { ground: 'grass', part: 'water-jug' },
  折: { ground: 'grass', part: 'camp-chair' },
  冷: { ground: 'grass', part: 'camp-cooler' },
  蜜: { ground: 'grass', part: 'beehive' },
  巣: { ground: 'grass', part: 'birdhouse' },
  鳥: { ground: 'grass', part: 'birdbath' },
  垣: { ground: 'grass', part: 'garden-hedge' },
  柱: { ground: 'grass', part: 'brick-gateposts' },
  鉢: { ground: 'grass', part: 'flower-planter' },
  待: { ground: 'grass', part: 'platform-shelter' },
  発: { ground: 'grass', part: 'departure-board' },
  図: { ground: 'grass', part: 'route-board' },
  印: { ground: 'grass', part: 'station-stamp' },
  忘: { ground: 'grass', part: 'lost-property-box' },
  鍵: { ground: 'grass', part: 'coin-locker' },
  改: { ground: 'grass', part: 'ticket-gate' },
  券: { ground: 'grass', part: 'ticket-machine' },
  針: { ground: 'grass', part: 'station-clock' },
  乳: { ground: 'grass', part: 'milk-can' },
  着: { ground: 'grass', part: 'changing-hut' },
  浜: { ground: 'grass', part: 'beach-hut' },
  見: { ground: 'sand', part: 'lifeguard-chair' },
  布: { ground: 'sand', part: 'beach-towel' },
  浴: { ground: 'sand', part: 'beach-shower' },
  砂: { ground: 'sand', part: 'sandcastle' },
  休: { ground: 'grass', part: 'hammock' },
  薪: { ground: 'grass', part: 'woodpile' },
  檸: { ground: 'grass', part: 'lemonade-stand' },
  籠: { ground: 'grass', part: 'apple-basket' },
  案: { ground: 'grass', part: 'scarecrow' },
  輪: { ground: 'grass', part: 'wheelbarrow' },
  灌: { ground: 'grass', part: 'watering-can' },
  束: { ground: 'grass', part: 'hay-bale' },
  納: { ground: 'grass', part: 'tool-shed' },
  汲: { ground: 'grass', part: 'hand-pump' },
  穀: { ground: 'grass', part: 'silo' },
  桶: { ground: 'grass', part: 'water-tub' },
  麦: { ground: 'grass', part: 'bread-cart' },
  水: { ground: 'grass', part: 'watermill' },
  亀: { ground: 'water', part: 'turtle' },
  蜻: { ground: 'water', part: 'dragonfly' },
  蛙: { ground: 'water', part: 'frog' },
  蒲: { ground: 'water', part: 'cattails' },
  鴨: { ground: 'water', part: 'duck' },
  Q: { ground: 'water', part: 'water-lily' },
  V: { ground: 'water', part: 'sailboat' },
  J: { ground: 'grass', part: 'clock-tower' },
  F: { ground: 'grass', part: 'fruit-stand' },
  G: { ground: 'grass', part: 'apple-tree' },
  K: { ground: 'grass', part: 'bench' },
  L: { ground: 'grass', part: 'streetlamp' },
  t: { ground: 'grass', part: 'tree' },
  k: { ground: 'grass', part: 'sakura' },
  w: { ground: 'grass', part: 'flowers' },
  m: { ground: 'grass', part: 'farm' },
  r: { ground: 'grass', part: 'park' },
  u: { ground: 'grass', part: 'fountain' },
  Y: { ground: 'sand', part: 'beach' },
  q: { ground: 'grass', part: 'tent' },
  x: { ground: 'grass', part: 'ferris' },
  g: { ground: 'grass', part: 'merry' },
  Z: { ground: 'grass', part: 'circus' },
  C: { ground: 'grass', part: 'castle' },
  v: { ground: 'grass', part: 'tv-tower' },
  W: { ground: 'grass', part: 'windmill' },
  R: { ground: 'grass', part: 'rocket' },
}

const STAMPS: readonly StampMap[] = [
  {
    // かわが ながれ、はしと ふみきりの ある まち。せんろが まちを ぐるっと かこむ。
    // おおきな がっこう・かんらんしゃ・き と、ながい スーパー。
    kind: 'stamp',
    id: 'starter',
    name: 'はじめの まち',
    emoji: '🏡',
    rows: [
      't..k...=.....~~..t.t',
      '..t....=..k..~~.....',
      '..#####+#####BB###..',
      '..#.k.h=H.t..~~..#..',
      '..#...H=s....~~44#..',
      '..#r..h=c..t.~~44#..',
      '..#==========~~..#..',
      '..#hH.k=n11u.~~.j#..',
      '..#tk.H=i11r.~~.t#..',
      '..#...P=p....~~.e#..',
      '==+==========bb==+==',
      '..#22.h=f.hH.~~55#..',
      '..#.t.k=c.t..~~55#..',
      '..#...H=h..k.~~.k#..',
      '..#==========~~..#..',
      '..#33.h=s.mmW~~.t#..',
      '..#33.k=H.mm.~~k.#..',
      '..#####+#####BB###..',
      '.t.....=..t..~~.k..t',
      't..k...=.....~~....t',
    ],
    big: { 1: ['school', 2], 2: ['supermarket'], 3: ['tree', 2], 4: ['sakura', 2], 5: ['ferris', 2] },
  },
  {
    // みなみに うみと すなはま。おおきな とうだい・かんらんしゃ・プールと、うみへ のびる さんばし。
    kind: 'stamp',
    id: 'seaside',
    name: 'うみべの まち',
    emoji: '🏖️',
    rows: [
      't.k..t...=...t..k.tt',
      '.########+#########.',
      '.#.k...t.=..55.k..#.',
      '.#.t....k=..55..t.#.',
      '.#ehH.s.H=i.nHh..k#.',
      '=+================+=',
      '.#h.a.H.o=d.f.H.h.#.',
      '.#.t.k..t=r..t...k#.',
      '.#================#.',
      '.#.hH.r.u=..c.w.k.#.',
      '.########+#########.',
      '====================',
      'z44zz33椅Y:Y2222椅11zz',
      'z44zY33玩砂:砂2222Y11波z',
      '~~~~~~~~~b~~~~~~~~~~',
      '~~~~~~~~~b~~~~~~~~~~',
      '~~~~~V~~bbb~~~V~~~~~',
      '~~~~~~~U~~~U~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~',
    ],
    big: {
      1: ['lighthouse', 2, 'sand'], 2: ['pool', 2, 'sand'], 3: ['ferris', 2, 'sand'], 4: ['palm', 2, 'sand'], 5: ['tree', 2],
    },
  },
  {
    // うみに うかぶ しま。おおきな ロケットと とうだいと じんじゃ。ながい はしで ちずの はしまで つながる。
    kind: 'stamp',
    id: 'island',
    name: 'みなみの しま',
    emoji: '🌴',
    rows: [
      '~~~~~~~~~~~~~~~~~~~~',
      '~~~11zzzzzzzzz~~~~~~',
      '~~z11zzz:zzzzzzz~~~~',
      '~zz.t.k.=.....t.zz~~',
      '~z..####+#######.z~~',
      '~z..#.kh=H.222.#.z~~',
      '~zz.#.tH=s.222.#.z~~',
      '~z..#..h=i.222.#..z~',
      '~z..#e.k=..u...#.zz~',
      '~zz=+==========+=:bb',
      '~z..#..H=h.y...#.zz~',
      '~z..#44.=x...w.#..z~',
      '~zz.#44.=.mm.t.#.zz~',
      '~z..#.k.=Hw.mm.#.z~~',
      '~z..####+#######.z~~',
      '~zz.t...=..k..t.33z~',
      '~~zz.k..:zzzzzzz33~~',
      '~~~zzzzzzzzzzzzz~~~~',
      '~~~~~~zzzzzzz~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~',
    ],
    big: { 1: ['lighthouse', 2, 'sand'], 2: ['rocket', 3], 3: ['palm', 2, 'sand'], 4: ['shrine', 2] },
  },
  {
    // きたに おおきな やまが ならび、まんなかの みずうみを はしが わたる。もりと ぼくじょうと ふうしゃ。
    kind: 'stamp',
    id: 'lake',
    name: 'やまと みずうみ',
    emoji: '⛰️',
    rows: [
      '1111..t...1111...k..1111',
      '1111.1111.1111.1111.1111',
      '1111.1111.1111.1111.1111',
      '1111.1111.1111.1111.1111',
      '.t...1111.k....1111...t.',
      '.q.t..k...q.t...w..q.t..',
      '...##################...',
      '...#.t..k.....t...k.#...',
      '...#...~~~~~~~~~~44.#...',
      '...#.k.~~~~~~~~~~44.#...',
      '...#.t.~~~~~~~~~~.w.#...',
      '...#e..~~~~~~~~~~..k#...',
      '===+===bbbbbbbbbb===+===',
      '...#22.~~~~~b~~~~...#...',
      '...#22.~~~~~b~~~~.q.#...',
      '...#.k..t...=..u...k#...',
      '...#########+########...',
      '..t.hH.c.n.H=h.s..Hh..t.',
      '========================',
      '.k.H.t..33333333..h..r..',
      '.t.mm.t.33333333.mm.t.k.',
      '..t.77...k....t...77..t.',
      '.k..77..t...w....t77....',
      't...k...t...t...k...t..t',
    ],
    big: { 1: ['mountain', 2], 2: ['forest'], 3: ['ranch', 2], 4: ['windmill', 2], 7: ['sakura', 2] },
  },
  {
    // ビルが たちならぶ とし。まんなかに とくだいの タワー、まわりに スタジアム・くうこう・どうぶつえん。
    // ちずの ふちを せんろが まわり、おおきな えきが ある。
    kind: 'stamp',
    id: 'city',
    name: 'ビルの とし',
    emoji: '🏢',
    rows: [
      '##########+###+#########',
      '#1111=5566=99針=oto=2222#',
      '#1111=5566=99券=77a=2222#',
      '#1111=otko=図鍵改=77o=2222#',
      '#1111=hHsc=待鉢H=csn=2222#',
      '#======================#',
      '#3333=88hH=66o=77o=00pf#',
      '#3333=88kh=66o=77T=00wt#',
      '#3333=Hrwh=ato=oko=hrkt#',
      '#3333=hHos=dJs=cin=Hshh#',
      '+======================+',
      '#hHoH=oo77=444=oTo=!!!!#',
      '#tuko=ot77=444=auo=!!!!#',
      '#Hhsc=hHcn=444=sic=hHhH#',
      '+======================+',
      '#@@@@=66oo=odo=66a=odoT#',
      '#@@@@=66ka=oko=66o=arkt#',
      '#hHhn=Hhcs=sic=hHn=hHch#',
      '#======================#',
      '#$$$$=hHhH=cin=odo=hHhH#',
      '#$$$$=H&&h=cun=srk=H^^t#',
      '#trkH=h&&H=tww=kwt=h^^w#',
      '#wuwh=HtkH=kuk=tkt=Hktw#',
      '##########+###+#########',
    ],
    big: {
      1: ['stadium', 2], 2: ['airport', 2], 3: ['zoo', 2], 4: ['tv-tower', 3], 5: ['tower', 2], 6: ['office', 2], 7: ['depart', 2],
      8: ['school', 2], 9: ['station', 2], 0: ['hospital', 2], '!': ['big-apartment', 2], '@': ['supermarket', 2],
      $: ['pool', 2], '&': ['park', 2], '^': ['sakura', 2],
    },
  },
  {
    // まんなかに とくだいの おしろ。ジェットコースター・かんらんしゃ・メリーゴーランドが かこむ ゆうえんち。
    // えんの まわりを でんしゃが はしり、みなみの いりぐちに えきが ある。
    kind: 'stamp',
    id: 'amusement',
    name: 'ゆうえんち',
    emoji: '🎡',
    rows: [
      't..k..t.....=...t..k..t.',
      '.###########+##########.',
      '.#.00..k....=99..t.77.#.',
      '.#.00.t..k..=99.w..77.#.',
      '.#.t..k..w..=..k..w..t#.',
      '.#.k..6666.i=n..55.t..#.',
      '.#.t..6666.c=s..55..k.#.',
      '.#...==============...#.',
      '.#.k.=333.w.k.2222=.k.#.',
      '.#t..=333.k.w.2222=..t#.',
      '.#..k=333.w.k.2222=.w.#.',
      '.#.t.=.k.w.1112222=..k#.',
      '=+====w.k.w111w.k.====+=',
      '.#.k.=44.w.111.w44=.t.#.',
      '.#t..=44..kw.wk.44=..k#.',
      '.#..k=g.k.w.u.w.kx=.w.#.',
      '.#.t.=Z.w.kw.wk.wi=..t#.',
      '.#...==============...#.',
      '.#.k..cn.hH.=.Hh..t.k.#.',
      '.#.00..t...h=H..t..00.#.',
      '.#.00.k..w.s=c.w..k00.#.',
      '.#.t...k...e=u..k...t.#.',
      '.###########+##########.',
      't..k..t.....=...t..k..t.',
    ],
    big: {
      0: ['sakura', 2], 1: ['castle', 3], 2: ['coaster', 2], 3: ['ferris', 3], 4: ['merry', 2], 5: ['circus', 2], 6: ['pool', 2],
      7: ['rocket', 2], 9: ['tv-tower', 2],
    },
  },
  {
    kind: 'stamp',
    id: 'garden',
    name: 'ふんすい こうえん',
    emoji: '⛲',
    rows: [
      't..k.垣垣柱=.垣垣.k..t',
      '.#######+######.t',
      '.#..11.L=L.22.#..',
      '.#..11.K=K.22.#..',
      '.#.GwGwF=鳥w巣wG#..',
      '.#===L===L====#..',
      '.#=K.w.I=..wK=#..',
      '.#=....333...=#..',
      '=+=L.w.333.wL=+==',
      '.#=....333...=#..',
      '.#=K飲w.A...wK=#..',
      '.#===========e#..',
      '.#######+######..',
      't...k...=...k...t',
    ],
    big: { 1: ['sakura', 2], 2: ['tree', 2], 3: ['fountain', 3] },
  },
  {
    kind: 'stamp',
    id: 'orchard',
    name: 'りんごのうえん',
    emoji: '🍎',
    rows: [
      '..G....林=.....G.....',
      '.#######+##########.',
      '.#11.G..=..G.G.22.#.',
      '.#11.G..=..G.G.22.#.',
      '.#G.輪G籠F=F籠G荷G梯.G.#.',
      '.#================#.',
      '.#m案m灌KD=汁.33.m.m.#.',
      '.#m.m...=..33.m.m.#.',
      '.#..W..e=.K..w蜜.G.#.',
      '.#######+##########.',
      '........=...........',
    ],
    big: { 1: ['apple-tree', 2], 2: ['apple-tree', 2], 3: ['windmill', 2] },
  },
  {
    kind: 'stamp',
    id: 'marina',
    name: 'ヨットハーバー',
    emoji: '⛵',
    rows: [
      '.........=..........',
      '.########+#########.',
      '.#.11....=...22...#.',
      '.#.11....=...22...#.',
      '=+================+=',
      '.#K...Dh麦=F...J.K.#.',
      '.#.....Oe=M.......#.',
      '.########+#########.',
      'zzzzz救zz鐘=zzzzzz33zz',
      'zzzE:::::::::::z33zz',
      '~~~~b桟~~~b~~~~b~~~~~',
      '~~~~bV~~~bV~~~bV~~~~',
      '~~~~b~~~~b~~~~b~~~~~',
      '~~~~bV~~~bV~~~bV~~~~',
      '~~~bbb~~bbb~~bbb~~~~',
      '~~~~~~~~~~~~~~~~~~~~',
      '~~U~~~~U~~~~U~~~~U~~',
      '~~~~~~~~~~~~~~~~~~~~',
    ],
    big: { 1: ['tree', 2], 2: ['clock-tower', 2], 3: ['lighthouse', 2, 'sand'] },
  },
  {
    kind: 'stamp',
    id: 'stargazing',
    name: 'ほしぞらキャンプじょう',
    emoji: '🏕️',
    rows: [
      't.t....峠=....t..t',
      '.#######+######..',
      '.#11.折q冷=給q薪22#.t',
      '.#11休KN灯=.NK22#..',
      '.#============#..',
      '.#t..33星=座X~~~#..',
      '.#t..33路=KQ~~Q#..',
      '.#..背q寝L=路水~~~#.t',
      '.#..q..e=D....#..',
      '.#######+######..',
      't...t...=....t..t',
    ],
    big: { 1: ['pine', 2], 2: ['tent', 2], 3: ['observatory', 2] },
  },
  {
    kind: 'stamp',
    id: 'market',
    name: 'えきまえ あさいち',
    emoji: '🧺',
    rows: [
      '..t.....=.....t..',
      '.#######+######..',
      '.#11..郵e=M販.22#..',
      '.#11.麦.F=麦.F22#..',
      '=+============+==',
      '.#.麦.F花K=K菜F.麦#..',
      '.#..G..O=.33..#..',
      '.#...N..=.33..#..',
      '.#===L===L====#..',
      '.#.hD...=..D.h#..',
      '.#######+######..',
      't.......=.......t',
    ],
    big: { 1: ['apple-tree', 2], 2: ['clock-tower', 2], 3: ['flower-clock', 2] },
  },
  {
    kind: 'stamp',
    id: 'millstream',
    name: 'すいしゃの かわぞい',
    emoji: '🛞',
    rows: [
      't....~~...=..t.',
      '.####BB###+###.',
      '.#.11~~..e=..#.',
      '.#.11~~...=h.#.',
      '=+===bb======+=',
      '.#22.Q鴨33標=n.#.',
      '.#22.~~33.=..#.',
      '.####BB###+###.',
      't....~~...=..t.',
    ],
    big: { 1: ['watermill', 2], 2: ['farm', 2], 3: ['willow', 2] },
  },
  {
    kind: 'stamp',
    id: 'summer-festival',
    name: 'なつまつりの さんどう',
    emoji: '🏮',
    rows: [
      '....t...=....t...',
      '.#######+######..',
      '.#11...e=j絵.22#..',
      '.#11..提.=.提.22#..',
      '.#..氷.傘.=釣鼓.憩.#..',
      '=+============+==',
      '.#..花.提.=.提飴菜.#..',
      '.#..33..=.N.飲.#..',
      '.#..33..=.標...#..',
      '.#######+######..',
      '...t....=.....t..',
    ],
    big: { 1: ['sakura', 2], 2: ['tree', 2], 3: ['fountain', 2] },
  },
  {
    kind: 'stamp',
    id: 'music-plaza',
    name: 'おんがく ひろば',
    emoji: '🎹',
    rows: [
      '....k...=....k...',
      '.#######+######..',
      '.#11..覧e=奏..22#..',
      '.#11...L=L..22#..',
      '.#..憩鼓琴譜=.33..#..',
      '.#..K.K.=.33..#..',
      '.#..K.K.=.蕾.憩.#..',
      '=+============+==',
      '.#..w.飲.=.M..w#..',
      '.#######+######..',
      '...k....=.....k..',
    ],
    big: { 1: ['sakura', 2], 2: ['tree', 2], 3: ['fountain', 2] },
  },
  {
    kind: 'stamp',
    id: 'shopping-street',
    name: 'こみちの しょうてんがい',
    emoji: '🛍️',
    rows: [
      '....k...=.....t..',
      '.#######+######..',
      '.#11...e=葵..22#..',
      '.#11紙.n街=本c.22#..',
      '=+============+==',
      '.#..=.sK=筆髪i=.#..',
      '.#..=舗蕾.=.33=.#..',
      '.#..=写.憩=.33=.#..',
      '.#..=========.#..',
      '.#.w.奏琴覧=.w...#..',
      '.#######+######..',
      '..t.....=.....k..',
    ],
    big: { 1: ['sakura', 2], 2: ['tree', 2], 3: ['clock-tower', 2] },
  },
  {
    kind: 'stamp',
    id: 'station-plaza',
    name: 'えきまえ ひろば',
    emoji: '🎫',
    rows: [
      '..t.....=.....k..',
      '.#######+######..',
      '.#待.図発改e=弁針待..#..',
      '.#鍵忘券印=====話販.#..',
      '.#.乗L紙=.KN=時M駐#..',
      '=+============+==',
      '.#11..憩覧=.K.22#..',
      '.#11.33.=.飲.22#..',
      '.#.w.33.=花w...#..',
      '.#######+######..',
      '..k.....=.....t..',
    ],
    big: { 1: ['tree', 2], 2: ['sakura', 2], 3: ['fountain', 2] },
  },
  {
    kind: 'stamp',
    id: 'duck-pond',
    name: 'かもの いる いけ',
    emoji: '🦆',
    rows: [
      '..X.....=.....X..',
      '.#######+######..',
      '.#11K..e=..N22#..',
      '.#11~亀X.=.X~22#..',
      '.#.~鴨~..=..~鴨~#..',
      '=+==bbb====bbb+==',
      '.#..~~~.=..~~蜻#..',
      '.#33蒲Q蛙K=K.~Q蒲#..',
      '.#33w..飲=標..w.#..',
      '.#######+######..',
      '..X.....=.....X..',
    ],
    big: { 1: ['willow', 2], 2: ['sakura', 2], 3: ['tree', 2] },
  },
  {
    kind: 'stamp',
    id: 'flower-market',
    name: 'さくらの はないち',
    emoji: '💐',
    rows: [
      '..k.....=.....k..',
      '.#######+######..',
      '.#11..Ke=M..22#..',
      '.#11.花.花=花.花22#..',
      '=+============+==',
      '.#.菜.K.w=w.K.麦#..',
      '.#..w苑33=..苑..#..',
      '.#..w.33=..飲..#..',
      '.#...w.門=檸傘N..#..',
      '.#######+######..',
      'k.......=.......k',
    ],
    big: { 1: ['sakura', 2], 2: ['sakura', 2], 3: ['flower-clock', 2] },
  },
  {
    kind: 'stamp',
    id: 'harvest',
    name: 'やさいの しゅうかくむら',
    emoji: '🥕',
    rows: [
      '....m...=...m....',
      '.#######+######..',
      '.#11案m.e=M..22#..',
      '.#11灌m箱菜=F籠.22#..',
      '=+============+==',
      '.#輪m.m.K=N.麦.m#..',
      '.#mmm束33=束mmm.#..',
      '.#..案穀33=汲灌納輪.#..',
      '.#m.m..乳=桶.m.m#..',
      '.#######+######..',
      '....m...=...m....',
    ],
    big: { 1: ['farm', 2], 2: ['windmill', 2], 3: ['farm', 2] },
  },
  {
    kind: 'stamp',
    id: 'beach',
    name: 'なぎさの かいすいよくじょう',
    emoji: '🌊',
    rows: [
      't.......=.......t',
      '.#######+######..',
      '.#11..Ke=M..22#..',
      '.#11..檸.=i..22#..',
      '=+============+==',
      '.#...N着浜=氷.K..#..',
      '.#######+######..',
      'zzYz椅布椅見:浴椅z椅布Yzz',
      'zz33玩砂貝海:風旗波砂玩貝海z',
      'zz33zz蟹鴎:鴎zz波z蟹zz',
      'zzzzzzzz:凧zzzzzzz',
      '~~~~~球~浮b浮~~~~~~~',
      '~~~V~~~bbb~~~V~~~',
      '~~~~~U~~~~~U~~~~~',
    ],
    big: { 1: ['palm', 2], 2: ['lighthouse', 2], 3: ['sandcastle', 2, 'sand'] },
  },
  {
    // ひろい くさはら。まんなかに ちいさな せんろの わと えき だけ あり、のこりは じぶんで つくる。
    kind: 'stamp',
    id: 'empty',
    name: 'まっさら',
    emoji: '🌱',
    plain: true,
    rows: [
      '..............',
      '..............',
      '..............',
      '..............',
      '..............',
      '..............',
      '..............',
      '..............',
      '..............',
      '.........####.',
      '.......=e#..#.',
      '.........#..#.',
      '.........####.',
      '..............',
    ],
  },
]

function stamp(id: StampId): StampMap {
  return STAMPS.find((map) => map.id === id)!
}

function world(id: WorldId): WorldMap {
  const item = WORLDS.find((entry) => entry.id === id)!
  return { kind: 'world', id: `world-${id}`, world: id, name: item.label, emoji: item.icon }
}

/** えらぶ がめんに ならべる じゅん。てがきの ちずと せかいを にた もの どうしで ならべ、まっさらは さいごに おく。 */
export const MAPS: readonly MapDefinition[] = [
  stamp('starter'), world('river'), stamp('millstream'), stamp('seaside'), stamp('beach'), stamp('marina'), stamp('island'), world('island'), stamp('lake'), stamp('garden'), stamp('duck-pond'), stamp('flower-market'), stamp('orchard'), stamp('harvest'), world('forest'), stamp('stargazing'),
  stamp('city'), stamp('station-plaza'), stamp('shopping-street'), stamp('music-plaza'), stamp('summer-festival'), stamp('market'), world('city'), world('rail'), stamp('amusement'), world('castle'), world('snow'), world('desert'),
  stamp('empty'),
]

const MAP_BY_ID = new Map<string, MapDefinition>(MAPS.map((map) => [map.id, map]))

export function findMap(id: string): MapDefinition | undefined {
  return MAP_BY_ID.get(id)
}

/** てがきの ちずの おおきさと、ひろい ちずの なかで おく ばしょ（ひだりうえ。まんなかに おく）。 */
export function stampFrame(map: StampMap): { cols: number; rows: number; left: number; top: number } {
  const cols = map.rows[0]?.length ?? 0
  const rows = map.rows.length
  return { cols, rows, left: Math.floor((COLS - cols) / 2), top: Math.floor((ROWS - rows) / 2) }
}

/** よみとった てがきの ちず。anchor は その ちずの なかの ばんごう。 */
type ReadStamp = { readonly tiles: readonly Tile[]; readonly problems: readonly string[] }

function readStamp(map: StampMap): ReadStamp {
  const { cols, rows } = stampFrame(map)
  const problems: string[] = []
  if (!cols || !rows || cols > COLS || rows > ROWS) problems.push(`${map.id}: size ${cols}×${rows}`)
  map.rows.forEach((row, index) => { if (row.length !== cols) problems.push(`${map.id}: row ${index} has ${row.length} cells`) })
  const big = map.big ?? {}
  for (const [key, [part, scale = 1]] of Object.entries(big)) {
    if (key.length !== 1 || LEGEND[key]) problems.push(`${map.id}: big key "${key}" must be one letter that is not in the legend`)
    if (!scalesOf(part).includes(scale)) problems.push(`${map.id}: ${part} cannot be ×${scale}`)
    if (!map.rows.some((row) => row.includes(key))) problems.push(`${map.id}: "${key}" is never drawn`)
  }
  const cell = (col: number, row: number) => map.rows[row]?.[col] ?? '.'
  const tiles: Tile[] = []
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const char = cell(col, row)
      const entry = big[char]
      if (entry) tiles.push({ ground: entry[2] ?? 'grass', part: null })
      else if (LEGEND[char]) tiles.push(LEGEND[char])
      else {
        problems.push(`${map.id}: unknown cell "${char}" at ${col}-${row}`)
        tiles.push(GRASS)
      }
    }
  }
  // おなじ もじの しかくを ひだりうえから じゅんに たてものに する。
  const used = new Set<number>()
  for (let index = 0; index < tiles.length; index += 1) {
    const col = index % cols
    const row = Math.floor(index / cols)
    const char = cell(col, row)
    const entry = big[char]
    if (!entry || used.has(index)) continue
    const [part, scale = 1, ground = 'grass'] = entry
    const [width, height] = spanOf(part, scale)
    const cells: number[] = []
    for (let dy = 0; dy < height; dy += 1) for (let dx = 0; dx < width; dx += 1) cells.push((row + dy) * cols + col + dx)
    const fits = col + width <= cols && row + height <= rows
      && cells.every((other) => !used.has(other) && cell(other % cols, Math.floor(other / cols)) === char)
    if (!fits) {
      problems.push(`${map.id}: "${char}" at ${col}-${row} is not a ${width}×${height} block`)
      continue
    }
    for (const other of cells) {
      used.add(other)
      if (!isLarge(part, scale)) tiles[other] = { ground, part }
      else tiles[other] = scale > 1 ? { ground, part, anchor: index, scale } : { ground, part, anchor: index }
    }
  }
  return { tiles, problems }
}

/** ちずの もじが ただしく よめるか（テストで ぜんぶの ちずを しらべる）。 */
export function mapProblems(map: StampMap): string[] {
  return [...readStamp(map).problems]
}

/** まわりに ちらす しぜん。おなじ ちずなら いつも おなじ ばしょ に なる。 */
function scatterOf(id: string): (index: number, ground: Ground) => BuildingId | null {
  let salt = 0
  for (const char of id) salt = (Math.imul(salt, 31) + char.charCodeAt(0)) >>> 0
  return (index, ground) => {
    let h = Math.imul(index ^ salt, 2654435761) >>> 0
    h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0
    const roll = ((h ^ (h >>> 13)) >>> 0) / 4294967296
    if (ground === 'sand') return roll < 0.05 ? 'palm' : null
    if (ground !== 'grass') return null
    if (roll < 0.07) return 'tree'
    if (roll < 0.085) return 'flowers'
    return roll < 0.095 ? 'sakura' : null
  }
}

/** てがきの ちずの まわり。ふちの かわ・うみ・すなはまは そのまま のび、みちは ちずの はしまで つづく。 */
function surroundings(map: StampMap, tiles: readonly Tile[]): Town {
  const { cols, rows, left, top } = stampFrame(map)
  const scatter = scatterOf(map.id)
  return Array.from({ length: COLS * ROWS }, (_, index) => {
    const col = Math.max(0, Math.min(cols - 1, (index % COLS) - left))
    const row = Math.max(0, Math.min(rows - 1, Math.floor(index / COLS) - top))
    const edge = tiles[row * cols + col]
    const ground = edge.ground
    if (edge.part === 'road' || edge.part === 'crossing') return { ground, part: 'road' }
    const part = map.plain ? null : scatter(index, ground)
    if (part) return { ground, part }
    return ground === 'grass' ? GRASS : { ground, part: null }
  })
}

function createStampTown(map: StampMap): Town {
  const { cols, rows } = stampFrame(map)
  const { tiles } = readStamp(map)
  return centerTown(surroundings(map, tiles), tiles, cols, rows)
}

/**
 * その ちずの さいしょの まち。せかいは seed で かたちが かわる（ない ときは みほんと おなじ かたち）。
 */
export function createMapTown(id: MapId, seed: number = STARTER_SEED): Town {
  const map = findMap(id)
  if (!map) return createEmptyTown()
  return map.kind === 'world' ? createWorld(map.world, seed) : createStampTown(map)
}

/** はじめの まち。 */
export function createTown(): Town {
  return createMapTown('starter')
}
