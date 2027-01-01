import { describe, expect, it } from 'vitest'
import {
  arriveAt, bedArrival, blockAt, brushCells, brushCopper, climb, createWorld, DEFAULT_WORLD, eatFood, editWorld as mutateWorld, explode, GIFT_SURPRISES, FLOW_LIMIT, FLOW_REACH, foundTreasures, growTree as mutateTree, inside, isStable, key, landingNear, markHomeBed, materialCode, nearestConduit, MAX_BLAST_CHAIN, netMaterialChange, nextPortal, openGift, PALETTE, pickAs, portalGates, SPONGE_LIMIT, tendCrops as mutateCrops, toggleDoor, undoChanges, weatherOutdoorCopper, wheatAt, settleWalker, sinkAt, stackSlabs, stairsToward, startWalker, surfaceOf, fly, flyStep, hoverWalker, smeltBlock, topBlock, TREASURES, walk, World, type Block, type Material, type Position, BLOCK_CATEGORIES, DEFAULT_QUICK_MATERIALS, pushQuickMaterial, QUICK_PALETTE_SIZE, ladderStep, ladderForFace, LADDER_WALLS,
} from './world'

import { CRAFTED } from './recipes'
import { decodeLegacyWorld as decodeWorld } from './saveCodec'

const { size: SIZE, height: HEIGHT } = DEFAULT_WORLD
const MAX_SAVE_LENGTH = 250_000
const snapshot = (world: World) => [...world.blocks()]
// The original scenarios compare before/after worlds. Copy only in these fixtures.
const editWorld = (world: World, target: Position | readonly Position[], material: Material, mode: 'place' | 'remove') => {
  const copy = new World(world, world.blocks())
  return mutateWorld(copy, target, material, mode).length ? copy : world
}
const growTree = (world: World, sapling: Block) => {
  const copy = new World(world, world.blocks())
  return mutateTree(copy, sapling).length ? copy : world
}
const tendCrops = (world: World, targets: Parameters<typeof mutateCrops>[1]) => {
  const copy = new World(world, world.blocks())
  const { changes, harvested } = mutateCrops(copy, targets)
  return { world: changes.length ? copy : world, harvested }
}

const waterAt = (world: World) => snapshot(world).filter(b => b.material === 'water')

describe('block world', () => {
  it('starts with unique bounded terrain, water and trees, with an unbreakable floor', () => {
    const world = createWorld()
    expect(new Set(snapshot(world).map(key)).size).toBe(snapshot(world).length)
    expect(snapshot(world).every(b => inside(world, b))).toBe(true)
    expect(snapshot(world).some(b => b.material === 'water')).toBe(true)
    expect(snapshot(world).some(b => b.material === 'leaf')).toBe(true)
    expect(SIZE).toBeGreaterThan(12)
    expect(snapshot(world).filter(b => b.y === 0)).toHaveLength(SIZE * SIZE)
    expect(editWorld(world, { x: 0, y: 0, z: 0 }, 'wood', 'remove')).toBe(world)
  })
  it('builds a wall and roof, mines its side, and preserves other blocks', () => {
    const initial = createWorld()
    let world = initial
    for (let y = 3; y <= 5; y++) world = editWorld(world, { x: 5, y, z: 5 }, 'brick', 'place')
    world = editWorld(world, { x: 6, y: 5, z: 5 }, 'wood', 'place')
    expect(topBlock(world, 5, 5).y).toBe(5)
    const mined = editWorld(world, { x: 5, y: 4, z: 5 }, 'wood', 'remove')
    expect(snapshot(mined)).toHaveLength(snapshot(initial).length + 3)
    expect(snapshot(mined).some(b => b.x === 6 && b.y === 5 && b.z === 5)).toBe(true)
    expect(snapshot(initial)).toEqual(snapshot(createWorld()))
  })
  it('rejects occupied, floating, out-of-bounds and fractional placements', () => {
    const world = createWorld()
    for (const position of [{ x: 5, y: 2, z: 5 }, { x: 5, y: 8, z: 5 }, { x: -1, y: 3, z: 5 }, { x: SIZE, y: 3, z: 5 }, { x: 5, y: HEIGHT, z: 5 }, { x: 0.5, y: 3, z: 5 }]) {
      expect(editWorld(world, position, 'wood', 'place')).toBe(world)
    }
  })
  it('round trips saves and rejects corrupt, oversized, duplicate, and floorless data', () => {
    const world = createWorld()
    expect(snapshot(decodeWorld(JSON.stringify(snapshot(world)))!)).toEqual(snapshot(world))
    for (const raw of [null, '{}', 'oops', '[]', ' '.repeat(MAX_SAVE_LENGTH + 1), JSON.stringify([...snapshot(world), snapshot(world)[0]]), JSON.stringify(snapshot(world).slice(1)), JSON.stringify(snapshot(world).map((b, i) => i ? b : { ...b, material: 'bad' }))]) {
      expect(decodeWorld(raw)).toBeNull()
    }
  })
})

describe('minecraft-like features', () => {
  it('hides treasure under the grass that appears when digging', () => {
    let world = createWorld()
    expect(topBlock(world, 4, 9).material).toBe('grass')
    world = editWorld(world, { x: 4, y: 2, z: 9 }, 'wood', 'remove')
    expect(topBlock(world, 4, 9).material).toBe('diamond')
    expect(snapshot(createWorld()).filter(b => b.material === 'gold').length).toBeGreaterThan(0)
  })
  it('has a snowy hill to climb', () => {
    const peak = snapshot(createWorld()).reduce((top, b) => b.material === 'snow' && b.y > top.y ? b : top, { x: 0, y: 0, z: 0 })
    expect(peak.y).toBeGreaterThan(3)
    expect(topBlock(createWorld(), peak.x, peak.z).material).toBe('snow')
  })
  it('lets sand fall down when nothing holds it', () => {
    const sandAt = (world: readonly Block[]) => world.find(b => b.x === 9 && b.z === 8 && b.material === 'sand')?.y
    let world = createWorld()
    for (let y = 3; y <= 5; y++) world = editWorld(world, { x: 8, y, z: 8 }, 'brick', 'place')
    world = editWorld(world, { x: 9, y: 5, z: 8 }, 'sand', 'place')
    expect(sandAt(snapshot(world))).toBe(3)
    world = editWorld(world, { x: 9, y: 4, z: 8 }, 'sand', 'place')
    expect(snapshot(world).filter(b => b.x === 9 && b.z === 8 && b.material === 'sand').map(b => b.y).sort()).toEqual([3, 4])
    // したの つちを ほると、すなも いっしょに おちる
    world = editWorld(world, { x: 9, y: 2, z: 8 }, 'wood', 'remove')
    expect(snapshot(world).filter(b => b.x === 9 && b.z === 8 && b.material === 'sand').map(b => b.y).sort()).toEqual([2, 3])
    expect(snapshot(world).filter(b => b.x === 8 && b.z === 8 && b.material === 'brick')).toHaveLength(3)
  })
  it('keeps a world saved before the area grew, adding flat ground around it', () => {
    const legacy: Block[] = []
    for (let x = 0; x < 12; x++) for (let z = 0; z < 12; z++) legacy.push({ x, y: 0, z, material: 'stone' }, { x, y: 1, z, material: 'grass' })
    legacy.push({ x: 3, y: 2, z: 3, material: 'brick' })
    const loaded = decodeWorld(JSON.stringify(legacy))!
    expect(loaded).not.toBeNull()
    expect(snapshot(loaded)).toEqual(expect.arrayContaining(legacy))
    expect(new Set(snapshot(loaded).map(key)).size).toBe(snapshot(loaded).length)
    expect(snapshot(loaded).filter(b => b.y === 0)).toHaveLength(SIZE * SIZE)
    expect(topBlock(loaded, SIZE - 1, SIZE - 1).material).toBe('grass')
    expect(snapshot(decodeWorld(JSON.stringify(snapshot(loaded)))!)).toEqual(snapshot(loaded))
    expect(decodeWorld(JSON.stringify(legacy.slice(1)))).toBeNull()
  })
  it('starts with a full quick palette and offers ladders in the picker', () => {
    expect(PALETTE.some(item => item.id === 'ladder')).toBe(true)
    expect(DEFAULT_QUICK_MATERIALS).toHaveLength(QUICK_PALETTE_SIZE)
  })
  it('assigns every palette block to exactly one category and keeps quick palette bounded', () => {
    const categorized = BLOCK_CATEGORIES.flatMap(category => category.items)
    const paletteIds = PALETTE.map(item => item.id)
    expect(new Set(categorized).size).toBe(categorized.length)
    expect([...categorized].sort()).toEqual([...paletteIds].sort())
    expect(DEFAULT_QUICK_MATERIALS[0]).toBe('workbench')
    expect(DEFAULT_QUICK_MATERIALS.length).toBeLessThanOrEqual(QUICK_PALETTE_SIZE)
    expect(DEFAULT_QUICK_MATERIALS.every(id => paletteIds.includes(id))).toBe(true)
    // すでにある ブロックは ならびを かえず、あたらしい ブロックは クラフトだいの つぎへ いれる
    expect(pushQuickMaterial(DEFAULT_QUICK_MATERIALS, 'brick')).toBe(DEFAULT_QUICK_MATERIALS)
    const updated = pushQuickMaterial(DEFAULT_QUICK_MATERIALS, 'honey')
    expect(updated[0]).toBe('workbench')
    expect(updated[1]).toBe('honey')
    expect(updated).toHaveLength(QUICK_PALETTE_SIZE)
  })
})

describe('flowing water', () => {
  it('spreads a few cells sideways over the ground', () => {
    const before = createWorld()
    const world = editWorld(before, { x: 8, y: 3, z: 8 }, 'water', 'place')
    const added = waterAt(world).filter(b => b.y === 3)
    expect(added.length).toBeGreaterThan(5)
    expect(added.every(b => Math.abs(b.x - 8) + Math.abs(b.z - 8) <= FLOW_REACH)).toBe(true)
    expect(waterAt(world).length - waterAt(before).length).toBe(added.length)
  })
  it('falls off the edge of a tower and spreads again at the bottom, within a limit', () => {
    let world = createWorld()
    for (let y = 3; y <= 6; y++) world = editWorld(world, { x: 5, y, z: 5 }, 'brick', 'place')
    const before = waterAt(world).length
    world = editWorld(world, { x: 5, y: 7, z: 5 }, 'water', 'place')
    expect(blockAt(world, { x: 6, y: 3, z: 5 })?.material).toBe('water')
    expect(blockAt(world, { x: 6, y: 5, z: 5 })?.material).toBe('water')
    expect(waterAt(world).length - before).toBeLessThanOrEqual(FLOW_LIMIT + 1)
    expect(new Set(snapshot(world).map(key)).size).toBe(snapshot(world).length)
  })
  it('flows into a hole dug beside it, but a removed water block stays empty', () => {
    let world = createWorld()
    world = editWorld(world, { x: 4, y: 2, z: 2 }, 'wood', 'remove')
    expect(blockAt(world, { x: 4, y: 2, z: 2 })?.material).toBe('water')
    world = editWorld(world, { x: 4, y: 2, z: 0 }, 'wood', 'remove')
    expect(blockAt(world, { x: 4, y: 2, z: 0 })).toBeUndefined()
  })
  it('lets blocks be placed into water to dam it', () => {
    const world = editWorld(createWorld(), { x: 4, y: 2, z: 1 }, 'brick', 'place')
    expect(blockAt(world, { x: 4, y: 2, z: 1 })?.material).toBe('brick')
    const meadow = createWorld()
    expect(editWorld(meadow, { x: 4, y: 2, z: 1 }, 'water', 'place')).toBe(meadow)
  })
})

describe('wide brush', () => {
  it('covers the 3×3 plane facing the touched side', () => {
    const center = { x: 5, y: 5, z: 5 }
    expect(brushCells(center, { x: 0, y: 1, z: 0 }, false)).toEqual([center])
    const flat = brushCells(center, { x: 0, y: 1, z: 0 }, true)
    expect(flat[0]).toEqual(center)
    expect(flat).toHaveLength(9)
    expect(flat.every(p => p.y === 5)).toBe(true)
    expect(brushCells(center, { x: 1, y: 0, z: 0 }, true).every(p => p.x === 5)).toBe(true)
    expect(brushCells(center, { x: 0, y: 0, z: -1 }, true).every(p => p.z === 5)).toBe(true)
  })
  it('places and mines the whole area in one change, skipping the floor and the outside', () => {
    const initial = createWorld()
    const wall = editWorld(initial, brushCells({ x: 0, y: 3, z: 8 }, { x: 0, y: 1, z: 0 }, true), 'brick', 'place')
    expect(snapshot(wall).length - snapshot(initial).length).toBe(6)
    const mined = editWorld(wall, brushCells({ x: 8, y: 1, z: 8 }, { x: 0, y: 0, z: 1 }, true), 'wood', 'remove')
    expect(snapshot(mined).filter(b => b.y === 0)).toHaveLength(SIZE * SIZE)
    expect(blockAt(mined, { x: 8, y: 2, z: 8 })).toBeUndefined()
  })
})

describe('saplings, treasure and walking', () => {
  it('grows a sapling into a tree only when there is room above', () => {
    const world = createWorld()
    const sapling = snapshot(world).find(b => b.material === 'sapling')!
    const grown = growTree(world, sapling)
    expect(blockAt(grown, sapling)?.material).toBe('wood')
    expect(blockAt(grown, { ...sapling, y: sapling.y + 4 })?.material).toBe('leaf')
    expect(new Set(snapshot(grown).map(key)).size).toBe(snapshot(grown).length)
    expect(growTree(grown, sapling)).toBe(grown)
    const blocked = editWorld(world, { ...sapling, y: sapling.y + 1 }, 'stone', 'place')
    expect(growTree(blocked, sapling)).toBe(blocked)
  })
  it('counts a treasure as found once it is dug out of its spot', () => {
    let world = createWorld()
    expect(foundTreasures(world)).toEqual([])
    const [first] = TREASURES
    world = editWorld(world, { ...first, y: 2 }, 'wood', 'remove')
    expect(foundTreasures(world)).toEqual([])
    world = editWorld(world, first, 'wood', 'remove')
    expect(foundTreasures(world)).toEqual([first])
  })
  it('walks one cell at a time, climbs up to two steps, drops down and never leaves the world', () => {
    let world = createWorld()
    const start = startWalker(world, 8, 8)
    expect(start).toEqual({ x: 8, y: 3, z: 8 })
    world = editWorld(world, { x: 9, y: 3, z: 8 }, 'stone', 'place')
    const up = walk(world, start, { x: 1, z: 0 })
    expect(up).toEqual({ x: 9, y: 4, z: 8 })
    expect(walk(world, up, { x: 0, z: 1 })).toEqual({ x: 9, y: 3, z: 9 })
    // 2だんまでは じどうで のぼれ、3だんは のぼれない
    world = editWorld(world, { x: 9, y: 4, z: 8 }, 'stone', 'place')
    expect(walk(world, start, { x: 1, z: 0 })).toEqual({ x: 9, y: 5, z: 8 })
    world = editWorld(world, { x: 9, y: 5, z: 8 }, 'stone', 'place')
    expect(walk(world, start, { x: 1, z: 0 })).toBe(start)
    const edge = startWalker(world, 0, 8)
    expect(walk(world, edge, { x: -1, z: 0 })).toBe(edge)
    // みずと くさばなは とおりぬけられる
    expect(walk(createWorld(), startWalker(createWorld(), 4, 2), { x: 0, z: -1 })).toEqual({ x: 4, y: 2, z: 1 })
    expect(walk(createWorld(), { x: 6, y: 3, z: 8 }, { x: 0, z: 1 })).toEqual({ x: 6, y: 3, z: 9 })
  })
  it('walks onto a half block and stands half a block lower than on a full one', () => {
    let world = createWorld()
    const start = startWalker(world, 8, 8)
    expect(sinkAt(world, start.x, start.y - 1, start.z)).toBe(0)
    world = editWorld(world, { x: 9, y: 3, z: 8 }, 'slab', 'place')
    const up = walk(world, start, { x: 1, z: 0 })
    expect(up).toEqual({ x: 9, y: 4, z: 8 })
    expect(sinkAt(world, up.x, up.y - 1, up.z)).toBe(0.5)
    // とおりぬけられる じゅうたんや みずは しずまない
    world = editWorld(world, { x: 7, y: 3, z: 8 }, 'carpet', 'place')
    expect(sinkAt(world, 7, 3, 8)).toBe(0)
    expect(sinkAt(world, 4, 1, 0)).toBe(0)
  })
  it('turns a half block into a stone block when another half block is stacked on it', () => {
    const world = editWorld(createWorld(), { x: 9, y: 3, z: 8 }, 'slab', 'place')
    const changes = stackSlabs(world, brushCells({ x: 9, y: 3, z: 8 }, { x: 0, y: 1, z: 0 }, true))
    expect(changes).toHaveLength(1)
    expect(blockAt(world, { x: 9, y: 3, z: 8 })?.material).toBe('stone')
    expect(blockAt(world, { x: 10, y: 3, z: 8 })?.material).toBe('grass')
    expect(stackSlabs(world, [{ x: 9, y: 3, z: 8 }])).toEqual([])
  })
  it('stacks sea half-blocks to make sea tiles without altering nearby stone slabs', () => {
    const at = { x: 8, y: 3, z: 8 }, side = { ...at, x: 9 }, world = createWorld()
    mutateWorld(world, at, 'prismarine_slab', 'place')
    mutateWorld(world, side, 'slab', 'place')
    const changes = stackSlabs(world, [at, side], 'prismarine_slab')
    expect(world.materialAt(at)).toBe('prismarine_bricks')
    expect(world.materialAt(side)).toBe('slab')
    undoChanges(world, changes)
    expect(world.materialAt(at)).toBe('prismarine_slab')
  })
  it('locates the nearest sea beacon and lands beside one below a low ceiling', () => {
    const at = { x: 8, y: 2, z: 8 }, near = { ...at, x: 9 }, far = { ...at, x: 3 }
    const world = new World(DEFAULT_WORLD, [
      { ...near, material: 'conduit' }, { ...far, material: 'conduit' },
      { ...near, y: 4, material: 'stone' }, { ...at, material: 'prismarine_bricks' },
    ])
    expect(nearestConduit(world, at)).toEqual(near)
    expect(landingNear(world, near)).toEqual({ ...at, y: 3 })
    mutateWorld(world, near, 'stone', 'remove')
    expect(nearestConduit(world, at)).toEqual(far)
  })
  it('moves the walker up when a block fills its feet and down when the ground is dug', () => {
    let world = createWorld()
    const walker = startWalker(world, 8, 8)
    world = editWorld(world, walker, 'stone', 'place')
    expect(settleWalker(world, walker)).toEqual({ x: 8, y: 4, z: 8 })
    world = editWorld(createWorld(), { x: 8, y: 2, z: 8 }, 'stone', 'remove')
    expect(settleWalker(world, walker)).toEqual({ x: 8, y: 2, z: 8 })
    for (let y = 1; y < HEIGHT; y++) world = editWorld(world, { x: 3, y, z: 3 }, 'stone', 'place')
    expect(settleWalker(world, { x: 3, y: 1, z: 3 }).y).toBe(HEIGHT - 1)
  })
  it('flies straight without falling, over walls up to two blocks, and up or down until a block or the world edge', () => {
    const world = createWorld()
    const start = startWalker(world, 8, 8)
    const high = { ...start, y: start.y + 3 }
    // とんでいる ときは そらの うえを おちずに すすむ
    expect(fly(world, high, { x: 1, z: 0 })).toEqual({ ...high, x: 9 })
    expect(flyStep(world, high, 1)).toEqual({ ...high, y: high.y + 1 })
    expect(flyStep(world, start, -1)).toBeNull()
    expect(flyStep(world, { ...start, y: HEIGHT - 1 }, 1)).toBeNull()
    // かべは 2だんまで こえるが、3だんは こえない
    for (const y of [3, 4]) mutateWorld(world, { x: 9, y, z: 8 }, 'stone', 'place')
    expect(fly(world, start, { x: 1, z: 0 })).toEqual({ x: 9, y: 5, z: 8 })
    mutateWorld(world, { x: 9, y: 5, z: 8 }, 'stone', 'place')
    expect(fly(world, start, { x: 1, z: 0 })).toBe(start)
    const edge = { x: 0, y: 6, z: 8 }
    expect(fly(world, edge, { x: -1, z: 0 })).toBe(edge)
    // あしもとに ブロックが きても おちずに うえへ でる
    expect(hoverWalker(world, high)).toBe(high)
    world.change(write => write(high, materialCode('stone')))
    expect(hoverWalker(world, high)).toEqual({ ...high, y: high.y + 1 })
  })
  it('finds the ground for animals, ignoring flowers', () => {
    const surface = surfaceOf(createWorld())
    expect(surface(6, 9)?.material).toBe('grass')
    expect(surface(12, 6)?.material).toBe('snow')
    expect(surface(4, 0)?.material).toBe('water')
  })
})

describe('lava, ice and farming', () => {
  it('hardens lava that touches water or ice into obsidian, melting the ice', () => {
    expect(isStable(createWorld())).toBe(true)
    const intoWater = editWorld(createWorld(), { x: 4, y: 2, z: 1 }, 'lava', 'place')
    expect(blockAt(intoWater, { x: 4, y: 2, z: 1 })?.material).toBe('obsidian')
    expect(isStable(intoWater)).toBe(true)
    let world = editWorld(createWorld(), { x: 8, y: 3, z: 8 }, 'lava', 'place')
    expect(blockAt(world, { x: 8, y: 3, z: 8 })?.material).toBe('lava')
    world = editWorld(world, { x: 9, y: 3, z: 8 }, 'ice', 'place')
    expect(blockAt(world, { x: 8, y: 3, z: 8 })?.material).toBe('obsidian')
    expect(blockAt(world, { x: 9, y: 3, z: 8 })?.material).toBe('water')
  })
  it('freezes water that touches snow', () => {
    const world = editWorld(createWorld(), { x: 4, y: 3, z: 1 }, 'snow', 'place')
    expect(blockAt(world, { x: 4, y: 2, z: 1 })?.material).toBe('ice')
    expect(blockAt(world, { x: 3, y: 2, z: 1 })?.material).toBe('water')
  })
  it('plants seeds only on soil, tilling it into farmland', () => {
    const world = editWorld(createWorld(), { x: 8, y: 3, z: 8 }, 'seed', 'place')
    expect(blockAt(world, { x: 8, y: 3, z: 8 })?.material).toBe('seed')
    expect(blockAt(world, { x: 8, y: 2, z: 8 })?.material).toBe('farmland')
    const stone = editWorld(createWorld(), { x: 8, y: 3, z: 8 }, 'stone', 'place')
    expect(editWorld(stone, { x: 8, y: 4, z: 8 }, 'seed', 'place')).toBe(stone)
    const sand = createWorld()
    expect(editWorld(sand, { x: 4, y: 3, z: 2 }, 'seed', 'place')).toBe(sand)
    // ひろく で 3×3 の はたけ
    const field = editWorld(createWorld(), brushCells({ x: 8, y: 3, z: 8 }, { x: 0, y: 1, z: 0 }, true), 'seed', 'place')
    expect(snapshot(field).filter(b => b.material === 'farmland')).toHaveLength(9)
  })
  it('grows crops one stage per tap and harvests wheat back into seeds', () => {
    const seed = { x: 8, y: 3, z: 8 }
    let world = editWorld(createWorld(), seed, 'seed', 'place')
    const stages: string[] = []
    let harvested = 0
    for (let i = 0; i < 3; i++) {
      const result = tendCrops(world, [seed])
      world = result.world
      harvested += result.harvested
      stages.push(blockAt(world, seed)!.material)
      if (i === 1) expect(wheatAt(world, [seed, { x: 0, y: 1, z: 0 }])).toBe(1)
    }
    expect(stages).toEqual(['sprout', 'wheat', 'seed'])
    expect(harvested).toBe(1)
    const plain = createWorld()
    expect(tendCrops(plain, [{ x: 8, y: 2, z: 8 }])).toEqual({ world: plain, harvested: 0 })
    expect([pickAs('wheat'), pickAs('sprout'), pickAs('farmland'), pickAs('stone')]).toEqual(['seed', 'seed', 'dirt', 'stone'])
  })
  it('ripens seeds beside an irrigation channel and still requires a separate harvest', () => {
    const seed = { x: 8, y: 3, z: 8 }
    const ditch = { x: 9, y: 2, z: 8 }
    const world = createWorld()
    mutateWorld(world, seed, 'seed', 'place')
    mutateWorld(world, ditch, 'stone', 'remove')
    mutateWorld(world, ditch, 'water', 'place')
    expect(mutateCrops(world, [seed]).harvested).toBe(0)
    expect(world.materialAt(seed)).toBe('wheat')
    expect(mutateCrops(world, [seed]).harvested).toBe(1)
    mutateWorld(world, ditch, 'stone', 'remove')
    mutateCrops(world, [seed])
    expect(world.materialAt(seed)).toBe('sprout')
  })
  it('takes away plants when the ground under them is dug', () => {
    const world = editWorld(createWorld(), { x: 6, y: 2, z: 9 }, 'wood', 'remove')
    expect(blockAt(world, { x: 6, y: 3, z: 9 })).toBeUndefined()
  })
  it('slides the walker across ice and never steps onto lava', () => {
    let world = createWorld()
    for (let x = 5; x <= 8; x++) world = editWorld(world, { x, y: 3, z: 8 }, 'ice', 'place')
    expect(walk(world, { x: 4, y: 3, z: 8 }, { x: 1, z: 0 })).toEqual({ x: 9, y: 3, z: 8 })
    // とちゅうに かべが あれば そこで とまる
    const walled = editWorld(world, { x: 8, y: 4, z: 8 }, 'stone', 'place')
    expect(walk(walled, { x: 4, y: 3, z: 8 }, { x: 1, z: 0 })).toEqual({ x: 7, y: 4, z: 8 })
    const lava = editWorld(createWorld(), { x: 5, y: 3, z: 8 }, 'lava', 'place')
    const from = { x: 4, y: 3, z: 8 }
    expect(walk(lava, from, { x: 1, z: 0 })).toBe(from)
    let pit = editWorld(createWorld(), { x: 5, y: 2, z: 8 }, 'wood', 'remove')
    pit = editWorld(pit, { x: 5, y: 2, z: 8 }, 'lava', 'place')
    expect(walk(pit, from, { x: 1, z: 0 })).toBe(from)
  })
})

describe('blocks made at the crafting table', () => {
  const east = { x: 1, z: 0 }
  it.each([
    ['sand', 'glass'], ['stone', 'smooth_stone'], ['stonebrick', 'cracked_brick'], ['clay', 'terracotta'],
    ['wood', 'charcoal'], ['wood_x', 'charcoal'], ['wood_z', 'charcoal'],
    ['iron_ore', 'iron_block'], ['copper_ore', 'copper_block'], ['gold_ore', 'gold'], ['diamond_ore', 'diamond'],
  ] as const)('fires %s into %s and consumes exactly one charcoal block beneath the furnace', (input, output) => {
    const fuel = { x: 8, y: 1, z: 8 }, kiln = { ...fuel, y: 2 }, load = { ...fuel, y: 3 }
    const world = new World(DEFAULT_WORLD, [{ ...fuel, material: 'charcoal' }, { ...kiln, material: 'furnace' }])
    const changes = mutateWorld(world, load, input, 'place')
    expect(world.materialAt(load)).toBe(output)
    expect(world.materialAt(fuel)).toBeUndefined()
    undoChanges(world, changes)
    expect(world.materialAt(fuel)).toBe('charcoal')
    expect(world.materialAt(load)).toBeUndefined()
    mutateWorld(world, load, 'glass', 'place')
    expect(world.materialAt(fuel)).toBe('charcoal')
    expect(smeltBlock(world, load)).toEqual([])
  })
  it('climbs continuous rungs in both directions, steps onto a deck and stops at gaps and ceilings', () => {
    const x = 8, z = 8
    const blocks: Block[] = [
      { x, y: 1, z, material: 'stone' }, { x: 9, y: 5, z, material: 'plank' },
      ...(['ladder', 'ladder_east', 'scaffolding', 'ladder'] as const).map((material, i) => ({ x, y: i + 2, z, material })),
    ]
    const world = new World(DEFAULT_WORLD, blocks)
    let at = { x, y: 2, z }
    expect(climb(world, at, -1)).toBeNull()
    for (let y = 3; y <= 6; y++) {
      at = climb(world, at, 1)!
      expect(at).toEqual({ x, y, z })
      expect(settleWalker(world, at)).toEqual(at)
    }
    expect(climb(world, at, 1)).toBeNull()
    const deck = walk(world, at, { x: 1, z: 0 })
    expect(deck).toEqual({ x: 9, y: 6, z })
    at = walk(world, deck, { x: -1, z: 0 })
    for (let y = 5; y >= 2; y--) {
      at = climb(world, at, -1)!
      expect(at.y).toBe(y)
    }
    mutateWorld(world, { x, y: 3, z }, 'stone', 'remove')
    expect(climb(world, { x, y: 3, z }, 1)).toBeNull()
    mutateWorld(world, { x, y: 4, z }, 'stone', 'paint')
    expect(climb(world, at, 1)).toBeNull()
  })

  it('moves the home between beds and returns to an open spot inside the bedroom', () => {
    const old = { x: 6, y: 3, z: 8 }, bed = { x: 9, y: 3, z: 8 }
    const floor: Block[] = []
    for (let x = 5; x <= 10; x++) for (let z = 7; z <= 9; z++) floor.push({ x, y: 2, z, material: 'plank' })
    const world = new World(DEFAULT_WORLD, floor)
    mutateWorld(world, [old, bed], 'bed', 'place')
    markHomeBed(world, old)
    const changes = markHomeBed(world, bed)
    expect(world.materialAt(old)).toBe('bed')
    expect(world.homeBed()).toEqual(bed)
    expect(bedArrival(world, bed)).toEqual({ ...bed, y: 4 })
    mutateWorld(world, { ...bed, y: 4 }, 'stone', 'place')
    const beside = bedArrival(world, bed)!
    expect(beside.y).toBe(3)
    expect(Math.abs(beside.x - bed.x) + Math.abs(beside.z - bed.z)).toBe(1)
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      mutateWorld(world, { x: bed.x + dx, y: 4, z: bed.z + dz }, 'stone', 'place')
    }
    expect(bedArrival(world, bed)).toBeNull()
    undoChanges(world, changes)
    expect(world.homeBed()).toEqual(old)
    mutateWorld(world, old, 'stone', 'remove')
    expect(world.homeBed()).toBeNull()
  })

  it('keeps one home across bed kinds, and gives the old bed its own kind back', () => {
    const world = createWorld()
    const spots = (['gold_bed', 'emerald_bed', 'diamond_bed', 'bed'] as const).map((kind, i) => ({ kind, at: { x: 6 + i, y: 3, z: 8 } }))
    for (const { kind, at } of spots) mutateWorld(world, at, kind, 'place')
    for (const { kind, at } of spots) {
      const changes = markHomeBed(world, at)
      expect(world.materialAt(at)).toBe(`home_${kind}`)
      expect(world.homeBed()).toEqual(at)
      expect(bedArrival(world, at)).not.toBeNull()
      for (const other of spots) if (other.kind !== kind) expect(world.materialAt(other.at)).toBe(other.kind)
      expect(markHomeBed(world, at)).toEqual([])
      undoChanges(world, changes)
      expect(world.materialAt(at)).toBe(kind)
      markHomeBed(world, at)
    }
  })

  it('opens one fence gate at a time and lets a walker pass through it', () => {
    const world = createWorld()
    const gate = { x: 9, y: 3, z: 8 }
    const from = { x: 8, y: 3, z: 8 }
    mutateWorld(world, gate, 'gate', 'place')
    expect(walk(world, from, east)).toBe(from)
    toggleDoor(world, gate)
    expect(world.materialAt(gate)).toBe('gate_open')
    expect(walk(world, from, east)).toEqual(gate)
    toggleDoor(world, gate)
    expect(world.materialAt(gate)).toBe('gate')
  })
  it('opens and closes stacked doors together, and only an open door lets the walker through', () => {
    const world = createWorld()
    for (const z of [7, 9]) for (const y of [3, 4]) mutateWorld(world, { x: 9, y, z }, 'stone', 'place')
    for (const y of [3, 4]) mutateWorld(world, { x: 9, y, z: 8 }, 'door', 'place')
    const from = { x: 8, y: 3, z: 8 }
    // しまった ドアは とおれず、のぼれもしない
    expect(walk(world, from, east)).toBe(from)
    expect(toggleDoor(world, { x: 9, y: 4, z: 8 })).toHaveLength(2)
    expect([3, 4].map(y => world.materialAt({ x: 9, y, z: 8 }))).toEqual(['door_open', 'door_open'])
    expect(walk(world, from, east)).toEqual({ x: 9, y: 3, z: 8 })
    // ひらいた ドアは じめんに ならない（どうぶつも とおれる）
    expect(surfaceOf(world)(9, 8)?.material).toBe('grass')
    expect(pickAs('door_open')).toBe('door')
    toggleDoor(world, { x: 9, y: 3, z: 8 })
    expect([3, 4].map(y => world.materialAt({ x: 9, y, z: 8 }))).toEqual(['door', 'door'])
    expect(toggleDoor(world, { x: 8, y: 2, z: 8 })).toEqual([])
  })
  it('never lets the walker step up onto a fence or a closed door, but a plain block is one step', () => {
    for (const material of ['fence', 'door', 'stone'] as const) {
      const world = createWorld()
      mutateWorld(world, { x: 9, y: 3, z: 8 }, material, 'place')
      const from = { x: 8, y: 3, z: 8 }
      expect(walk(world, from, east)).toEqual(material === 'stone' ? { x: 9, y: 4, z: 8 } : from)
    }
  })
  it('soaks up the water around a sponge, within its reach and limit', () => {
    const world = createWorld()
    // みずうみは z = 0, 1 の y = 2
    mutateWorld(world, { x: 8, y: 3, z: 1 }, 'sponge', 'place')
    expect(world.materialAt({ x: 8, y: 3, z: 1 })).toBe('wet_sponge')
    for (const x of [4, 8, 12]) expect(world.materialAt({ x, y: 2, z: 1 })).toBeUndefined()
    for (const x of [3, 13]) expect(world.materialAt({ x, y: 2, z: 1 })).toBe('water')
    const pool = new World(DEFAULT_WORLD, (function* () {
      for (let x = 0; x < SIZE; x++) for (let z = 0; z < SIZE; z++) {
        yield { x, y: 0, z, material: 'stone' as const }
        for (let y = 1; y <= 3; y++) yield { x, y, z, material: 'water' as const }
      }
    })())
    const changes = mutateWorld(pool, { x: 8, y: 2, z: 8 }, 'sponge', 'place')
    // スポンジが おきかえた 1つと、すいとった ぶん
    expect(netMaterialChange(changes, materialCode('water'))).toBe(-(SPONGE_LIMIT + 1))
  })
  it('rewets a dry sponge when water reaches it and dries a wet sponge on either type of furnace', () => {
    const at = { x: 8, y: 3, z: 8 }, source = { ...at, x: 6 }
    const world = createWorld()
    mutateWorld(world, at, 'sponge', 'place')
    expect(world.materialAt(at)).toBe('sponge')
    const water = mutateWorld(world, source, 'water', 'place')
    expect(world.materialAt(at)).toBe('wet_sponge')
    const second = mutateWorld(world, source, 'water', 'place')
    expect(world.materialAt(source)).toBe('water')
    undoChanges(world, second)
    undoChanges(world, water)
    expect(world.materialAt(at)).toBe('sponge')
    for (const fuel of [false, true]) {
      const kiln = { ...at, material: 'furnace' as const }, load = { ...at, y: 4 }
      const charcoal = { ...at, y: 2, material: 'charcoal' as const }
      const oven = new World(DEFAULT_WORLD, fuel ? [kiln, charcoal] : [kiln])
      const changes = mutateWorld(oven, load, 'wet_sponge', 'place')
      if (!fuel) {
        expect(oven.materialAt(load)).toBe('wet_sponge')
        const dry = smeltBlock(oven, load)
        expect(oven.materialAt(load)).toBe('sponge')
        undoChanges(oven, dry)
        expect(oven.materialAt(load)).toBe('wet_sponge')
      } else {
        expect(oven.materialAt(load)).toBe('sponge')
        expect(oven.materialAt(charcoal)).toBeUndefined()
        undoChanges(oven, changes)
        expect(oven.materialAt(charcoal)).toBe('charcoal')
      }
    }
  })

  it('uses a dried kelp bundle for exactly three smelts across reloads and preserves fuel for unsupported loads', () => {
    const fuel = { x: 8, y: 2, z: 8 }, furnace = { ...fuel, y: 3 }, load = { ...fuel, y: 4 }
    let world = new World(DEFAULT_WORLD, [{ ...fuel, material: 'kelp_block' }, { ...furnace, material: 'furnace' }])
    mutateWorld(world, load, 'glass', 'place')
    expect(world.materialAt(fuel)).toBe('kelp_block')
    mutateWorld(world, load, 'stone', 'remove')
    for (const remainder of ['kelp_block_two', 'kelp_block_one', undefined]) {
      const before = world.materialAt(fuel)
      const firing = mutateWorld(world, load, 'kelp', 'place')
      expect(world.materialAt(fuel)).toBe(remainder)
      expect(world.materialAt(load)).toBe('dried_kelp')
      undoChanges(world, firing)
      expect(world.materialAt(fuel)).toBe(before)
      expect(world.materialAt(load)).toBeUndefined()
      mutateWorld(world, load, 'kelp', 'place')
      world = new World(DEFAULT_WORLD, world.blocks())
      eatFood(world, load)
      expect(world.materialAt(load)).toBeUndefined()
    }
    mutateWorld(world, load, 'kelp', 'place')
    expect(world.materialAt(load)).toBe('kelp')
  })
  it('blows up the blocks around a bomb, sets off bombs nearby, and keeps obsidian and the floor', () => {
    const world = createWorld()
    const before = snapshot(world)
    for (const p of [{ x: 8, y: 3, z: 8 }, { x: 6, y: 3, z: 8 }]) mutateWorld(world, p, 'bomb', 'place')
    mutateWorld(world, { x: 8, y: 3, z: 9 }, 'obsidian', 'place')
    const built = snapshot(world)
    const { changes, bombs } = explode(world, { x: 8, y: 3, z: 8 })
    expect(bombs).toEqual([{ x: 8, y: 3, z: 8 }, { x: 6, y: 3, z: 8 }])
    expect(world.materialAt({ x: 8, y: 3, z: 9 })).toBe('obsidian')
    // となりの ばくだんの まわりも こわれる
    for (const x of [4, 6, 8, 10]) expect(world.materialAt({ x, y: 2, z: 8 })).toBeUndefined()
    expect(world.materialAt({ x: 3, y: 2, z: 8 })).toBe('grass')
    expect(snapshot(world).filter(b => b.y === 0)).toHaveLength(SIZE * SIZE)
    expect(explode(world, { x: 8, y: 3, z: 8 })).toEqual({ changes: [], bombs: [] })
    undoChanges(world, changes)
    expect(snapshot(world)).toEqual(built)
    expect(before.length).toBe(built.length - 3)
  })
  it('digs up treasure with a bomb and limits how many bombs go off together', () => {
    const world = createWorld()
    const gold = TREASURES.find(t => t.x === 9 && t.z === 10)!
    mutateWorld(world, { x: 9, y: 3, z: 10 }, 'bomb', 'place')
    const { changes } = explode(world, { x: 9, y: 3, z: 10 })
    expect(world.discovered(changes)).toEqual([gold])
    const field = createWorld()
    for (let x = 1; x < SIZE - 1; x++) mutateWorld(field, { x, y: 3, z: 8 }, 'bomb', 'place')
    expect(explode(field, { x: 1, y: 3, z: 8 }).bombs).toHaveLength(MAX_BLAST_CHAIN)
  })
  it('eats a cake in two bites and a cookie in one, but nothing else', () => {
    const world = createWorld()
    const cake = { x: 8, y: 3, z: 8 }, cookie = { x: 9, y: 3, z: 8 }
    mutateWorld(world, cake, 'cake', 'place')
    mutateWorld(world, cookie, 'cookie', 'place')
    expect(eatFood(world, cake)).toHaveLength(1)
    expect(world.materialAt(cake)).toBe('cake_half')
    expect(pickAs('cake_half')).toBe('cake')
    eatFood(world, cake)
    expect(world.materialAt(cake)).toBeUndefined()
    expect(eatFood(world, cake)).toEqual([])
    expect(eatFood(world, cookie)).toHaveLength(1)
    expect(world.materialAt(cookie)).toBeUndefined()
    expect(eatFood(world, { x: 8, y: 2, z: 8 })).toEqual([])
    expect(world.materialAt({ x: 8, y: 2, z: 8 })).toBe('grass')
  })
  it('opens a gift into the block inside, and puts the gift back when undone', () => {
    const world = createWorld()
    const gift = { x: 8, y: 3, z: 8 }
    mutateWorld(world, gift, 'gift', 'place')
    const changes = openGift(world, gift, 'diamond')
    expect(changes).toEqual([{ ...gift, before: materialCode('gift'), after: materialCode('diamond') }])
    expect(world.materialAt(gift)).toBe('diamond')
    // あいた あとは もう あかない。プレゼントで なければ なにも おきない
    expect(openGift(world, gift, 'gold')).toEqual([])
    expect(openGift(world, { x: 8, y: 2, z: 8 }, 'gold')).toEqual([])
    undoChanges(world, changes)
    expect(world.materialAt(gift)).toBe('gift')
    // なかみは パレットに ある、その ばしょに とどまる ブロック（クラフトで つくる ものは でない）
    const palette = new Set<Material>(PALETTE.map(m => m.id))
    for (const surprise of GIFT_SURPRISES) {
      const def = PALETTE.find(m => m.id === surprise)!
      expect(palette.has(surprise)).toBe(true)
      expect(CRAFTED).not.toContain(surprise)
      expect('falls' in def || 'plant' in def || 'wool' in def).toBe(false)
    }
  })
  it('takes a torch away with the ground under it, like other plants', () => {
    const world = createWorld()
    mutateWorld(world, { x: 8, y: 3, z: 8 }, 'torch', 'place')
    expect(walk(world, { x: 7, y: 3, z: 8 }, east)).toEqual({ x: 8, y: 3, z: 8 })
    mutateWorld(world, { x: 8, y: 2, z: 8 }, 'wood', 'remove')
    expect(world.materialAt({ x: 8, y: 3, z: 8 })).toBeUndefined()
  })
})

it('turns stairs so the high step is ahead of the player', () => {
  expect(stairsToward({ x: 0, z: 1 })).toBe('stairs')
  expect(stairsToward({ x: 0.9, z: -0.3 })).toBe('stairs_1')
  expect(stairsToward({ x: 0.2, z: -0.7 })).toBe('stairs_2')
  expect(stairsToward({ x: -1, z: 0.5 })).toBe('stairs_3')
  for (const id of ['stairs_1', 'stairs_2', 'stairs_3'] as const) expect(pickAs(id)).toBe('stairs')
})

describe('painting blocks', () => {
  it('turns the touched block into the chosen one, but not air, the floor, water or plants', () => {
    const world = createWorld()
    const grass = { x: 8, y: 2, z: 8 }
    expect(mutateWorld(world, grass, 'brick', 'paint')).toEqual([{ ...grass, before: materialCode('grass'), after: materialCode('brick') }])
    expect(snapshot(world)).toHaveLength(snapshot(createWorld()).length)
    const flower = snapshot(world).find(b => b.material === 'flower')!
    for (const target of [grass, { x: 8, y: 3, z: 8 }, { x: 8, y: 0, z: 8 }, { x: 4, y: 2, z: 0 }, flower]) {
      expect(mutateWorld(world, target, 'brick', 'paint')).toEqual([])
    }
    // くさばな・みずでは ぬれない
    for (const material of ['flower', 'seed', 'water'] as const) expect(mutateWorld(world, { x: 9, y: 2, z: 8 }, material, 'paint')).toEqual([])
  })
  it('paints a whole 3×3 face, lets painted sand fall and hardens painted lava next to water', () => {
    const world = createWorld()
    mutateWorld(world, brushCells({ x: 8, y: 2, z: 8 }, { x: 0, y: 1, z: 0 }, true), 'stone', 'paint')
    expect(snapshot(world).filter(b => b.y === 2 && b.material === 'stone' && Math.abs(b.x - 8) <= 1 && Math.abs(b.z - 8) <= 1)).toHaveLength(9)
    // うかんだ ブロックを すなに すると おちる
    mutateWorld(world, { x: 8, y: 3, z: 8 }, 'brick', 'place')
    mutateWorld(world, { x: 8, y: 4, z: 8 }, 'brick', 'place')
    mutateWorld(world, { x: 8, y: 3, z: 8 }, 'brick', 'remove')
    mutateWorld(world, { x: 8, y: 4, z: 8 }, 'sand', 'paint')
    expect(blockAt(world, { x: 8, y: 3, z: 8 })?.material).toBe('sand')
    expect(blockAt(world, { x: 8, y: 4, z: 8 })).toBeUndefined()
    // みずうみの きしの すなを ようがんに すると、すぐ くろいしに なる
    const changes = mutateWorld(world, { x: 4, y: 2, z: 2 }, 'lava', 'paint')
    expect(blockAt(world, { x: 4, y: 2, z: 2 })?.material).toBe('obsidian')
    expect(netMaterialChange(changes, materialCode('obsidian'))).toBe(1)
  })
})

describe('warp gates', () => {
  it('cycles among portals on the same wool, including when a stacked gate is touched at its top', () => {
    const a = { x: 4, y: 4, z: 8 }, b = { x: 7, y: 4, z: 8 }, c = { x: 10, y: 4, z: 8 }
    const world = new World(DEFAULT_WORLD, [a, b, c].flatMap((gate): Block[] => [
      { ...gate, y: 3, material: gate === b ? 'wool_blue' : 'wool_pink' },
      { ...gate, material: 'portal' },
    ]))
    const upper = { ...a, y: 5 }
    mutateWorld(world, upper, 'portal', 'place')
    expect(nextPortal(world, upper)).toEqual(c)
    expect(nextPortal(world, c)).toEqual(a)
    expect(nextPortal(world, b)).toBeNull()
    const changes = mutateWorld(world, { ...c, y: 3 }, 'wool_blue', 'paint')
    expect(nextPortal(world, b)).toEqual(c)
    expect(nextPortal(world, a)).toBeNull()
    undoChanges(world, changes)
    expect(nextPortal(world, upper)).toEqual(c)
  })
  it('jumps to the next gate in turn, counting joined portal blocks as one gate', () => {
    const world = createWorld()
    const a = { x: 3, y: 3, z: 8 }, b = { x: 12, y: 3, z: 12 }, c = { x: 8, y: 3, z: 4 }
    mutateWorld(world, a, 'portal', 'place')
    // ゲートが 1つだけ・ワープでない ブロックからは とばない
    expect(nextPortal(world, a)).toBeNull()
    mutateWorld(world, b, 'portal', 'place')
    expect(nextPortal(world, { x: 3, y: 2, z: 8 })).toBeNull()
    // つみかさねた ワープは 1つの ゲート
    mutateWorld(world, { ...a, y: 4 }, 'portal', 'place')
    expect(portalGates(world)).toEqual([a, b])
    expect(nextPortal(world, { ...a, y: 4 })).toEqual(b)
    expect(nextPortal(world, b)).toEqual(a)
    // ゲートが ふえると じゅんばんに めぐる
    mutateWorld(world, c, 'portal', 'place')
    expect(portalGates(world)).toEqual([c, a, b])
    expect([nextPortal(world, a), nextPortal(world, b), nextPortal(world, c)]).toEqual([b, c, a])
    // ついたら ゲートの いちばん うえに たつ
    expect(arriveAt(world, a)).toEqual({ ...a, y: 5 })
    expect(arriveAt(world, b)).toEqual({ ...b, y: 4 })
  })
})

describe('wall ladders', () => {
  it.each(LADDER_WALLS)('climbs and descends a wall towards $x,$z', wall => {
    const foot = { x: 6, y: 1, z: 6 }
    const rung = { ...foot, y: 2 }
    const base = { x: foot.x + wall.x, y: 1, z: foot.z + wall.z }
    const ledge = { ...base, y: 3 }
    const world = new World(DEFAULT_WORLD, [1, 2].map(y => ({ ...base, y, material: 'stone' })))
    const material = ladderForFace({ x: -wall.x, y: 0, z: -wall.z })!
    expect(pickAs(material)).toBe('ladder')
    expect(mutateWorld(world, [foot, rung], material, 'place')).toHaveLength(2)
    expect(ladderStep(world, foot, 1)).toEqual(rung)
    expect(settleWalker(world, rung)).toEqual(rung)
    expect(ladderStep(world, rung, 1)).toEqual(ledge)
    expect(ladderStep(world, ledge, -1)).toEqual(rung)
    expect(ladderStep(world, rung, -1)).toEqual(foot)
    const ceiling = { ...rung, y: 4 }
    world.change(write => write(ceiling, materialCode('stone')))
    expect(ladderStep(world, rung, 1)).toBeUndefined()
    expect(ladderStep(world, ledge, -1)).toBeUndefined()
    const removed = mutateWorld(world, { ...base, y: 2 }, 'wood', 'remove')
    expect(world.materialAt(rung)).toBeUndefined()
    expect(world.materialAt(foot)).toBe(material)
    undoChanges(world, removed)
    expect(world.materialAt(rung)).toBe(material)
    mutateWorld(world, rung, 'stone', 'remove')
    expect(ladderStep(world, foot, 1)).toBeUndefined()
  })
})

it('waxes all four copper finishes individually and removes only the coating on the first polish', () => {
  const base = ['copper_block', 'exposed_copper', 'weathered_copper', 'oxidized_copper', 'stone'] as const
  const blocks = base.map((material, x) => ({ x, y: 3, z: 2, material }))
  const world = new World(DEFAULT_WORLD, blocks)
  const read = () => blocks.map(p => world.materialAt(p))
  const coated = ['waxed_copper', 'waxed_exposed_copper', 'waxed_weathered_copper', 'waxed_oxidized_copper', 'stone']
  const change = brushCopper(world, blocks, 'honey')
  expect(read()).toEqual(coated)
  expect(brushCopper(world, blocks, 'water')).toEqual([])
  expect(brushCopper(world, blocks, 'honey')).toEqual([])
  const polish = brushCopper(world, blocks, 'sponge')
  expect(read()).toEqual(base)
  undoChanges(world, polish)
  expect(read()).toEqual(coated)
  undoChanges(world, change)
  expect(read()).toEqual(base)
})

it('weathers the sky-facing copper once per night and restores a whole roof in one undo', () => {
  const roof = [
    { x: 2, y: 2, z: 4, material: 'copper_block' },
    { x: 2, y: 3, z: 4, material: 'copper_block' },
    { x: 3, y: 3, z: 4, material: 'weathered_copper' },
    { x: 4, y: 3, z: 4, material: 'waxed_exposed_copper' },
    { x: 5, y: 3, z: 4, material: 'exposed_copper' },
    { x: 5, y: 7, z: 4, material: 'glass' },
  ] as const
  const world = new World(DEFAULT_WORLD, roof)
  const dawn = weatherOutdoorCopper(world)
  expect(dawn).toHaveLength(2)
  expect(roof.map(p => world.materialAt(p))).toEqual([
    'copper_block', 'exposed_copper', 'oxidized_copper', 'waxed_exposed_copper', 'exposed_copper', 'glass',
  ])
  undoChanges(world, dawn)
  expect(roof.map(p => world.materialAt(p))).toEqual(roof.map(p => p.material))
})
