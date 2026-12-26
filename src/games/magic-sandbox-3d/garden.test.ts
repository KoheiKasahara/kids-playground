import { expect, it } from 'vitest'
import { butterfly } from './butterfly'
import { addAnimal, draw, garden, shake, step, toggleNight, wake, type Garden } from './garden'
import { bloomSteps, createWorld, neighbors, paint } from './world'

function run(g: Garden, ticks: number) {
  for (let i = 0; i < ticks; i++) g = step(g)
  return g
}

it.each(['crab', 'hermit', 'turtle'] as const)('%s walks around stone, eats and grows only after finishing', kind => {
  const g = addAnimal(garden(createWorld()), kind)
  expect(addAnimal(g, kind)).toBe(g)
  const cell = g.animals[0].cell
  g.world[cell+1].stone = 2
  g.world[cell+2].plant = 'flower'
  let next = g
  for (let i = 0; i < 50 && !next.animals[0].eating; i++) {
    next = step(next)
    expect(next.animals[0].cell).not.toBe(cell+1)
  }
  expect(next.animals[0].eating).toBe(1)
  const interrupted = draw(next, cell+2, 'erase', false)
  expect(run(interrupted, 15).animals[0].growth).toBe(0)
  const fed = run(next, 9)
  expect(fed.animals[0].growth).toBe(1)
  expect(fed.world[cell+2].plant).toBeNull()
  expect(g.world[cell+2].plant).toBe('flower')
})

it('keeps a hermit on shore and lets it emerge from deep sand on a tap', () => {
  const g = addAnimal(garden(createWorld()), 'hermit')
  const a = g.animals[0]
  a.rest = 0
  g.world[a.cell+1].water = 3
  expect(step(g).animals[0].cell).toBe(a.cell)
  g.world = createWorld()
  g.world[a.cell].sand = 1
  a.awake = 0
  const buried = step(g).animals[0]
  expect(buried.burrow).toBeGreaterThan(0)
  expect(wake(buried).burrow).toBe(0)
})

it('sleeps, wakes on shake and lets a crossing crow finish in daylight', () => {
  const g = addAnimal(garden(createWorld()), 'crab')
  g.bug = butterfly()
  const night = toggleNight(g)
  const asleep = run(night, 26)
  expect(asleep.animals[0].sleep).toBeGreaterThan(0)
  expect(asleep.bug?.sleep).toBeGreaterThan(0)
  expect(shake(asleep).animals[0].sleep).toBe(0)
  expect(shake(asleep).bug?.sleep).toBe(0)
  expect(asleep.crow).toBe(0)
  const day = toggleNight(run(night, 48))
  expect(day.crow).toBe(1)
  expect(step(day).crow).toBe(2)
  expect(run(day, 100).crow).toBe(0)
})

it('keeps tulip seeds single with a wide brush and passes their kind on to offspring', () => {
  const w = paint(createWorld(), 112, 'tulip', true)
  expect(w.filter(t => t.plant)).toHaveLength(1)
  w[112].moisture = 1
  const grown = run(garden(w), bloomSteps)
  expect(grown.bloom).toBe(1)
  const visited = run({ ...grown, bug: butterfly() }, 5)
  expect(visited.world.filter(t => t.plant === 'seed' && t.tulip)).toHaveLength(2)
})

it('shakes loose sand and water without moving walls or losing material', () => {
  const g = garden(paint(createWorld(), 112, 'sand', true))
  g.world[0].water = 2
  g.world[1].stone = 1
  expect(neighbors(112).every(i => g.world[i].sand)).toBe(true)
  const moved = shake(g)
  expect(moved.world[1]).toBe(g.world[1])
  expect(moved.world[0].water).toBeLessThan(2)
  for (const key of ['sand','water'] as const) {
    const sum = (state: Garden) => state.world.reduce((total, t) => total + t[key], 0)
    expect(sum(moved)).toBe(sum(g))
  }
})
