import { describe, expect, test } from 'vitest'
import { MUZZLE, TABLE_RIGHT, TABLE_Y } from './levels'
import { createFx, makeView, spawnFx, toWorld, updateFx } from './render'

describe('bidama-shooter view', () => {
  test.each([[390, 844], [844, 390], [1280, 720], [768, 1024]])('the shooter and the table edge fit on a %ix%i screen', (w, h) => {
    const view = makeView(w, h)
    for (const p of [MUZZLE, { x: TABLE_RIGHT, y: TABLE_Y }]) {
      const sx = view.ox + p.x * view.scale, sy = view.oy + p.y * view.scale
      expect(sx).toBeGreaterThanOrEqual(0)
      expect(sx).toBeLessThanOrEqual(w)
      expect(sy).toBeGreaterThan(64)
      expect(sy).toBeLessThanOrEqual(h)
    }
    const back = toWorld(view, view.ox + MUZZLE.x * view.scale, view.oy + MUZZLE.y * view.scale)
    expect(back.x).toBeCloseTo(MUZZLE.x)
    expect(back.y).toBeCloseTo(MUZZLE.y)
  })

  test('effects fade away', () => {
    const fx = createFx()
    spawnFx(fx, { type: 'down', x: 100, y: 100, kind: 'can' })
    spawnFx(fx, { type: 'hit', x: 100, y: 100, strength: 1, material: 'bottle' })
    expect(fx.particles.length).toBeGreaterThan(0)
    for (let i = 0; i < 60; i++) updateFx(fx)
    expect(fx.particles).toHaveLength(0)
    expect(fx.rings).toHaveLength(0)
    expect(fx.shake).toBe(0)
  })
})
