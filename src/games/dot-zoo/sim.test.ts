import { describe, expect, test } from 'vitest'
import { FOODS, GRID, MAX_ANIMALS, OBJECTS, SPECIES } from './data'
import {
  addAnimal, addObject, nearHabitat, pokeAnimal, inviteToPerch, offerFood, checkAnimal, checkFood, checkObject, createWorld, dropFood, drainEvents, isNightClock, removeAnimal, removeAt, removeObject,
  ringPoint, stepWorld, zooRating, DAY_SECONDS, RING, type World,
} from './sim'
import { fromView, groundAt, toScreen, toView, viewDir } from './iso'

function run(world: World, seconds: number) {
  for (let t = 0; t < seconds; t += .05) stepWorld(world, .05)
}

describe('data', () => {
  test('どうぶつ・もの・えさの id が かさならず、どうぶつは たべられる えさが ある', () => {
    expect(new Set(SPECIES.map(s => s.id)).size).toBe(SPECIES.length)
    expect(new Set(OBJECTS.map(o => o.kind)).size).toBe(OBJECTS.length)
    const foods = new Set(FOODS.map(f => f.kind))
    for (const s of SPECIES) {
      expect(s.eats.length).toBeGreaterThan(0)
      for (const f of s.eats) expect(foods.has(f)).toBe(true)
      expect(s.limit).toBeGreaterThan(0)
    }
    // にくは にくしょく、くさは そうしょく。
    expect(SPECIES.find(s => s.id === 'lion')!.eats).toEqual(['meat'])
    expect(SPECIES.find(s => s.id === 'zebra')!.eats).toContain('grass')
    expect(SPECIES.find(s => s.id === 'giraffe')!.limit).toBe(1)
  })
})

describe('おく ルール', () => {
  test('キリンは 1とう まで', () => {
    const world = createWorld()
    expect(checkAnimal(world, 'giraffe', 2, 2).ok).toBe(true)
    addAnimal(world, 'giraffe', 2, 2)
    const second = checkAnimal(world, 'giraffe', 5, 5)
    expect(second.ok).toBe(false)
    if (!second.ok) expect(second.reason).toContain('キリンは 1とう')
  })

  test('どうぶつは ぜんぶで 上限まで', () => {
    const world = createWorld()
    let n = 0
    for (const s of SPECIES) {
      if (s.needsPond) continue
      for (let i = 0; i < s.limit && n < MAX_ANIMALS; i++, n++) addAnimal(world, s.id, n % GRID, Math.floor(n / GRID))
    }
    expect(world.animals.length).toBe(MAX_ANIMALS)
    const r = checkAnimal(world, 'rabbit', 10, 10)
    expect(r.ok).toBe(false)
  })

  test('ペンギンは いけが ないと おけず、いけの なかには おける', () => {
    const world = createWorld()
    const r = checkAnimal(world, 'penguin', 3, 3)
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.reason).toContain('いけ')
    addObject(world, 'pond', 3, 3)
    expect(checkAnimal(world, 'penguin', 4, 4).ok).toBe(true)
    expect(checkAnimal(world, 'lion', 4, 4).ok).toBe(false)
  })

  test('ワニと フラミンゴは いけが なくても おけて、いけの なかにも はいれる', () => {
    const world = createWorld()
    expect(checkAnimal(world, 'crocodile', 2, 2).ok).toBe(true)
    expect(checkAnimal(world, 'flamingo', 2, 2).ok).toBe(true)
    addObject(world, 'pond', 5, 5)
    expect(checkAnimal(world, 'crocodile', 6, 6).ok).toBe(true)
    expect(checkAnimal(world, 'flamingo', 6, 6).ok).toBe(true)
    expect(checkAnimal(world, 'bear', 6, 6).ok).toBe(false)
    expect(checkAnimal(world, 'kangaroo', 6, 6).ok).toBe(false)
  })

  test('ものは かさねられず、かこいから はみだせない', () => {
    const world = createWorld()
    addObject(world, 'tree', 1, 1)
    expect(checkObject(world, 'rock', 1, 1).ok).toBe(false)
    expect(checkObject(world, 'pond', GRID - 1, 0).ok).toBe(false)
    expect(checkObject(world, 'rock', -1, 0).ok).toBe(false)
    expect(checkAnimal(world, 'zebra', 1, 1).ok).toBe(false)
  })

  test('かたづけると もとに もどる', () => {
    const world = createWorld()
    addObject(world, 'rock', 4, 4)
    const a = addAnimal(world, 'panda', 8, 8)
    expect(removeAt(world, a.x, a.z)).toEqual({ kind: 'animal', species: 'panda' })
    expect(removeAt(world, 4.5, 4.5)).toEqual({ kind: 'object', object: 'rock' })
    expect(world.animals).toHaveLength(0)
    expect(world.objects).toHaveLength(0)
    expect(removeAt(world, 4.5, 4.5)).toBeNull()
  })
})

describe('えさ', () => {
  test('たべる どうぶつが いない えさは なげられない', () => {
    const world = createWorld()
    addAnimal(world, 'zebra', 2, 2)
    const r = checkFood(world, 'meat', 6, 6)
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.reason).toContain('おにく')
    expect(checkFood(world, 'grass', 6, 6).ok).toBe(true)
  })

  test('おにくは ライオンが たべ、シマウマは たべない', () => {
    const world = createWorld(3)
    world.clock = .25
    const lion = addAnimal(world, 'lion', 2, 2)
    const zebra = addAnimal(world, 'zebra', 6, 6)
    const lionHunger = lion.hunger
    dropFood(world, 'meat', 6.5, 6.5)
    const seen: string[] = []
    for (let t = 0; t < 30 && world.foods.length; t += .05) {
      stepWorld(world, .05)
      for (const e of drainEvents(world)) if (e.type === 'eat' || e.type === 'ate') seen.push(`${e.type}:${e.animal.species}`)
    }
    expect(world.foods).toHaveLength(0)
    expect(seen).toContain('eat:lion')
    expect(seen).toContain('ate:lion')
    expect(seen.some(s => s.endsWith('zebra'))).toBe(false)
    expect(lion.hunger).toBeLessThan(lionHunger)
    expect(zebra.state).not.toBe('eat')
  })
})

describe('ワシ', () => {
  test('きの うえに おくと とまり、ときどき とびたって また とまる', () => {
    const world = createWorld(11)
    world.clock = .25
    const tree = addObject(world, 'tree', 3, 3)
    addObject(world, 'palm', 8, 8)
    addObject(world, 'rock', 2, 9)
    expect(checkAnimal(world, 'eagle', 3, 3).ok).toBe(true)
    // いわや き いがいの ものの うえ（しげみ）には おけない。
    addObject(world, 'bush', 6, 2)
    expect(checkAnimal(world, 'eagle', 6, 2).ok).toBe(false)
    const eagle = addAnimal(world, 'eagle', 3, 3)
    expect(eagle.perch).toBe(tree.id)
    expect(eagle.alt).toBeGreaterThan(1)
    // おなじ きには 2わめは とまれない。
    expect(checkAnimal(world, 'eagle', 3, 3).ok).toBe(false)
    const seen = new Set<string>()
    let maxAlt = 0
    for (let t = 0; t < 240; t += .05) {
      stepWorld(world, .05)
      maxAlt = Math.max(maxAlt, eagle.alt)
      seen.add(eagle.state === 'fly' ? 'fly' : eagle.perch !== null ? 'perch' : eagle.alt === 0 ? 'ground' : 'other')
      for (const e of drainEvents(world)) if (e.type === 'takeoff') seen.add('takeoff')
    }
    expect(seen).toContain('takeoff')
    expect(seen).toContain('fly')
    expect(seen).toContain('perch')
    expect(seen).toContain('ground')
    expect(maxAlt).toBeGreaterThan(2)
  })

  test('よばれた とりだけが ちかい とまりぎへ とんでいく', () => {
    const world = createWorld(7)
    const bird = addAnimal(world, 'macaw', 2, 3)
    const other = addAnimal(world, 'eagle', 5, 3)
    expect(inviteToPerch(world, bird).ok).toBe(false)
    const perch = addObject(world, 'perch', 3, 3)
    expect(inviteToPerch(world, bird).ok).toBe(true)
    expect(bird.fly?.perch).toBe(perch.id)
    expect(inviteToPerch(world, other).ok).toBe(false)
    for (let i = 0; i < 200 && bird.state === 'fly'; i++) stepWorld(world, .05)
    expect(bird.perch).toBe(perch.id)
    expect(inviteToPerch(world, bird).ok).toBe(false)
  })

  test('とんでいる とりと じめんの こが かさなっても えらんだ こだけ かえる', () => {
    const world = createWorld()
    const fox = addAnimal(world, 'fox', 5, 5)
    const macaw = addAnimal(world, 'macaw', 5, 5, { state: 'fly', alt: 2 })
    offerFood(world, macaw.id, 'fruit')
    expect(removeAnimal(world, macaw)).toEqual({ kind: 'animal', species: 'macaw' })
    expect(world.animals).toEqual([fox])
    expect(world.foods[0].recipient).toBeUndefined()
  })

  test('とまっている きを かたづけると とんで じめんに おりる', () => {
    const world = createWorld(4)
    world.clock = .25
    const tree = addObject(world, 'tree', 5, 5)
    const eagle = addAnimal(world, 'eagle', 5, 5)
    removeObject(world, tree)
    stepWorld(world, .05)
    expect(eagle.perch).toBeNull()
    expect(eagle.state).toBe('fly')
    for (let t = 0; t < 20 && eagle.state === 'fly'; t += .05) stepWorld(world, .05)
    expect(eagle.state).not.toBe('fly')
    expect(eagle.alt).toBe(0)
  })

  test('いけの さかなを とびながら つかまえる', () => {
    const world = createWorld(9)
    world.clock = .25
    addObject(world, 'pond', 6, 6)
    const eagle = addAnimal(world, 'eagle', 1, 1)
    dropFood(world, 'fish', 7.5, 7.5)
    const seen: string[] = []
    for (let t = 0; t < 30 && world.foods.length; t += .05) {
      stepWorld(world, .05)
      for (const e of drainEvents(world)) if (e.type === 'eat' || e.type === 'ate') seen.push(e.type)
    }
    expect(world.foods).toHaveLength(0)
    expect(seen).toEqual(['eat', 'ate'])
    run(world, 15)
    // いけの なかに おりたままに ならない。
    if (eagle.state !== 'fly' && eagle.perch === null) expect(eagle.alt).toBe(0)
    expect(world.animals.every(a => a.alt > 0 || a.state === 'fly' || !(a.x >= 6 && a.x < 9 && a.z >= 6 && a.z < 9))).toBe(true)
  })
})

describe('1日', () => {
  test('カワウソは いけでは およぎ、りくでは たつ', () => {
    const world = createWorld()
    addObject(world, 'pond', 2, 2)
    const otter = addAnimal(world, 'otter', 3, 3)
    stepWorld(world, .05)
    expect(otter.pose).toBe('swim')
    otter.x = 6.5
    stepWorld(world, .05)
    expect(otter.pose).toBe('idle')
  })

  test('よるに なると ねむり、あさに おきる', () => {
    const world = createWorld(5)
    world.clock = .66
    const a = addAnimal(world, 'rabbit', 5, 5)
    run(world, DAY_SECONDS * .1)
    expect(isNightClock(world.clock)).toBe(true)
    expect(a.state).toBe('sleep')
    const r = checkFood(world, 'grass', 3, 3)
    expect(r.ok).toBe(false)
    run(world, DAY_SECONDS * .3)
    expect(world.night).toBe(false)
    run(world, 10)
    expect(a.state).not.toBe('sleep')
  })

  test.each(['owl', 'hedgehog', 'frog', 'raccoon', 'hamster'] as const)('%sは ひるに ねて、よるに おきて すきな えさを たべる', species => {
    const world = createWorld(7)
    const animal = addAnimal(world, species, 5, 5)
    run(world, 5)
    expect(animal.state).toBe('sleep')
    expect(offerFood(world, animal.id)).toMatchObject({ ok: false, reason: expect.stringContaining('よるまで') })
    world.clock = .74
    run(world, 6)
    expect(animal.state).not.toBe('sleep')
    animal.hunger = .8
    expect(offerFood(world, animal.id).ok).toBe(true)
    run(world, 12)
    expect(animal.hunger).toBeLessThan(.5)
  })

  test('ミーアキャットの みはりに ちかくの なかまが こたえる', () => {
    const world = createWorld(6)
    const leader = addAnimal(world, 'meerkat', 3, 3)
    const neighbor = addAnimal(world, 'meerkat', 4, 3)
    const asleep = addAnimal(world, 'meerkat', 3, 4)
    const distant = addAnimal(world, 'meerkat', 8, 8)
    asleep.state = 'sleep'
    neighbor.state = 'walk'
    pokeAnimal(world, leader)
    expect(neighbor).toMatchObject({ state: 'act', pose: 'act', bubble: 'note' })
    expect(asleep.state).toBe('sleep')
    expect(distant.state).toBe('idle')
    run(world, 1.5)
    expect(neighbor.state).toBe('idle')
  })

  test('おなじ いけの ハクチョウが むきあって はねを ひろげる', () => {
    const world = createWorld(7)
    addObject(world, 'pond', 4, 4)
    const first = addAnimal(world, 'swan', 4, 5)
    const second = addAnimal(world, 'swan', 5, 5)
    pokeAnimal(world, first)
    expect(first).toMatchObject({ facing: 0, bubble: 'heart', hop: 0 })
    expect(second).toMatchObject({ facing: Math.PI, bubble: 'heart', pose: 'act' })
    run(world, 2)
    second.x = 8.5
    pokeAnimal(world, first)
    expect(first.bubble).toBe('note')
    expect(second.bubble).not.toBe('heart')
  })

  test('よるの フェネックが ちかくの なかまの こえに みみを むける', () => {
    const world = createWorld(6)
    world.clock = .75
    const caller = addAnimal(world, 'fennec', 3, 3)
    const neighbor = addAnimal(world, 'fennec', 4, 3)
    const distant = addAnimal(world, 'fennec', 9, 3)
    pokeAnimal(world, caller)
    expect(neighbor).toMatchObject({ state: 'listen', pose: 'act', facing: Math.PI })
    expect(distant.state).toBe('idle')
    run(world, .55)
    expect(neighbor.state).toBe('react')
  })

  test('よるの カエルが じゅんばんに なきかえす', () => {
    const world = createWorld(6)
    world.clock = .75
    const frogs = [3, 4, 5, 9].map(x => addAnimal(world, 'frog', x, 3))
    const calls = () => drainEvents(world).filter(e => e.type === 'react').map(e => e.animal.id)
    pokeAnimal(world, frogs[0])
    expect(calls()).toEqual([frogs[0].id])
    run(world, .55)
    expect(calls()).toEqual([frogs[1].id])
    run(world, .5)
    expect(calls()).toEqual([frogs[2].id])
  })

  test('みずぎわの アライグマが いけを むいて みずを はねる', () => {
    const world = createWorld()
    addObject(world, 'pond', 4, 4)
    const raccoon = addAnimal(world, 'raccoon', 7, 5)
    pokeAnimal(world, raccoon)
    expect(drainEvents(world)).toContainEqual({ type: 'splash', x: 7, z: 5.5 })
    expect(Math.cos(raccoon.facing)).toBeCloseTo(-1)
    raccoon.state = 'sleep'
    pokeAnimal(world, raccoon)
    expect(drainEvents(world)).toEqual([])
    raccoon.state = 'idle'
    raccoon.x = 9
    pokeAnimal(world, raccoon)
    expect(drainEvents(world).some(e => e.type === 'splash')).toBe(false)
  })

  test('カメレオンが コオロギを たべる', () => {
    const world = createWorld(7)
    const animal = addAnimal(world, 'chameleon', 5, 5)
    animal.hunger = .8
    expect(offerFood(world, animal.id, 'cricket').ok).toBe(true)
    run(world, 15)
    expect(animal.hunger).toBeLessThan(.5)
    expect(world.foods).toHaveLength(0)
  })

  test('おおきな いけも ふちから 2マスまでが そばになる', () => {
    const world = createWorld()
    const pond = addObject(world, 'pond', 2, 2)
    const swan = addAnimal(world, 'swan', 6, 3)
    expect(nearHabitat(swan, pond)).toBe(true)
    swan.x = 7.1
    expect(nearHabitat(swan, pond)).toBe(false)
  })

  test('ビーバーは いけで しっぽを たたいて みずを はねる', () => {
    const world = createWorld(7)
    expect(checkAnimal(world, 'beaver', 5, 5).ok).toBe(false)
    addObject(world, 'pond', 4, 4)
    const animal = addAnimal(world, 'beaver', 5, 5)
    animal.facing = 0
    pokeAnimal(world, animal)
    expect(drainEvents(world)).toContainEqual({ type: 'splash', x: 5.5 - .43, z: 5.5 })
    animal.x = 8.5
    pokeAnimal(world, animal)
    expect(drainEvents(world).some(e => e.type === 'splash')).toBe(false)
  })

  test('よるの いけで えらんだ ビーバーが きのえだを たべる', () => {
    const world = createWorld(7)
    world.clock = .75
    addObject(world, 'pond', 4, 4)
    const first = addAnimal(world, 'beaver', 4, 4)
    const second = addAnimal(world, 'beaver', 5, 5)
    second.hunger = .85
    expect(offerFood(world, second.id, 'twig').ok).toBe(true)
    expect(world.foods[0]).toMatchObject({ x: 5.5, z: 5.5, recipient: second.id })
    run(world, 12)
    expect(world.foods).toHaveLength(0)
    expect(second.hunger).toBeLessThan(first.hunger)
  })

  test('いけに とどけた かいそうを ウミガメが たべる', () => {
    const world = createWorld(7)
    addObject(world, 'pond', 4, 4)
    const turtle = addAnimal(world, 'seaTurtle', 5, 5)
    turtle.hunger = .85
    expect(offerFood(world, turtle.id, 'seaweed').ok).toBe(true)
    expect(world.foods[0]).toMatchObject({ recipient: turtle.id, kind: 'seaweed', x: 5.5, z: 5.5 })
    run(world, 12)
    expect(turtle.hunger).toBeLessThan(.5)
    expect(world.foods).toHaveLength(0)
  })

  test('ウミガメが いけの むこうの かいそうまで およぐ', () => {
    const world = createWorld(7)
    addObject(world, 'pond', 4, 4)
    const turtle = addAnimal(world, 'seaTurtle', 4, 4)
    turtle.hunger = .85
    expect(checkFood(world, 'seaweed', 5.5, 5.5).ok).toBe(true)
    dropFood(world, 'seaweed', 5.5, 5.5)
    for (let i = 0; i < 400 && world.foods.length; i++) stepWorld(world, .05)
    expect(world.foods).toHaveLength(0)
    expect(Math.hypot(turtle.x - 5.5, turtle.z - 5.5)).toBeLessThan(.8)
    expect(turtle.hunger).toBeLessThan(.5)
  })

  test('ひょうかは どうぶつが ふえると あがる', () => {
    const world = createWorld()
    expect(zooRating(world)).toBe(0)
    addAnimal(world, 'lion', 1, 1)
    const one = zooRating(world)
    for (const [s, x] of [['zebra', 3], ['elephant', 5], ['panda', 7], ['monkey', 9]] as const) addAnimal(world, s, x, 3)
    addObject(world, 'rock', 0, 8); addObject(world, 'tree', 2, 8); addObject(world, 'bamboo', 4, 8); addObject(world, 'flowers', 6, 8)
    expect(zooRating(world)).toBeGreaterThan(one)
  })
})

describe('iso', () => {
  test('画面 ↔ 地面の ざひょうが もどる', () => {
    for (let r = 0; r < 4; r++) {
      const [vx, vz] = toView(3.2, 7.9, r)
      const [x, z] = fromView(vx, vz, r)
      expect(x).toBeCloseTo(3.2)
      expect(z).toBeCloseTo(7.9)
      const [sx, sy] = toScreen(3.2, 0, 7.9, r)
      const [gx, gz] = groundAt(sx, sy, r)
      expect(gx).toBeCloseTo(3.2)
      expect(gz).toBeCloseTo(7.9)
    }
  })

  test('かいてんすると スプライトの むきも まわる', () => {
    expect(viewDir(0, 0)).toBe(0)
    expect(viewDir(0, 1)).not.toBe(viewDir(0, 0))
    expect(viewDir(Math.PI / 2, 0)).toBe(2)
  })

  test('そとの みちは 1しゅうで もとの ばしょ', () => {
    const [x0, z0] = ringPoint(1)
    const [x1, z1] = ringPoint(1 + RING)
    expect(x1).toBeCloseTo(x0)
    expect(z1).toBeCloseTo(z0)
  })
})

describe('どうぶつの そばで えさやり', () => {
  test.each(['fox', 'sheep', 'tortoise', 'otter', 'camel', 'redPanda', 'macaw', 'ostrich', 'duck', 'meerkat', 'alpaca', 'swan', 'chameleon', 'goat', 'reindeer', 'seaTurtle', 'squirrel', 'chipmunk'] as const)('%s は すきな えさを たべる', id => {
    const world = createWorld(7)
    const a = addAnimal(world, id, 5, 5)
    a.hunger = .8
    expect(offerFood(world, a.id).ok).toBe(true)
    run(world, 18)
    expect(a.hunger).toBeLessThan(.5)
    expect(world.foods).toHaveLength(0)
  })

  test('ねている とき・いっぱいの とき・いない ときは ふやさない', () => {
    const world = createWorld()
    const a = addAnimal(world, 'fox', 5, 5)
    a.state = 'sleep'
    expect(offerFood(world, a.id).ok).toBe(false)
    expect(world.foods).toHaveLength(0)
    a.state = 'idle'
    for (let i = 0; i < 6; i++) expect(offerFood(world, a.id).ok).toBe(true)
    expect(offerFood(world, a.id).ok).toBe(false)
    expect(offerFood(world, -1).ok).toBe(false)
    expect(world.foods).toHaveLength(6)
  })

  test('ほかの こが ちかくても、えらんだ こが たべる', () => {
    const world = createWorld(9)
    const fox = addAnimal(world, 'fox', 5, 5)
    const panda = addAnimal(world, 'redPanda', 6, 5)
    panda.state = 'react'
    panda.timer = 2
    offerFood(world, panda.id, 'fruit')
    run(world, 1)
    expect(world.foods[0].eater).toBeNull()
    run(world, 12)
    const meals = drainEvents(world).filter(e => e.type === 'ate')
    expect(meals.map(e => e.animal.id)).toEqual([panda.id])
    expect(fox.hunger).toBeGreaterThan(.4)
  })

  test('おうちに かえった こへの えさは ほかの こが たべられる', () => {
    const world = createWorld(9)
    const fox = addAnimal(world, 'fox', 5, 5)
    const panda = addAnimal(world, 'redPanda', 6, 5)
    offerFood(world, panda.id, 'fruit')
    removeAt(world, panda.x, panda.z)
    run(world, 12)
    expect(drainEvents(world).some(e => e.type === 'ate' && e.animal.id === fox.id)).toBe(true)
  })

  test('いけの カピバラには きしに くさを おく', () => {
    const world = createWorld()
    addObject(world, 'pond', 4, 4)
    const a = addAnimal(world, 'capybara', 5, 5)
    expect(offerFood(world, a.id).ok).toBe(true)
    const f = world.foods[0]
    expect(f.kind).toBe('grass')
    expect(f.x < 4 || f.x >= 7 || f.z < 4 || f.z >= 7).toBe(true)
  })
})
