export const VEGETABLES = [
  { id: 'carrot', label: 'にんじん', color: '#e58339', emoji: '🥕' },
  { id: 'potato', label: 'じゃがいも', color: '#bf965e', emoji: '🥔' },
  { id: 'beetroot', label: 'ビートルート', color: '#a83e53', emoji: '🫜' },
] as const

export type Vegetable = typeof VEGETABLES[number]['id']
export type Basket = Partial<Record<Vegetable, number>>
export const MAX_PRODUCE = 999
export const isVegetable = (id: string): id is Vegetable => VEGETABLES.some(v => v.id === id)
export const startCrop = (id: Vegetable) => `${id}_start` as const
export const cropStages = (id: Vegetable) => [startCrop(id), `${id}_leaf`, `${id}_ripe`] as const
export const VEGETABLE_BLOCKS = VEGETABLES.flatMap(({ id, label, color, emoji }) => {
  const [start, leaf, ripe] = cropStages(id)
  return [
    { id: start, label: label + 'の なえ', color: '#82aa4e', emoji, plant: true, cross: true, height: 0.25 },
    { id: leaf, label: label + 'の は', color: '#65a248', emoji, plant: true, cross: true, height: 0.47, hidden: true, pickAs: start },
    { id: ripe, label: 'そだった ' + label, color, emoji, plant: true, cross: true, height: 0.65, hidden: true, pickAs: start },
    { id, label, color, emoji, width: 0.68, height: 0.47, passable: true, cross: true },
  ] as const
})

export function readBasket(raw: unknown): Basket | undefined {
  if (!raw || typeof raw !== 'object') return
  const result: Basket = {}
  for (const { id } of VEGETABLES) {
    const n = (raw as Basket)[id]
    if (typeof n === 'number' && Number.isInteger(n) && n > 0) result[id] = Math.min(MAX_PRODUCE, n)
  }
  return Object.keys(result).length ? result : undefined
}

export function adjustBasket(basket: Basket | undefined, id: Vegetable, amount: number): Basket {
  return { ...basket, [id]: Math.max(0, Math.min(MAX_PRODUCE, (basket?.[id] ?? 0) + amount)) }
}
