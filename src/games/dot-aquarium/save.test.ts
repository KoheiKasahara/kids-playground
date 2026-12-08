import { describe, expect, test } from 'vitest'
import { restore, serialize, starterTank } from './save'
import { addCreature, addDecor, checkCreature, checkDecor, createWorld, floorY } from './sim'

describe('save', () => {
  test('同じ種類でも名前を個別に保存し、名前のない個体も復元する', () => {
    const world = createWorld()
    addCreature(world, 'sardine', 100, 60, { nickname: 'ぎんちゃん' })
    addCreature(world, 'sardine', 150, 60)
    world.showNames = true
    const restored = restore(JSON.parse(JSON.stringify(serialize(world))))
    expect(restored.showNames).toBe(true)
    expect(restore({ c: [] }).showNames).toBe(false)
    expect(restored.creatures.map(c => c.nickname)).toEqual(['ぎんちゃん', undefined])
  })

  test('新しい生き物も既存の保存形式で復元できる', () => {
    const world = createWorld()
    for (const id of ['dolphin', 'penguin', 'starfish', 'nudibranch', 'sardine', 'hermit', 'splendidEel', 'clione', 'fireflySquid', 'bandedShrimp', 'fireGoby', 'horseshoeCrab', 'moorishIdol', 'anthias', 'pipefish', 'nautilus', 'sandDollar', 'yellowtailFusilier', 'yellowtailDamsel'] as const) addCreature(world, id, 150, 90)
    expect(restore(serialize(world)).creatures.map(c => c.species)).toEqual(['dolphin', 'penguin', 'starfish', 'nudibranch', 'sardine', 'hermit', 'splendidEel', 'clione', 'fireflySquid', 'bandedShrimp', 'fireGoby', 'horseshoeCrab', 'moorishIdol', 'anthias', 'pipefish', 'nautilus', 'sandDollar', 'yellowtailFusilier', 'yellowtailDamsel'])
  })

  test('ほぞんして もどすと おなじ ならび（はばが かわっても わりあいで もどる）', () => {
    const world = createWorld(1, 400, 225)
    addDecor(world, 'castle', 200, floorY(world, .5))
    addDecor(world, 'kelp', 60, floorY(world, .2))
    addCreature(world, 'shark', 120, 80)
    addCreature(world, 'eel', 300, floorY(world, .7))
    world.pearls = 3
    const back = restore(JSON.parse(JSON.stringify(serialize(world))), 800, 225)
    expect(back.decor.map(d => d.kind)).toEqual(['castle', 'kelp'])
    expect(back.decor[0].x).toBeCloseTo(400, 0)
    expect(back.creatures.map(c => c.species)).toEqual(['shark', 'eel'])
    expect(back.creatures[1].homeX).toBeCloseTo(600, 0)
    expect(back.pearls).toBe(3)
  })

  test('ひろい すいそうで おいた いわ・チンアナゴは せまい はばで つづけても きえない', () => {
    const world = createWorld(1, 600, 250)
    const y = floorY(world, .55)
    for (const x of [150, 176]) {
      expect(checkDecor(world, 'rock', x, y).ok).toBe(true)
      addDecor(world, 'rock', x, y)
    }
    for (const x of [240, 250]) {
      expect(checkCreature(world, 'eel', x, y).ok).toBe(true)
      addCreature(world, 'eel', x, y)
    }
    const resumed = restore(serialize(world))
    const savedAgain = restore(serialize(resumed))
    expect(savedAgain.decor.map(d => d.kind)).toEqual(['rock', 'rock'])
    expect(savedAgain.creatures.map(c => c.species)).toEqual(['eel', 'eel'])
  })

  test('こわれた データや ルールいはんは すてる', () => {
    expect(restore(null).creatures).toHaveLength(0)
    expect(restore('x').decor).toHaveLength(0)
    const back = restore({
      clock: 5,
      pearls: -1,
      d: [{ k: 'castle', x: .5, z: .5 }, { k: 'castle', x: .1, z: .5 }, { k: 'ufo', x: .2, z: .2 }, { k: 'rock', x: 9, z: 0 }],
      c: [{ s: 'shark', x: .5, y: .5, z: .5 }, { s: 'shark', x: .2, y: .5, z: .5 }, { s: 'dragon', x: .3, y: .3, z: .3 }, { s: 'neon', x: -1, y: .5, z: .5 }],
      m: [{ x: .5, y: .5, r: 8, a: .5, seed: 1 }, { x: 'a' }],
    })
    expect(back.decor.map(d => d.kind)).toEqual(['castle'])
    expect(back.creatures.map(c => c.species)).toEqual(['shark'])
    expect(back.moss).toHaveLength(1)
    expect(back.clock).toBeLessThan(1)
    expect(back.pearls).toBe(0)
  })

  test('おてほんの すいそうは ルールを まもっている', () => {
    const world = starterTank()
    expect(world.creatures.length).toBeGreaterThan(5)
    expect(world.decor.some(d => d.kind === 'anemone')).toBe(true)
    expect(world.creatures.some(c => c.species === 'clown')).toBe(true)
  })
})
