// コロコロ・モンバトルの マスタデータ（モンスター・ワザ・ダイス）。
// えの データは sprites.ts、すすみかたの けいさんは rules.ts に わけている。

export type TypeId = 'fire' | 'water' | 'leaf' | 'bolt' | 'rock'

/** キャラダイスの 6つの むき。 */
export type Orientation = 'tachi' | 'sakadachi' | 'aomuke' | 'utsubuse' | 'yokoL' | 'yokoR'
export const ORIENTATIONS: readonly Orientation[] = ['tachi', 'sakadachi', 'aomuke', 'utsubuse', 'yokoL', 'yokoR']
export const ORIENTATION_LABEL: Record<Orientation, string> = {
  tachi: 'たち', sakadachi: 'さかだち', aomuke: 'あおむけ', utsubuse: 'うつぶせ', yokoL: 'よこ（ひだり）', yokoR: 'よこ（みぎ）',
}
const YOKO: Orientation[] = ['yokoL', 'yokoR']

export const TYPE_LABEL: Record<TypeId, string> = { fire: 'ほのお', water: 'みず', leaf: 'くさ', bolt: 'でんき', rock: 'いわ' }
/** じぶんの じゃくてん（この タイプの ワザを うけると こうかばつぐん）。ほのお←みず←でんき←いわ←くさ←ほのお。 */
export const WEAKNESS: Record<TypeId, TypeId> = { fire: 'water', water: 'bolt', bolt: 'rock', rock: 'leaf', leaf: 'fire' }
/** じゃくてんの ワザで ふえる ダメージ。 */
export const WEAK_BONUS = 20

export const START_HP = 120
export const EVOLVED_MAX_HP = 160
/** しんか したとき ふえる HP。 */
export const EVOLVE_HEAL = 40

/** ワザの こうか。plus=ダメージ ついか、heal=じぶんを かいふく、guard=つぎに うける ダメージを へらす、recoil=じぶんも ダメージ。 */
export type EffectKind = 'plus' | 'heal' | 'guard' | 'recoil'
export type Effect = { kind: EffectKind; value: number }

export type Move = {
  name: string
  /** じぶんの タイプの エネルギーが いくつ いるか。 */
  own: number
  /** ★（どの エネルギーでも よい）が いくつ いるか。 */
  star: number
  damage: number
  /** せいこう したら いつも おきる こうか。 */
  base?: Effect
  /** キャラダイスが この むきなら おまけ。 */
  orientations: Orientation[]
  bonus: Effect
}

export type Form = {
  name: string
  description: string
  /** キャラダイスの くせ（せつめい）。 */
  shape: string
  /** ORIENTATIONS の じゅんの でやすさ（ごうけい 100）。 */
  odds: readonly number[]
  moves: readonly Move[]
}

export type MonsterId = 'hinokoro' | 'rouson' | 'mizupon' | 'tsurappe' | 'happamu' | 'pokotake' | 'pikafuku' | 'goromochi'

export type Monster = Form & {
  id: MonsterId
  type: TypeId
  evolution: Form
}

const fx = (kind: EffectKind, value: number): Effect => ({ kind, value })
const plus = (v: number) => fx('plus', v)
const heal = (v: number) => fx('heal', v)
const guard = (v: number) => fx('guard', v)
const recoil = (v: number) => fx('recoil', v)
function mv(name: string, own: number, star: number, damage: number, orientations: Orientation[], bonus: Effect, base?: Effect): Move {
  return base ? { name, own, star, damage, orientations, bonus, base } : { name, own, star, damage, orientations, bonus }
}

export const MONSTERS: readonly Monster[] = [
  {
    id: 'hinokoro', type: 'fire', name: 'ヒノコロ',
    description: 'しっぽに 火を ともす 子トカゲ。おこると あたまの ほのおが 大きく なる。',
    shape: 'しっぽの ほのおが おもくて、よこに たおれやすい',
    odds: [16, 12, 15, 15, 22, 20],
    moves: [
      mv('ひのこ', 1, 0, 20, ['tachi'], plus(10)),
      mv('たいあたり', 0, 2, 20, ['utsubuse', 'sakadachi'], recoil(10)),
      mv('かえんぐるま', 2, 0, 40, YOKO, plus(20)),
      mv('ほのおのうず', 3, 0, 70, ['tachi'], plus(20)),
    ],
    evolution: {
      name: 'ヒノドラコ', description: 'ほのおの つばさで そらを とぶ 子ドラゴン。',
      shape: 'つばさが 大きく、もっと よこに たおれやすい', odds: [14, 10, 14, 14, 24, 24],
      moves: [
        mv('かえんブレス', 1, 0, 30, ['tachi'], plus(10)),
        mv('ドラゴンタックル', 0, 2, 30, ['utsubuse', 'sakadachi'], recoil(10)),
        mv('ほのおのつばさ', 2, 0, 50, YOKO, plus(20)),
        mv('だいばくえん', 3, 0, 90, ['tachi'], plus(20)),
      ],
    },
  },
  {
    id: 'rouson', type: 'fire', name: 'ロウソン',
    description: 'ろうそくの おばけ。こわがりで、おどろくと ほのおが 青く なる。',
    shape: 'おさらが たいらで、たちが とても 出やすい',
    odds: [26, 8, 16, 16, 17, 17],
    moves: [
      mv('ともしび', 1, 0, 20, ['tachi'], plus(10)),
      mv('ろうの かべ', 0, 2, 10, YOKO, plus(10), guard(20)),
      mv('メラメラおどり', 2, 0, 40, ['tachi'], plus(20)),
      mv('ほのおの はしら', 3, 0, 70, YOKO, recoil(10)),
    ],
    evolution: {
      name: 'シャンデロン', description: '3本の ろうそくに 青い ほのおを ともす シャンデリア。',
      shape: 'あしもとが もっと ひろく、さかだちは めったに 出ない', odds: [28, 6, 16, 16, 17, 17],
      moves: [
        mv('みつの ともしび', 1, 0, 30, ['tachi'], plus(10)),
        mv('ろうの かべ', 0, 2, 20, YOKO, plus(10), guard(30)),
        mv('メラメラワルツ', 2, 0, 50, ['tachi'], plus(20)),
        mv('ほのおの シャンデリア', 3, 0, 90, YOKO, recoil(10)),
      ],
    },
  },
  {
    id: 'mizupon', type: 'water', name: 'ミズポン',
    description: 'あたまに 水の あわを のせた アザラシ。あわは なんど われても すぐ ふくらむ。',
    shape: 'まんまるで、あおむけ・うつぶせに なりやすい',
    odds: [14, 8, 24, 22, 16, 16],
    moves: [
      mv('みずでっぽう', 1, 0, 20, YOKO, plus(10)),
      mv('ころころアタック', 0, 2, 20, ['aomuke'], heal(10)),
      mv('バブルシャワー', 2, 0, 40, ['utsubuse'], guard(20)),
      mv('おおなみ', 2, 1, 50, ['tachi'], plus(20)),
    ],
    evolution: {
      name: 'ミズポーラ', description: '水の かんむりを かぶった 大きな アザラシ。うたうと 雨が ふる。',
      shape: 'もっと まるく、あおむけが よく 出る', odds: [12, 8, 26, 24, 15, 15],
      moves: [
        mv('うずしお', 1, 0, 30, YOKO, plus(10)),
        mv('ころころアタック', 0, 2, 30, ['aomuke'], heal(20)),
        mv('バブルバリア', 2, 0, 50, ['utsubuse'], guard(30)),
        mv('だいつなみ', 2, 1, 70, ['tachi'], plus(20)),
      ],
    },
  },
  {
    id: 'tsurappe', type: 'water', name: 'ツララッペ',
    description: 'つららの とさかと マフラーの ペンギン。おなかで すべるのが とくい。',
    shape: 'せが たかく、たちも さかだちも 出やすい',
    odds: [22, 16, 16, 16, 15, 15],
    moves: [
      mv('こおりの つぶて', 1, 0, 20, YOKO, plus(10)),
      mv('すべりこみ', 0, 2, 20, ['utsubuse'], plus(10)),
      mv('つららおとし', 2, 0, 40, ['tachi'], plus(20)),
      mv('ふぶきダンス', 3, 0, 70, ['sakadachi'], plus(30)),
    ],
    evolution: {
      name: 'ツララキング', description: '氷の かんむりと 赤い マントの ペンギンの 王さま。',
      shape: 'かんむりが おもく、さかだちが すこし ふえる', odds: [22, 18, 15, 15, 15, 15],
      moves: [
        mv('こおりの つぶて', 1, 0, 30, YOKO, plus(10)),
        mv('すべりこみ', 0, 2, 30, ['utsubuse'], plus(10)),
        mv('つららの やり', 2, 0, 50, ['tachi'], plus(20)),
        mv('ブリザードマント', 3, 0, 80, ['sakadachi'], plus(30)),
      ],
    },
  },
  {
    id: 'happamu', type: 'leaf', name: 'ハッパム',
    description: 'はっぱの 耳を もつ ハムスター。ほっぺに どんぐりを ためこんでいる。',
    shape: 'はっぱの 耳が じゃまで、さかだち しにくい',
    odds: [22, 6, 20, 18, 17, 17],
    moves: [
      mv('はっぱカッター', 1, 0, 20, YOKO, plus(10)),
      mv('ほおぶくろ', 0, 2, 0, ['tachi'], heal(10), heal(30)),
      mv('つるの ムチ', 2, 0, 40, ['sakadachi'], plus(30)),
      mv('どんぐりほう', 3, 0, 70, ['aomuke'], heal(20)),
    ],
    evolution: {
      name: 'ハッパドン', description: 'あたまに 花を さかせた 大きな ハムスター。森の どんぐりを まもる。',
      shape: '耳が もっと 大きく、さかだちは ほとんど 出ない', odds: [24, 4, 22, 18, 16, 16],
      moves: [
        mv('はっぱストーム', 1, 0, 30, YOKO, plus(10)),
        mv('ほおぶくろ', 0, 2, 0, ['tachi'], heal(10), heal(40)),
        mv('ふとい ツル', 2, 0, 50, ['sakadachi'], plus(30)),
        mv('どんぐりたいほう', 3, 0, 90, ['aomuke'], heal(20)),
      ],
    },
  },
  {
    id: 'pokotake', type: 'leaf', name: 'ポコタケ',
    description: '森の キノコの 子ども。かさを ふると ほうしが ポコポコ 出る。',
    shape: 'かさが おもくて、さかだちが よく 出る',
    odds: [14, 26, 15, 15, 15, 15],
    moves: [
      mv('ほうし', 1, 0, 20, ['sakadachi'], plus(10)),
      mv('ポコポコ', 0, 2, 10, ['tachi'], heal(10)),
      mv('きのこビンタ', 2, 0, 40, ['sakadachi'], plus(10)),
      mv('もりの めぐみ', 3, 0, 50, ['tachi'], plus(20), heal(20)),
    ],
    evolution: {
      name: 'ポコダケモリ', description: 'せなかに 小さな キノコを たくさん はやした 森の ぬし。',
      shape: 'かさが もっと 大きく、さかだちが もっと 出る', odds: [12, 28, 15, 15, 15, 15],
      moves: [
        mv('ほうしの あめ', 1, 0, 30, ['sakadachi'], plus(10)),
        mv('ポコポコ', 0, 2, 20, ['tachi'], heal(20)),
        mv('きのこビンタ', 2, 0, 50, ['sakadachi'], plus(10)),
        mv('もりの めぐみ', 3, 0, 70, ['tachi'], plus(20), heal(30)),
      ],
    },
  },
  {
    id: 'pikafuku', type: 'bolt', name: 'ピカフク',
    description: 'あたまに 電球を つけた フクロウ。夜に なると 電球を ともして 森を てらす。',
    shape: 'たてながで、たちも さかだちも 出やすい',
    odds: [20, 14, 18, 18, 15, 15],
    moves: [
      mv('ぴりっとビーム', 1, 0, 20, ['tachi'], plus(10)),
      mv('つばさで うつ', 0, 2, 20, YOKO, plus(10)),
      mv('まぶしい フラッシュ', 2, 0, 30, ['aomuke'], guard(20)),
      mv('いなずまダイブ', 3, 0, 80, ['utsubuse', 'sakadachi'], recoil(20)),
    ],
    evolution: {
      name: 'ライフクロウ', description: 'つばさを ひろげると、かみなりの 光で まわりが 昼のように 明るく なる。',
      shape: 'つばさを ひろげて、あおむけ・うつぶせが ふえる', odds: [18, 12, 20, 20, 15, 15],
      moves: [
        mv('らいめいビーム', 1, 0, 30, ['tachi'], plus(10)),
        mv('はばたきかぜ', 0, 2, 30, YOKO, plus(10)),
        mv('ひかりの まく', 2, 0, 40, ['aomuke'], guard(30)),
        mv('らいじんダイブ', 3, 0, 100, ['utsubuse', 'sakadachi'], recoil(30)),
      ],
    },
  },
  {
    id: 'goromochi', type: 'rock', name: 'ゴロモチ',
    description: '岩の こうらの ダンゴムシ。まるまると どんな こうげきも はねかえす。',
    shape: 'こうらが おもくて、うつぶせが とても 出やすい',
    odds: [15, 10, 10, 31, 17, 17],
    moves: [
      mv('いしころなげ', 1, 0, 20, ['utsubuse'], plus(10)),
      mv('まるまる', 0, 2, 10, ['aomuke'], heal(10), guard(20)),
      mv('ころがりアタック', 2, 0, 40, YOKO, plus(20)),
      mv('がんせきおとし', 2, 1, 50, ['tachi'], plus(30)),
    ],
    evolution: {
      name: 'ゴロガンモ', description: 'こうらに むらさきの すいしょうが はえた、どっしり ダンゴムシ。',
      shape: 'すいしょうが 上に あり、うつぶせが もっと 出る', odds: [14, 6, 10, 36, 17, 17],
      moves: [
        mv('すいしょうなげ', 1, 0, 30, ['utsubuse'], plus(10)),
        mv('かたく まるまる', 0, 2, 10, ['aomuke'], heal(10), guard(30)),
        mv('ころがりアタック', 2, 0, 50, YOKO, plus(20)),
        mv('きょだい いわおとし', 2, 1, 70, ['tachi'], plus(30)),
      ],
    },
  },
]

export function monsterById(id: MonsterId): Monster {
  const found = MONSTERS.find(m => m.id === id)
  if (!found) throw new Error(`unknown monster: ${id}`)
  return found
}

export function isMonsterId(value: unknown): value is MonsterId {
  return typeof value === 'string' && MONSTERS.some(m => m.id === value)
}

/** しんか まえ・あとの すがた。 */
export function formOf(id: MonsterId, evolved: boolean): Form {
  const m = monsterById(id)
  return evolved ? m.evolution : m
}

// ---------------- エネルギーダイス ----------------

/** エネルギーダイスの 1面。own=じぶんの タイプ、star=★（★マスにだけ つかえる）。 */
export type EnergyFace = { own: number; star: number }
export type DiceStyleId = 'antei' | 'ippatsu'
export type DiceStyle = { id: DiceStyleId; name: string; description: string; faces: readonly EnergyFace[] }

const own = (n = 1): EnergyFace => ({ own: n, star: 0 })
const star: EnergyFace = { own: 0, star: 1 }
const blank: EnergyFace = { own: 0, star: 0 }

/** どちらも 1面目は じぶんの タイプ、2面目は ★ で こてい。のこり 4面の エネルギーの ごうけいは おなじ。 */
export const DICE_STYLES: readonly DiceStyle[] = [
  { id: 'antei', name: 'あんてい', description: 'からっぽの 面が ない。小さい ワザが きまりやすい', faces: [own(), star, own(), own(), own(), star] },
  { id: 'ippatsu', name: 'いっぱつ', description: 'からっぽが あるけど 2つぶんの 面も ある。大ワザを ねらえる', faces: [own(), star, own(2), own(2), blank, blank] },
]

export function diceStyleById(id: DiceStyleId): DiceStyle {
  return DICE_STYLES.find(s => s.id === id) ?? DICE_STYLES[0]
}

export function isDiceStyleId(value: unknown): value is DiceStyleId {
  return value === 'antei' || value === 'ippatsu'
}

// ---------------- しんかダイス ----------------

/** しんかダイスの 面の かず。 */
export const EVOLVE_DIE_FACES = 6
/** しんかの 面の かず（しっぱい した かいすうで ふえる）。 */
export const EVOLVE_HIT_FACES: readonly number[] = [2, 3, 4, 5]
