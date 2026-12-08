import { describe, expect, test } from 'vitest'
import { DICE_STYLES, EVOLVE_HIT_FACES, MONSTERS, ORIENTATIONS, TYPE_LABEL, WEAKNESS, type Form, type TypeId } from './data'
import { RAMPS, SPRITES } from './sprites'

const forms = (): Form[] => MONSTERS.flatMap(m => [m, m.evolution])

describe('コロコロ・モンバトルの データ', () => {
  test('どの すがたも ワザが 4つで、むきの でやすさは ごうけい 100', () => {
    for (const f of forms()) {
      expect(f.moves, f.name).toHaveLength(4)
      expect(f.odds, f.name).toHaveLength(ORIENTATIONS.length)
      expect(f.odds.reduce((a, b) => a + b, 0), f.name).toBe(100)
      for (const m of f.moves) {
        expect(m.orientations.length, m.name).toBeGreaterThan(0)
        expect(m.own + m.star, m.name).toBeGreaterThan(0)
      }
    }
  })

  test('モンスターの 名前・しんかごの 名前は かぶらない', () => {
    const names = forms().map(f => f.name)
    expect(new Set(names).size).toBe(names.length)
    expect(new Set(MONSTERS.map(m => m.id)).size).toBe(MONSTERS.length)
  })

  test('じゃくてんは 5つの タイプを ひとまわり する', () => {
    const types = Object.keys(TYPE_LABEL) as TypeId[]
    let t: TypeId = 'fire'
    const seen = new Set<TypeId>()
    for (let i = 0; i < types.length; i++) {
      seen.add(t)
      t = WEAKNESS[t]
    }
    expect(t).toBe('fire')
    expect(seen.size).toBe(types.length)
  })

  test('どの タイプにも モンスターが いる', () => {
    for (const t of Object.keys(TYPE_LABEL)) expect(MONSTERS.some(m => m.type === t), t).toBe(true)
  })

  test('ダイスのかたは どれも 1面目が じぶんの タイプ、2面目が ★', () => {
    for (const s of DICE_STYLES) {
      expect(s.faces).toHaveLength(6)
      expect(s.faces[0]).toEqual({ own: 1, star: 0 })
      expect(s.faces[1]).toEqual({ own: 0, star: 1 })
    }
  })

  test('しんかダイスは しっぱい するほど あたりが ふえる', () => {
    for (let i = 1; i < EVOLVE_HIT_FACES.length; i++) expect(EVOLVE_HIT_FACES[i]).toBeGreaterThan(EVOLVE_HIT_FACES[i - 1])
    expect(EVOLVE_HIT_FACES.at(-1)).toBeLessThan(6)
  })

  test('ドット絵の パーツは ある いろだけ つかう', () => {
    for (const m of MONSTERS) {
      const s = SPRITES[m.id]
      const used = [...s.parts, ...s.evolution.add].map(p => p.c).concat(Object.values(s.evolution.recolor))
      for (const c of used) expect(RAMPS[c], `${m.id}:${c}`).toHaveLength(6)
    }
  })
})
