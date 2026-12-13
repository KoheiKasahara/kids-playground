import { growAmethystOvernight, nearestAmethyst, tendAmethyst } from './geodes'
import { describe, expect, it } from 'vitest'
import { SPAWN_GROUND, spawnHerd } from './animals'
import { BIOMES, biome, isBiomeId, type BiomeId } from './biomes'
import { deliverNectar, foragingFlight } from './bees'
import { boardCart, advanceCart, cartStepTime, CART_STEP_MS } from './rails'
import { encodeGrid } from './saveCodec'
import { crystalMine, Draft, NEW_WORLD, ruin } from './terrain'
import { climb, DEFAULT_WORLD, foundTreasures, isStable, materialCode, startWalker, surfaceOf, toggleLever, walk, weatherOutdoorCopper, World, type Material } from './world'

const SEED = 5
const worlds = new Map(BIOMES.map(land => [land.id, land.create(NEW_WORLD, SEED)]))
const has = (id: BiomeId, ...materials: Material[]) => {
  const found = new Set([...worlds.get(id)!.blocks()].map(b => b.material))
  return materials.every(material => found.has(material))
}

describe.each(BIOMES.map(b => [b.id, b] as const))('%s world', (id, land) => {
  const world = worlds.get(id)!
  const center = Math.floor(world.size / 2)
  it('is a wide world with a full floor, every treasure hidden, and the same shape for the same seed', () => {
    expect(world).toMatchObject(NEW_WORLD)
    for (let x = 0; x < world.size; x++) for (let z = 0; z < world.size; z++) expect(world.codeAt(x, 0, z)).not.toBe(0)
    expect(world.treasures.length).toBeGreaterThan(20)
    expect(foundTreasures(world)).toEqual([])
    for (const t of world.treasures) expect(world.topY(t.x, t.z)).toBeGreaterThan(t.y)
    expect(encodeGrid(land.create(NEW_WORLD, SEED)).cells).toBe(encodeGrid(world).cells)
    expect(encodeGrid(land.create(NEW_WORLD, SEED + 1)).cells).not.toBe(encodeGrid(world).cells)
    expect(encodeGrid(land.create()).cells).toBe(encodeGrid(land.create(NEW_WORLD, 0)).cells)
  })
  it('does not change by itself: no lava, ice or snow reactions and no sand hanging in the air', () => {
    expect(isStable(world)).toBe(true)
    for (const b of world.blocks()) if (b.material === 'sand') expect(world.codeAt(b.x, b.y - 1, b.z)).not.toBe(0)
  })
  it('starts on an open plaza where the player can stand and walk away', () => {
    const start = startWalker(world, center, center)
    expect(world.topY(center, center)).toBe(start.y - 1)
    expect(SPAWN_GROUND).toContain(surfaceOf(world)(center, center)?.material)
    for (const dir of [{ x: 1, z: 0 }, { x: -1, z: 0 }, { x: 0, z: 1 }, { x: 0, z: -1 }]) expect(walk(world, start, dir)).not.toEqual(start)
  })
  it('puts its animals near the start on open ground, never on trees, water or lava', () => {
    const herd = spawnHerd(world, land.animals, SEED)
    const surface = surfaceOf(world)
    expect(herd).toHaveLength(land.animals.length)
    expect(herd.length).toBeGreaterThanOrEqual(4)
    // あかちゃんが うまれるように、おなじ どうぶつが 2ひき いじょう いる
    expect(herd.some(a => herd.filter(b => b.kind === a.kind).length >= 2)).toBe(true)
    expect(new Set(herd.map(a => `${a.x},${a.z}`)).size).toBe(herd.length)
    expect(herd.map(a => a.id)).toEqual(herd.map((_, index) => index))
    for (const animal of herd) {
      expect(SPAWN_GROUND).toContain(surface(animal.x, animal.z)?.material)
      expect(world.topY(animal.x, animal.z)).toBe(world.topY(animal.x, animal.z, true))
      expect(Math.hypot(animal.x - center, animal.z - center)).toBeLessThan(20)
    }
    expect(spawnHerd(world, land.animals, SEED)).toEqual(herd)
  })
  it('also fits the smallest world', () => {
    const small = land.create(DEFAULT_WORLD, SEED)
    expect(small).toMatchObject(DEFAULT_WORLD)
    expect(foundTreasures(small)).toEqual([])
    expect(isStable(small)).toBe(true)
    expect(spawnHerd(small, land.animals, SEED).length).toBeGreaterThanOrEqual(4)
  })
})

describe('biomes', () => {
  it('each has its own look and features', () => {
    expect(has('sakura', 'sakura', 'beehive', 'flowering_azalea', 'bed')).toBe(true)
    expect(has('aquarium', 'cod_aquarium', 'salmon_aquarium', 'tropical_aquarium', 'sea_lantern')).toBe(true)
    expect(has('meadow', 'grass', 'water', 'flower', 'snow', 'plank', 'wheat', 'stonebrick', 'clay')).toBe(true)
    expect(has('desert', 'sandstone', 'lava', 'cactus', 'gold', 'water')).toBe(true)
    expect(has('snow', 'ice', 'mushroom', 'pumpkin', 'lamp')).toBe(true)
    expect(has('island', 'coral', 'lava', 'shell', 'plank', 'cloud', 'prismarine', 'sea_lantern')).toBe(true)
    expect(has('forest', 'mushcap', 'mushroom', 'plank', 'lamp', 'melon', 'wood_x', 'wood_z')).toBe(true)
    expect(has('volcano', 'lava', 'obsidian', 'gold', 'water', 'crystal', 'basalt', 'gravel')).toBe(true)
    expect(has('sky', 'cloud', 'water', 'grass', 'crystal')).toBe(true)
    expect(has('castle', 'stonebrick', 'glass', 'farmland', 'wheat', 'water')).toBe(true)
    expect(has('crystal', 'crystal', 'glass', 'ice', 'water', 'quartz', 'sea_lantern', 'iron_ore', 'copper_ore', 'gold_ore', 'diamond_ore')).toBe(true)
    expect(has('adventure', 'snow', 'sand', 'cactus', 'coral', 'sandstone', 'leaf')).toBe(true)
    expect(BIOMES.length).toBeGreaterThanOrEqual(10)
    expect(new Set(BIOMES.map(b => b.sky)).size).toBe(BIOMES.length)
    expect(new Set(BIOMES.map(b => b.label)).size).toBe(BIOMES.length)
    // ちけいを まわると けいとの いろが ぜんぶ そろう
    expect(new Set(BIOMES.flatMap(b => b.animals.map(a => a.wool)).filter(Boolean))).toEqual(new Set(['white', 'pink', 'yellow', 'blue']))
    expect([isBiomeId('desert'), isBiomeId('sky'), isBiomeId('moon'), isBiomeId(undefined)]).toEqual([true, true, false, false])
    expect(biome('castle').label).toBe('おしろ')
  })
  it.each([64, NEW_WORLD.size])('opens the castle vault from the courtyard in a %i-wide world', size => {
    const world = biome('castle').create({ size, height: 24 }, SEED)
    const [interior, lever] = [...world.indicesOf('lever')].map(i => world.position(i)).sort((a, b) => a.z - b.z)
    expect(world.topY(lever.x, lever.z)).toBe(lever.y)
    const door = { x: lever.x - 2, y: lever.y, z: lever.z - 1 }
    const at = { ...door, z: door.z + 1 }
    const inward = { x: 0, z: -1 }
    const lamp = { ...door, x: door.x + 1 }
    expect(world.materialAt(door)).toBe('iron_door')
    expect(walk(world, at, inward)).toBe(at)
    toggleLever(world, lever)
    expect(world.materialAt(lamp)).toBe('redstone_lamp_on')
    expect(world.materialAt({ ...lamp, z: lamp.z + 2 })).toBe('note_on')
    const inside = walk(world, walk(world, at, inward), inward)
    expect(inside).toEqual({ ...door, z: door.z - 1 })
    expect(world.materialAt({ ...inside, z: inside.z - 2 })).toBe('gold')
    toggleLever(world, lever)
    expect(world.materialAt(door)).toBe('iron_door')
    expect(world.materialAt(lamp)).toBe('redstone_lamp')
    const bulb = { ...lever, z: lever.z + 1 }
    expect(world.materialAt(bulb)).toBe('copper_bulb_lit')
    toggleLever(world, lever)
    expect(world.materialAt(bulb)).toBe('copper_bulb_powered')
    toggleLever(world, lever)
    toggleLever(world, interior)
    expect(walk(world, inside, { x: 0, z: 1 })).toEqual(door)
    const roof = { ...door, y: door.y + 3, z: door.z - 1 }
    const waxed = { ...roof, x: roof.x + 1 }
    expect(world.materialAt(roof)).toBe('copper_block')
    expect(world.materialAt(waxed)).toBe('waxed_copper')
    weatherOutdoorCopper(world)
    expect(world.materialAt(roof)).toBe('exposed_copper')
    expect(world.materialAt(waxed)).toBe('waxed_copper')
    expect([...world.indicesOf('bed')].length).toBeGreaterThan(0)
  })
  it.each([64, NEW_WORLD.size])('walks from the sea beacon to the sponge gallery in a %i-wide island', size => {
    const world = biome('island').create({ size, height: 24 }, SEED)
    const beacons = [...world.indicesOf('conduit')]
    expect(beacons).toHaveLength(1)
    const beacon = world.position(beacons[0])
    let visitor = startWalker(world, beacon.x, beacon.z)
    for (let i = 1; i <= 5; i++) {
      visitor = walk(world, visitor, { x: 0, z: -1 })
      expect(visitor).toEqual({ x: beacon.x, y: beacon.y + 1, z: beacon.z - i })
    }
    expect(world.materialAt({ ...visitor, z: visitor.z - 1 })).toBe('wet_sponge')
    expect(world.materialAt({ ...beacon, x: beacon.x + 2, y: beacon.y + 1, z: beacon.z - 3 })).toBe('furnace')
    for (let i = 0; i < 5; i++) visitor = walk(world, visitor, { x: 0, z: 1 })
    expect(visitor).toEqual({ ...beacon, y: beacon.y + 1 })
  })

  it.each(['meadow', 'adventure'] as const)('grows the crop and lights the apiary lamps in a generated %s', id => {
    const original = worlds.get(id)!, world = new World(original, original.blocks())
    const [index] = world.indicesOf('beehive'), hive = world.position(index)
    expect(world.topY(hive.x, hive.z)).toBe(hive.y)
    for (let level = 1; level <= 3; level++) {
      deliverNectar(world, foragingFlight(world, hive, 0)!)
      for (let d = 1; d <= 3; d++) {
        expect(world.materialAt({ ...hive, x: hive.x - d, z: hive.z - 2 })).toBe(d <= level ? 'redstone_lamp_on' : 'redstone_lamp')
      }
    }
    expect(world.materialAt({ ...hive, x: hive.x + 1 })).toBe('wheat')
  })

  it('clears the approach and the ladder inside an overgrown watchtower', () => {
    const d = new Draft(DEFAULT_WORLD)
    for (let x = 4; x <= 12; x++) for (let z = 4; z <= 12; z++) d.fill(x, z, 0, 2, 'stone')
    for (const [x, z] of [[8, 10], [7, 9], [7, 8], [7, 7]]) d.fill(x, z, 3, 8, 'leaf')
    ruin(d, 8, 8, () => 0.5)
    const world = new World(DEFAULT_WORLD, d.blocks())
    let at = startWalker(world, 8, 11)
    for (const [x, z] of [[0, -1], [0, -1], [-1, 0], [0, -1]]) at = walk(world, at, { x, z })
    for (let y = 4; y <= 7; y++) at = climb(world, at, 1)!
    expect(walk(world, at, { x: 0, z: -1 })).toEqual({ x: 7, y: 7, z: 7 })
  })
  it('lets the player walk through the mine supports to the crystal room and back under a solid roof', () => {
    const d = new Draft(DEFAULT_WORLD)
    for (let x = 0; x < d.size; x++) for (let z = 0; z < d.size; z++) {
      d.fill(x, z, 0, x < 5 ? 2 : 8, 'stone')
    }
    d.set(2, 3, 8, 'stone')
    expect(crystalMine(d, { x: 3, z: 8 }, 1, 0)).toBe(false)
    expect(d.at(11, 3, 8)).toBe('stone')
    d.set(2, 3, 8, null)
    expect(crystalMine(d, { x: 3, z: 8 }, 1, 0)).toBe(true)
    const world = new World(DEFAULT_WORLD, d.blocks())
    const [cart] = world.indicesOf('minecart')
    let ride = boardCart(world, world.position(cart))!
    expect(ride.at).toEqual({ x: 2, y: 3, z: 8 })
    for (let x = 3; x <= 11; x++) {
      const next = advanceCart(world, ride)
      if (typeof next === 'string') throw Error(next)
      expect(next.at).toEqual({ x, y: 3, z: 8 })
      expect(next.station).toBe(x === 11)
      if (x === 5) expect(cartStepTime(world, next.at)).toBeLessThan(CART_STEP_MS)
      expect(world.materialAt({ x: 9, y: 2, z: 7 })).toBe(x === 9 ? 'redstone_lamp_on' : 'redstone_lamp')
      expect(world.materialAt({ x: 9, y: 2, z: 9 })).toBe(x === 9 ? 'note_on' : 'note')
      ride = { ...ride, ...next }
    }
    let walker = startWalker(world, 2, 8)
    for (let x = 3; x <= 11; x++) {
      walker = walk(world, walker, { x: 1, z: 0 })
      expect(walker).toEqual({ x, y: 3, z: 8 })
    }
    expect(world.materialAt({ x: 11, y: 5, z: 8 })).toBe('sea_lantern')
    expect(world.materialAt({ x: 10, y: 6, z: 8 })).toBe('stone')
    let explorer = walk(world, walk(world, walker, { x: -1, z: 0 }), { x: 0, z: 1 })
    for (let y = 4; y <= 9; y++) {
      explorer = climb(world, explorer, 1)!
      expect(explorer).toEqual({ x: 10, y, z: 9 })
    }
    const outside = walk(world, explorer, { x: 1, z: 0 })
    expect(outside).toEqual({ x: 11, y: 9, z: 9 })
    explorer = walk(world, outside, { x: -1, z: 0 })
    for (let y = 8; y >= 3; y--) {
      explorer = climb(world, explorer, -1)!
      expect(explorer.y).toBe(y)
    }
    for (let x = 10; x >= 2; x--) walker = walk(world, walker, { x: -1, z: 0 })
    expect(walker).toEqual({ x: 2, y: 3, z: 8 })
  })
  it('floats sky islands above a sea of clouds, joined by bridges that can be walked', () => {
    const world = worlds.get('sky')!
    const center = Math.floor(world.size / 2)
    const home = world.topY(center, center, true)
    expect(home).toBeGreaterThan(8)
    let clouds = 0
    for (let x = 0; x < world.size; x++) for (let z = 0; z < world.size; z++) if (world.topY(x, z) <= 3) clouds++
    expect(clouds).toBeGreaterThan(world.area / 2)
    // まんなかの しまから、あるいて べつの しまへ わたれる
    const reached = new Set<string>()
    const queue = [startWalker(world, center, center)]
    while (queue.length) {
      const at = queue.pop()!
      const id = `${at.x},${at.z}`
      if (reached.has(id) || at.y < 4) continue
      reached.add(id)
      for (const dir of [{ x: 1, z: 0 }, { x: -1, z: 0 }, { x: 0, z: 1 }, { x: 0, z: -1 }]) queue.push(walk(world, at, dir))
    }
    const farthest = Math.max(...[...reached].map(id => { const [x, z] = id.split(',').map(Number); return Math.hypot(x - center, z - center) }))
    expect(farthest).toBeGreaterThan(world.size * 0.3)
  })
})


it('opens a layered geode with harvestable crystals and buds that regrow after sleeping', () => {
  const land = BIOMES.find(b => b.id === 'crystal')!
  for (const size of [16, 32, 64]) {
    const world = land.create({ size, height: size === 16 ? 12 : 24 }, 7)
    for (const material of ['calcite', 'smooth_basalt', 'amethyst_block'] as const) {
      expect(Array.from(world.indicesOf(material)).length).toBeGreaterThan(0)
    }
    const index = [...world.indicesOf('amethyst_cluster')][0]
    const tip = world.position(index), root = { ...tip, y: tip.y - 1 }
    expect(nearestAmethyst(world, tip)).toEqual(root)
    expect(tendAmethyst(world, tip)?.shards).toBe(2)
    expect(world.materialAt(tip)).toBeUndefined()
    for (const next of ['amethyst_bud', 'amethyst_sprout', 'amethyst_cluster']) {
      growAmethystOvernight(world)
      expect(world.materialAt(tip)).toBe(next)
    }
    expect(tendAmethyst(world, root)?.shards).toBe(2)
    world.change(write => write(tip, materialCode('glass')))
    expect(tendAmethyst(world, root)).toBeUndefined()
    growAmethystOvernight(world)
    expect(world.materialAt(tip)).toBe('glass')
  }
})
