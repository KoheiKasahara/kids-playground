import { describe, expect, test } from 'vitest'
import { restore, serialize, starterZoo } from './save'
import { addAnimal, addObject, checkAnimal, createWorld, removeObject } from './sim'

describe('save', () => {
  test('ほぞんして もどすと おなじ ならび', () => {
    const world = createWorld()
    addObject(world, 'pond', 2, 2)
    addObject(world, 'tree', 8, 8)
    addAnimal(world, 'penguin', 3, 3)
    addAnimal(world, 'giraffe', 6, 6)
    const back = restore(JSON.parse(JSON.stringify(serialize(world))))
    expect(back.objects.map(o => [o.kind, o.x, o.z])).toEqual([['pond', 2, 2], ['tree', 8, 8]])
    expect(back.animals.map(a => a.species)).toEqual(['penguin', 'giraffe'])
  })

  test('さいごの いけを かたづけても カバと ペンギンは つづきに のこる', () => {
    const world = starterZoo()
    const pond = world.objects.find(o => o.kind === 'pond')!
    expect(checkAnimal(world, 'hippo', 2, 4).ok).toBe(true)
    addAnimal(world, 'hippo', 2, 4)
    removeObject(world, pond)
    expect(checkAnimal(world, 'penguin', 2, 4).ok).toBe(false)
    expect(restore(serialize(world)).animals.map(a => a.species)).toEqual(world.animals.map(a => a.species))
  })

  test('きに とまった ワシも もとの きに もどる', () => {
    const world = createWorld()
    addObject(world, 'tree', 4, 4)
    addAnimal(world, 'eagle', 4, 4)
    addAnimal(world, 'capybara', 1, 1)
    const back = restore(JSON.parse(JSON.stringify(serialize(world))))
    expect(back.animals.map(a => a.species)).toEqual(['eagle', 'capybara'])
    expect(back.animals[0].perch).toBe(back.objects[0].id)
  })

  test('こわれた データや ルールいはんは すてる', () => {
    expect(restore(null).animals).toHaveLength(0)
    expect(restore('x').objects).toHaveLength(0)
    const back = restore({
      clock: 5,
      objects: [{ k: 'tree', x: 1, z: 1 }, { k: 'tree', x: 1, z: 1 }, { k: 'castle', x: 2, z: 2 }, { k: 'rock', x: 99, z: 0 }],
      animals: [{ s: 'giraffe', x: 4.5, z: 4.5 }, { s: 'giraffe', x: 5.5, z: 5.5 }, { s: 'dragon', x: 3, z: 3 }, { s: 'penguin', x: 6, z: 6 }, { s: 'lion', x: -3, z: 2 }],
    })
    expect(back.objects).toHaveLength(1)
    expect(back.animals.map(a => a.species)).toEqual(['giraffe', 'penguin'])
    expect(back.clock).toBeLessThan(1)
  })

  test('おてほんの どうぶつえんは ルールを まもっている', () => {
    const world = starterZoo()
    expect(world.animals.length).toBeGreaterThan(2)
    expect(world.objects.some(o => o.kind === 'pond')).toBe(true)
    expect(world.animals.some(a => a.species === 'penguin')).toBe(true)
  })
})

test('あたらしい なかまも ほぞんから ふくげんできる', () => {
  const world = createWorld()
  for (const [i, id] of (['fox', 'sheep', 'tortoise'] as const).entries()) addAnimal(world, id, i * 2, 3)
  expect(restore(JSON.parse(JSON.stringify(serialize(world)))).animals.map(a => a.species)).toEqual(['fox', 'sheep', 'tortoise'])
})
