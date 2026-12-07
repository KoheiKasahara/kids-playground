import { describe, expect, test } from 'vitest'
import { MONSTERS } from './data'
import { spriteDef, spritePixels } from './pixel'
import { RAMPS } from './sprites'

const opaque = (px: Uint8ClampedArray) => {
  let n = 0
  for (let i = 3; i < px.length; i += 4) if (px[i] > 0) n += 1
  return n
}

const colorAt = (px: Uint8ClampedArray, size: number, x: number, y: number) => {
  const i = (y * size + x) * 4
  return px[i + 3] ? `#${[px[i], px[i + 1], px[i + 2]].map(v => v.toString(16).padStart(2, '0')).join('')}` : null
}

describe('モンスターの ドット絵', () => {
  test('どの モンスターも まえ・うしろ・おなかの 絵が はみださずに かける', () => {
    for (const m of MONSTERS) {
      for (const evolved of [false, true]) {
        const size = spriteDef(m.id, evolved).size
        for (const pose of ['front', 'back', 'belly'] as const) {
          const px = spritePixels(m.id, evolved, pose)
          expect(px.length).toBe(size * size * 4)
          const filled = opaque(px)
          expect(filled, `${m.id} ${evolved} ${pose}`).toBeGreaterThan(size * size * .15)
          // いちばん はしの れつ・ぎょうは あける（ふちどりが きれない）。
          for (let i = 0; i < size; i++) {
            expect(colorAt(px, size, 0, i), `${m.id} left`).toBeNull()
            expect(colorAt(px, size, size - 1, i), `${m.id} right`).toBeNull()
            expect(colorAt(px, size, i, 0), `${m.id} top`).toBeNull()
          }
        }
      }
    }
  })

  test('しんかごは ひとまわり 大きい', () => {
    for (const m of MONSTERS) {
      expect(opaque(spritePixels(m.id, true, 'front')), m.id).toBeGreaterThan(opaque(spritePixels(m.id, false, 'front')))
    }
  })

  test('ふちどりは まっくろでは なく、となりの いろの こい いろ', () => {
    const px = spritePixels('mizupon', false, 'front')
    const size = spriteDef('mizupon', false).size
    const darkest = new Set(Object.values(RAMPS).flatMap(r => [r[0], r[1]]))
    let edges = 0
    for (let y = 1; y < size - 1; y++) {
      for (let x = 1; x < size - 1; x++) {
        const c = colorAt(px, size, x, y)
        if (!c || colorAt(px, size, x - 1, y)) continue
        edges += 1
        expect(c === '#000000').toBe(false)
        if (c !== '#ffffff') expect(darkest.has(c) || c === '#1a1426', c).toBe(true)
      }
    }
    expect(edges).toBeGreaterThan(10)
  })

  test('まえの 絵には 目が ある', () => {
    const size = spriteDef('hinokoro', false).size
    const front = spritePixels('hinokoro', false, 'front')
    const back = spritePixels('hinokoro', false, 'back')
    expect(colorAt(front, size, 18, 17)).toBe('#ffffff')
    expect(colorAt(back, size, 18, 17)).not.toBe('#ffffff')
  })
})
