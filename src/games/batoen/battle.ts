import { CHARACTERS, ERASERS, PICKABLE_CHARACTERS, RECOMMENDED_ERASER, RECOIL_DAMAGE, type CharacterId, type EraserKind, type Mark, type Move, type PickableCharacter } from './characters'

export const SEATS = [0, 1, 2, 3] as const
export type Seat = typeof SEATS[number]

/** こうげきが かいしんに なる確率（ねらいうち の面は かならず かいしん）。 */
export const CRITICAL_CHANCE = 1 / 8
/** どくが つづく 自分の手番の数。 */
export const POISON_TURNS = 3
/** えんぴつが たって とまる 確率。けしごむは たたない。 */
export const STAND_CHANCE = 1 / 40
/** ピンチで かくせいする HPの わりあい（さいだいHPの 1/3 いか）。 */
export const AWAKEN_RATIO = 1 / 3
/** かくせいで いりょくが あがる こうげきの 回数と、あがる いりょく。 */
export const AWAKEN_ATTACKS = 3
export const AWAKEN_BONUS = 1

export type Fighter = {
  seat: Seat
  character: CharacterId
  hp: number
  maxHp: number
  mark: Mark
  guard: number
  /** のこりの どくの回数。手番のはじめに 1ダメージ（どくでは HP1より へらない）。 */
  poison: number
  /** つぎの 自分の手番を 1回 やすむ。 */
  asleep: boolean
  /** つぎの こうげきの いりょくが あがる。 */
  charged: boolean
  /** つぎに うける こうげきを はねかえす。自分の手番が くると きえる。 */
  reflect: boolean
  /** ピンチの かくせいを もう つかった。1たいせんに 1回だけ。 */
  awakened: boolean
  /** かくせいで いりょくが あがる のこりの こうげき回数。 */
  awake: number
  eraserKind: EraserKind
  /** 1回だけ ふれる けしごむが まだ 手もとに ある。 */
  eraser: boolean
}

export type Tool = 'pencil' | 'eraser'
/** じっさいに ふった もの。えんぴつか、けしごむの しゅるい。 */
export type RolledItem = 'pencil' | EraserKind
/** `standing` は えんぴつが たった とき。`faceIndex` は ころがる 見た目にだけ つかう。 */
type Roll = { tool: RolledItem; faceIndex: number; move: Move; critical: boolean; standing: boolean }
type Condition = 'poison' | 'sleep'
export type Impact = {
  seat: Seat
  delta: number
  blocked: number
  /** こうげきを はねかえした席。 */
  reflected?: boolean
  /** あらたに かかった じょうたい。 */
  condition?: Condition
  /** この こうかで ピンチに なって かくせいした。 */
  awakened?: boolean
}
export type BattleEffect = {
  move: Move
  impacts: readonly Impact[]
  critical?: boolean
  /** 手番の はじめに おきた どく・ねむり。わざの 結果では ない。 */
  status?: Condition
  /** えんぴつが たって でた とくべつな こうげき。 */
  standing?: boolean
}
type Phase =
  | { kind: 'ready' }
  | { kind: 'rolling' | 'targeting'; roll: Roll }
  | { kind: 'effect'; effect: BattleEffect }
  | { kind: 'finished'; won: boolean }

export type Battle = {
  fighters: readonly Fighter[]
  order: readonly Seat[]
  turn: Seat
  /** 1 は とけいまわり、-1 は はんたいまわり。じゅんばん ぎゃくてんで かわる。 */
  direction: 1 | -1
  phase: Phase
}

export const POISON_TICK: Move = { name: 'どくの ダメージ', kind: 'miss' }
export const SLEEP_SKIP: Move = { name: 'ぐうぐう… 1回 おやすみ', kind: 'miss' }
/** えんぴつが たった ときの とくべつな こうげき。 */
export const STAND_MOVE: Move = { name: 'えんぴつが たった！', kind: 'attack', target: 'all', power: 3 }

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

export function createFighter(seat: Seat, id: PickableCharacter, eraserKind = RECOMMENDED_ERASER[id]): Fighter {
  const { maxHp, mark } = CHARACTERS[id]
  return {
    seat, character: id, hp: maxHp, maxHp, mark, guard: 0, poison: 0, asleep: false, charged: false, reflect: false,
    awakened: false, awake: 0,
    eraserKind, eraser: true,
  }
}

export function createBattle(player: PickableCharacter, random = Math.random, eraser = RECOMMENDED_ERASER[player]): Battle {
  const choices = [player, ...shuffle(PICKABLE_CHARACTERS.filter(id => id !== player), random).slice(0, 3)]
  // Seats run clockwise in both portrait and landscape layouts.
  const first = shuffle(SEATS, random)[0]
  const order = [...SEATS.slice(first), ...SEATS.slice(0, first)]
  return {
    fighters: SEATS.map(seat => seat === 0 ? createFighter(seat, player, eraser) : createFighter(seat, choices[seat])),
    order,
    turn: order[0],
    direction: 1,
    phase: { kind: 'ready' },
  }
}

export function facesFor(character: CharacterId, item: RolledItem): readonly Move[] {
  return item === 'pencil' ? CHARACTERS[character].faces : ERASERS[item].faces
}

/**
 * えんぴつか けしごむを ふる。`sample` で面を、`criticalSample` で かいしんかどうかを、
 * `standSample` で えんぴつが たつかどうかを きめる。けしごむは 1回 ふると なくなる。
 */
export function startRoll(battle: Battle, sample: number, criticalSample = 1, tool: Tool = 'pencil', standSample = 1): Battle {
  if (battle.phase.kind !== 'ready') return battle
  const fighter = battle.fighters[battle.turn]
  if (tool === 'eraser' && !fighter.eraser) return battle
  const item: RolledItem = tool === 'eraser' ? fighter.eraserKind : 'pencil'
  const faces = facesFor(fighter.character, item)
  const faceIndex = Math.floor(sample * faces.length)
  const standing = item === 'pencil' && standSample < STAND_CHANCE
  const move = standing ? STAND_MOVE : faces[faceIndex]
  const critical = !standing && move.kind === 'attack' && move.power > 0 &&
    (move.effect === 'critical' || criticalSample < CRITICAL_CHANCE)
  return {
    ...battle,
    fighters: tool === 'eraser' ? updateFighter(battle, fighter.seat, { eraser: false }) : battle.fighters,
    phase: { kind: 'rolling', roll: { tool: item, faceIndex, move, critical, standing } },
  }
}

/** CPUは HPが はんぶん いかに なるまで けしごむを とっておく。 */
export function cpuTool(battle: Battle): Tool {
  const fighter = battle.fighters[battle.turn]
  return fighter.eraser && fighter.hp * 2 <= fighter.maxHp ? 'eraser' : 'pencil'
}

export function targetsFor(battle: Battle, move: Move): readonly Seat[] {
  if (move.kind !== 'attack' && move.kind !== 'mimic') return []
  const target = move.kind === 'attack' ? move.target : 'single'
  return battle.fighters
    .filter(fighter => (
      fighter.seat !== battle.turn && fighter.hp > 0 &&
      (target === 'single' || target === 'all' || fighter.mark === target)
    ))
    .map(fighter => fighter.seat)
}

const choosesOne = (move: Move) => move.kind === 'mimic' || (move.kind === 'attack' && move.target === 'single')

/**
 * いりょく。かくせいちゅうは もとの いりょくに +1 し、
 * かいしんと ちからためは それぞれ その いりょくを 1回ぶん たす。
 */
export function attackPower(power: number, critical: boolean, charged: boolean, awake = false): number {
  if (power === 0) return 0
  return (power + (awake ? AWAKEN_BONUS : 0)) * (1 + Number(critical) + Number(charged))
}

/** HPが へって ピンチに なった人を 1回だけ かくせいさせ、その席の こうかに しるしを つける。 */
function awaken(before: readonly Fighter[], fighters: Fighter[], impacts: Impact[]) {
  for (const [seat, fighter] of fighters.entries()) {
    const pinch = fighter.hp > 0 && fighter.hp <= fighter.maxHp * AWAKEN_RATIO
    if (fighter.awakened || !pinch || fighter.hp >= before[seat].hp) continue
    fighters[seat] = { ...fighter, awakened: true, awake: AWAKEN_ATTACKS }
    const index = impacts.findIndex(impact => impact.seat === fighter.seat)
    if (index >= 0) impacts[index] = { ...impacts[index], awakened: true }
    else impacts.push({ seat: fighter.seat, delta: 0, blocked: 0, awakened: true })
  }
}

function afflict(fighter: Fighter, condition: Condition | undefined): Fighter {
  if (!condition || fighter.hp === 0) return fighter
  return condition === 'poison' ? { ...fighter, poison: POISON_TURNS } : { ...fighter, asleep: true }
}

function applyAttack(
  battle: Battle, move: Extract<Move, { kind: 'attack' }>, targets: readonly Seat[], critical: boolean, standing: boolean,
): Battle {
  const fighters = [...battle.fighters]
  let attacker = fighters[battle.turn]
  const power = attackPower(move.power, critical, attacker.charged, attacker.awake > 0)
  const condition = move.effect === 'poison' || move.effect === 'sleep' ? move.effect : undefined
  if (move.power > 0 && targets.length > 0) attacker = { ...attacker, charged: false, awake: Math.max(0, attacker.awake - 1) }
  const impacts: Impact[] = []
  let dealt = 0
  let bounced = 0
  let bouncedCondition: Condition | undefined
  for (const seat of targets) {
    const fighter = fighters[seat]
    if (fighter.reflect) {
      // The whole attack, conditions included, turns back on the attacker.
      fighters[seat] = { ...fighter, reflect: false }
      impacts.push({ seat, delta: 0, blocked: 0, reflected: true })
      const damage = Math.min(attacker.hp, power)
      attacker = afflict({ ...attacker, hp: attacker.hp - damage }, condition)
      bounced += damage
      bouncedCondition = condition ?? bouncedCondition
      continue
    }
    const blocked = critical ? 0 : Math.min(fighter.guard, power)
    const damage = Math.min(fighter.hp, power - blocked)
    const hit = afflict({ ...fighter, hp: fighter.hp - damage, guard: power > 0 ? 0 : fighter.guard }, condition)
    fighters[seat] = hit
    dealt += damage
    impacts.push({ seat, delta: -damage, blocked, ...(condition && hit.hp > 0 ? { condition } : {}) })
  }
  const healing = move.effect === 'drain' && attacker.hp > 0 ? Math.min(attacker.maxHp - attacker.hp, dealt) : 0
  // A reckless blow costs its user only when it lands on someone, and never fells them.
  const landed = impacts.some(impact => !impact.reflected)
  const recoil = move.effect === 'recoil' && landed && attacker.hp > 1 ? Math.min(RECOIL_DAMAGE, attacker.hp - 1) : 0
  attacker = { ...attacker, hp: attacker.hp + healing - recoil }
  fighters[battle.turn] = attacker
  if (bounced > 0 || healing > 0 || recoil > 0 || bouncedCondition) {
    impacts.push({
      seat: battle.turn, delta: healing - bounced - recoil, blocked: 0,
      ...(bouncedCondition && attacker.hp > 0 ? { condition: bouncedCondition } : {}),
    })
  }
  awaken(battle.fighters, fighters, impacts)
  return {
    ...battle,
    fighters,
    phase: { kind: 'effect', effect: { move, impacts, ...(critical ? { critical } : {}), ...(standing ? { standing } : {}) } },
  }
}

function applyMove(battle: Battle, move: Move, targets: readonly Seat[], critical = false, standing = false): Battle {
  if (move.kind === 'attack') return applyAttack(battle, move, targets, critical, standing)
  const impacts: Impact[] = []
  const self = battle.fighters[battle.turn]
  let changed: Fighter = self
  switch (move.kind) {
    case 'heal': {
      const healing = Math.min(self.maxHp - self.hp, move.power)
      impacts.push({ seat: self.seat, delta: healing, blocked: 0 })
      changed = { ...self, hp: self.hp + healing }
      break
    }
    case 'guard': changed = { ...self, guard: move.power }; break
    case 'transform': changed = { ...self, character: move.form }; break
    case 'charge': changed = { ...self, charged: true }; break
    case 'reflect': changed = { ...self, reflect: true }; break
    case 'mimic': if (targets[0] !== undefined) changed = { ...self, character: battle.fighters[targets[0]].character }; break
    case 'again':
    case 'reverse':
    case 'miss':
      break
  }
  const fighters = battle.fighters.map(fighter => fighter.seat === self.seat ? changed : fighter)
  const direction = move.kind === 'reverse' ? -battle.direction as Battle['direction'] : battle.direction
  return { ...battle, fighters, direction, phase: { kind: 'effect', effect: { move, impacts } } }
}

export function resolveRoll(battle: Battle, cpuSample: number): Battle {
  if (battle.phase.kind !== 'rolling') return battle
  const { roll } = battle.phase
  const targets = targetsFor(battle, roll.move)
  if (choosesOne(roll.move) && targets.length > 1) {
    if (battle.turn === 0) return { ...battle, phase: { kind: 'targeting', roll } }
    return applyMove(battle, roll.move, [targets[Math.floor(cpuSample * targets.length)]], roll.critical)
  }
  return applyMove(battle, roll.move, targets, roll.critical, roll.standing)
}

export function chooseTarget(battle: Battle, seat: Seat): Battle {
  if (battle.phase.kind !== 'targeting') return battle
  const { move, critical } = battle.phase.roll
  if (!targetsFor(battle, move).includes(seat)) return battle
  return applyMove(battle, move, [seat], critical)
}

function updateFighter(battle: Battle, seat: Seat, changes: Partial<Fighter>): readonly Fighter[] {
  return battle.fighters.map(fighter => fighter.seat === seat ? { ...fighter, ...changes } : fighter)
}

/** 手番の はじめに どく → ねむり の順で じょうたいを あつかう。 */
function beginTurn(battle: Battle, seat: Seat, checkPoison: boolean): Battle {
  const fighter = battle.fighters[seat]
  if (checkPoison && fighter.poison > 0) {
    const damage = fighter.hp > 1 ? 1 : 0
    const fighters = [...updateFighter(battle, seat, { hp: fighter.hp - damage, poison: fighter.poison - 1 })]
    const impacts: Impact[] = [{ seat, delta: -damage, blocked: 0 }]
    awaken(battle.fighters, fighters, impacts)
    return {
      ...battle,
      turn: seat,
      fighters,
      phase: { kind: 'effect', effect: { move: POISON_TICK, impacts, status: 'poison' } },
    }
  }
  if (fighter.asleep) {
    return {
      ...battle,
      turn: seat,
      fighters: updateFighter(battle, seat, { asleep: false }),
      phase: { kind: 'effect', effect: { move: SLEEP_SKIP, impacts: [], status: 'sleep' } },
    }
  }
  return { ...battle, turn: seat, phase: { kind: 'ready' } }
}

export function nextTurn(battle: Battle): Battle {
  if (battle.phase.kind !== 'effect') return battle
  const { effect } = battle.phase
  const alive = battle.order.filter(seat => battle.fighters[seat].hp > 0)
  if (battle.fighters[0].hp === 0 || alive.length <= 1) {
    return { ...battle, phase: { kind: 'finished', won: battle.fighters[0].hp > 0 } }
  }
  const current = battle.fighters[battle.turn]
  if (current.hp > 0 && effect.status === 'poison') return beginTurn(battle, battle.turn, false)
  if (current.hp > 0 && !effect.status && effect.move.kind === 'again') return { ...battle, phase: { kind: 'ready' } }
  // Walk in the current direction from the current seat so a fighter felled on its own turn still passes on.
  const start = battle.order.indexOf(battle.turn)
  const size = battle.order.length
  const next = [1, 2, 3].map(step => battle.order[((start + step * battle.direction) % size + size) % size])
    .find(seat => battle.fighters[seat].hp > 0) as Seat
  return beginTurn({ ...battle, fighters: updateFighter(battle, next, { guard: 0, reflect: false }) }, next, true)
}
