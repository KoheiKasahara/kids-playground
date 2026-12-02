import { expect, it, vi } from 'vitest'
import { drawFrame } from './canvas'

it('描画先で画像を作り、同じ寸法の次のコマに再利用する', () => {
  const createImageData = vi.fn((width: number, height: number) => ({
    width, height, data: new Uint8ClampedArray(width * height * 4),
  }))
  const putImageData = vi.fn()
  const ctx = { createImageData, putImageData } as unknown as CanvasRenderingContext2D
  const frame = { w: 1, h: 1, index: Uint8Array.of(0), palette: Uint32Array.of(0xffffffff) }
  drawFrame(ctx, frame)
  drawFrame(ctx, frame)
  expect(createImageData).toHaveBeenCalledTimes(1)
  expect(putImageData).toHaveBeenCalledTimes(2)
  expect(putImageData).toHaveBeenLastCalledWith(createImageData.mock.results[0].value, 0, 0)
  expect([...createImageData.mock.results[0].value.data]).toEqual([255, 255, 255, 255])
})
