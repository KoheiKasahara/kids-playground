export const size = 15
export const stepMs = 150
export const bloomSteps = 24
export type Tool = 'sand' | 'water' | 'stone' | 'seed' | 'tulip' | 'erase'
export type Tile = { sand: number, stone: number, water: number, moisture: number, growth: number, tulip?: boolean, plant: 'seed' | 'flower' | null }

export function createWorld(demo = false): Tile[] {
  return Array.from({ length: size ** 2 }, (_, i) => {
    const x = i % size, z = Math.floor(i / size)
    const hill = Math.max(0, 5 - Math.round(Math.hypot(x - 4, z - 5)))
    const pond = Math.hypot(x - 10, z - 8) < 3
    const flower = demo && [79, 96, 125, 154, 176, 173].includes(i) && !pond
    return {
      sand: demo ? hill : 0,
      stone: demo && [87, 88, 103, 120, 135].includes(i) ? 2 : 0,
      water: demo && pond ? 1 : 0,
      moisture: 0, growth: flower ? bloomSteps : 0,
      plant: flower ? 'flower' : null,
    }
  })
}

export function height(t: Tile) {
  return t.sand + t.stone + t.water
}

export function neighbors(i: number) {
  return [i - size, i + size, ...(i % size ? [i - 1] : []), ...(i % size < size - 1 ? [i + 1] : [])]
    .filter(j => j >= 0 && j < size ** 2)
}

export function paint(world: Tile[], i: number, tool: Tool, wide = false) {
  const next = world.slice()
  const seed = tool === 'seed' || tool === 'tulip'
  const brush = new Set([i])
  if (!seed && (wide || tool === 'sand')) {
    for (const j of neighbors(i)) {
      brush.add(j)
      if (wide && tool === 'sand') neighbors(j).forEach(k => brush.add(k))
    }
  }
  for (const j of brush) {
    const t = next[j] = { ...world[j] }
    if (tool === 'erase') {
      if (t.plant) { t.plant = null; t.growth = 0 }
      else if (t.water) t.water = Math.max(0, t.water - 1)
      else if (t.stone) t.stone--
      else if (t.sand) t.sand = Math.max(0, t.sand - 1)
    } else if (seed) {
      if (!t.stone && !t.water && !t.plant) { t.plant = 'seed'; t.tulip = tool === 'tulip' }
    } else if (height(t) + (tool === 'sand' ? 0.25 : 1) <= 8) {
      if (tool === 'water') {
        t.water++
      } else if (tool === 'stone' || !t.stone) {
        t[tool] += tool === 'sand' ? 0.25 : 1
        t.plant = null
        t.growth = t.moisture = 0
      }
    }
  }
  return next
}

// Exchange water across shared edges. Budget only the water present at the
// start of this tick, so a wave travels at most one cell per step.
function flow(world: Tile[]) {
  const next = world.slice()
  const remaining = world.map(tile => Math.min(tile.water, 0.25))
  function transfer(i: number, j: number) {
    const gap = height(next[i]) - height(next[j])
    // Sixteenths keep volume exact and let a shallow puddle settle on level sand.
    const amount = Math.min(remaining[i], 0.0625, Math.floor(gap * 8) / 16)
    if (amount <= 0) return
    remaining[i] -= amount
    next[i] = { ...next[i], water: next[i].water - amount }
    next[j] = { ...next[j], water: next[j].water + amount }
  }
  world.forEach((tile, i) => {
    if (!tile.water) return
    const lower = neighbors(i).sort((a, b) => height(next[a]) - height(next[b]))
    for (const j of lower) transfer(i, j)
  })
  return next
}

export function settle(world: Tile[]) {
  // The flat tray is sand too. A saturated surface holds excess water as a pool.
  const soaked = world.map(t => {
    if (t.stone || !t.water) return t
    if (t.moisture >= 1) {
      // Let the last shallow film evaporate even when it cannot flow downhill.
      return t.water <= 0.25 ? { ...t, water: Math.max(0, t.water - 1 / 64) } : t
    }
    const absorbed = Math.min(t.water, 1 / 32)
    return { ...t, water: t.water - absorbed, moisture: Math.min(1, t.moisture + absorbed * 8) }
  })
  const next = flow(soaked)
  world.forEach((tile, i) => {
    if (next[i] !== tile || tile.stone || !tile.sand || tile.plant || tile.water) return
    const j = neighbors(i).sort((a, b) => height(next[a]) - height(next[b]))
      .find(k => next[k] === world[k] && !world[k].stone && !world[k].plant)
    if (j === undefined || height(tile) - height(world[j]) < 1.25) return
    next[i] = { ...tile, sand: tile.sand - 0.25 }
    next[j] = { ...world[j], sand: world[j].sand + 0.25 }
  })
  next.forEach((t, i) => {
    if (t.water || !t.moisture) return
    const dryMs = 12000 + (i * 7919) % 6001
    const moisture = Math.max(0, t.moisture - stepMs / dryMs)
    const growth = t.plant === 'seed' ? t.growth + 1 : t.growth
    next[i] = { ...t, moisture, growth, plant: growth >= bloomSteps ? 'flower' : t.plant }
  })
  return next.every((t, i) => t === world[i]) ? world : next
}

export function rotate(index: number, turns: number) {
  for (let n = 0; n < turns; n++) index = (index % size) * size + size - 1 - Math.floor(index / size)
  return index
}
