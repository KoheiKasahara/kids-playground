import { expect, it } from 'vitest'
import { touchHint } from './touchables'

it('names blocks that move when touched, whatever is held', () => {
  expect(touchHint('workbench', 'stone')).toBe('🛠️ クラフト')
  expect(touchHint('door', 'stone')).toBe('🚪 あける・しめる')
  expect(touchHint('cake', 'stone')).toBe('😋 たべる')
  for (const bed of ['bed', 'home_bed', 'gold_bed', 'home_gold_bed', 'emerald_bed', 'home_emerald_bed', 'diamond_bed', 'home_diamond_bed'] as const) {
    expect(touchHint(bed, 'stone')).toBe('🛏️ ねる')
  }
  expect(touchHint('stone', 'stone')).toBeUndefined()
  expect(touchHint(undefined, 'stone')).toBeUndefined()
})

it('lets the same block stack and tools wake up the blocks they work on', () => {
  // ひかりは たいまつで きりかわり、おなじ ひかりなら つめる
  expect(touchHint('lamp', 'stone')).toBe('💡 たいまつで つく・きえる')
  expect(touchHint('lamp', 'lamp')).toBeUndefined()
  expect(touchHint('bookshelf', 'stone')).toBe('📚 よむ')
  expect(touchHint('bookshelf', 'bookshelf')).toBeUndefined()
  // かまどの うえは ざいりょうを のせる ばしょ
  expect(touchHint('furnace', 'sand')).toBeUndefined()
  expect(touchHint('furnace', 'torch')).toBe('🔥 やく')
  expect(touchHint('scaffolding', 'stone')).toBeUndefined()
  expect(touchHint('scaffolding', 'bamboo')).toBe('🎋 あしばを のばす')
  // はしごは どこを タッチしても かべに つける
  expect(touchHint('workbench', 'ladder')).toBeUndefined()
})
