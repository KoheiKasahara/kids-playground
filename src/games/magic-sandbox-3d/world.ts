export const size = 15
export type Tool = 'sand' | 'water' | 'stone' | 'seed' | 'erase'
export type Tile = { sand: number, stone: number, water: number, plant: 'seed' | 'flower' | null }

export function createWorld(demo = false): Tile[] {
  return Array.from({ length: size ** 2 }, (_, i) => {
    const x = i % size, z = Math.floor(i / size)
    const hill = Math.max(0, 5 - Math.round(Math.hypot(x - 4, z - 5)))
    const pond = Math.hypot(x - 10, z - 8) < 3
    return {
      sand: demo ? hill : 0,
      stone: demo && [87, 88, 103, 120, 135].includes(i) ? 2 : 0,
      water: demo && pond ? 1 : 0,
      plant: demo && [79, 96, 125, 154, 176, 173].includes(i) ? 'flower' : null,
    }
  })
}

export function height(t: Tile) {
  return t.sand + t.stone + t.water
}

function neighbors(i: number) {
  return [i - size, i + size, ...(i % size ? [i - 1] : []), ...(i % size < size - 1 ? [i + 1] : [])]
    .filter(j => j >= 0 && j < size ** 2)
}

export function paint(world: Tile[], i: number, tool: Tool) {
  const next = world.slice()
  for (const j of tool === 'sand' ? [i, ...neighbors(i)] : [i]) {
    const t = next[j] = { ...world[j] }
    if (tool === 'erase') {
      if (t.plant) t.plant = null
      else if (t.water) t.water = Math.max(0, t.water - 1)
      else if (t.stone) t.stone--
      else if (t.sand) t.sand = Math.max(0, t.sand - 1)
    } else if (tool === 'seed') {
      if (!t.stone && !t.plant) t.plant = t.water ? 'flower' : 'seed'
    } else if (height(t) + (tool === 'sand' ? 0.25 : 1) <= 8) {
      if (tool === 'water') {
        t.water++
        if (t.plant) t.plant = 'flower'
      } else if (tool === 'stone' || !t.stone) {
        t[tool] += tool === 'sand' ? 0.25 : 1
        t.plant = null
      }
    }
  }
  return next
}

// Exchange water across shared edges. Budget only the water present at the
// start of this tick, so a wave travels at most one cell per step.
function flow(world: Tile[]) {
  const next = world.slice()
  const remaining = world.map(tile => tile.water)
  function transfer(i: number, j: number) {
    const gap = height(next[i]) - height(next[j])
    // Eighths keep volume exact and let a shallow puddle settle on level sand.
    const amount = Math.min(remaining[i], 0.5, Math.floor(gap * 4) / 8)
    if (amount <= 0) return
    remaining[i] -= amount
    next[i] = { ...next[i], water: next[i].water - amount }
    next[j] = { ...next[j], water: next[j].water + amount }
    if (next[j].plant) next[j].plant = 'flower'
  }
  world.forEach((tile, i) => {
    if (!tile.water) return
    const lower = neighbors(i).sort((a, b) => height(next[a]) - height(next[b]))
    for (const j of lower) transfer(i, j)
  })
  return next
}

export function settle(world: Tile[]) {
  const next = flow(world)
  world.forEach((tile, i) => {
    if (next[i] !== tile || tile.stone || !tile.sand || tile.plant || tile.water) return
    const j = neighbors(i).sort((a, b) => height(next[a]) - height(next[b]))
      .find(k => next[k] === world[k] && !world[k].stone && !world[k].plant)
    if (j === undefined || height(tile) - height(world[j]) < 1.25) return
    next[i] = { ...tile, sand: tile.sand - 0.25 }
    next[j] = { ...world[j], sand: world[j].sand + 0.25 }
  })
  return next.every((t, i) => t === world[i]) ? world : next
}

export function rotate(index: number, turns: number) {
  for (let n = 0; n < turns; n++) index = (index % size) * size + size - 1 - Math.floor(index / size)
  return index
}
