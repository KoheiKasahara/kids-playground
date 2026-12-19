import { expect, it } from 'vitest'
import { CRAFT_SLOTS, CRAFTED, craftResult, craftSteps, INGREDIENTS, isCrafted, RECIPES } from './recipes'
import { materialDef, PALETTE, type Material } from './world'

it('makes each crafted block from one recipe of palette blocks, in any order', () => {
  expect(new Set(CRAFTED).size).toBe(RECIPES.length)
  const shapes = RECIPES.map(r => [...r.ingredients].sort().join(','))
  expect(new Set(shapes).size).toBe(RECIPES.length)
  const palette = new Set<Material>(PALETTE.map(m => m.id))
  for (const [index, { result, ingredients }] of RECIPES.entries()) {
    expect(palette.has(result)).toBe(true)
    expect(ingredients.length).toBeGreaterThanOrEqual(result === 'sugar' ? 1 : 2)
    expect(ingredients.length).toBeLessThanOrEqual(CRAFT_SLOTS)
    for (const ingredient of ingredients) {
      expect(palette.has(ingredient)).toBe(true)
      // 毛糸を使う床材は、対応する色を刈ってから作れる。
      const wool = materialDef(ingredient).wool
      if (wool && result !== 'banner_plain') expect(result).toBe(`carpet_${wool}`)
      if (isCrafted(ingredient)) expect(RECIPES.slice(0, index).some(r => r.result === ingredient)).toBe(true)
    }
    expect(craftResult([...ingredients])).toBe(result)
    expect(craftResult([...ingredients].reverse())).toBe(result)
  }
  expect(INGREDIENTS).toEqual([...new Set(RECIPES.flatMap(r => r.ingredients))])
})

it('makes nothing from a partial, extra or unknown set', () => {
  expect(craftResult([])).toBeNull()
  expect(craftResult(['plank', 'plank'])).toBeNull()
  expect(craftResult(['plank', 'plank', 'plank', 'plank'])).toBeNull()
  expect(craftResult(['stone', 'stone', 'stone'])).toBeNull()
  expect(craftResult(['lamp', 'wood'])).toBe('torch')
  // つくった ブロックも ざいりょうに なる
  expect(craftResult(['torch', 'honey'])).toBe('candle')
  expect(craftResult(['snow', 'snow'])).toBeNull()
  // でんしゃと ふみきりは さいしょから ある ざいりょう 2つで できる
  expect(craftResult(['glass', 'iron_block'])).toBe('train')
  expect(craftResult(['lamp', 'iron_block'])).toBe('crossing_gate')
  for (const made of ['train', 'crossing_gate'] as const) {
    expect(RECIPES.find(r => r.result === made)!.ingredients.every(m => !isCrafted(m))).toBe(true)
  }
})

it('starts the palette with the crafting table and keeps every crafted block in it', () => {
  expect(PALETTE[0].id).toBe('workbench')
  expect(isCrafted('workbench')).toBe(false)
  for (const made of CRAFTED) expect(PALETTE.some(m => m.id === made)).toBe(true)
})

it('lists crafted ingredients to make first, and refuses ones that need canes, shards or unusable materials', () => {
  // あんぜん レール ← レール（てつ・き）＋ かね（きん・き）
  expect(craftSteps(['rail', 'bell'], [], () => true)).toEqual(['rail', 'bell'])
  expect(craftSteps(['rail', 'bell'], ['rail'], () => true)).toEqual(['bell'])
  // ドラゴンの たまご：たいまつは 1かいだけ つくる
  expect(craftSteps(['lava', 'torch', 'lava'], [], () => true)).toEqual(['torch'])
  // かみは サトウキビが いるので まとめては つくれない
  expect(craftSteps(['paper', 'plank', 'plank'], [], () => true)).toBeNull()
  expect(craftSteps(['paper', 'plank', 'plank'], ['paper'], () => true)).toEqual([])
  expect(craftSteps(['wood', 'lamp'], [], m => m !== 'lamp')).toBeNull()
})
