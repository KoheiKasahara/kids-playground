import * as THREE from 'three'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createSunGlow, createSunSurfaceMaterial, updateSunSurfaceMaterial } from './sunVisual'

afterEach(() => vi.restoreAllMocks())

function createMaterial(): THREE.ShaderMaterial {
  const map = new THREE.CanvasTexture(document.createElement('canvas'))
  return createSunSurfaceMaterial({
    map,
    hotColor: '#fff3c4',
    flowStrength: 0.55,
    rimColor: '#ffb347',
  })
}

describe('createSunSurfaceMaterial', () => {
  it('CanvasTextureを保持し、表面ノイズ・明るい領域・内側のrim用uniformを持つ', () => {
    const material = createMaterial()

    expect(material).toBeInstanceOf(THREE.ShaderMaterial)
    expect(material.uniforms.uMap.value).toBeInstanceOf(THREE.CanvasTexture)
    expect(material.uniforms.uCoolColor.value).toBeInstanceOf(THREE.Color)
    expect(material.uniforms.uHotColor.value).toBeInstanceOf(THREE.Color)
    expect(material.uniforms.uRimColor.value).toBeInstanceOf(THREE.Color)
    expect(material.fragmentShader).toContain('granulationUv')
    expect(material.fragmentShader).toContain('brightRegions')
    // valueNoiseの定義 + 大きな流れ2回 + 細粒1回。追加サンプルは1回だけ。
    expect(material.fragmentShader.match(/valueNoise\(/g)).toHaveLength(4)
    // UVの格子ノイズは球に貼ると四角いマス目が出るため、球面上の位置(3D)でサンプルする。
    expect(material.vertexShader).toContain('vObjectPos')
    expect(material.fragmentShader).toContain('float valueNoise(vec3 p)')

    material.dispose()
  })
})

describe('updateSunSurfaceMaterial', () => {
  it('uTimeだけを経過秒へ更新する', () => {
    const material = createMaterial()

    updateSunSurfaceMaterial(material, 12.5)

    expect(material.uniforms.uTime.value).toBe(12.5)
    material.dispose()
  })
})

describe('createSunGlow', () => {
  it('Canvas 2Dが使えるとき、描いた光のテクスチャを使う', () => {
    const fillRect = vi.fn()
    const context = { createRadialGradient: () => ({ addColorStop: vi.fn() }), fillRect }
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context as unknown as CanvasRenderingContext2D)
    const glow = createSunGlow(72)
    expect(fillRect).toHaveBeenCalledWith(0, 0, 128, 128)
    expect(glow?.material.map).toBeInstanceOf(THREE.CanvasTexture)
    glow?.material.dispose()
  })

  it('Canvas 2Dが使えない環境では例外にせずnullを返す', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
    expect(createSunGlow(72)).toBeNull()
  })
})
