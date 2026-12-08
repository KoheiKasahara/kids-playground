// すいそうに いれられる いきもの・もの・えさ の きまり。

export type SpeciesId = 'clown' | 'neon' | 'angel' | 'tang' | 'puffer' | 'seahorse' | 'jelly' | 'crab' | 'eel' | 'turtle' | 'shark'
  | 'octopus' | 'squid' | 'moray' | 'ray' | 'sunfish' | 'butterfly' | 'boxfish' | 'lionfish' | 'dolphin' | 'penguin' | 'starfish' | 'nudibranch' | 'sardine' | 'hermit' | 'splendidEel' | 'clione' | 'fireflySquid' | 'bandedShrimp' | 'fireGoby' | 'horseshoeCrab' | 'moorishIdol' | 'anthias' | 'pipefish' | 'nautilus' | 'sandDollar' | 'yellowtailFusilier' | 'yellowtailDamsel'
export type DecorKind = 'kelp' | 'rock' | 'wood' | 'coral' | 'anemone' | 'clam' | 'chest' | 'castle' | 'pot' | 'bubbler' | 'seashell'
export type FoodKind = 'flake' | 'pellet' | 'shrimp'

/** いきものが すむ ところ。 */
export type Zone = 'high' | 'mid' | 'low' | 'any' | 'floor' | 'sand'

export type SpeciesDef = {
  id: SpeciesId
  name: string
  /** トレイに だす みじかい なまえ。 */
  short?: string
  /** この しゅるいは なんびき まで。 */
  limit: number
  /** からだの おおきさ（あたりはんてい・うごける はんい）。 */
  w: number
  h: number
  zone: Zone
  /** およぐ はやさ（ドット / びょう）。 */
  speed: number
  eats: readonly FoodKind[]
  likes: readonly DecorKind[]
  /** サメが くると にげる。 */
  small: boolean
  /** むれで およぐ。 */
  school?: boolean
  /** タップした ときの ひとこと。 */
  act: string
}

export const SPECIES: readonly SpeciesDef[] = [
  { id: 'clown', name: 'クマノミ', limit: 6, w: 20, h: 12, zone: 'mid', speed: 18, eats: ['flake', 'shrimp'], likes: ['anemone', 'coral'], small: true, act: 'イソギンチャクが だいすき！' },
  { id: 'neon', name: 'ネオンテトラ', limit: 10, w: 12, h: 6, zone: 'mid', speed: 24, eats: ['flake'], likes: ['kelp', 'wood'], small: true, school: true, act: 'みんなで いっしょに およぐよ' },
  { id: 'angel', name: 'エンゼルフィッシュ', short: 'エンゼル', limit: 4, w: 18, h: 22, zone: 'mid', speed: 11, eats: ['flake', 'shrimp'], likes: ['wood', 'kelp'], small: true, act: 'ひらひら ゆうがに およぐよ' },
  { id: 'tang', name: 'ナンヨウハギ', limit: 4, w: 22, h: 14, zone: 'any', speed: 20, eats: ['flake', 'pellet'], likes: ['coral', 'rock'], small: true, act: 'あおくて きれいでしょ' },
  { id: 'puffer', name: 'ハリセンボン', limit: 2, w: 18, h: 14, zone: 'low', speed: 8, eats: ['shrimp', 'pellet'], likes: ['pot', 'coral'], small: false, act: 'ぷくーっ！' },
  { id: 'seahorse', name: 'タツノオトシゴ', limit: 3, w: 10, h: 18, zone: 'mid', speed: 5, eats: ['shrimp'], likes: ['kelp', 'coral'], small: false, act: 'しっぽで つかまるのが とくい' },
  { id: 'jelly', name: 'クラゲ', limit: 4, w: 16, h: 20, zone: 'any', speed: 5, eats: ['flake'], likes: ['bubbler'], small: false, act: 'ふわ〜り ふわ〜り' },
  { id: 'crab', name: 'カニ', limit: 3, w: 18, h: 10, zone: 'floor', speed: 12, eats: ['pellet', 'shrimp'], likes: ['rock', 'pot'], small: false, act: 'チョキチョキ！' },
  { id: 'eel', name: 'チンアナゴ', limit: 5, w: 6, h: 26, zone: 'sand', speed: 0, eats: ['flake'], likes: ['rock', 'clam'], small: false, act: 'すなから こんにちは' },
  { id: 'turtle', name: 'ウミガメ', limit: 1, w: 38, h: 18, zone: 'any', speed: 9, eats: ['shrimp', 'pellet'], likes: ['rock', 'wood'], small: false, act: 'のんびり いこうね' },
  { id: 'shark', name: 'サメ', limit: 1, w: 56, h: 20, zone: 'mid', speed: 15, eats: ['shrimp'], likes: ['castle', 'chest'], small: false, act: 'ぼく やさしい サメだよ' },
  { id: 'octopus', name: 'タコ', limit: 1, w: 26, h: 21, zone: 'low', speed: 7, eats: ['shrimp', 'pellet'], likes: ['pot', 'rock'], small: false, act: 'あしは 8ぽん あるよ' },
  { id: 'squid', name: 'イカ', limit: 3, w: 24, h: 10, zone: 'high', speed: 16, eats: ['shrimp', 'flake'], likes: ['kelp', 'bubbler'], small: true, act: 'すいすい〜っ' },
  { id: 'moray', name: 'ウツボ', limit: 1, w: 40, h: 10, zone: 'low', speed: 8, eats: ['shrimp'], likes: ['rock', 'castle'], small: false, act: 'くちを パクパク。こわくないよ' },
  { id: 'ray', name: 'エイ', limit: 2, w: 30, h: 12, zone: 'low', speed: 10, eats: ['pellet', 'shrimp'], likes: ['clam', 'rock'], small: false, act: 'つばさみたいに ひらひら' },
  { id: 'sunfish', name: 'マンボウ', limit: 1, w: 26, h: 30, zone: 'any', speed: 6, eats: ['flake', 'shrimp'], likes: ['bubbler', 'kelp'], small: false, act: 'ぷか〜り のんびり やさんだよ' },
  { id: 'butterfly', name: 'チョウチョウウオ', short: 'チョウチョウ', limit: 4, w: 18, h: 16, zone: 'mid', speed: 15, eats: ['flake', 'shrimp'], likes: ['coral', 'anemone'], small: true, act: 'ちょうちょ みたいに ひらひら' },
  { id: 'boxfish', name: 'ハコフグ', limit: 2, w: 18, h: 12, zone: 'low', speed: 9, eats: ['flake', 'pellet'], likes: ['rock', 'coral'], small: true, act: 'しかくい からだで ぷりぷり' },
  { id: 'lionfish', name: 'ミノカサゴ', limit: 1, w: 26, h: 20, zone: 'mid', speed: 8, eats: ['shrimp'], likes: ['rock', 'castle'], small: false, act: 'ひれが ふわふわ きれいでしょ' },
  { id: 'dolphin', name: 'イルカ', limit: 2, w: 42, h: 18, zone: 'high', speed: 23, eats: ['shrimp'], likes: ['bubbler', 'castle'], small: false, act: 'しっぽを うごかして すいすい！' },
  { id: 'penguin', name: 'ペンギン', limit: 3, w: 26, h: 18, zone: 'any', speed: 19, eats: ['shrimp'], likes: ['rock', 'bubbler'], small: false, act: 'みずの なかを とぶみたい！' },
  { id: 'starfish', name: 'ヒトデ', limit: 4, w: 20, h: 20, zone: 'floor', speed: 2, eats: ['pellet'], likes: ['rock', 'clam'], small: false, act: 'すなの うえを ゆっくり おさんぽ' },
  { id: 'nudibranch', name: 'アオウミウシ', limit: 4, w: 18, h: 9, zone: 'floor', speed: 3, eats: ['pellet'], likes: ['rock', 'coral'], small: false, act: 'きいろい ふちと あかい つのが めじるしだよ' },
  { id: 'sardine', name: 'マイワシ', limit: 8, w: 19, h: 8, zone: 'high', speed: 23, eats: ['flake'], likes: ['kelp'], small: true, school: true, act: 'よこの くろい てんてんを みてね' },
  { id: 'hermit', name: 'ヤドカリ', limit: 4, w: 22, h: 15, zone: 'floor', speed: 7, eats: ['pellet', 'shrimp'], likes: ['seashell', 'rock', 'clam'], small: false, act: 'びっくり！ かいがらに かくれるよ' },
  { id: 'splendidEel', name: 'ニシキアナゴ', limit: 5, w: 6, h: 26, zone: 'sand', speed: 0, eats: ['flake'], likes: ['clam', 'rock'], small: false, act: 'オレンジと しろの しましま だよ' },
  { id: 'clione', name: 'クリオネ', limit: 4, w: 17, h: 18, zone: 'mid', speed: 6, eats: ['flake'], likes: ['bubbler'], small: true, act: 'つばさみたいな あしで およぐよ' },
  { id: 'fireflySquid', name: 'ホタルイカ', limit: 4, w: 24, h: 10, zone: 'low', speed: 12, eats: ['shrimp'], likes: ['rock'], small: true, act: 'よるは おなかと うでが あおく ひかるよ' },
  { id: 'bandedShrimp', name: 'オトヒメエビ', limit: 3, w: 22, h: 12, zone: 'floor', speed: 8, eats: ['pellet'], likes: ['rock', 'coral'], small: false, act: 'ながい しろい ひげが めじるしだよ' },
  { id: 'fireGoby', name: 'ハタタテハゼ', limit: 3, w: 22, h: 14, zone: 'low', speed: 13, eats: ['flake', 'shrimp'], likes: ['rock', 'coral'], small: true, act: 'ながい せびれを はたみたいに たてるよ' },
  { id: 'horseshoeCrab', name: 'カブトガニ', limit: 2, w: 34, h: 14, zone: 'floor', speed: 5, eats: ['pellet', 'shrimp'], likes: ['seashell', 'rock'], small: false, act: 'かぶと みたいな こうらの したで あしを うごかすよ' },
  { id: 'moorishIdol', name: 'ツノダシ', limit: 3, w: 22, h: 22, zone: 'mid', speed: 14, eats: ['flake', 'shrimp'], likes: ['coral', 'rock'], small: true, act: 'ながい せびれが ひらひら なびくよ' },
  { id: 'anthias', name: 'キンギョハナダイ', limit: 6, w: 18, h: 10, zone: 'mid', speed: 19, eats: ['flake', 'shrimp'], likes: ['rock', 'coral'], small: true, school: true, act: 'サンゴの そばで なかまと およぐよ' },
  { id: 'pipefish', name: 'ヨウジウオ', limit: 3, w: 34, h: 8, zone: 'low', speed: 7, eats: ['shrimp'], likes: ['kelp', 'rock'], small: true, act: 'ほそい くちで えさを すいこむよ' },
  { id: 'nautilus', name: 'オウムガイ', limit: 2, w: 24, h: 19, zone: 'low', speed: 6, eats: ['shrimp'], likes: ['rock'], small: false, act: 'しまもようの からから たくさんの うでを のばすよ' },
  { id: 'sandDollar', name: 'カシパン', limit: 4, w: 21, h: 12, zone: 'floor', speed: 3, eats: ['pellet'], likes: ['seashell'], small: false, act: 'せなかに はなびら みたいな もようが あるよ' },
  { id: 'yellowtailFusilier', name: 'ウメイロモドキ', limit: 6, w: 23, h: 10, zone: 'mid', speed: 20, eats: ['flake', 'shrimp'], likes: ['coral', 'rock'], small: true, school: true, act: 'あおい からだと きいろい しっぽが むれで およぐよ' },
  { id: 'yellowtailDamsel', name: 'シリキルリスズメダイ', limit: 4, w: 16, h: 12, zone: 'low', speed: 15, eats: ['flake', 'shrimp'], likes: ['coral', 'rock'], small: true, act: 'きいろい おびれを ふって すいすい およぐよ' },
]

export type DecorDef = {
  kind: DecorKind
  name: string
  limit: number
  /** すなの うえに おいた ときの はば・たかさ。 */
  w: number
  h: number
}

export const DECOR: readonly DecorDef[] = [
  { kind: 'kelp', name: 'かいそう', limit: 6, w: 14, h: 70 },
  { kind: 'rock', name: 'いわ', limit: 4, w: 32, h: 20 },
  { kind: 'wood', name: 'りゅうぼく', limit: 2, w: 62, h: 40 },
  { kind: 'coral', name: 'サンゴ', limit: 4, w: 28, h: 28 },
  { kind: 'anemone', name: 'イソギンチャク', limit: 2, w: 24, h: 18 },
  { kind: 'clam', name: 'シャコガイ', limit: 2, w: 22, h: 12 },
  { kind: 'chest', name: 'たからばこ', limit: 1, w: 22, h: 17 },
  { kind: 'castle', name: 'おしろ', limit: 1, w: 42, h: 50 },
  { kind: 'pot', name: 'つぼ', limit: 2, w: 18, h: 22 },
  { kind: 'seashell', name: 'まきがいの から', limit: 4, w: 20, h: 14 },
  { kind: 'bubbler', name: 'ぶくぶく', limit: 2, w: 12, h: 6 },
]

export type FoodDef = {
  kind: FoodKind
  name: string
  /** いちどに おちる かず。 */
  count: number
  /** しずむ はやさ。 */
  sink: number
  /** おなかが どれだけ ふくれるか。 */
  fill: number
}

export const FOODS: readonly FoodDef[] = [
  { kind: 'flake', name: 'フレーク', count: 6, sink: 6, fill: .14 },
  { kind: 'pellet', name: 'つぶえさ', count: 3, sink: 22, fill: .24 },
  { kind: 'shrimp', name: 'エビ', count: 1, sink: 12, fill: .5 },
]

/** いきもの ぜんぶで。 */
export const MAX_CREATURES = 20
/** もの ぜんぶで。 */
export const MAX_DECOR = 16

const speciesMap = new Map(SPECIES.map(s => [s.id, s]))
const decorMap = new Map(DECOR.map(d => [d.kind, d]))
const foodMap = new Map(FOODS.map(f => [f.kind, f]))

export function speciesDef(id: SpeciesId): SpeciesDef {
  return speciesMap.get(id)!
}

export function decorDef(kind: DecorKind): DecorDef {
  return decorMap.get(kind)!
}

export function foodDef(kind: FoodKind): FoodDef {
  return foodMap.get(kind)!
}

export function isSpecies(v: unknown): v is SpeciesId {
  return typeof v === 'string' && speciesMap.has(v as SpeciesId)
}

export function isDecor(v: unknown): v is DecorKind {
  return typeof v === 'string' && decorMap.has(v as DecorKind)
}

/** 「1ぴき・2ひき・3びき」。 */
export function hiki(n: number) {
  const last = n % 10
  if (last === 3) return `${n}びき`
  if (last === 1 || last === 6 || last === 8 || last === 0) return `${n}ぴき`
  return `${n}ひき`
}
