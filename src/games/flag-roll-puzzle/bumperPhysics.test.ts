import { describe, expect, test } from 'vitest'
import { MAX_SPEED } from './puzzlePhysics'
import { BUMPER_BOOST_SPEED, BUMPER_MIN_SIDEWAYS, bumperBoostVelocity } from './bumperPhysics'

describe('bumperBoostVelocity', () => {
  test('バンパー中心からボールへ向かう外向きに、通常の反発より分かりやすく加速する', () => {
    const velocity = bumperBoostVelocity({ x: 30, y: 0 }, { x: 0, y: 0 }, { x: 1, y: 0 })
    expect(velocity.x).toBe(1 + BUMPER_BOOST_SPEED)
    expect(velocity.y).toBe(0)
  })

  test('接触方向が変われば押し出す方向も変わり、速度は上限を超えない', () => {
    const velocity = bumperBoostVelocity({ x: 0, y: -30 }, { x: 0, y: 0 }, { x: 15, y: -15 })
    expect(velocity.y).toBeLessThan(0)
    expect(Math.hypot(velocity.x, velocity.y)).toBeLessThanOrEqual(MAX_SPEED)
  })

  test('真上から真ん中に当たっても、真上だけへは返さず横へずらす', () => {
    // まっすぐ落ちてきたボールが、同じ場所で はね続けないようにする。
    const centered = bumperBoostVelocity({ x: 0, y: -30 }, { x: 0, y: 0 }, { x: 0, y: 4 })
    expect(centered.y).toBeLessThan(0)
    expect(centered.x).toBeCloseTo(BUMPER_MIN_SIDEWAYS * BUMPER_BOOST_SPEED)

    // 少しでも左に寄っていれば、左へずらす。
    const leftish = bumperBoostVelocity({ x: -1, y: -30 }, { x: 0, y: 0 }, { x: 0, y: 4 })
    expect(leftish.x).toBeCloseTo(-BUMPER_MIN_SIDEWAYS * BUMPER_BOOST_SPEED)
  })
})
