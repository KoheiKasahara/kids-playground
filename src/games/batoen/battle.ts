import { CHARACTERS, PICKABLE_CHARACTERS, type CharacterId, type Mark, type Move, type PickableCharacter } from './characters'

export const SEATS = [0, 1, 2, 3] as const
export type Seat = typeof SEATS[number]

export type Fighter = {
  seat: Seat
  character: CharacterId
  hp: number
  maxHp: number
  mark: Mark
  guard: number
}

type Roll = { faceIndex: number; move: Move }
type Impact = { seat: Seat; delta: number; blocked: number }
export type BattleEffect = { move: Move; impacts: readonly Impact[] }
type Phase =
  | { kind: 'ready' }
  | { kind: 'rolling' | 'targeting'; roll: Roll }
  | { kind: 'effect'; effect: BattleEffect }
  | { kind: 'finished'; won: boolean }

export type Battle = {
  fighters: readonly Fighter[]
  order: readonly Seat[]
  turn: Seat
  phase: Phase
}

function shuffle<T>(values: readonly T[], random: () => number): T[] {
  const result = [...values]
  for (let index = result.length - 1; index > 0; index -= 1) {
    const other = Math.floor(random() * (index + 1))
    const value = result[index]
    result[index] = result[other]
    result[other] = value
  }
  return result
}

export function createBattle(player: PickableCharacter, random = Math.random): Battle {
  const choices = [player, ...shuffle(PICKABLE_CHARACTERS.filter(id => id !== player), random).slice(0, 3)]
  // Seats run clockwise in both portrait and landscape layouts.
  const first = shuffle(SEATS, random)[0]
  const order = [...SEATS.slice(first), ...SEATS.slice(0, first)]
  return {
    fighters: SEATS.map(seat => {
      const id = choices[seat]
      const { maxHp, mark } = CHARACTERS[id]
      return { seat, character: id, hp: maxHp, maxHp, mark, guard: 0 }
    }),
    order,
    turn: order[0],
    phase: { kind: 'ready' },
  }
}

export function startRoll(battle: Battle, sample: number): Battle {
  if (battle.phase.kind !== 'ready') return battle
  const faces = CHARACTERS[battle.fighters[battle.turn].character].faces
  const faceIndex = Math.floor(sample * faces.length)
  return { ...battle, phase: { kind: 'rolling', roll: { faceIndex, move: faces[faceIndex] } } }
}

export function targetsFor(battle: Battle, move: Move): readonly Seat[] {
  if (move.kind !== 'attack') return []
  return battle.fighters
    .filter(fighter => (
      fighter.seat !== battle.turn && fighter.hp > 0 &&
      (move.target === 'single' || move.target === 'all' || fighter.mark === move.target)
    ))
    .map(fighter => fighter.seat)
}

function applyMove(battle: Battle, move: Move, targets: readonly Seat[]): Battle {
  const impacts: Impact[] = []
  const fighters = battle.fighters.map(fighter => {
    switch (move.kind) {
      case 'attack': {
        if (!targets.includes(fighter.seat)) return fighter
        const blocked = Math.min(fighter.guard, move.power)
        const damage = Math.min(fighter.hp, move.power - blocked)
        impacts.push({ seat: fighter.seat, delta: -damage, blocked })
        return { ...fighter, hp: fighter.hp - damage, guard: 0 }
      }
      case 'heal': {
        if (fighter.seat !== battle.turn) return fighter
        const healing = Math.min(fighter.maxHp - fighter.hp, move.power)
        impacts.push({ seat: fighter.seat, delta: healing, blocked: 0 })
        return { ...fighter, hp: fighter.hp + healing }
      }
      case 'guard':
        return fighter.seat === battle.turn ? { ...fighter, guard: move.power } : fighter
      case 'transform':
        return fighter.seat === battle.turn ? { ...fighter, character: move.form } : fighter
      case 'miss':
        return fighter
    }
  })
  return { ...battle, fighters, phase: { kind: 'effect', effect: { move, impacts } } }
}

export function resolveRoll(battle: Battle, cpuSample: number): Battle {
  if (battle.phase.kind !== 'rolling') return battle
  const { roll } = battle.phase
  const targets = targetsFor(battle, roll.move)
  if (roll.move.kind === 'attack' && roll.move.target === 'single' && targets.length > 1) {
    if (battle.turn === 0) return { ...battle, phase: { kind: 'targeting', roll } }
    return applyMove(battle, roll.move, [targets[Math.floor(cpuSample * targets.length)]])
  }
  return applyMove(battle, roll.move, targets)
}

export function chooseTarget(battle: Battle, seat: Seat): Battle {
  if (battle.phase.kind !== 'targeting') return battle
  const { move } = battle.phase.roll
  if (!targetsFor(battle, move).includes(seat)) return battle
  return applyMove(battle, move, [seat])
}

export function nextTurn(battle: Battle): Battle {
  if (battle.phase.kind !== 'effect') return battle
  const alive = battle.order.filter(seat => battle.fighters[seat].hp > 0)
  if (battle.fighters[0].hp === 0 || alive.length === 1) {
    return { ...battle, phase: { kind: 'finished', won: battle.fighters[0].hp > 0 } }
  }
  const next = alive[(alive.indexOf(battle.turn) + 1) % alive.length]
  return {
    ...battle,
    turn: next,
    fighters: battle.fighters.map(fighter => fighter.seat === next ? { ...fighter, guard: 0 } : fighter),
    phase: { kind: 'ready' },
  }
}
