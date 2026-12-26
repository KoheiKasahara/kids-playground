import { advance, flutter, type Butterfly } from './butterfly'
import { height, neighbors, paint, size, type Tile, type Tool } from './world'

export type Kind = 'crab' | 'hermit' | 'turtle'
export type Animal = {
  kind: Kind, cell: number, previous: number, growth: number, full: number,
  eating: number, wave: number, sleep: number, awake: number, burrow: number, rest: number
}
export type Garden = {
  world: Tile[], bug: Butterfly | null, animals: Animal[], night: boolean,
  tick: number, crow: number, delay: number, bloom: number
}

export function garden(world: Tile[]): Garden {
  return { world, bug: null, animals: [], night: false, tick: 0, crow: 0, delay: 48, bloom: 0 }
}

export function addAnimal(g: Garden, kind: Kind) {
  if (g.animals.some(a => a.kind === kind)) return g
  const start = { crab: 53, hermit: 160, turtle: 153 }[kind]
  const cell = g.world.map((_, i) => (start + i) % g.world.length)
    .find(i => !g.world[i].stone && !g.animals.some(a => a.cell === i))
  if (cell === undefined) return g
  const animal = { kind, cell, previous: -1, growth: 0, full: 0, eating: 0,
    wave: 0, sleep: 0, awake: 20, burrow: 0, rest: 4 }
  return { ...g, animals: [...g.animals, animal] }
}

export function wake(a: Animal) {
  return { ...a, wave: 9, sleep: 0, awake: 50, burrow: 0, eating: 0, rest: 9 }
}

export function toggleNight(g: Garden) {
  const night = !g.night
  return { ...g, night, delay: 48,
    animals: g.animals.map(a => ({ ...a, sleep: 0, awake: 12 + a.cell % 14, burrow: 0 })),
    bug: g.bug && { ...g.bug, sleep: 0, awake: 18 } }
}

export function draw(g: Garden, cell: number, tool: Tool, wide: boolean) {
  const world = paint(g.world, cell, tool, wide)
  const changed = (i: number) => world[i] !== g.world[i]
  const bug = g.bug
  return { ...g, world, animals: g.animals.map(a => changed(a.cell) ? wake(a) : a),
    bug: bug && changed(Math.round(bug.z)*size + Math.round(bug.x)) ? flutter(bug) : bug }
}

// Move only loose surface material, once per grain. Fixed walls and roots stay put.
export function shake(g: Garden) {
  const world = g.world.slice()
  g.world.forEach((t, i) => {
    if (t.stone || t.plant || (!t.water && !t.sand) || world[i] !== t) return
    const choices = neighbors(i).filter(j => !world[j].stone && !world[j].plant && height(world[j]) <= 7.75)
    if (!choices.length) return
    const j = choices[(i + g.tick) % choices.length]
    const key = t.water ? 'water' : 'sand'
    const amount = Math.min(0.25, t[key])
    world[i] = { ...t, [key]: t[key] - amount }
    world[j] = { ...world[j], [key]: world[j][key] + amount }
  })
  return { ...g, world, animals: g.animals.map(wake), bug: g.bug && flutter(g.bug) }
}

const flower = (t: Tile) => t.plant === 'flower' && !t.water

// Breadth-first search keeps a hungry animal from fixating on an unreachable bloom.
function walk(g: Garden, a: Animal) {
  const { world, animals, tick } = g
  const start = a.cell
  const occupied = new Set(animals.map(other => other.cell))
  const paths = neighbors(start).filter(i => !occupied.has(i) && !world[i].stone &&
    (world[start].stone || Math.abs(world[i].sand - world[start].sand) <= 1))
  const pending = paths.map(i => ({ i, first: i }))
  const seen = new Set([...occupied, ...paths])
  let shore: number | undefined
  for (const { i, first } of pending) {
    if (!a.full && flower(world[i])) return first
    if (a.kind === 'hermit' && world[i].water) {
      shore ??= first
      continue
    }
    for (const j of neighbors(i)) {
      if (seen.has(j) || world[j].stone || Math.abs(world[i].sand - world[j].sand) > 1) continue
      seen.add(j)
      pending.push({ i: j, first })
    }
  }
  if (shore !== undefined && tick % 60 < 50) return world[shore].water ? start : shore
  const onward = paths.filter(i => i !== a.previous && (a.kind !== 'hermit' || !world[i].water))
  if (onward.length) return onward[(tick + start) % onward.length]
  return paths.find(i => !world[i].water) ?? start
}

function stepAnimal(g: Garden, a: Animal) {
  const t = g.world[a.cell]
  if (a.full) a.full--
  if (a.wave) a.wave--
  if (a.awake) a.awake--
  if (a.burrow && !g.night && t.sand >= 1 && !t.water && !t.stone) {
    a.burrow--
    return
  }
  a.burrow = 0
  if (!a.full && flower(t)) {
    a.sleep = 0
    if (++a.eating >= 10) {
      g.world = paint(g.world, a.cell, 'erase')
      a.growth = Math.min(3, a.growth + 1)
      a.eating = 0
      a.full = 80
      a.wave = 8
    }
    return
  }
  a.eating = 0
  if (g.night && !a.awake && !t.stone && !t.water && !neighbors(a.cell).some(i => flower(g.world[i]))) {
    if (++a.sleep >= 32) { a.sleep = 0; a.awake = 65 }
    return
  }
  a.sleep = 0
  if (a.rest) { a.rest--; return }
  a.rest = a.kind === 'turtle' ? 6 : 3
  if (a.kind === 'hermit' && !g.night && !a.awake && t.sand >= 1 && !t.water && !t.stone) {
    a.burrow = 20
    a.awake = 60
    return
  }
  const next = walk(g, a)
  a.previous = a.cell
  a.cell = next
  if (a.kind !== 'turtle' && !a.wave) {
    const friend = g.animals.find(b => b.kind !== 'turtle' && !b.sleep && !b.wave && neighbors(next).includes(b.cell))
    if (friend) a.wave = friend.wave = 7
  }
}

export function step(g: Garden): Garden {
  const { world, bug } = advance(g, g.night)
  if (world === g.world && !bug && !g.animals.length && !g.night && !g.crow) return g
  const next = { ...g, world, bug, tick: g.tick + 1, animals: g.animals.map(a => ({ ...a })) }
  if (world.some((t, i) => t.plant === 'flower' && g.world[i].plant !== 'flower')) next.bloom++
  for (const a of next.animals) stepAnimal(next, a)
  if (next.crow) {
    if (++next.crow > 40) { next.crow = 0; next.delay = 50 + next.tick % 110 }
  } else if (next.night && --next.delay <= 0) next.crow = 1
  return next
}
