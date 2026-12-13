import { describe, expect, it } from 'vitest'
import { createBattle, POISON_TICK, type Battle, type BattleEffect, type Seat } from './battle'
import type { Move } from './characters'
import { strikesOf } from './strikes'

const single: Move = { name: 'しっぽうち', kind: 'attack', target: 'single', power: 1 }
const withEffect = (turn: Seat, effect: BattleEffect): Battle => ({
  ...createBattle('whelp', () => .999), turn, phase: { kind: 'effect', effect },
})

describe('こうげきの 線', () => {
  it('こうげきした席から あたった席へ 線を ひき、ガードで ふせいだ あいても しめす', () => {
    const battle = withEffect(2, {
      move: { name: 'つらら', kind: 'attack', target: 'all', power: 2 },
      impacts: [{ seat: 0, delta: -2, blocked: 0 }, { seat: 1, delta: 0, blocked: 2 }, { seat: 3, delta: -1, blocked: 1 }],
    })
    expect(strikesOf(battle)).toEqual([
      { from: 2, to: 0, kind: 'hit' },
      { from: 2, to: 1, kind: 'blocked' },
      { from: 2, to: 3, kind: 'hit' },
    ])
  })

  it('はねかえされた こうげきは あいてから こうげきした側へ もどる 線を あとに ひく', () => {
    const battle = withEffect(0, {
      move: single,
      impacts: [{ seat: 1, delta: 0, blocked: 0, reflected: true }, { seat: 0, delta: -1, blocked: 0 }],
    })
    expect(strikesOf(battle)).toEqual([
      { from: 0, to: 1, kind: 'reflected' },
      { from: 1, to: 0, kind: 'return' },
    ])
  })

  it('ダメージの ない どくの わざも あたった あいてへ 線を ひく', () => {
    const battle = withEffect(1, {
      move: { name: 'どくきり', kind: 'attack', target: 'single', power: 0, effect: 'poison' },
      impacts: [{ seat: 3, delta: 0, blocked: 0, condition: 'poison' }],
    })
    expect(strikesOf(battle)).toEqual([{ from: 1, to: 3, kind: 'hit' }])
  })

  it('じぶんの かいふく・どくの ダメージ・こうげき以外では 線を ひかない', () => {
    const drain = withEffect(0, {
      move: { ...single, effect: 'drain' },
      impacts: [{ seat: 2, delta: -1, blocked: 0 }, { seat: 0, delta: 1, blocked: 0 }],
    })
    expect(strikesOf(drain)).toEqual([{ from: 0, to: 2, kind: 'hit' }])
    expect(strikesOf(withEffect(1, { move: POISON_TICK, impacts: [{ seat: 1, delta: -1, blocked: 0 }], status: 'poison' }))).toEqual([])
    expect(strikesOf(withEffect(1, { move: { name: 'いやし', kind: 'heal', power: 2 }, impacts: [{ seat: 1, delta: 2, blocked: 0 }] }))).toEqual([])
    expect(strikesOf(withEffect(1, { move: single, impacts: [] }))).toEqual([])
    expect(strikesOf(createBattle('whelp', () => .999))).toEqual([])
  })
})
