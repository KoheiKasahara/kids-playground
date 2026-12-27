import { describe, expect, it } from 'vitest'
import {
  biteCream,
  clampConePosition,
  computeSwirlTurns,
  creamHeight,
  evaluateSoftCream,
  extrudeCreamStep,
  finishCreamTip,
  guideTargetForNodes,
  MAX_CONE_OFFSET,
  MAX_NODES,
  type CreamNode,
} from './creamSim'

describe('creamSim', () => {
  it('コーン位置を安全範囲にクランプする', () => {
    expect(clampConePosition(0.2, -0.3)).toEqual({ x: 0.2, z: -0.3 })
    const clamped = clampConePosition(5, 0)
    expect(clamped.x).toBeCloseTo(MAX_CONE_OFFSET, 5)
    expect(clamped.z).toBeCloseTo(0, 5)
    expect(clampConePosition(Number.NaN, Number.POSITIVE_INFINITY)).toEqual({ x: 0, z: 0 })
  })

  it('コーンをくるくる円を描くように回しながら絞ると高く積み上がり高評価になる', () => {
    let nodes: CreamNode[] = []
    const totalSteps = 110
    for (let i = 0; i < totalSteps; i++) {
      const progress = i / totalSteps
      const angle = progress * Math.PI * 2 * 3.2
      const radius = 0.5 * (1 - progress * 0.78)
      const coneX = Math.cos(angle) * radius
      const coneZ = Math.sin(angle) * radius
      nodes = extrudeCreamStep(nodes, coneX, coneZ, 1 / 30)
    }

    const withTip = finishCreamTip(nodes)
    expect(withTip.length).toBeGreaterThan(nodes.length)
    expect(withTip[withTip.length - 1].isTip).toBe(true)
    // 二重に呼んでも重複追加しない
    expect(finishCreamTip(withTip)).toHaveLength(withTip.length)

    const h = creamHeight(withTip)
    const turns = computeSwirlTurns(withTip)
    expect(h).toBeGreaterThan(1.4)
    expect(turns).toBeGreaterThan(2.3)

    const result = evaluateSoftCream(withTip)
    expect(result.stars).toBe(3)
    expect(['master', 'tower']).toContain(result.awardId)
    expect(result.heightCm).toBeGreaterThan(8)
  })

  it('同じ場所で止め続けるとこんもり丸い評価になる', () => {
    let nodes: CreamNode[] = []
    for (let i = 0; i < 45; i++) {
      nodes = extrudeCreamStep(nodes, 0, 0, 1 / 30)
    }
    const result = evaluateSoftCream(finishCreamTip(nodes))
    expect(result.awardId).toBe('fluffy')
    expect(result.stars).toBe(2)
  })

  it('量が少ないときはかわいいミニソフトの評価になる', () => {
    let nodes: CreamNode[] = []
    for (let i = 0; i < 10; i++) {
      nodes = extrudeCreamStep(nodes, 0.2, 0, 1 / 30)
    }
    const result = evaluateSoftCream(finishCreamTip(nodes))
    expect(result.awardId).toBe('cute')
    expect(result.stars).toBe(1)
  })

  it('最大ノード数を超えて増え続けない', () => {
    let nodes: CreamNode[] = []
    for (let i = 0; i < 300; i++) {
      nodes = extrudeCreamStep(nodes, Math.cos(i * 0.2) * 0.3, Math.sin(i * 0.2) * 0.3, 1 / 20)
    }
    expect(nodes.length).toBeLessThanOrEqual(MAX_NODES)
  })

  it('ガイドの推奨半径は高さが上がるにつれて小さくなる', () => {
    const low = guideTargetForNodes([])
    let nodes: CreamNode[] = []
    for (let i = 0; i < 70; i++) {
      const a = i * 0.35
      nodes = extrudeCreamStep(nodes, Math.cos(a) * 0.35, Math.sin(a) * 0.35, 1 / 30)
    }
    const high = guideTargetForNodes(nodes)
    expect(high.radius).toBeLessThan(low.radius)
    expect(high.y).toBeGreaterThan(low.y)
  })

  it('食べる操作で上から減り、最後は完食になる', () => {
    let nodes: CreamNode[] = []
    for (let i = 0; i < 30; i++) {
      nodes = extrudeCreamStep(nodes, 0.2, 0.1, 1 / 30)
    }
    const firstBite = biteCream(nodes, 15)
    expect(firstBite.eatenAll).toBe(false)
    expect(firstBite.remaining.length).toBe(nodes.length - 15)

    const finalBite = biteCream(firstBite.remaining, 50)
    expect(finalBite.eatenAll).toBe(true)
    expect(finalBite.remaining).toHaveLength(0)
  })
})
