// コロコロ・モンバトルの すすみかた。乱数は ひきすうで うけとり、画面や 時間には ふれない。
import {
  DICE_STYLES, EVOLVE_DIE_FACES, EVOLVE_HEAL, EVOLVE_HIT_FACES, EVOLVED_MAX_HP, ORIENTATIONS, START_HP, WEAK_BONUS, WEAKNESS,
  diceStyleById, formOf, monsterById,
  type DiceStyleId, type EnergyFace, type Form, type MonsterId, type Move, type Orientation,
} from './data'

export type Rng = () => number
export type Side = 'player' | 'cpu'
export const other = (side: Side): Side => side === 'player' ? 'cpu' : 'player'

export type Fighter = {
  monster: MonsterId
  diceStyle: DiceStyleId
  evolved: boolean
  hp: number
  maxHp: number
  /** つぎに うける ダメージを へらす かず。 */
  guard: number
  /** まえの 番に えらんだ ワザ（しんか した 番は null）。 */
  lastMove: number | null
  /** おなじ ワザを つづけて えらべるか（かんたん設定の プレイヤー）。 */
  allowRepeat: boolean
  /** しんかダイスで しっぱい した かず。 */
  evolveFails: number
  /** おわった じぶんの 番の かず。 */
  turnsTaken: number
}

export type Battle = {
  fighters: Record<Side, Fighter>
  first: Side
  turn: Side
  winner: Side | null
}

export type FighterSetup = { monster: MonsterId; diceStyle: DiceStyleId; allowRepeat?: boolean }

export function createBattle(player: FighterSetup, cpu: FighterSetup, first: Side): Battle {
  const fighter = (s: FighterSetup): Fighter => ({
    monster: s.monster, diceStyle: s.diceStyle, evolved: false, hp: START_HP, maxHp: START_HP, guard: 0,
    lastMove: null, allowRepeat: s.allowRepeat ?? false, evolveFails: 0, turnsTaken: 0,
  })
  return { fighters: { player: fighter(player), cpu: fighter(cpu) }, first, turn: first, winner: null }
}

export function currentForm(f: Fighter): Form {
  return formOf(f.monster, f.evolved)
}

/** この 番に ふる エネルギーダイスの かず（さいしょの 番の 先攻だけ すくない）。 */
export function energyDiceCount(battle: Battle, side: Side = battle.turn): number {
  return side === battle.first && battle.fighters[side].turnsTaken === 0 ? 2 : 3
}

/** えらべる ワザの ばんごう。 */
export function usableMoves(f: Fighter): number[] {
  return currentForm(f).moves.map((_, i) => i).filter(i => f.allowRepeat || i !== f.lastMove)
}

export function canEvolve(f: Fighter): boolean {
  return !f.evolved && f.turnsTaken >= 1
}

/** しんかダイスの あたりの 面の かず。 */
export function evolveHitFaces(f: Fighter): number {
  return EVOLVE_HIT_FACES[Math.min(f.evolveFails, EVOLVE_HIT_FACES.length - 1)]
}

export function evolveChance(f: Fighter): number {
  return evolveHitFaces(f) / EVOLVE_DIE_FACES
}

export function isSuccess(move: Pick<Move, 'own' | 'star'>, own: number, star: number): boolean {
  return own >= move.own && own + star >= move.own + move.star
}

/** ダイスの 出目を ぜんぶ かぞえて だした、ワザが きまる たしかさ（0〜1）。 */
export function successChance(faces: readonly EnergyFace[], count: number, move: Pick<Move, 'own' | 'star'>): number {
  let ok = 0
  let total = 0
  const walk = (k: number, own: number, star: number) => {
    if (k === count) {
      total += 1
      if (isSuccess(move, own, star)) ok += 1
      return
    }
    for (const f of faces) walk(k + 1, own + f.own, star + f.star)
  }
  walk(0, 0, 0)
  return total ? ok / total : 0
}

export function moveChance(battle: Battle, side: Side, moveIndex: number): number {
  const f = battle.fighters[side]
  return successChance(diceStyleById(f.diceStyle).faces, energyDiceCount(battle, side), currentForm(f).moves[moveIndex])
}

/** エネルギーダイスを ふる。かえすのは 面の ばんごう。 */
export function rollEnergy(styleId: DiceStyleId, count: number, rng: Rng): number[] {
  const faces = diceStyleById(styleId).faces
  return Array.from({ length: count }, () => Math.min(faces.length - 1, Math.floor(rng() * faces.length)))
}

export function rollOrientation(odds: readonly number[], rng: Rng): Orientation {
  const total = odds.reduce((a, b) => a + b, 0)
  let r = rng() * total
  for (let i = 0; i < ORIENTATIONS.length; i++) {
    r -= odds[i] ?? 0
    if (r < 0) return ORIENTATIONS[i]
  }
  return ORIENTATIONS[ORIENTATIONS.length - 1]
}

/** しんかダイスの 出目（0〜5）。 */
export function rollEvolveDie(rng: Rng): number {
  return Math.min(EVOLVE_DIE_FACES - 1, Math.floor(rng() * EVOLVE_DIE_FACES))
}

export function countEnergy(styleId: DiceStyleId, faceIndexes: readonly number[]) {
  const faces = diceStyleById(styleId).faces
  return faceIndexes.reduce((acc, i) => ({ own: acc.own + faces[i].own, star: acc.star + faces[i].star }), { own: 0, star: 0 })
}

export function isWeakAgainst(attacker: MonsterId, defender: MonsterId): boolean {
  return WEAKNESS[monsterById(defender).type] === monsterById(attacker).type
}

export type MoveResult = {
  kind: 'move'
  side: Side
  moveIndex: number
  move: Move
  energy: number[]
  orientation: Orientation
  own: number
  star: number
  success: boolean
  /** むきの おまけが ついたか。 */
  bonus: boolean
  weak: boolean
  /** あいてに あたった ダメージ（ガードで へった あと）。 */
  damage: number
  /** ガードで へった ぶん。 */
  blocked: number
  healed: number
  guarded: number
  recoil: number
}

export type EvolveResult = { kind: 'evolve'; side: Side; roll: number; hitFaces: number; success: boolean; healed: number }

const clampHp = (hp: number, max: number) => Math.max(0, Math.min(max, hp))

/** ワザの けっかを きめる。出目は さきに ふって わたす（えんしゅつで 出目を かえないため）。 */
export function resolveMove(battle: Battle, moveIndex: number, energy: number[], orientation: Orientation): { battle: Battle; result: MoveResult } {
  if (battle.winner) throw new Error('battle is over')
  const side = battle.turn
  const foe = other(side)
  const me = { ...battle.fighters[side] }
  const you = { ...battle.fighters[foe] }
  const move = currentForm(me).moves[moveIndex]
  if (!move || !usableMoves(me).includes(moveIndex)) throw new Error(`move ${moveIndex} is not usable`)

  const { own, star } = countEnergy(me.diceStyle, energy)
  const success = isSuccess(move, own, star)
  const bonus = success && move.orientations.includes(orientation)
  const weak = success && move.damage > 0 && isWeakAgainst(me.monster, you.monster)
  const effects = success ? [...(move.base ? [move.base] : []), ...(bonus ? [move.bonus] : [])] : []
  const sum = (kind: string) => effects.filter(e => e.kind === kind).reduce((a, e) => a + e.value, 0)

  let damage = 0
  let blocked = 0
  if (success) {
    const raw = move.damage + (weak ? WEAK_BONUS : 0) + sum('plus')
    if (raw > 0) {
      blocked = Math.min(raw, you.guard)
      damage = raw - blocked
      you.guard = 0
      you.hp = clampHp(you.hp - damage, you.maxHp)
    }
  }
  const beforeHeal = me.hp
  me.hp = clampHp(me.hp + sum('heal'), me.maxHp)
  const healed = me.hp - beforeHeal
  const guarded = sum('guard')
  if (guarded > 0) me.guard = Math.max(me.guard, guarded)
  const recoil = Math.min(me.hp, sum('recoil'))
  me.hp -= recoil

  me.lastMove = moveIndex
  me.turnsTaken += 1
  const fighters = { ...battle.fighters, [side]: me, [foe]: you } as Record<Side, Fighter>
  // あいてが たおれたら こうげきした がわの かち（りょうほう 0 でも）。
  const winner: Side | null = you.hp <= 0 ? side : me.hp <= 0 ? foe : null
  return {
    battle: { ...battle, fighters, turn: winner ? side : foe, winner },
    result: { kind: 'move', side, moveIndex, move, energy, orientation, own, star, success, bonus, weak, damage, blocked, healed, guarded, recoil },
  }
}

/** しんかダイスの けっかを きめる。roll は 0〜5 で、あたりの 面の かずより 小さければ せいこう。 */
export function resolveEvolve(battle: Battle, roll: number): { battle: Battle; result: EvolveResult } {
  if (battle.winner) throw new Error('battle is over')
  const side = battle.turn
  const me = { ...battle.fighters[side] }
  if (!canEvolve(me)) throw new Error('cannot evolve now')
  const hitFaces = evolveHitFaces(me)
  const success = roll < hitFaces
  let healed = 0
  if (success) {
    me.evolved = true
    me.maxHp = EVOLVED_MAX_HP
    const before = me.hp
    me.hp = Math.min(EVOLVED_MAX_HP, me.hp + EVOLVE_HEAL)
    healed = me.hp - before
  } else {
    me.evolveFails += 1
  }
  me.lastMove = null
  me.turnsTaken += 1
  const fighters = { ...battle.fighters, [side]: me } as Record<Side, Fighter>
  return { battle: { ...battle, fighters, turn: other(side) }, result: { kind: 'evolve', side, roll, hitFaces, success, healed } }
}

export const DICE_STYLE_IDS: readonly DiceStyleId[] = DICE_STYLES.map(s => s.id)
