export const PICKABLE_CHARACTERS = [
  'knight', 'falconer', 'automaton', 'priestess', 'elk', 'spider',
  'whelp', 'archer', 'sentinel', 'bard',
] as const

export type PickableCharacter = typeof PICKABLE_CHARACTERS[number]
type Transformation = 'dragon' | 'storm'
export type CharacterId = PickableCharacter | Transformation
export type Mark = '○' | '△' | '■'
export type Target = 'single' | 'all' | Mark

export type Move = { name: string } & (
  | { kind: 'attack'; target: Target; power: number }
  | { kind: 'guard' | 'heal'; power: number }
  | { kind: 'transform'; form: Transformation }
  | { kind: 'miss' }
)

export type Character = {
  name: string
  mark: Mark
  maxHp: number
  faces: readonly [Move, Move, Move, Move, Move, Move]
}

const attack = (name: string, target: Target, power: number): Move => ({ name, kind: 'attack', target, power })
const single = (name: string, power: number): Move => attack(name, 'single', power)
const all = (name: string, power: number): Move => attack(name, 'all', power)
const guard = (name: string, power: number): Move => ({ name, kind: 'guard', power })
const heal = (name: string, power: number): Move => ({ name, kind: 'heal', power })
const transform = (name: string, form: Transformation): Move => ({ name, kind: 'transform', form })
const miss: Move = { name: 'ミス', kind: 'miss' }

export const CHARACTERS: Readonly<Record<CharacterId, Character>> = {
  knight: {
    name: '燈騎士', mark: '○', maxHp: 12,
    faces: [
      single('ほのおぎり', 3),
      single('けんのひとふり', 2),
      attack('ひかりのつき', '○', 2),
      guard('たてのかまえ', 2),
      heal('ともしび', 1),
      miss,
    ],
  },
  falconer: {
    name: '霧羽', mark: '△', maxHp: 8,
    faces: [
      single('つばさうち', 2),
      single('きりのつき', 2),
      attack('するどいつめ', '■', 2),
      all('はねちらし', 1),
      transform('あらしのめざめ', 'storm'),
      miss,
    ],
  },
  automaton: {
    name: '磁鉄の番人', mark: '■', maxHp: 15,
    faces: [
      single('てつのこぶし', 2),
      attack('じしゃくぱんち', '■', 2),
      guard('てっぺき', 2),
      guard('てっぺき', 2),
      heal('ねじまき', 1),
      miss,
    ],
  },
  priestess: {
    name: '潮の巫女', mark: '○', maxHp: 9,
    faces: [
      single('みずのやり', 2),
      attack('うずしお', '△', 2),
      all('なみしぶき', 1),
      heal('しおのいのり', 2),
      heal('いやしのしずく', 1),
      miss,
    ],
  },
  elk: {
    name: '灰角獣', mark: '△', maxHp: 13,
    faces: [
      single('つのとっしん', 4),
      single('かけぬけ', 3),
      single('ひづめげり', 2),
      attack('はいいろのつの', '○', 2),
      all('じめんゆらし', 1),
      miss,
    ],
  },
  spider: {
    name: '真鍮蜘蛛', mark: '■', maxHp: 10,
    faces: [
      single('とびつき', 3),
      single('あしばらい', 2),
      attack('からめいと', '△', 2),
      attack('はがねのきば', '■', 2),
      all('くものす', 1),
      miss,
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
      miss,
    ],
  },
  archer: {
    name: '氷晶の射手', mark: '△', maxHp: 7,
    faces: [
      single('こおりのや', 4),
      single('ゆきのや', 3),
      single('ゆきのや', 3),
      attack('つららのや', '■', 2),
      all('やのあめ', 1),
      miss,
    ],
  },
  sentinel: {
    name: '翠苔の巨兵', mark: '■', maxHp: 16,
    faces: [
      single('いわのうで', 2),
      attack('いしつぶて', '○', 2),
      all('おおあしぶみ', 1),
      guard('いわのたて', 2),
      heal('こけのめぐみ', 2),
      miss,
    ],
  },
  bard: {
    name: '黒曜の楽師', mark: '○', maxHp: 14,
    faces: [
      single('ひびくおと', 2),
      attack('かげのねいろ', '△', 2),
      all('おとのなみ', 1),
      heal('いやしのうた', 2),
      guard('まもりのうた', 1),
      miss,
    ],
  },
  dragon: {
    name: '月蝕竜', mark: '○', maxHp: 11,
    faces: [
      single('つきのみこみ', 4),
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

export function faceLabel(move: Move): string {
  switch (move.kind) {
    case 'attack': {
      const target = move.target === 'single' ? 'あいて1体'
        : move.target === 'all' ? 'あいて全員'
          : `${move.target}のあいて`
      return `${target}に${move.power}`
    }
    case 'guard': return `ガード ${move.power}`
    case 'heal': return `${move.power} かいふく`
    case 'transform': return `${CHARACTERS[move.form].name}に へんしん`
    case 'miss': return 'こうかなし'
  }
}
