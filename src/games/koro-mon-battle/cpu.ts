// CPU の えらびかた。やさしい＝だいたい てきとう、ふつう＝きまりやすさを みる、つよい＝みこみを ぜんぶ くらべる。
import { WEAK_BONUS, diceStyleById, monsterById, ORIENTATIONS, type DiceStyleId, type MonsterId, type Move } from './data'
import {
  canEvolve, currentForm, energyDiceCount, evolveChance, isWeakAgainst, other, successChance, usableMoves,
  type Battle, type Rng, type Side,
} from './rules'

export type CpuLevel = 'easy' | 'normal' | 'hard'
export const CPU_LEVELS: readonly CpuLevel[] = ['easy', 'normal', 'hard']
export const CPU_LEVEL_LABEL: Record<CpuLevel, string> = { easy: 'やさしい', normal: 'ふつう', hard: 'つよい' }
export function isCpuLevel(value: unknown): value is CpuLevel {
  return value === 'easy' || value === 'normal' || value === 'hard'
}

export type CpuAction = { kind: 'move'; index: number } | { kind: 'evolve' }

const pickOne = <T,>(list: readonly T[], rng: Rng): T => list[Math.min(list.length - 1, Math.floor(rng() * list.length))]

function orientationChance(odds: readonly number[], move: Move) {
  const total = odds.reduce((a, b) => a + b, 0)
  return move.orientations.reduce((a, o) => a + (odds[ORIENTATIONS.indexOf(o)] ?? 0), 0) / total
}

/** ワザが きまったときの あいてへの ダメージ（ガード こみ）と、じぶんへの こうか。 */
function moveOutcome(battle: Battle, side: Side, move: Move, withBonus: boolean) {
  const me = battle.fighters[side]
  const you = battle.fighters[other(side)]
  const effects = [...(move.base ? [move.base] : []), ...(withBonus ? [move.bonus] : [])]
  const sum = (kind: string) => effects.filter(e => e.kind === kind).reduce((a, e) => a + e.value, 0)
  const raw = move.damage > 0 || sum('plus') > 0
    ? move.damage + (move.damage > 0 && isWeakAgainst(me.monster, you.monster) ? WEAK_BONUS : 0) + sum('plus')
    : 0
  const damage = Math.max(0, raw - you.guard)
  const heal = Math.min(me.maxHp - me.hp, sum('heal'))
  return { damage, heal, guard: sum('guard'), recoil: sum('recoil'), ko: damage >= you.hp }
}

/** ワザの みこみ点。つよい CPU が つかう。 */
export function moveValue(battle: Battle, side: Side, index: number): number {
  const me = battle.fighters[side]
  const form = currentForm(me)
  const move = form.moves[index]
  const p = successChance(diceStyleById(me.diceStyle).faces, energyDiceCount(battle, side), move)
  const q = orientationChance(form.odds, move)
  const value = (withBonus: boolean) => {
    const o = moveOutcome(battle, side, move, withBonus)
    // たおせるなら とても たかく、じぶんが たおれる はんどうは さける。
    if (o.ko) return 1000
    if (o.recoil >= me.hp) return -50
    return o.damage + o.heal * .8 + o.guard * .5 - o.recoil * .7
  }
  return p * ((1 - q) * value(false) + q * value(true))
}

/** あいてが つぎの 番に だしそうな いちばん 大きい ダメージ（みこみ）。 */
function threat(battle: Battle, side: Side): number {
  const foe = other(side)
  const you = battle.fighters[foe]
  const form = currentForm(you)
  const faces = diceStyleById(you.diceStyle).faces
  return Math.max(0, ...form.moves.map(m => {
    const p = successChance(faces, 3, m)
    const dmg = m.damage > 0 ? m.damage + (isWeakAgainst(you.monster, battle.fighters[side].monster) ? WEAK_BONUS : 0) : 0
    return p >= .5 ? dmg : 0
  }))
}

export function chooseCpuAction(battle: Battle, level: CpuLevel, rng: Rng, side: Side = 'cpu'): CpuAction {
  const me = battle.fighters[side]
  const moves = usableMoves(me)
  const form = currentForm(me)
  const faces = diceStyleById(me.diceStyle).faces
  const n = energyDiceCount(battle, side)
  const chance = (i: number) => successChance(faces, n, form.moves[i])
  const evolvable = canEvolve(me)

  if (level === 'easy') {
    if (evolvable && me.hp < me.maxHp / 2 && rng() < .6) return { kind: 'evolve' }
    if (rng() < .7) return { kind: 'move', index: pickOne(moves, rng) }
    const best = moves.reduce((a, b) => chance(b) > chance(a) ? b : a)
    return { kind: 'move', index: best }
  }

  if (level === 'normal') {
    const score = (i: number) => chance(i) * (form.moves[i].damage + 10)
    const best = moves.reduce((a, b) => score(b) > score(a) ? b : a)
    const you = battle.fighters[other(side)]
    const canFinish = chance(best) >= .5 && form.moves[best].damage >= you.hp
    const bigMoveUnlikely = moves.every(i => form.moves[i].own + form.moves[i].star < 3 || chance(i) < .5)
    if (evolvable && !canFinish && bigMoveUnlikely && rng() < .7) return { kind: 'evolve' }
    return { kind: 'move', index: best }
  }

  const values = moves.map(i => ({ i, v: moveValue(battle, side, i) }))
  const best = values.reduce((a, b) => b.v > a.v ? b : a)
  if (evolvable) {
    const koSoon = me.hp <= threat(battle, side)
    const p = evolveChance(me)
    // しんかで ふえる HP と つよい ワザの ねうちを、いまの いちばん よい ワザと くらべる。
    const evolveValue = p * (Math.min(me.maxHp + 40, me.hp + 40) - me.hp + 30)
    // たおせる みこみが はんぶん いじょう あれば、しんかより こうげき。
    const likelyKo = best.v >= 500
    if (!likelyKo && (koSoon || evolveValue > best.v)) return { kind: 'evolve' }
  }
  return { kind: 'move', index: best.i }
}

/** CPU の ダイスのかた。つよい ときだけ、ワザに あう ほうを えらぶ。 */
export function chooseCpuDiceStyle(monster: MonsterId, level: CpuLevel): DiceStyleId {
  if (level !== 'hard') return 'antei'
  const moves = monsterById(monster).moves
  const score = (id: DiceStyleId) => moves.reduce((a, m) => a + successChance(diceStyleById(id).faces, 3, m) * m.damage, 0)
  return score('ippatsu') > score('antei') ? 'ippatsu' : 'antei'
}
