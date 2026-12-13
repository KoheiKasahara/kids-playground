import { describe, expect, test } from 'vitest'
import { DICE_STYLES, EVOLVED_MAX_HP, START_HP, WEAK_BONUS, monsterById, type MonsterId, type Orientation } from './data'
import {
  canEvolve, createBattle, currentForm, energyDiceCount, evolveHitFaces, resolveEvolve, resolveMove, rollEnergy, rollOrientation,
  successChance, usableMoves, type Battle,
} from './rules'

// ダイスの 面の ばんごう：あんてい＝[タイプ, ★, タイプ, タイプ, タイプ, ★]
const OWN = 0
const STAR = 1

function battle(player: MonsterId, cpu: MonsterId, opts: { first?: 'player' | 'cpu'; repeat?: boolean } = {}): Battle {
  return createBattle({ monster: player, diceStyle: 'antei', allowRepeat: opts.repeat }, { monster: cpu, diceStyle: 'antei' }, opts.first ?? 'player')
}

/** 先攻の さいしょの 番を 「しっぱい」で すませて、あいての 番に する。 */
function pass(b: Battle): Battle {
  const f = b.fighters[b.turn]
  const move = usableMoves(f)[0]
  return resolveMove(b, move, Array(energyDiceCount(b)).fill(STAR), 'tachi').battle
}

const pct = (v: number) => Math.round(v * 100)

describe('きまる たしかさ', () => {
  test('ダイス3この ときの きまりやすさ', () => {
    const [antei, ippatsu] = DICE_STYLES
    const costs = [{ own: 1, star: 0 }, { own: 0, star: 2 }, { own: 2, star: 0 }, { own: 3, star: 0 }, { own: 2, star: 1 }]
    expect(costs.map(c => pct(successChance(antei.faces, 3, c)))).toEqual([96, 100, 74, 30, 74])
    expect(costs.map(c => pct(successChance(ippatsu.faces, 3, c)))).toEqual([88, 85, 75, 46, 61])
  })

  test('ダイスが へると きまりにくい', () => {
    const faces = DICE_STYLES[0].faces
    expect(successChance(faces, 2, { own: 2, star: 0 })).toBeLessThan(successChance(faces, 3, { own: 2, star: 0 }))
  })

  test('★は じぶんの タイプの かわりに ならない', () => {
    const b = battle('hinokoro', 'happamu', { first: 'cpu' })
    const next = pass(b)
    // ひのこ（タイプ1）を ★3つで ためす。
    const { result } = resolveMove(next, 0, [STAR, STAR, STAR], 'tachi')
    expect(result.success).toBe(false)
  })
})

describe('ワザの けっか', () => {
  test('きまると ダメージ、むきが あうと おまけ', () => {
    const b = pass(battle('mizupon', 'pokotake', { first: 'cpu' }))
    // みずでっぽう：よこで ダメージ+10。
    const { battle: after, result } = resolveMove(b, 0, [OWN, STAR, STAR], 'yokoL')
    expect(result.success).toBe(true)
    expect(result.bonus).toBe(true)
    expect(result.damage).toBe(30)
    expect(after.fighters.cpu.hp).toBe(START_HP - 30)
    expect(after.turn).toBe('cpu')
  })

  test('しっぱい したら なにも おきない', () => {
    const b = battle('hinokoro', 'mizupon')
    const { battle: after, result } = resolveMove(b, 2, [OWN, STAR], 'yokoL')
    expect(result.success).toBe(false)
    expect(result.bonus).toBe(false)
    expect(after.fighters.cpu.hp).toBe(START_HP)
  })

  test('じゃくてんの タイプには ダメージが ふえる', () => {
    // ほのお → くさ は こうかばつぐん。
    const b = battle('hinokoro', 'happamu')
    const { result } = resolveMove(b, 0, [OWN, OWN], 'utsubuse')
    expect(result.weak).toBe(true)
    expect(result.damage).toBe(20 + WEAK_BONUS)
  })

  test('ガードは つぎに うける ダメージを へらして きえる', () => {
    let b = battle('goromochi', 'hinokoro')
    // まるまる：いつも ガード。
    b = resolveMove(b, 1, [STAR, STAR], 'tachi').battle
    expect(b.fighters.player.guard).toBe(20)
    // ひのこ（20）が ガードで 0 に。
    const { battle: after, result } = resolveMove(b, 0, [OWN, OWN, OWN], 'yokoL')
    expect(result.blocked).toBe(20)
    expect(result.damage).toBe(0)
    expect(after.fighters.player.hp).toBe(START_HP)
    expect(after.fighters.player.guard).toBe(0)
  })

  test('かいふくは さいだい HP まで', () => {
    let b = battle('happamu', 'hinokoro', { first: 'cpu' })
    b = resolveMove(b, 0, [OWN, OWN], 'yokoL').battle // ひのこ 20 + ばつぐん
    expect(b.fighters.player.hp).toBe(START_HP - 40)
    // ほおぶくろ：いつも 30、たちで さらに 10。
    const { battle: after, result } = resolveMove(b, 1, [STAR, STAR, STAR], 'tachi')
    expect(result.healed).toBe(40)
    expect(after.fighters.player.hp).toBe(START_HP)
  })

  test('はんどうで じぶんも へる', () => {
    const b = battle('hinokoro', 'mizupon')
    const { battle: after, result } = resolveMove(b, 1, [STAR, STAR], 'sakadachi')
    expect(result.recoil).toBe(10)
    expect(after.fighters.player.hp).toBe(START_HP - 10)
  })

  test('おなじ ワザは つづけて えらべない（かんたん設定は えらべる）', () => {
    let b = battle('hinokoro', 'mizupon')
    b = resolveMove(b, 0, [OWN, OWN], 'tachi').battle
    b = pass(b)
    expect(usableMoves(b.fighters.player)).not.toContain(0)
    expect(() => resolveMove(b, 0, [OWN, OWN, OWN], 'tachi')).toThrow()

    let easy = battle('hinokoro', 'mizupon', { repeat: true })
    easy = resolveMove(easy, 0, [OWN, OWN], 'tachi').battle
    easy = pass(easy)
    expect(usableMoves(easy.fighters.player)).toContain(0)
  })

  test('先攻の さいしょの 番だけ エネルギーダイスが 2こ', () => {
    let b = battle('hinokoro', 'mizupon', { first: 'player' })
    expect(energyDiceCount(b)).toBe(2)
    b = pass(b)
    expect(energyDiceCount(b)).toBe(3)
    b = pass(b)
    expect(energyDiceCount(b)).toBe(3)
  })

  test('あいてが たおれたら かち。りょうほう 0 なら こうげきした がわの かち', () => {
    let b = battle('pikafuku', 'mizupon')
    b = { ...b, fighters: { player: { ...b.fighters.player, hp: 20 }, cpu: { ...b.fighters.cpu, hp: 30 } } }
    // いなずまダイブ：80＋ばつぐん、うつぶせで じぶんも 20。
    const { battle: after } = resolveMove(b, 3, [OWN, OWN, OWN], 'utsubuse')
    expect(after.fighters.player.hp).toBe(0)
    expect(after.fighters.cpu.hp).toBe(0)
    expect(after.winner).toBe('player')
    expect(() => resolveMove(after, 0, [OWN, OWN, OWN], 'tachi')).toThrow()
  })

  test('はんどうで じぶんだけ たおれたら まけ', () => {
    let b = battle('hinokoro', 'mizupon')
    b = { ...b, fighters: { ...b.fighters, player: { ...b.fighters.player, hp: 10 } } }
    const { battle: after } = resolveMove(b, 1, [STAR, STAR], 'utsubuse')
    expect(after.winner).toBe('cpu')
  })
})

describe('しんか', () => {
  test('じぶんの 2かいめの 番から、しっぱい するほど でやすく なる', () => {
    let b = battle('hinokoro', 'mizupon')
    expect(canEvolve(b.fighters.player)).toBe(false)
    b = pass(pass(b))
    expect(canEvolve(b.fighters.player)).toBe(true)
    expect(evolveHitFaces(b.fighters.player)).toBe(2)
    b = resolveEvolve(b, 5).battle
    expect(b.fighters.player.evolved).toBe(false)
    b = pass(b)
    expect(evolveHitFaces(b.fighters.player)).toBe(3)
  })

  test('せいこうすると HP が ふえて、ワザと むきの でやすさが かわる。1かいだけ', () => {
    let b = battle('hinokoro', 'mizupon')
    b = pass(pass(b))
    b = { ...b, fighters: { ...b.fighters, player: { ...b.fighters.player, hp: 100 } } }
    const { battle: after, result } = resolveEvolve(b, 0)
    expect(result.success).toBe(true)
    expect(result.healed).toBe(40)
    const p = after.fighters.player
    expect(p.evolved).toBe(true)
    expect(p.maxHp).toBe(EVOLVED_MAX_HP)
    expect(p.hp).toBe(140)
    expect(currentForm(p).name).toBe(monsterById('hinokoro').evolution.name)
    expect(currentForm(p).odds).toEqual(monsterById('hinokoro').evolution.odds)
    expect(after.turn).toBe('cpu')
    const back = pass(after)
    expect(canEvolve(back.fighters.player)).toBe(false)
    expect(() => resolveEvolve(back, 0)).toThrow()
  })

  test('しんかした つぎの 番は どの ワザも えらべる', () => {
    let b = battle('hinokoro', 'mizupon')
    b = resolveMove(b, 0, [OWN, OWN], 'tachi').battle
    b = pass(b)
    b = pass(resolveEvolve(b, 0).battle)
    expect(usableMoves(b.fighters.player)).toEqual([0, 1, 2, 3])
  })
})

describe('ダイスを ふる', () => {
  test('乱数で 面と むきが きまる', () => {
    const seq = [0, .99, .5]
    let i = 0
    const rng = () => seq[i++ % seq.length]
    expect(rollEnergy('antei', 3, rng)).toEqual([0, 5, 3])
    const odds = monsterById('hinokoro').odds
    const at = (r: number): Orientation => rollOrientation(odds, () => r)
    expect(at(0)).toBe('tachi')
    expect(at(.999)).toBe('yokoR')
  })
})
