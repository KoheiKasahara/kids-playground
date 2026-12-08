import { describe, expect, test } from 'vitest'
import { angleToward, canShoot, clampAngle, coolDown, createRapid, isFever, MAX_ANGLE, MAX_SPEED, MIN_ANGLE, MIN_INTERVAL, MIN_SPEED, press, RAPID_WINDOW, shotVelocity, START_ANGLE, type Rapid } from './rapid'
import { MUZZLE } from './levels'

function wait(r: Rapid, frames: number) {
  for (let i = 0; i < frames; i++) r = coolDown(r)
  return r
}

describe('bidama-shooter rapid fire', () => {
  test('mashing the button fills the gauge up to fever', () => {
    let r = createRapid()
    expect(canShoot(r)).toBe(true)
    const powers: number[] = []
    for (let i = 0; i < 8; i++) {
      const shot = press(r)
      powers.push(shot.power)
      r = wait(shot.rapid, MIN_INTERVAL)
    }
    expect(powers[0]).toBe(0)
    for (let i = 1; i < powers.length; i++) expect(powers[i]).toBeGreaterThanOrEqual(powers[i - 1])
    expect(isFever(powers[powers.length - 1])).toBe(true)
  })

  test('a press right after a shot is ignored', () => {
    const r = press(createRapid()).rapid
    expect(canShoot(r)).toBe(false)
    expect(canShoot(wait(r, MIN_INTERVAL))).toBe(true)
  })

  test('slow presses do not build the gauge, and resting cools it down', () => {
    let r = createRapid()
    for (let i = 0; i < 4; i++) r = wait(press(r).rapid, RAPID_WINDOW + 1)
    expect(r.heat).toBe(0)
    r = { heat: 1, since: 0 }
    expect(wait(r, RAPID_WINDOW).heat).toBe(1)
    expect(wait(r, RAPID_WINDOW + 200).heat).toBe(0)
  })

  test('aims toward the finger within the allowed angles', () => {
    expect(angleToward({ x: MUZZLE.x + 100, y: MUZZLE.y })).toBeCloseTo(0)
    expect(angleToward({ x: MUZZLE.x + 100, y: MUZZLE.y - 100 })).toBeCloseTo(45)
    expect(angleToward({ x: MUZZLE.x + 10, y: MUZZLE.y - 500 })).toBe(MAX_ANGLE)
    expect(angleToward({ x: MUZZLE.x + 100, y: MUZZLE.y + 500 })).toBe(MIN_ANGLE)
    expect(angleToward({ x: MUZZLE.x - 50, y: MUZZLE.y - 20 })).toBe(MAX_ANGLE)
    expect(clampAngle(Number.NaN)).toBe(START_ANGLE)
  })

  test('a fuller gauge shoots a faster marble', () => {
    expect(shotVelocity(0, 0).x).toBeCloseTo(MIN_SPEED)
    expect(shotVelocity(0, 1).x).toBeCloseTo(MAX_SPEED)
    const up = shotVelocity(90, 1)
    expect(up.y).toBeLessThan(0)
    expect(Math.hypot(up.x, up.y)).toBeCloseTo(MAX_SPEED)
  })
})
