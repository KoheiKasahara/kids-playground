import { describe, expect, test } from 'vitest'
import { restore, serialize, starterZoo } from './save'
import { addAnimal, addObject, checkAnimal, createWorld, inviteToPerch, offerFood, stepWorld, removeObject } from './sim'

describe('save', () => {
  test('まわしぐるまの とめた むきを おぼえる', () => {
    const world = createWorld()
    addObject(world, 'wheel', 2, 2).wheelStartFrame = 7
    const saved = serialize(world)
    expect(restore(JSON.parse(JSON.stringify(saved))).objects[0].wheelStartFrame).toBe(7)
    for (const frame of [undefined, -1, 12, .5, '7']) {
      expect(restore({ ...saved, objects: [{ ...saved.objects[0], wheelStartFrame: frame }] }).objects[0].wheelStartFrame).toBeUndefined()
    }
  })

  test('ほぞんして もどすと おなじ ならび', () => {
    const world = createWorld()
    addObject(world, 'pond', 2, 2)
    addObject(world, 'tree', 8, 8)
    addAnimal(world, 'penguin', 3, 3)
    addAnimal(world, 'giraffe', 6, 6).mood = .91
    const back = restore(JSON.parse(JSON.stringify(serialize(world))))
    expect(back.animals[1].mood).toBe(.91)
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

  test.each(['tree', 'perch'] as const)('%s に とまった ワシは ほぞんしても おなじ ところに いる', kind => {
    const world = createWorld()
    addObject(world, kind, 4, 4)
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
  for (const [i, id] of (['fox', 'sheep', 'tortoise', 'otter', 'camel', 'redPanda', 'macaw', 'ostrich', 'duck', 'owl', 'hedgehog', 'frog'] as const).entries()) addAnimal(world, id, 1 + (i % 4) * 2, 3 + Math.floor(i / 4) * 2)
  expect(restore(JSON.parse(JSON.stringify(serialize(world)))).animals.map(a => a.species)).toEqual(['fox', 'sheep', 'tortoise', 'otter', 'camel', 'redPanda', 'macaw', 'ostrich', 'duck', 'owl', 'hedgehog', 'frog'])
})


test('とどけた えさの あいてと のこりを ほぞんする', () => {
  const world = createWorld()
  addAnimal(world, 'fox', 2, 2)
  const recipient = addAnimal(world, 'fox', 7, 7)
  expect(offerFood(world, recipient.id, 'fruit').ok).toBe(true)
  world.foods[0].left = .45
  world.foods[0].age = 5
  const back = restore(JSON.parse(JSON.stringify(serialize(world))))
  expect(back.foods).toHaveLength(1)
  expect(back.foods[0]).toMatchObject({ recipient: back.animals[1].id, kind: 'fruit', left: .45, age: 5 })
})


test.each(['fox', 'eagle'] as const)('%s が とどいた えさを たべている とちゅうから つづける', species => {
  const world = createWorld()
  if (species === 'eagle') addObject(world, 'pond', 3, 3)
  const animal = addAnimal(world, species, 4, 4)
  const kind = species === 'eagle' ? 'fish' : 'fruit'
  expect(offerFood(world, animal.id, kind).ok).toBe(true)
  const meal = world.foods[0]
  animal.state = 'eat'
  animal.food = meal.id
  meal.eater = animal.id
  meal.left = .12
  meal.age = 40
  const back = restore(JSON.parse(JSON.stringify(serialize(world))))
  expect(back.animals[0].state).toBe('eat')
  expect(back.foods[0].eater).toBe(back.animals[0].id)
  for (let i = 0; i < 10; i++) stepWorld(back, .05)
  expect(back.foods).toHaveLength(0)
  expect(back.events.filter(e => e.type === 'ate')).toHaveLength(1)
})


test('とまりぎに よんだ とりが つづきから とんで とうちゃくする', () => {
  const world = createWorld()
  const bird = addAnimal(world, 'macaw', 2, 2)
  addObject(world, 'perch', 6, 2)
  expect(inviteToPerch(world, bird).ok).toBe(true)
  stepWorld(world, .05)
  const back = restore(JSON.parse(JSON.stringify(serialize(world))))
  const resumed = back.animals[0]
  expect(resumed).toMatchObject({ state: 'fly', x: bird.x, z: bird.z, alt: bird.alt, perch: null })
  expect(resumed.fly?.perch).toBe(back.objects[0].id)
  for (let i = 0; i < 200 && resumed.state === 'fly'; i++) stepWorld(back, .05)
  expect(resumed.perch).toBe(back.objects[0].id)
  expect(back.events.filter(e => e.type === 'arrivedAtPerch')).toHaveLength(1)
})
