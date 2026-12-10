import { describe, expect, it } from 'vitest'
import { chooseTarget, createBattle, nextTurn, resolveRoll, SEATS, startRoll, targetsFor, type Battle, type Fighter, type Seat } from './battle'
import { CHARACTERS, PICKABLE_CHARACTERS, type CharacterId } from './characters'
import { CHARACTER_ART } from './art'

const noSwap = () => .999
const sampleFace = (face: number) => (face + .5) / 6

function encounter(...ids: [CharacterId, CharacterId, CharacterId, CharacterId]): Battle {
  const battle = createBattle('whelp', noSwap)
  return {
    ...battle,
    fighters: battle.fighters.map(fighter => {
      const character = ids[fighter.seat]
      const { mark, maxHp } = CHARACTERS[character]
      return { ...fighter, character, mark, maxHp, hp: maxHp }
    }),
  }
}

function condition(battle: Battle, seat: Seat, changes: Partial<Fighter>): Battle {
  return { ...battle, fighters: battle.fighters.map(fighter => fighter.seat === seat ? { ...fighter, ...changes } : fighter) }
}

const useFace = (battle: Battle, face: number, cpuSample = 0) => resolveRoll(startRoll(battle, sampleFace(face)), cpuSample)

describe('バトエンのキャラと六面', () => {
  it('10体と変身先に絵と6つの面があり、編成と手番に重複がない', () => {
    expect(new Set(PICKABLE_CHARACTERS).size).toBe(10)
    expect(new Set(PICKABLE_CHARACTERS.map(id => CHARACTERS[id].maxHp)).size).toBe(10)
    for (const [id, character] of Object.entries(CHARACTERS)) {
      expect(CHARACTER_ART[id as CharacterId]).toMatch(/\.webp$/)
      expect(character.faces).toHaveLength(6)
      for (const move of character.faces) {
        expect(move.name.trim()).not.toBe('')
        if (move.kind !== 'transform') continue
        const form = CHARACTERS[move.form]
        expect(PICKABLE_CHARACTERS).not.toContain(move.form)
        expect([form.mark, form.maxHp]).toEqual([character.mark, character.maxHp])
      }
    }
    const battle = createBattle('whelp', () => 0)
    expect(battle.fighters[0].character).toBe('whelp')
    expect(new Set(battle.fighters.map(fighter => fighter.character)).size).toBe(4)
    expect([...battle.order].sort()).toEqual(SEATS)
    expect(battle.turn).toBe(battle.order[0])
  })

  it('各面に等幅の乱数を割り当て、一度振った面を二重入力で変えない', () => {
    const battle = encounter('whelp', 'knight', 'bard', 'automaton')
    for (const [index, move] of CHARACTERS.whelp.faces.entries()) {
      const rolled = startRoll(battle, sampleFace(index))
      expect(rolled.phase).toEqual({ kind: 'rolling', roll: { faceIndex: index, move } })
      expect(startRoll(rolled, 0)).toBe(rolled)
    }
  })
})

describe('4人たいせん', () => {
  it('最初の席から時計回りに一周し、倒れた席を飛ばす', () => {
    for (const sample of [0, .25, .5, .75, .999]) {
      const battle = createBattle('whelp', () => sample)
      const effect = { kind: 'effect', effect: { move: CHARACTERS.whelp.faces[5], impacts: [] } } as const
      let current: Battle = battle
      for (let step = 1; step <= 4; step++) {
        current = nextTurn({ ...current, phase: effect })
        expect(current.turn).toBe((battle.turn + step) % 4)
      }
      const defeated = ((battle.turn + 1) % 4) as Seat
      current = nextTurn({ ...condition(battle, defeated, { hp: 0 }), phase: effect })
      if (defeated === 0) expect(current.phase).toEqual({ kind: 'finished', won: false })
      else expect(current.turn).toBe((battle.turn + 2) % 4)
    }
  })

  it('○の複数の相手だけに当たり、使用者と異なる属性は外す', () => {
    const battle = encounter('whelp', 'knight', 'bard', 'automaton')
    const result = useFace(battle, 2)
    expect(result.fighters.map(fighter => fighter.hp)).toEqual([11, 10, 12, 15])
    expect(result.phase).toMatchObject({ kind: 'effect', effect: { impacts: [
      { seat: 1, delta: -2 }, { seat: 2, delta: -2 },
    ] } })
  })

  it('全体と属性の対象から戦闘不能を除き、該当なしは消費して進む', () => {
    const battle = condition(encounter('whelp', 'knight', 'falconer', 'automaton'), 1, { hp: 0 })
    const missed = useFace(battle, 2)
    expect(missed.phase).toMatchObject({ kind: 'effect', effect: { impacts: [] } })
    expect(nextTurn(missed).turn).toBe(2)
    expect(useFace(battle, 3).fighters.map(fighter => fighter.hp)).toEqual([11, 0, 7, 14])
  })

  it('単体技はプレイヤーが生存者から選び、CPUと残り1体の場合は自動で選ぶ', () => {
    const battle = encounter('whelp', 'knight', 'falconer', 'automaton')
    const picking = useFace(condition(battle, 1, { hp: 0 }), 1)
    expect(picking.phase.kind).toBe('targeting')
    expect(chooseTarget(picking, 0)).toBe(picking)
    expect(chooseTarget(picking, 1)).toBe(picking)
    expect(chooseTarget(picking, 2).fighters[2].hp).toBe(7)
    expect(useFace({ ...battle, turn: 1 }, 0, .999).fighters[3].hp).toBe(12)
    const one = condition(condition(battle, 1, { hp: 0 }), 2, { hp: 0 })
    expect(useFace(one, 1).fighters[3].hp).toBe(14)
  })

  it('ガードは1回のダメージに適用し、未使用分は次の自分の手番で消える', () => {
    const battle = condition(encounter('whelp', 'knight', 'falconer', 'automaton'), 1, { guard: 2 })
    const blocked = chooseTarget(useFace(battle, 1), 1)
    expect(blocked.fighters[1]).toMatchObject({ hp: 12, guard: 0 })
    expect(blocked.phase).toMatchObject({ effect: { impacts: [{ blocked: 1, delta: -0 }] } })
    const missed = useFace(battle, 5)
    expect(missed.fighters[1].guard).toBe(2)
    expect(nextTurn(missed).fighters[1].guard).toBe(0)
  })

  it('回復は最大HPで止まり、変身で姿と次の六面だけが切り替わる', () => {
    const battle = condition(encounter('whelp', 'knight', 'falconer', 'automaton'), 0, { hp: 5, guard: 1 })
    const transformed = useFace(battle, 4)
    expect(transformed.fighters[0]).toEqual({ ...battle.fighters[0], character: 'dragon' })
    const next = { ...transformed, phase: { kind: 'ready' as const } }
    expect(useFace(next, 3).fighters.map(fighter => fighter.hp)).toEqual([5, 10, 6, 13])
    const nearlyFull = condition({ ...battle, turn: 1 }, 1, { hp: 11 })
    expect(useFace(nearlyFull, 4).fighters[1].hp).toBe(12)
  })

  it('最後の1体になれば勝利し、プレイヤーのHPが0になれば敗北する', () => {
    const battle = encounter('whelp', 'knight', 'falconer', 'automaton')
    const last = condition(condition(condition(battle, 1, { hp: 0 }), 2, { hp: 1 }), 3, { hp: 0 })
    expect(nextTurn(useFace(last, 3)).phase).toEqual({ kind: 'finished', won: true })
    const low = condition({ ...battle, turn: 1 }, 0, { hp: 1 })
    const finished = nextTurn(useFace(low, 0))
    expect(finished.phase).toEqual({ kind: 'finished', won: false })
    expect(startRoll(finished, 0)).toBe(finished)
  })

  it('乱数で進めても行動不能な手番や不正なHPが発生しない', () => {
    for (const [index, id] of PICKABLE_CHARACTERS.entries()) {
      let seed = index + 1
      const random = () => {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
        return seed / 2 ** 32
      }
      let battle = createBattle(id, random)
      for (let turn = 0; turn < 500 && battle.phase.kind !== 'finished'; turn += 1) {
        expect(battle.fighters[battle.turn].hp).toBeGreaterThan(0)
        battle = resolveRoll(startRoll(battle, random()), random())
        if (battle.phase.kind === 'targeting') {
          battle = chooseTarget(battle, targetsFor(battle, battle.phase.roll.move)[0])
        }
        expect(battle.phase.kind).toBe('effect')
        for (const fighter of battle.fighters) expect(fighter.hp).toBeGreaterThanOrEqual(0)
        battle = nextTurn(battle)
      }
      expect(battle.phase.kind).toBe('finished')
    }
  })
})
