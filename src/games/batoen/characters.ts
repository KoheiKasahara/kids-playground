export const PICKABLE_CHARACTERS = [
  'knight', 'falconer', 'automaton', 'priestess', 'elk', 'spider',
  'whelp', 'archer', 'sentinel', 'bard',
] as const

export type PickableCharacter = typeof PICKABLE_CHARACTERS[number]
type Transformation = 'dragon' | 'storm'
export type CharacterId = PickableCharacter | Transformation
export type Mark = '○' | '△' | '■'
export type Target = 'single' | 'all' | Mark

export type Move =
  | { kind: 'attack'; target: Target; power: number }
  | { kind: 'guard' | 'heal'; power: number }
  | { kind: 'transform'; form: Transformation }
  | { kind: 'miss' }

export type Character = {
  name: string
  mark: Mark
  maxHp: number
  faces: readonly [Move, Move, Move, Move, Move, Move]
}

const attack = (target: Target, power: number): Move => ({ kind: 'attack', target, power })
const single = (power: number): Move => attack('single', power)
const all = (power: number): Move => attack('all', power)
const guard = (power: number): Move => ({ kind: 'guard', power })
const heal = (power: number): Move => ({ kind: 'heal', power })
const transform = (form: Transformation): Move => ({ kind: 'transform', form })
const miss: Move = { kind: 'miss' }

export const CHARACTERS: Readonly<Record<CharacterId, Character>> = {
  knight: {
    name: '燈騎士', mark: '○', maxHp: 12,
    faces: [single(3), single(2), attack('○', 2), guard(2), heal(1), miss],
  },
  falconer: {
    name: '霧羽', mark: '△', maxHp: 8,
    faces: [single(2), single(2), attack('■', 2), all(1), transform('storm'), miss],
  },
  automaton: {
    name: '磁鉄の番人', mark: '■', maxHp: 15,
    faces: [single(2), attack('■', 2), guard(2), guard(2), heal(1), miss],
  },
  priestess: {
    name: '潮の巫女', mark: '○', maxHp: 9,
    faces: [single(2), attack('△', 2), all(1), heal(2), heal(1), miss],
  },
  elk: {
    name: '灰角獣', mark: '△', maxHp: 13,
    faces: [single(4), single(3), single(2), attack('○', 2), all(1), miss],
  },
  spider: {
    name: '真鍮蜘蛛', mark: '■', maxHp: 10,
    faces: [single(3), single(2), attack('△', 2), attack('■', 2), all(1), miss],
  },
  whelp: {
    name: '月喰いの幼竜', mark: '○', maxHp: 11,
    faces: [single(3), single(1), attack('○', 2), all(1), transform('dragon'), miss],
  },
  archer: {
    name: '氷晶の射手', mark: '△', maxHp: 7,
    faces: [single(4), single(3), single(3), attack('■', 2), all(1), miss],
  },
  sentinel: {
    name: '翠苔の巨兵', mark: '■', maxHp: 16,
    faces: [single(2), attack('○', 2), all(1), guard(2), heal(2), miss],
  },
  bard: {
    name: '黒曜の楽師', mark: '○', maxHp: 14,
    faces: [single(2), attack('△', 2), all(1), heal(2), guard(1), miss],
  },
  dragon: {
    name: '月蝕竜', mark: '○', maxHp: 11,
    faces: [single(4), single(3), attack('○', 3), all(2), guard(2), miss],
  },
  storm: {
    name: '嵐羽', mark: '△', maxHp: 8,
    faces: [single(3), single(3), attack('■', 3), all(2), heal(1), miss],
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
    case 'miss': return 'ミス'
  }
}
