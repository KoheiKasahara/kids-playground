export const PICKABLE_CHARACTERS = [
  'knight', 'falconer', 'automaton', 'priestess', 'elk', 'spider',
  'whelp', 'archer', 'sentinel', 'bard', 'shadow',
] as const

export type PickableCharacter = typeof PICKABLE_CHARACTERS[number]
type Transformation = 'dragon' | 'storm'
export type CharacterId = PickableCharacter | Transformation
export type Mark = '○' | '△' | '■'
export type Target = 'single' | 'all' | Mark

/** どく・ねむり・HPをすう・かならず かいしん・すてみ（じぶんにも はんどう）の追加効果。 */
export type AttackEffect = 'poison' | 'sleep' | 'drain' | 'critical' | 'recoil'

/** すてみの こうげきで じぶんが うける ダメージ（すてみでは HP1より へらない）。 */
export const RECOIL_DAMAGE = 2

export type Move = { name: string } & (
  | { kind: 'attack'; target: Target; power: number; effect?: AttackEffect }
  | { kind: 'guard' | 'heal'; power: number }
  | { kind: 'transform'; form: Transformation }
  // charge: つぎの こうげきを 2ばい、reflect: つぎに うける こうげきを はねかえす
  // again: もういちど ふる、mimic: えらんだ あいての すがたと 6つのわざを まねる
  // reverse: 手番の まわる むきを ぎゃくに する
  | { kind: 'charge' | 'reflect' | 'again' | 'mimic' | 'reverse' }
  | { kind: 'miss' }
)

export type Character = {
  name: string
  mark: Mark
  maxHp: number
  faces: readonly [Move, Move, Move, Move, Move, Move]
}

const attack = (name: string, target: Target, power: number, effect?: AttackEffect): Move => (
  effect ? { name, kind: 'attack', target, power, effect } : { name, kind: 'attack', target, power }
)
const single = (name: string, power: number, effect?: AttackEffect): Move => attack(name, 'single', power, effect)
const all = (name: string, power: number, effect?: AttackEffect): Move => attack(name, 'all', power, effect)
const guard = (name: string, power: number): Move => ({ name, kind: 'guard', power })
const heal = (name: string, power: number): Move => ({ name, kind: 'heal', power })
const transform = (name: string, form: Transformation): Move => ({ name, kind: 'transform', form })
const charge = (name: string): Move => ({ name, kind: 'charge' })
const reflect = (name: string): Move => ({ name, kind: 'reflect' })
const again = (name: string): Move => ({ name, kind: 'again' })
const mimic = (name: string): Move => ({ name, kind: 'mimic' })
const reverse = (name: string): Move => ({ name, kind: 'reverse' })
// Only heavy hitters and transformed forms carry a blank face, as the price of their strong moves.
const miss: Move = { name: 'ミス', kind: 'miss' }

export const CHARACTERS: Readonly<Record<CharacterId, Character>> = {
  knight: {
    name: '燈騎士', mark: '○', maxHp: 12,
    faces: [
      single('ほのおぎり', 3),
      single('すてみぎり', 4, 'recoil'),
      attack('ひかりのつき', '○', 2),
      guard('たてのかまえ', 2),
      charge('ちからため'),
      all('ひのこ', 1),
    ],
  },
  falconer: {
    name: '霧羽', mark: '△', maxHp: 8,
    faces: [
      single('つばさうち', 2),
      again('おいかぜ'),
      attack('するどいつめ', '■', 2),
      all('はねちらし', 1),
      transform('あらしのめざめ', 'storm'),
      guard('きりがくれ', 2),
    ],
  },
  automaton: {
    name: '磁鉄の番人', mark: '■', maxHp: 15,
    faces: [
      single('てつのこぶし', 2),
      attack('じしゃくぱんち', '■', 2),
      guard('てっぺき', 2),
      reflect('じりょくはんしゃ'),
      heal('ねじまき', 1),
      all('じきあらし', 1),
    ],
  },
  priestess: {
    name: '潮の巫女', mark: '○', maxHp: 9,
    faces: [
      single('みずのやり', 2),
      attack('うずしお', '△', 2),
      reverse('さかしお'),
      heal('しおのいのり', 2),
      single('あわのゆりかご', 1, 'sleep'),
      guard('みずのかべ', 1),
    ],
  },
  elk: {
    name: '灰角獣', mark: '△', maxHp: 13,
    faces: [
      single('つのとっしん', 4),
      single('かけぬけ', 3),
      single('すてみとっしん', 5, 'recoil'),
      attack('はいいろのつの', '○', 2),
      all('じめんゆらし', 1),
      miss,
    ],
  },
  spider: {
    name: '真鍮蜘蛛', mark: '■', maxHp: 10,
    faces: [
      single('とびつき', 3),
      single('どくばり', 1, 'poison'),
      attack('からめいと', '△', 2),
      attack('はがねのきば', '■', 2),
      all('くものす', 1),
      single('かみつき', 2),
    ],
  },
  whelp: {
    name: '月喰いの幼竜', mark: '○', maxHp: 11,
    faces: [
      single('つきのきば', 3),
      single('しっぽうち', 1),
      attack('つきかげ', '○', 2),
      all('ちびブレス', 1),
      transform('りゅうのめざめ', 'dragon'),
      guard('まるまる', 1),
    ],
  },
  archer: {
    name: '氷晶の射手', mark: '△', maxHp: 7,
    faces: [
      single('こおりのや', 4),
      single('ゆきのや', 3),
      single('ねらいうち', 2, 'critical'),
      attack('つららのや', '■', 2),
      all('やのあめ', 1),
      miss,
    ],
  },
  sentinel: {
    name: '翠苔の巨兵', mark: '■', maxHp: 16,
    faces: [
      single('いわのうで', 2),
      all('ほうしのけむり', 0, 'poison'),
      attack('いしつぶて', '○', 2),
      guard('いわのたて', 2),
      heal('こけのめぐみ', 2),
      single('ころがるいわ', 3),
    ],
  },
  bard: {
    name: '黒曜の楽師', mark: '○', maxHp: 14,
    faces: [
      single('ひびくおと', 2),
      reverse('さかさのうた'),
      all('おとのなみ', 1),
      heal('いやしのうた', 2),
      all('ねむりのうた', 0, 'sleep'),
      again('アンコール'),
    ],
  },
  shadow: {
    name: '影写し', mark: '△', maxHp: 17,
    faces: [
      mimic('かげうつし'),
      single('かげぬい', 1, 'sleep'),
      single('かげすい', 2, 'drain'),
      all('やみのとばり', 1),
      guard('かげがくれ', 2),
      single('かげのつめ', 2),
    ],
  },
  dragon: {
    name: '月蝕竜', mark: '○', maxHp: 11,
    faces: [
      single('つきのみこみ', 3, 'drain'),
      single('りゅうのつめ', 3),
      attack('やみのきば', '○', 3),
      all('つきかげブレス', 2),
      guard('りゅうのうろこ', 2),
      miss,
    ],
  },
  storm: {
    name: '嵐羽', mark: '△', maxHp: 8,
    faces: [
      single('かぜきり', 3),
      single('かぜきり', 3),
      attack('いなずまづめ', '■', 3),
      all('おおあらし', 2),
      heal('そよかぜ', 1),
      miss,
    ],
  },
}

export const ERASER_KINDS = ['heal', 'attack', 'guard'] as const
export type EraserKind = typeof ERASER_KINDS[number]

/** Short names fit the narrow faces of the hexagonal eraser. */
export const ERASER_NAME_LIMIT = 5

/** Rolled instead of the pencil, once per battle: no blank faces, only strong ones. */
export const ERASERS: Readonly<Record<EraserKind, { name: string; short: string; faces: Character['faces'] }>> = {
  heal: {
    name: 'かいふくけしごむ', short: 'かいふく',
    faces: [
      heal('ぜんぶけし', 6),
      heal('きずけし', 5),
      heal('きずけし', 4),
      single('ごしごし', 3),
      all('けしくず', 2),
      again('もういちど'),
    ],
  },
  attack: {
    name: 'こうげきけしごむ', short: 'こうげき',
    faces: [
      single('ごしごし', 5),
      single('ぐりぐり', 4),
      all('けしくず', 3),
      all('けしくず', 3),
      heal('きずけし', 3),
      again('もういちど'),
    ],
  },
  guard: {
    name: 'まもりけしごむ', short: 'まもり',
    faces: [
      guard('まっしろ', 5),
      guard('かちかち', 4),
      heal('きずけし', 4),
      single('ごしごし', 3),
      again('もういちど'),
      again('もういちど'),
    ],
  },
}

/** The eraser each character starts with; players may swap it before a battle. */
export const RECOMMENDED_ERASER: Readonly<Record<PickableCharacter, EraserKind>> = {
  knight: 'attack',
  falconer: 'heal',
  automaton: 'guard',
  priestess: 'heal',
  elk: 'attack',
  spider: 'attack',
  whelp: 'guard',
  archer: 'heal',
  sentinel: 'guard',
  bard: 'guard',
  shadow: 'attack',
}

export function faceLabel(move: Move): string {
  switch (move.kind) {
    case 'attack': {
      const target = move.target === 'single' ? 'あいて1体'
        : move.target === 'all' ? 'あいて全員'
          : `${move.target}のあいて`
      const base = move.power > 0 ? `${target}に${move.power}` : target
      switch (move.effect) {
        case 'poison': return move.power > 0 ? `${base} ＋どく` : `${target}を どくに`
        case 'sleep': return move.power > 0 ? `${base} ＋ねむり` : `${target}を ねむらせる`
        case 'drain': return `${base} ＋HPを すう`
        case 'critical': return `${base} かならず かいしん`
        case 'recoil': return `${base} じぶんにも${RECOIL_DAMAGE}`
        default: return base
      }
    }
    case 'guard': return `ガード ${move.power}`
    case 'heal': return `${move.power} かいふく`
    case 'transform': return `${CHARACTERS[move.form].name}に へんしん`
    case 'charge': return 'つぎの こうげき 2ばい'
    case 'reflect': return 'こうげきを はねかえす'
    case 'again': return 'もういちど ふる'
    case 'mimic': return 'あいての すがたを まねる'
    case 'reverse': return 'じゅんばんを ぎゃくに'
    case 'miss': return 'こうかなし'
  }
}
