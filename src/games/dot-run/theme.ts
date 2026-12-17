// ステージごとの いろ。1つの けしきに つかう 色を しぼって、ドット絵らしい まとまりを だす。

import type { StageId } from './stages'

export type Theme = {
  /** そらの いろ（うえ → ちへいせん）。ベイヤーで まぜて 段を つくる。 */
  sky: string[]
  /** そらの いちばん うえの 色が おわる 高さと、ちへいせんの 高さ（せかいの y）。 */
  skyTop: number
  horizon: number
  celestial: 'sun' | 'sunset' | 'moon' | 'crescent' | 'earth' | 'none'
  /** じめんの うえの 部分（ハイライト・あかるい・ふつう・かげ）。 */
  top: [string, string, string, string]
  /** つちの 部分（あかるい → くらい）。 */
  dirt: string[]
  outline: string
  /** つちに まざる こいし（あかるい・くらい）。 */
  pebble: [string, string]
  topKind: 'grass' | 'sand' | 'snow' | 'rock' | 'cloud' | 'seabed' | 'moon' | 'frosting'
  platform: { top: string; light: string; main: string; dark: string; outline: string; kind: 'wood' | 'drift' | 'ice' | 'stone' | 'star' | 'coral' | 'metal' | 'biscuit' }
  rock: { o: string; L: string; l: string; m: string; d: string; cap: 'moss' | 'star' | 'snow' | 'weed' | 'crater' | 'none' }
  far: { kind: 'mountains' | 'sea' | 'peaks' | 'mesas' | 'cloudsea' | 'reef' | 'lunar' | 'cakes' | 'falls'; colors: string[]; snow: string[] }
  mid: { kind: 'hills' | 'palms' | 'pines' | 'spires' | 'puffs' | 'kelp' | 'craters' | 'lollipops' | 'jungle'; colors: string[]; accent: string[] }
  near: { colors: string[] }
  cloud: [string, string, string] | null
  weather: 'petals' | 'sparkle' | 'snow' | 'dust' | 'twinkle' | 'bubbles' | 'stardust' | 'sprinkles' | 'leaves'
  deco: 'flowers' | 'shells' | 'snow' | 'pebbles' | 'stars' | 'reef' | 'moonrocks' | 'candies'
  prop: 'tree' | 'palm' | 'pine' | 'cactus' | 'seaweed' | 'space' | 'candycane' | 'none'
  /** かわ（~）の みず（すいめんの ひかり・あかるい・ふつう・ふかい）。 */
  water?: [string, string, string, string]
  /** HUD や タイトルの カードの 色あい。 */
  card: string
}

export const THEMES: Record<StageId, Theme> = {
  meadow: {
    sky: ['#3f8fe6', '#4ea3ef', '#62b8f6', '#7fcbfa', '#9fdcfc', '#c4ecfd', '#e2f7fe'],
    skyTop: -140,
    horizon: 112,
    celestial: 'sun',
    top: ['#e2ff8a', '#98e44e', '#56bc3c', '#2f8a36'],
    dirt: ['#c98244', '#ae6a34', '#915428', '#71401e', '#522c14'],
    outline: '#35180a',
    pebble: ['#e8c090', '#6e4424'],
    topKind: 'grass',
    platform: { top: '#ffd49a', light: '#e8a060', main: '#c07638', dark: '#8a4a20', outline: '#3a1a0c', kind: 'wood' },
    rock: { o: '#2c2a3c', L: '#eeeef6', l: '#c4c4d6', m: '#9696b0', d: '#66668a', cap: 'moss' },
    far: { kind: 'mountains', colors: ['#b4c8f4', '#98b0e8', '#8098d8', '#6c84c4'], snow: ['#ffffff', '#e0ecff'] },
    mid: { kind: 'hills', colors: ['#8ad866', '#6cc454', '#52aa48', '#3c8c40', '#2c7038'], accent: ['#ff6a7a', '#fff080', '#ffffff'] },
    near: { colors: ['#3a9a44', '#2c8040', '#206838', '#18542e'] },
    cloud: ['#ffffff', '#e6f2ff', '#b4d0f0'],
    weather: 'petals',
    deco: 'flowers',
    prop: 'tree',
    card: '#3aa84a',
  },
  beach: {
    sky: ['#262058', '#3a2a72', '#5a3486', '#86408e', '#b8508a', '#e46a78', '#fb9066', '#ffb870', '#ffdc92'],
    skyTop: -160,
    horizon: 100,
    celestial: 'sunset',
    top: ['#fff4d4', '#ffe2a4', '#f4c878', '#d6a45a'],
    dirt: ['#e6b46e', '#cf9858', '#b37c46', '#8f6036', '#6a4426'],
    outline: '#46260f',
    pebble: ['#fff0e8', '#c48a74'],
    topKind: 'sand',
    platform: { top: '#f4e0c4', light: '#d8bc98', main: '#b0926e', dark: '#7c6048', outline: '#34200f', kind: 'drift' },
    rock: { o: '#3a1e28', L: '#ffe6d6', l: '#f0c4b0', m: '#d09a8c', d: '#a0706e', cap: 'star' },
    far: { kind: 'sea', colors: ['#ff9c78', '#e2708a', '#a8528e', '#6a3a86', '#44307a'], snow: ['#ffe8a8', '#ffc070'] },
    mid: { kind: 'palms', colors: ['#5a2a64', '#4a2258', '#3a1a4a', '#2c1238'], accent: ['#ff8a6a', '#ffb070'] },
    near: { colors: ['#e0a468', '#c88a52', '#aa7042', '#8a5834'] },
    cloud: ['#ffc8a8', '#f090a0', '#9a5a92'],
    weather: 'sparkle',
    deco: 'shells',
    prop: 'palm',
    card: '#e0703a',
  },
  snow: {
    sky: ['#050820', '#0a1030', '#10193f', '#18244f', '#22305e', '#2e3e6c', '#3c4e7a'],
    skyTop: -160,
    horizon: 110,
    celestial: 'moon',
    top: ['#ffffff', '#eef6ff', '#cfe0f8', '#98b4e2'],
    dirt: ['#6a78aa', '#57639a', '#475189', '#394175', '#2b315d'],
    outline: '#161a36',
    pebble: ['#b4d8ff', '#262c56'],
    topKind: 'snow',
    platform: { top: '#ffffff', light: '#d4f0ff', main: '#94d0f4', dark: '#5a96d0', outline: '#1a3466', kind: 'ice' },
    rock: { o: '#161a36', L: '#c8d0ec', l: '#9aa4cc', m: '#7480ac', d: '#525c88', cap: 'snow' },
    far: { kind: 'peaks', colors: ['#5a6c9c', '#4a5a8a', '#3c4a78', '#303c66'], snow: ['#e8f0ff', '#b8c8ec', '#8a9cc8'] },
    mid: { kind: 'pines', colors: ['#24345e', '#1c2a50', '#162244', '#101a38'], accent: ['#e8f2ff', '#b0c4e8'] },
    near: { colors: ['#dce8fa', '#bcd0f0', '#96acd8', '#7488bc'] },
    cloud: null,
    weather: 'snow',
    deco: 'snow',
    prop: 'pine',
    card: '#3a5ab0',
  },
  rocky: {
    sky: ['#4a86d8', '#5c98e0', '#74ace6', '#8ebeea', '#aacdea', '#c8dce6', '#e8e4d8'],
    skyTop: -140,
    horizon: 112,
    celestial: 'sun',
    top: ['#f4e0c0', '#d8b894', '#b8946e', '#8a6a50'],
    dirt: ['#b0785a', '#96604a', '#7c4c3c', '#623a30', '#482a24'],
    outline: '#2a1410',
    pebble: ['#e8c8a8', '#4a2a20'],
    topKind: 'rock',
    platform: { top: '#e8e0d4', light: '#c4b8a8', main: '#9a8e80', dark: '#6a6058', outline: '#2a2220', kind: 'stone' },
    rock: { o: '#2a1a14', L: '#f4dcc4', l: '#d8b498', m: '#b48a70', d: '#84604c', cap: 'none' },
    far: { kind: 'mesas', colors: ['#e8a888', '#d08a70', '#b4705e', '#98604e'], snow: ['#f4c8a4', '#dca084', '#c08068'] },
    mid: { kind: 'spires', colors: ['#c87858', '#ac6048', '#8e4c3c', '#723c30', '#5a3028'], accent: ['#e8a078', '#5a8a44'] },
    near: { colors: ['#a86c4c', '#8c563c', '#744430', '#5c3426'] },
    cloud: ['#ffffff', '#eef2f6', '#c8d4e0'],
    weather: 'dust',
    deco: 'pebbles',
    prop: 'cactus',
    card: '#b0643e',
  },
  starry: {
    sky: ['#0a0628', '#120a3a', '#1c104c', '#2a1860', '#3a2072', '#4c2a82', '#6a3a96'],
    skyTop: -200,
    horizon: 130,
    celestial: 'crescent',
    top: ['#ffffff', '#f0ecff', '#d4ccf4', '#aaa0dc'],
    dirt: ['#aaa0dc', '#8c82c8', '#7068b0', '#565096', '#3e3a78'],
    outline: '#1c1640',
    pebble: ['#fff6c0', '#c8bcf0'],
    topKind: 'cloud',
    platform: { top: '#fff8c8', light: '#ffe070', main: '#f4b830', dark: '#c07a18', outline: '#4a2410', kind: 'star' },
    rock: { o: '#1c1640', L: '#e0dcff', l: '#b0a8e8', m: '#8a80cc', d: '#645aa8', cap: 'snow' },
    far: { kind: 'cloudsea', colors: ['#6a5aa8', '#54468e', '#423878', '#342c64'], snow: ['#a898e0', '#8070c0', '#6a5aa8'] },
    mid: { kind: 'puffs', colors: ['#8a7cc8', '#7062b0', '#584c98', '#443a80', '#34306a'], accent: ['#fff6c0', '#ffffff'] },
    near: { colors: ['#c4bcf0', '#a498dc', '#8478c4', '#6a60ac'] },
    cloud: ['#7a70b8', '#5a5098', '#3e3878'],
    weather: 'twinkle',
    deco: 'stars',
    prop: 'none',
    card: '#5a3aa8',
  },
  sea: {
    // うえ（うみの おもて）ほど あかるく、ちへいせんの ほうは ふかい あお。
    sky: ['#8af0f4', '#5cd4ec', '#3cb4e0', '#2894cc', '#1e76b4', '#185a98', '#14467c'],
    skyTop: -150,
    horizon: 118,
    celestial: 'none',
    top: ['#fff4cc', '#f4dca0', '#d8bc80', '#a89068'],
    dirt: ['#c8a878', '#a88c64', '#887254', '#6a5844', '#4c4034'],
    outline: '#1e2a3a',
    pebble: ['#ffe8f0', '#5a6a7a'],
    topKind: 'seabed',
    platform: { top: '#ffd4e4', light: '#ff9ab8', main: '#f06a94', dark: '#b8406e', outline: '#4a1430', kind: 'coral' },
    rock: { o: '#142838', L: '#a8d0d8', l: '#7aa8b8', m: '#5a8498', d: '#3e6078', cap: 'weed' },
    far: { kind: 'reef', colors: ['#2c7ab0', '#22689c', '#1c5888', '#164a76'], snow: ['#3e94c4', '#2a80b4'] },
    mid: { kind: 'kelp', colors: ['#1c8a7a', '#167064', '#105a54', '#0c4646', '#0a383c'], accent: ['#ff7aa0', '#ffb04a', '#b890ff'] },
    near: { colors: ['#e8cc94', '#c8aa78', '#a88c64', '#8a7254'] },
    cloud: null,
    weather: 'bubbles',
    deco: 'reef',
    prop: 'seaweed',
    card: '#1e86c0',
  },
  moon: {
    sky: ['#02020c', '#040616', '#080c22', '#0c1230', '#121a3e', '#1a244c'],
    skyTop: -180,
    horizon: 116,
    celestial: 'earth',
    top: ['#f4f4f8', '#d8d8e2', '#b4b4c4', '#8c8ca2'],
    dirt: ['#a4a4b8', '#8a8aa0', '#727288', '#5a5a70', '#444458'],
    outline: '#1a1a2a',
    pebble: ['#e4e4ee', '#3e3e52'],
    topKind: 'moon',
    platform: { top: '#f0f4fa', light: '#c8d0dc', main: '#98a4b4', dark: '#68748a', outline: '#1e2230', kind: 'metal' },
    rock: { o: '#1a1a2a', L: '#ececf4', l: '#c4c4d4', m: '#9a9ab0', d: '#6c6c86', cap: 'crater' },
    far: { kind: 'lunar', colors: ['#7c7c94', '#646480', '#50506c', '#40405a'], snow: ['#a8a8c0', '#8c8ca8'] },
    mid: { kind: 'craters', colors: ['#b0b0c4', '#9696ae', '#7e7e98', '#686884', '#545470'], accent: ['#d8d8e8', '#3e3e56'] },
    near: { colors: ['#c4c4d4', '#a6a6ba', '#8a8aa2', '#70708a'] },
    cloud: null,
    weather: 'stardust',
    deco: 'moonrocks',
    prop: 'space',
    card: '#4a4a78',
  },
  candy: {
    // ピンクの そらに わたあめの くも。じめんは クリームを かけた ケーキ。
    sky: ['#ff9ac8', '#ffaad0', '#ffbad8', '#ffcae0', '#ffd8e8', '#ffe6f0', '#fff2f6'],
    skyTop: -140,
    horizon: 112,
    celestial: 'sun',
    top: ['#ffffff', '#fff4f8', '#ffd8e8', '#f0a8c8'],
    dirt: ['#f4c888', '#e0a868', '#c08048', '#8a5430', '#5a3420'],
    outline: '#3a1a10',
    pebble: ['#ff5a8a', '#5ac8f0'],
    topKind: 'frosting',
    platform: { top: '#ff8ac0', light: '#f4c88a', main: '#dca060', dark: '#a8703a', outline: '#4a2410', kind: 'biscuit' },
    rock: { o: '#2a140a', L: '#c8885a', l: '#a0663e', m: '#7a4a2c', d: '#58321e', cap: 'snow' },
    far: { kind: 'cakes', colors: ['#ffd0e4', '#f4b0d0', '#e094bc', '#c87aa8'], snow: ['#ffffff', '#ffeef6', '#ff5a7a'] },
    mid: { kind: 'lollipops', colors: ['#c8f0a8', '#a8e08a', '#88cc78', '#6ab468', '#549a5a'], accent: ['#ff5a8a', '#ffe070', '#7ad0ff', '#b890ff', '#ffffff'] },
    near: { colors: ['#fff0f6', '#ffd4e6', '#f4b0cc', '#d890b4'] },
    cloud: ['#ffffff', '#ffe0f0', '#f4b4d8'],
    weather: 'sprinkles',
    deco: 'candies',
    prop: 'candycane',
    card: '#e05a9a',
  },
  jungle: {
    // あさの ジャングル。たきの ある がけと、おおきな はっぱの き。
    sky: ['#3aa8d4', '#4cb8da', '#62c6dc', '#7ad2dc', '#96dcd8', '#b6e8d4', '#d8f4d0'],
    skyTop: -140,
    horizon: 112,
    celestial: 'sun',
    top: ['#d4ff78', '#86d846', '#46a838', '#28782e'],
    dirt: ['#a8743c', '#8a5c30', '#6e4826', '#54361c', '#3a2412'],
    outline: '#20140a',
    pebble: ['#d8b080', '#4a3018'],
    topKind: 'grass',
    platform: { top: '#e8c890', light: '#c89a5a', main: '#a0703a', dark: '#6a4422', outline: '#2a1608', kind: 'wood' },
    rock: { o: '#1a2418', L: '#d8e4c8', l: '#a8bc98', m: '#7c9474', d: '#566c54', cap: 'moss' },
    far: { kind: 'falls', colors: ['#82c0a0', '#66a68c', '#4e8c78', '#3c7466'], snow: ['#ffffff', '#d4f4ff', '#9adcf4'] },
    mid: { kind: 'jungle', colors: ['#3e9e4a', '#2e8642', '#226e3a', '#185a32', '#104828'], accent: ['#ff5a5a', '#ffd23c', '#ff8ad0', '#6a4a2a'] },
    near: { colors: ['#2e923c', '#227a36', '#18642e', '#105026'] },
    cloud: ['#ffffff', '#e6f6f0', '#b4dcd0'],
    weather: 'leaves',
    deco: 'flowers',
    prop: 'palm',
    water: ['#e8fcff', '#6ad4e8', '#2ea4cc', '#1a6e9e'],
    card: '#2a9a5a',
  },
}
