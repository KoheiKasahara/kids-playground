export const finish = 36
export const start = { lane: 0, gate: 0, life: 3, chain: 0, score: 0 }
export type Race = typeof start
export const wrap = (n: number) => (n + 8) % 8
export const duration = (gate: number) => 1700 - gate * 30

// The solo opening follows a winding line. The wider bypass sits opposite.
export function course() {
  let lane = 0
  return Array.from({ length: finish }, (_, i) => {
    const turn = i >= 12 && Math.random() < 0.45 ? 2 : 1
    lane = wrap(lane + (Math.random() < 0.5 ? turn : -turn))
    return lane
  })
}

// A drag turns the ship by how far the finger has circled, never by where it
// landed, so a tap far away cannot teleport the ship across the orbit.
export function spin(turned: number, from: number, to: number) {
  const total = turned + ((((to - from + 180) % 360) + 360) % 360) - 180
  const steps = Math.trunc(total / 45)
  return { steps, turned: total - steps * 45 }
}

export function blocked(lane: number, gem: number) {
  return [1, 2, 6, 7].includes(wrap(lane - gem))
}

export function cross(r: Race, gem: number): Race {
  const hit = blocked(r.lane, gem)
  const chain = r.lane === gem ? Math.min(8, r.chain + 1) : 0
  return {
    ...r,
    gate: r.gate + 1,
    life: r.life - Number(hit),
    chain,
    score: r.score + (hit ? 0 : 100 + chain * 100),
  }
}
