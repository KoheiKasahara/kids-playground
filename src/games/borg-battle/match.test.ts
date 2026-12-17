import { beforeAll, expect, test } from 'vitest'
import { initializeRapier } from '../../physics/rapierLoader'
import { createMatch, verdict } from './match'

beforeAll(initializeRapier)

test('場外、転倒、同時決着と時間切れ', () => {
  expect(verdict([false, true], [false, false], 1)).toEqual({ outcome: 'win', reason: 'out' })
  expect(verdict([false, false], [true, false], 1)).toEqual({ outcome: 'loss', reason: 'flip' })
  expect(verdict([true, true], [false, false], 1)?.outcome).toBe('draw')
  expect(verdict([false, false], [false, false], 60)?.reason).toBe('time')
})

test('再チャージで押し返せる。全機体が操作なしでも決着する', () => {
  for (const [player, cpu] of [
    [0, 1],
    [1, 2],
    [2, 0],
  ]) {
    for (const recharge of [false, true]) {
      const match = createMatch([player, cpu])
      try {
        match.dash(1)
        for (let i = 1; i <= 3602 && !match.result(); i++) {
          if (recharge && i % 120 === 0) match.dash(1)
          match.tick()
        }
        expect(match.result()?.outcome).toBe(recharge ? 'win' : 'loss')
      } finally {
        match.free()
      }
    }
  }
})
