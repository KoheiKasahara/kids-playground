export type FlavorId =
  | 'vanilla'
  | 'strawberry'
  | 'chocolate'
  | 'matcha'
  | 'soda'
  | 'mix-strawberry'
  | 'mix-chocolate'
  | 'mix-matcha'

export type FlavorDef = {
  readonly id: FlavorId
  readonly name: string
  readonly emoji: string
  readonly colorA: string
  readonly colorB: string
  readonly shadeA: string
  readonly shadeB: string
  readonly mix: boolean
}

export const FLAVORS: readonly FlavorDef[] = [
  {
    id: 'vanilla',
    name: 'バニラ',
    emoji: '🍦',
    colorA: '#fff9ed',
    colorB: '#fff9ed',
    shadeA: '#efe2c6',
    shadeB: '#efe2c6',
    mix: false,
  },
  {
    id: 'strawberry',
    name: 'いちご',
    emoji: '🍓',
    colorA: '#ffafc4',
    colorB: '#ffafc4',
    shadeA: '#ec7fa0',
    shadeB: '#ec7fa0',
    mix: false,
  },
  {
    id: 'chocolate',
    name: 'チョコ',
    emoji: '🍫',
    colorA: '#7c4c32',
    colorB: '#7c4c32',
    shadeA: '#58321e',
    shadeB: '#58321e',
    mix: false,
  },
  {
    id: 'matcha',
    name: 'まっちゃ',
    emoji: '🍵',
    colorA: '#92c56b',
    colorB: '#92c56b',
    shadeA: '#6c9d48',
    shadeB: '#6c9d48',
    mix: false,
  },
  {
    id: 'soda',
    name: 'ソーダ',
    emoji: '🫧',
    colorA: '#8ce0ff',
    colorB: '#8ce0ff',
    shadeA: '#57bde8',
    shadeB: '#57bde8',
    mix: false,
  },
  {
    id: 'mix-strawberry',
    name: 'いちごミックス',
    emoji: '🍓',
    colorA: '#fff9ed',
    colorB: '#ff9cb7',
    shadeA: '#efe2c6',
    shadeB: '#e87395',
    mix: true,
  },
  {
    id: 'mix-chocolate',
    name: 'チョコミックス',
    emoji: '🍫',
    colorA: '#fff9ed',
    colorB: '#7c4c32',
    shadeA: '#efe2c6',
    shadeB: '#58321e',
    mix: true,
  },
  {
    id: 'mix-matcha',
    name: 'まっちゃミックス',
    emoji: '🍵',
    colorA: '#fff9ed',
    colorB: '#88bf60',
    shadeA: '#efe2c6',
    shadeB: '#639740',
    mix: true,
  },
] as const

export function findFlavor(id: FlavorId): FlavorDef {
  return FLAVORS.find((f) => f.id === id) ?? FLAVORS[0]
}

export type ConeId = 'waffle' | 'crispy' | 'cup'

export type ConeDef = {
  readonly id: ConeId
  readonly name: string
  readonly emoji: string
  readonly baseColor: string
  readonly accentColor: string
}

export const CONES: readonly ConeDef[] = [
  { id: 'waffle', name: 'ワッフル', emoji: '🧇', baseColor: '#d99a52', accentColor: '#b57432' },
  { id: 'crispy', name: 'おはなコーン', emoji: '🍦', baseColor: '#f3cf93', accentColor: '#d8ab66' },
  { id: 'cup', name: 'カップ', emoji: '🥣', baseColor: '#77c7f2', accentColor: '#ffffff' },
] as const

export function findCone(id: ConeId): ConeDef {
  return CONES.find((c) => c.id === id) ?? CONES[0]
}

export type ToppingId = 'sprinkles' | 'choco-sauce' | 'berry-sauce' | 'cherry' | 'wafer'

export type ToppingDef = {
  readonly id: ToppingId
  readonly name: string
  readonly emoji: string
}

export const TOPPINGS: readonly ToppingDef[] = [
  { id: 'sprinkles', name: 'スプレー', emoji: '🌈' },
  { id: 'choco-sauce', name: 'チョコソース', emoji: '🍫' },
  { id: 'berry-sauce', name: 'いちごソース', emoji: '🍓' },
  { id: 'cherry', name: 'さくらんぼ', emoji: '🍒' },
  { id: 'wafer', name: 'ウエハース', emoji: '🍪' },
] as const

export type AwardId = 'master' | 'tower' | 'fluffy' | 'art' | 'cute'

export type AwardDef = {
  readonly id: AwardId
  readonly title: string
  readonly emoji: string
  readonly comment: string
}

export const AWARDS: Readonly<Record<AwardId, AwardDef>> = {
  master: {
    id: 'master',
    title: 'ソフトクリーム めいじん！',
    emoji: '👑',
    comment: 'くるくる きれいに まけたね！おいしそう！',
  },
  tower: {
    id: 'tower',
    title: 'のっぽ タワーソフト！',
    emoji: '🗼',
    comment: 'とっても たかく まけたね！すごい はくりょく！',
  },
  fluffy: {
    id: 'fluffy',
    title: 'ふわふわ まんまるソフト！',
    emoji: '☁️',
    comment: 'もこもこ たっぷり！つぎは くるくる まわしてみよう！',
  },
  art: {
    id: 'art',
    title: 'アートな ソフトクリーム！',
    emoji: '🎨',
    comment: 'ユニークな かたち！せかいに ひとつだけの ソフトだね！',
  },
  cute: {
    id: 'cute',
    title: 'ちょこんと ミニソフト！',
    emoji: '🐣',
    comment: 'かわいく できたね！もっと ながく だしても たのしいよ！',
  },
}
