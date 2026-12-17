import { describe, expect, it } from 'vitest'
import {
  attackPower, AWAKEN_ATTACKS, chooseTarget, cpuTool, createBattle, CRITICAL_CHANCE, nextTurn, POISON_TICK, POISON_TURNS, resolveRoll, SEATS,
  SLEEP_SKIP, STAND_CHANCE, STAND_MOVE, startRoll, targetsFor, type Battle, type Fighter, type Seat, type Tool,
} from './battle'
import {
  CHARACTERS, ERASER_KINDS, ERASER_NAME_LIMIT, ERASERS, faceLabel, PICKABLE_CHARACTERS, RECOMMENDED_ERASER, RECOIL_DAMAGE,
  type CharacterId, type Move,
} from './characters'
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

const useFace = (battle: Battle, face: number, cpuSample = 0, tool: Tool = 'pencil') =>
  resolveRoll(startRoll(battle, sampleFace(face), 1, tool), cpuSample)
const miss: Move = { name: 'ミス', kind: 'miss' }

describe('バトエンのキャラと六面', () => {
  it('11体と変身先に絵と6つの面があり、編成と手番に重複がない', () => {
    expect(new Set(PICKABLE_CHARACTERS).size).toBe(11)
    expect(new Set(PICKABLE_CHARACTERS.map(id => CHARACTERS[id].maxHp)).size).toBe(11)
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
      expect(rolled.phase).toEqual({ kind: 'rolling', roll: { tool: 'pencil', faceIndex: index, move, critical: false, standing: false } })
      expect(startRoll(rolled, 0)).toBe(rolled)
    }
  })

  it('ミスは一撃の重いキャラと変身後にだけ1つあり、けしごむにはない', () => {
    const withMiss = Object.entries(CHARACTERS)
      .filter(([, character]) => character.faces.some(move => move.kind === 'miss'))
      .map(([id]) => id)
    expect(withMiss).toEqual(['elk', 'archer', 'dragon', 'storm'])
    for (const id of withMiss) {
      const faces = CHARACTERS[id as CharacterId].faces
      expect(faces.filter(move => move.kind === 'miss')).toHaveLength(1)
      expect(Math.max(...faces.map(move => move.kind === 'attack' ? move.power : 0))).toBeGreaterThanOrEqual(3)
    }
    for (const kind of ERASER_KINDS) {
      expect(ERASERS[kind].faces).toHaveLength(6)
      expect(ERASERS[kind].faces.some(move => move.kind === 'miss')).toBe(false)
      for (const move of ERASERS[kind].faces) expect([...move.name].length).toBeLessThanOrEqual(ERASER_NAME_LIMIT)
    }
  })

  it('キャラごとにおすすめのけしごむがあり、プレイヤーだけ別の種類に変えられる', () => {
    expect(Object.keys(RECOMMENDED_ERASER).sort()).toEqual([...PICKABLE_CHARACTERS].sort())
    expect(new Set(Object.values(RECOMMENDED_ERASER))).toEqual(new Set(ERASER_KINDS))
    const recommended = createBattle('whelp', noSwap)
    expect(recommended.fighters.map(fighter => [fighter.eraserKind, fighter.eraser]))
      .toEqual(recommended.fighters.map(fighter => [RECOMMENDED_ERASER[fighter.character as keyof typeof RECOMMENDED_ERASER], true]))
    const swapped = createBattle('whelp', noSwap, 'attack')
    expect(swapped.fighters[0].eraserKind).toBe('attack')
    expect(swapped.fighters.slice(1)).toEqual(recommended.fighters.slice(1))
  })
})

describe('4人たいせん', () => {
  it('最初の席から時計回りに一周し、倒れた席を飛ばす', () => {
    for (const sample of [0, .25, .5, .75, .999]) {
      const battle = createBattle('whelp', () => sample)
      const effect = { kind: 'effect', effect: { move: miss, impacts: [] } } as const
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
    const guarded = useFace(battle, 5)
    expect(guarded.fighters.map(fighter => fighter.guard)).toEqual([1, 2, 0, 0])
    expect(nextTurn(guarded).fighters[1].guard).toBe(0)
  })

  it('回復は最大HPで止まり、変身で姿と次の六面だけが切り替わる', () => {
    const battle = condition(encounter('whelp', 'knight', 'falconer', 'automaton'), 0, { hp: 5, guard: 1 })
    const transformed = useFace(battle, 4)
    expect(transformed.fighters[0]).toEqual({ ...battle.fighters[0], character: 'dragon' })
    const next = { ...transformed, phase: { kind: 'ready' as const } }
    expect(useFace(next, 3).fighters.map(fighter => fighter.hp)).toEqual([5, 10, 6, 13])
    const nearlyFull = condition({ ...encounter('whelp', 'priestess', 'falconer', 'automaton'), turn: 1 }, 1, { hp: 8 })
    expect(useFace(nearlyFull, 3).fighters[1].hp).toBe(9)
  })

  it('けしごむは1かいだけ えんぴつの代わりに振れ、強い面がでる', () => {
    const battle = condition(encounter('whelp', 'knight', 'falconer', 'automaton'), 0, { hp: 2, eraserKind: 'heal' })
    expect(battle.fighters.every(fighter => fighter.eraser)).toBe(true)
    const rolled = startRoll(battle, sampleFace(0), 1, 'eraser')
    expect(rolled.phase).toEqual({ kind: 'rolling', roll: { tool: 'heal', faceIndex: 0, move: ERASERS.heal.faces[0], critical: false, standing: false } })
    expect(rolled.fighters.map(fighter => fighter.eraser)).toEqual([false, true, true, true])
    const healed = resolveRoll(rolled, 0)
    expect(healed.fighters[0].hp).toBe(8)

    const next = { ...healed, phase: { kind: 'ready' as const } }
    expect(startRoll(next, 0, 1, 'eraser')).toBe(next)
    const attacker = condition(battle, 0, { eraserKind: 'attack' })
    expect(useFace(attacker, 3, 0, 'eraser').fighters.map(fighter => fighter.hp)).toEqual([2, 9, 5, 12])
    expect(useFace(attacker, 0, 0, 'eraser').phase.kind).toBe('targeting')
    const guarded = useFace(condition(battle, 0, { eraserKind: 'guard' }), 0, 0, 'eraser')
    expect(guarded.fighters[0].guard).toBe(5)
  })

  it('CPUはHPが半分以下になったときだけ けしごむを使う', () => {
    const battle = { ...encounter('whelp', 'knight', 'falconer', 'automaton'), turn: 1 as Seat }
    expect(cpuTool(battle)).toBe('pencil')
    expect(cpuTool(condition(battle, 1, { hp: 7 }))).toBe('pencil')
    expect(cpuTool(condition(battle, 1, { hp: 6 }))).toBe('eraser')
    expect(cpuTool(condition(battle, 1, { hp: 6, eraser: false }))).toBe('pencil')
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
        const tool = battle.turn === 0 ? (random() < .3 ? 'eraser' : 'pencil') : cpuTool(battle)
        // Stand far more often than in play so every gimmick shows up in the run.
        const rolled = startRoll(battle, random(), random(), tool, random() * .2)
        battle = resolveRoll(rolled.phase.kind === 'rolling' ? rolled : startRoll(battle, random(), random()), random())
        if (battle.phase.kind === 'targeting') {
          battle = chooseTarget(battle, targetsFor(battle, battle.phase.roll.move)[0])
        }
        expect(battle.phase.kind).toBe('effect')
        for (const fighter of battle.fighters) {
          expect(fighter.hp).toBeGreaterThanOrEqual(0)
          expect(fighter.awake).toBeGreaterThanOrEqual(0)
          expect(fighter.awake).toBeLessThanOrEqual(fighter.awakened ? AWAKEN_ATTACKS : 0)
        }
        battle = nextTurn(battle)
        // どく・ねむりの 手番は わざを ふらずに すすむ。
        while (battle.phase.kind === 'effect') battle = nextTurn(battle)
      }
      expect(battle.phase.kind).toBe('finished')
    }
  })
})

describe('バトエンの ギミック', () => {
  const roll = (battle: Battle, face: number, criticalSample = 1, cpuSample = 0) => (
    resolveRoll(startRoll(battle, sampleFace(face), criticalSample), cpuSample)
  )

  it('かいしんは 1/8で いりょくが 2ばいになり、ガードを むしする', () => {
    const battle = condition(encounter('elk', 'knight', 'falconer', 'automaton'), 1, { guard: 2 })
    expect(startRoll(battle, sampleFace(0), CRITICAL_CHANCE - .001).phase).toMatchObject({ roll: { critical: true } })
    expect(startRoll(battle, sampleFace(0), CRITICAL_CHANCE).phase).toMatchObject({ roll: { critical: false } })
    const critical = chooseTarget(roll(battle, 0, 0), 1)
    expect(critical.fighters[1].hp).toBe(4)
    expect(critical.phase).toMatchObject({ effect: { critical: true, impacts: [{ seat: 1, delta: -8, blocked: 0 }] } })
    // ミス・回復などの面は かいしんに ならない。
    expect(startRoll(battle, sampleFace(5), 0).phase).toMatchObject({ roll: { critical: false } })
    // ねらいうち は いつでも かいしん。
    const archer = encounter('archer', 'knight', 'falconer', 'automaton')
    expect(startRoll(archer, sampleFace(2)).phase).toMatchObject({ roll: { critical: true } })
  })

  it('ちからためは つぎの こうげきだけ 2ばいにし、かいしんと かさなる', () => {
    const battle = encounter('knight', 'elk', 'falconer', 'automaton')
    const charged = roll(battle, 4)
    expect(charged.fighters[0].charged).toBe(true)
    const ready = { ...charged, phase: { kind: 'ready' as const } }
    const hit = chooseTarget(roll(ready, 0), 1)
    expect(hit.fighters[1].hp).toBe(13 - 6)
    expect(hit.fighters[0].charged).toBe(false)
    expect(chooseTarget(roll(ready, 0, 0), 1).fighters[1].hp).toBe(13 - 9)
    expect(attackPower(2, true, true)).toBe(6)
  })

  it('どくは 手番のはじめに 1ずつ へり、HP1より へらず、回数で きえる', () => {
    const battle = encounter('spider', 'knight', 'falconer', 'automaton')
    const bitten = chooseTarget(roll(battle, 1), 1)
    expect(bitten.fighters[1]).toMatchObject({ hp: 11, poison: POISON_TURNS })
    expect(bitten.phase).toMatchObject({ effect: { impacts: [{ seat: 1, delta: -1, condition: 'poison' }] } })
    const tick = nextTurn(bitten)
    expect(tick.turn).toBe(1)
    expect(tick.phase).toMatchObject({ kind: 'effect', effect: { move: POISON_TICK, status: 'poison' } })
    expect(tick.fighters[1]).toMatchObject({ hp: 10, poison: POISON_TURNS - 1 })
    expect(nextTurn(tick)).toMatchObject({ turn: 1, phase: { kind: 'ready' } })
    const weak = condition({ ...bitten, turn: 0 }, 1, { hp: 1, poison: 1 })
    const last = nextTurn(weak)
    expect(last.fighters[1]).toMatchObject({ hp: 1, poison: 0 })
    // ほうしのけむり は ダメージなしで 全員を どくにし、ガードを のこす。
    const spores = roll(condition(encounter('sentinel', 'knight', 'falconer', 'automaton'), 2, { guard: 2 }), 1)
    expect(spores.fighters.map(fighter => fighter.poison)).toEqual([0, 3, 3, 3])
    expect(spores.fighters.map(fighter => fighter.hp)).toEqual([16, 12, 8, 15])
    expect(spores.fighters[2].guard).toBe(2)
  })

  it('ねむると つぎの 手番を 1回 やすみ、そのあと おきる', () => {
    const battle = encounter('bard', 'knight', 'falconer', 'automaton')
    const lullaby = roll(battle, 4)
    expect(lullaby.fighters.map(fighter => fighter.asleep)).toEqual([false, true, true, true])
    const skipped = nextTurn(lullaby)
    expect(skipped).toMatchObject({ turn: 1, phase: { kind: 'effect', effect: { move: SLEEP_SKIP, status: 'sleep' } } })
    expect(skipped.fighters[1].asleep).toBe(false)
    expect(nextTurn(skipped).turn).toBe(2)
    expect(nextTurn(nextTurn(nextTurn(nextTurn(skipped))))).toMatchObject({ turn: 0, phase: { kind: 'ready' } })
  })

  it('はねかえしは こうげきと じょうたいを 使った人に かえし、自分の手番で きえる', () => {
    const battle = condition(encounter('spider', 'automaton', 'falconer', 'knight'), 1, { reflect: true })
    const bounced = chooseTarget(roll(battle, 0), 1)
    expect(bounced.fighters[1]).toMatchObject({ hp: 15, reflect: false })
    expect(bounced.fighters[0].hp).toBe(7)
    expect(bounced.phase).toMatchObject({ effect: { impacts: [{ seat: 1, reflected: true }, { seat: 0, delta: -3 }] } })
    const poisoned = chooseTarget(roll(battle, 1), 1)
    expect(poisoned.fighters[0]).toMatchObject({ hp: 9, poison: POISON_TURNS })
    const fromAutomaton = roll({ ...encounter('whelp', 'automaton', 'falconer', 'knight'), turn: 1 }, 3)
    expect(fromAutomaton.fighters[1].reflect).toBe(true)
    const missed = { ...fromAutomaton, turn: 0 as const, phase: { kind: 'effect' as const, effect: { move: miss, impacts: [] } } }
    expect(nextTurn(missed)).toMatchObject({ turn: 1, phase: { kind: 'ready' } })
    expect(nextTurn(missed).fighters[1].reflect).toBe(false)
  })

  it('はねかえしで 使った人が たおれても つぎの席へ すすむ', () => {
    const battle = condition(condition({ ...encounter('whelp', 'spider', 'automaton', 'knight'), turn: 1 }, 2, { reflect: true }), 1, { hp: 2 })
    const felled = roll(battle, 0, 1, .5)
    expect(felled.fighters[1].hp).toBe(0)
    expect(nextTurn(felled).turn).toBe(2)
  })

  it('HPを すう わざは あたえた ぶん だけ 回復する', () => {
    const battle = condition(encounter('shadow', 'knight', 'falconer', 'automaton'), 0, { hp: 10 })
    const drained = chooseTarget(roll(battle, 2), 2)
    expect(drained.fighters[2].hp).toBe(6)
    expect(drained.fighters[0].hp).toBe(12)
    expect(drained.phase).toMatchObject({ effect: { impacts: [{ seat: 2, delta: -2 }, { seat: 0, delta: 2 }] } })
    const full = chooseTarget(roll(condition(battle, 0, { hp: 17 }), 2), 2)
    expect(full.fighters[0].hp).toBe(17)
  })

  it('もういちどは 同じ人が もう1回 ふる', () => {
    const battle = encounter('falconer', 'knight', 'whelp', 'automaton')
    const tailwind = roll(battle, 1)
    expect(tailwind.phase).toMatchObject({ kind: 'effect', effect: { move: { kind: 'again' } } })
    expect(nextTurn(tailwind)).toMatchObject({ turn: 0, phase: { kind: 'ready' } })
  })

  it('楽師のアンコールは ガードを残したまま 同じ人が続けて振る', () => {
    const battle = { ...condition(encounter('whelp', 'bard', 'falconer', 'automaton'), 1, { guard: 1 }), turn: 1 as Seat }
    const encore = roll(battle, 5)
    expect(encore.phase).toMatchObject({ kind: 'effect', effect: { move: { kind: 'again', name: 'アンコール' } } })
    const again = nextTurn(encore)
    expect(again).toMatchObject({ turn: 1, phase: { kind: 'ready' } })
    expect(again.fighters[1].guard).toBe(1)
  })

  it('かげうつしは えらんだ あいての すがたと わざを まね、HPと しるしは そのまま', () => {
    const battle = encounter('shadow', 'knight', 'whelp', 'automaton')
    const choosing = roll(battle, 0)
    expect(choosing.phase.kind).toBe('targeting')
    expect(targetsFor(choosing, CHARACTERS.shadow.faces[0])).toEqual([1, 2, 3])
    const copied = chooseTarget(choosing, 2)
    expect(copied.fighters[0]).toMatchObject({ character: 'whelp', mark: '△', maxHp: 17, hp: 17 })
    expect(roll({ ...battle, turn: 3, fighters: copied.fighters }, 0).fighters[3].character).toBe('automaton')
    const cpu = roll({ ...encounter('whelp', 'shadow', 'knight', 'automaton'), turn: 1 }, 0, 1, .999)
    expect(cpu.fighters[1].character).toBe('automaton')
  })

  it('ギミックつきの面は 説明文で ちがいが わかる', () => {
    expect(faceLabel(CHARACTERS.spider.faces[1])).toBe('あいて1体に1 ＋どく')
    expect(faceLabel(CHARACTERS.bard.faces[4])).toBe('あいて全員を ねむらせる')
    expect(faceLabel(CHARACTERS.archer.faces[2])).toBe('あいて1体に2 かならず かいしん')
    expect(faceLabel(CHARACTERS.shadow.faces[0])).toBe('あいての すがたを まねる')
    expect(faceLabel(CHARACTERS.knight.faces[4])).toBe('つぎの こうげき 2ばい')
    expect(faceLabel(CHARACTERS.elk.faces[2])).toBe(`あいて1体に5 じぶんにも${RECOIL_DAMAGE}`)
    expect(faceLabel(CHARACTERS.priestess.faces[2])).toBe('じゅんばんを ぎゃくに')
  })

  it('すてみは あてた ときだけ じぶんも ダメージを うけ、HP1より へらない', () => {
    const battle = encounter('elk', 'knight', 'falconer', 'automaton')
    const reckless = chooseTarget(roll(battle, 2), 1)
    expect(reckless.fighters.map(fighter => fighter.hp)).toEqual([13 - RECOIL_DAMAGE, 12 - 5, 8, 15])
    expect(reckless.phase).toMatchObject({ effect: { impacts: [{ seat: 1, delta: -5 }, { seat: 0, delta: -RECOIL_DAMAGE }] } })
    expect(chooseTarget(roll(condition(battle, 0, { hp: 2 }), 2), 1).fighters[0].hp).toBe(1)
    const last = chooseTarget(roll(condition(battle, 0, { hp: 1 }), 2), 1)
    expect(last.fighters[0].hp).toBe(1)
    expect(last.phase).toMatchObject({ effect: { impacts: [{ seat: 1, delta: -5 }] } })
    // はねかえされたら すてみの はんどうは なく、はねかえりだけ うける。
    const bounced = chooseTarget(roll(condition(battle, 3, { reflect: true }), 2), 3)
    expect(bounced.fighters[0].hp).toBe(13 - 5)
  })

  it('じゅんばん ぎゃくてんで 手番が はんたいまわりになり、もういちど つかうと もどる', () => {
    const battle = encounter('priestess', 'knight', 'bard', 'automaton')
    const reversed = roll(battle, 2)
    expect(reversed.direction).toBe(-1)
    expect(reversed.phase).toMatchObject({ kind: 'effect', effect: { move: { kind: 'reverse' }, impacts: [] } })
    const next = nextTurn(reversed)
    expect(next.turn).toBe(3)
    // はんたいまわりでも たおれた 席は とばす。
    expect(nextTurn(condition(reversed, 3, { hp: 0 })).turn).toBe(2)
    const bard = nextTurn({ ...next, phase: { kind: 'effect', effect: { move: CHARACTERS.elk.faces[5], impacts: [] } } })
    expect(bard.turn).toBe(2)
    const back = roll(bard, 1)
    expect(back.direction).toBe(1)
    expect(nextTurn(back).turn).toBe(3)
  })

  it('えんぴつが たつと あいて全員に とくべつな こうげき。けしごむは たたない', () => {
    const battle = condition(encounter('whelp', 'knight', 'falconer', 'automaton'), 3, { guard: 2 })
    const rolled = startRoll(battle, sampleFace(5), 0, 'pencil', STAND_CHANCE - .001)
    expect(rolled.phase).toMatchObject({ roll: { standing: true, critical: false, faceIndex: 5, move: STAND_MOVE } })
    expect(startRoll(battle, sampleFace(5), 1, 'pencil', STAND_CHANCE).phase).toMatchObject({ roll: { standing: false } })
    expect(startRoll(battle, sampleFace(5), 1, 'eraser', 0).phase).toMatchObject({ roll: { standing: false } })
    const stood = resolveRoll(rolled, 0)
    expect(stood.fighters.map(fighter => fighter.hp)).toEqual([11, 12 - 3, 8 - 3, 15 - 1])
    expect(stood.phase).toMatchObject({ kind: 'effect', effect: { standing: true, move: STAND_MOVE } })
  })

  it('ピンチで 1回だけ かくせいし、つぎの こうげき3回の いりょくが あがる', () => {
    expect(attackPower(2, false, false, true)).toBe(3)
    expect(attackPower(2, true, false, true)).toBe(6)
    expect(attackPower(0, false, false, true)).toBe(0)
    const battle = condition(encounter('elk', 'knight', 'falconer', 'automaton'), 1, { hp: 6 })
    const pinch = chooseTarget(roll(battle, 1), 1)
    expect(pinch.fighters[1]).toMatchObject({ hp: 3, awakened: true, awake: AWAKEN_ATTACKS })
    expect(pinch.phase).toMatchObject({ effect: { impacts: [{ seat: 1, delta: -3, awakened: true }] } })
    // かくせいした 燈騎士の ほのおぎりは 3+1。
    let knight: Battle = { ...pinch, turn: 1, phase: { kind: 'ready' } }
    for (let attack = 1; attack <= AWAKEN_ATTACKS + 1; attack += 1) {
      const hit = roll(knight, 0, 1, .999)
      const bonus = attack <= AWAKEN_ATTACKS ? 1 : 0
      expect(knight.fighters[3].hp - hit.fighters[3].hp).toBe(3 + bonus)
      expect(hit.fighters[1].awake).toBe(Math.max(0, AWAKEN_ATTACKS - attack))
      knight = { ...hit, phase: { kind: 'ready' } }
    }
    // もう いちど ピンチに なっても かくせいは しない。
    const again = roll({ ...knight, turn: 0 }, 3)
    expect(again.fighters[1]).toMatchObject({ hp: 1, awake: 0 })
    expect(again.phase).not.toMatchObject({ effect: { impacts: [{ awakened: true }] } })
  })

  it('どくで ピンチに なっても かくせいする', () => {
    const battle = condition(encounter('whelp', 'knight', 'falconer', 'automaton'), 1, { hp: 5, poison: 1 })
    const tick = nextTurn({ ...battle, phase: { kind: 'effect', effect: { move: CHARACTERS.elk.faces[5], impacts: [] } } })
    expect(tick.fighters[1]).toMatchObject({ hp: 4, awakened: true, awake: AWAKEN_ATTACKS })
    expect(tick.phase).toMatchObject({ effect: { status: 'poison', impacts: [{ seat: 1, delta: -1, awakened: true }] } })
  })
})
