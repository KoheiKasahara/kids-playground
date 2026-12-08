import { describe, expect, test } from 'vitest'
import { MONSTERS } from './data'
import { CPU_LEVELS, chooseCpuAction, chooseCpuDiceStyle, type CpuLevel } from './cpu'
import {
  createBattle, currentForm, energyDiceCount, other, resolveEvolve, resolveMove, rollEnergy, rollEvolveDie, rollOrientation, usableMoves,
  type Battle, type Side,
} from './rules'

const STAR = 1

function cpuTurn(player = MONSTERS[0].id, cpu = MONSTERS[2].id): Battle {
  // プレイヤーが さきに しっぱいして、CPU の 番に する。
  const b = createBattle({ monster: player, diceStyle: 'antei' }, { monster: cpu, diceStyle: 'antei' }, 'player')
  return resolveMove(b, 0, [STAR, STAR], 'tachi').battle
}

/** CPU が 1かい うごいた あと、もういちど CPU の 番に もどす。 */
function laterCpuTurn(b: Battle): Battle {
  const afterCpu = resolveMove(b, 1, [STAR, STAR, STAR], 'tachi').battle
  return resolveMove(afterCpu, usableMoves(afterCpu.fighters.player)[0], [STAR, STAR, STAR], 'tachi').battle
}

describe('CPU の えらびかた', () => {
  test('どの つよさでも、えらべる ワザを えらぶ', () => {
    for (const level of CPU_LEVELS) {
      for (const r of [0, .3, .6, .99]) {
        const b = cpuTurn()
        const action = chooseCpuAction(b, level, () => r)
        expect(action.kind).toBe('move')
        if (action.kind === 'move') expect(usableMoves(b.fighters.cpu)).toContain(action.index)
      }
    }
  })

  test('つづけて おなじ ワザは えらばない', () => {
    const b = laterCpuTurn(cpuTurn())
    for (const level of CPU_LEVELS) {
      for (const r of [0, .5, .99]) {
        const action = chooseCpuAction(b, level, () => r)
        if (action.kind === 'move') expect(action.index).not.toBe(1)
      }
    }
  })

  test('さいしょの 番は しんか しない', () => {
    for (const level of CPU_LEVELS) expect(chooseCpuAction(cpuTurn(), level, () => 0).kind).toBe('move')
  })

  test('つよい CPU は たおせる ときは ワザで たおす', () => {
    let b = laterCpuTurn(cpuTurn())
    b = { ...b, fighters: { ...b.fighters, player: { ...b.fighters.player, hp: 10 } } }
    const action = chooseCpuAction(b, 'hard', () => .5)
    expect(action.kind).toBe('move')
  })

  test('つよい CPU は やられそうな ときに しんかで HP を ふやす', () => {
    let b = laterCpuTurn(cpuTurn('pikafuku', 'mizupon'))
    b = { ...b, fighters: { ...b.fighters, cpu: { ...b.fighters.cpu, hp: 30, evolveFails: 3 } } }
    expect(chooseCpuAction(b, 'hard', () => .5)).toEqual({ kind: 'evolve' })
  })

  test('やさしい CPU は HP が へると しんかを ためす', () => {
    let b = laterCpuTurn(cpuTurn())
    b = { ...b, fighters: { ...b.fighters, cpu: { ...b.fighters.cpu, hp: 40 } } }
    expect(chooseCpuAction(b, 'easy', () => 0)).toEqual({ kind: 'evolve' })
  })

  test('ダイスのかたは つよい ときだけ えらぶ', () => {
    for (const m of MONSTERS) {
      expect(chooseCpuDiceStyle(m.id, 'easy')).toBe('antei')
      expect(['antei', 'ippatsu']).toContain(chooseCpuDiceStyle(m.id, 'hard'))
    }
  })

  test('ふつうの CPU は きまりやすさと ダメージを くらべて えらぶ', () => {
    // ミズポンの ワザでは「おおなみ」が いちばん みこみが 高い。
    expect(chooseCpuAction(cpuTurn(), 'normal', () => .9)).toEqual({ kind: 'move', index: 3 })
  })

  test('CPU どうしで たたかうと かならず おわり、つよい ほうが かちやすい', () => {
    let a = 7
    const rng = () => {
      a = (a + 0x6d2b79f5) >>> 0
      let t = a
      t = Math.imul(t ^ (t >>> 15), t | 1)
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
    const play = (playerLevel: CpuLevel, cpuLevel: CpuLevel) => {
      const pm = MONSTERS[Math.floor(rng() * MONSTERS.length)].id
      const cm = MONSTERS[Math.floor(rng() * MONSTERS.length)].id
      let b = createBattle(
        { monster: pm, diceStyle: chooseCpuDiceStyle(pm, playerLevel) },
        { monster: cm, diceStyle: chooseCpuDiceStyle(cm, cpuLevel) },
        rng() < .5 ? 'player' : 'cpu',
      )
      for (let turn = 0; turn < 200 && !b.winner; turn++) {
        const side: Side = b.turn
        // プレイヤーの がわも CPU と おなじ かんがえで うごかす。
        const view: Battle = side === 'cpu' ? b : { ...b, fighters: { player: b.fighters.cpu, cpu: b.fighters.player }, first: other(b.first), turn: 'cpu' }
        const action = chooseCpuAction(view, side === 'cpu' ? cpuLevel : playerLevel, rng)
        const f = b.fighters[side]
        b = action.kind === 'evolve'
          ? resolveEvolve(b, rollEvolveDie(rng)).battle
          : resolveMove(b, action.index, rollEnergy(f.diceStyle, energyDiceCount(b), rng), rollOrientation(currentForm(f).odds, rng)).battle
      }
      return b.winner
    }
    const games = 300
    let hardWins = 0
    for (let i = 0; i < games; i++) {
      const winner = play('hard', 'easy')
      expect(winner).not.toBeNull()
      if (winner === 'player') hardWins += 1
    }
    expect(hardWins / games).toBeGreaterThan(.55)
  })
})
