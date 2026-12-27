import { describe, expect, it } from 'vitest'
import { buildCreamGeometry, RADIAL_SEGMENTS } from './creamGeometry'
import { extrudeCreamStep, finishCreamTip, type CreamNode } from './creamSim'
import { findFlavor } from './data'

describe('creamGeometry', () => {
  it('ノードが2未満のときは空のジオメトリを返す', () => {
    const empty = buildCreamGeometry([], findFlavor('vanilla'))
    expect(empty.getAttribute('position')).toBeUndefined()
    empty.dispose()
  })

  it('星型断面の頂点・法線・頂点カラーをNaNなしで生成する', () => {
    let nodes: CreamNode[] = []
    for (let i = 0; i < 20; i++) {
      nodes = extrudeCreamStep(nodes, Math.cos(i * 0.3) * 0.35, Math.sin(i * 0.3) * 0.35, 1 / 30)
    }
    const withTip = finishCreamTip(nodes)
    const geo = buildCreamGeometry(withTip, findFlavor('vanilla'))

    const pos = geo.getAttribute('position')
    const color = geo.getAttribute('color')
    const normal = geo.getAttribute('normal')
    expect(pos).toBeDefined()
    expect(color).toBeDefined()
    expect(normal).toBeDefined()
    expect(pos.count).toBe(withTip.length * (RADIAL_SEGMENTS + 1) + 2)
    expect(geo.getIndex()?.count).toBeGreaterThan(0)

    for (let i = 0; i < pos.array.length; i++) {
      expect(Number.isFinite(pos.array[i])).toBe(true)
    }
    geo.dispose()
  })

  it('ミックスフレーバーでは2色が頂点カラーに混ざる', () => {
    let nodes: CreamNode[] = []
    for (let i = 0; i < 15; i++) {
      nodes = extrudeCreamStep(nodes, 0.25, 0.1, 1 / 30)
    }
    const geo = buildCreamGeometry(nodes, findFlavor('mix-chocolate'))
    const color = geo.getAttribute('color')
    let minR = 1
    let maxR = 0
    for (let i = 0; i < color.count; i++) {
      const r = color.getX(i)
      if (r < minR) minR = r
      if (r > maxR) maxR = r
    }
    // バニラ(白に近い)とチョコ(茶色)の両方が含まれるため赤チャンネルに差が出る
    expect(maxR - minR).toBeGreaterThan(0.3)
    geo.dispose()
  })
})
