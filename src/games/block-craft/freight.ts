import { VEGETABLES } from './vegetables'

export const FREIGHT_GOODS = [{ id: 'wheat', label: 'こむぎ', color: '#dbb24e', emoji: '🌾' }, ...VEGETABLES] as const
export type Goods = typeof FREIGHT_GOODS[number]['id']
export type Stock = { carrier: 'crate' | 'cart'; crop?: Goods; count: number }
export const CRATE_CAPACITY = 8
export const crateId = (crop: Goods) => `crate_${crop}` as const
export function stockId({ carrier, crop, count }: Stock) {
  if (carrier === 'cart') return count ? `freight_${crop!}_${count}` as const : 'freight_cart'
  return count ? `bin_${crop!}_${count}` as const : crateId(crop!)
}
const freightCart = { width: 0.88, height: 0.67, passable: true, cart: true, emoji: '🛒' } as const
export const FREIGHT_BLOCKS = [
  { id: 'loading_rail', label: 'にもつえき', color: '#b57f49', emoji: '📦', rail: true, height: 0.92 },
  { id: 'freight_cart', label: 'にもつトロッコ', color: '#9c7757', ...freightCart, stock: { carrier: 'cart', count: 0 } },
  ...FREIGHT_GOODS.flatMap(({ id: crop, label, color, emoji }) => {
    const crate = crateId(crop)
    return [
      { id: crate, label: label + 'の きばこ', color, emoji, stock: { carrier: 'crate', count: 0, crop } as Stock },
      ...Array.from({ length: CRATE_CAPACITY }, (_, i) => {
        const count = i + 1
        return [
          { id: `bin_${crop}_${count}` as const, label: label + 'の きばこ', color, emoji, hidden: true, pickAs: crate, stock: { carrier: 'crate', count, crop } as Stock },
          { id: `freight_${crop}_${count}` as const, label: label + 'を つんだ トロッコ', color, ...freightCart, hidden: true, pickAs: 'freight_cart', stock: { carrier: 'cart', count, crop } as Stock },
        ]
      }).flat(),
    ]
  }),
] as const

export const STOCK_SENSORS = ['stock_sensor', 'stock_sensor_on', 'full_stock_sensor', 'full_stock_sensor_on'] as const
export const STOCK_SENSOR_BLOCKS = STOCK_SENSORS.map((id, i) => ({
  id, label: (i >= 2 ? 'まんぱい' : 'にもつ') + 'センサー', color: i % 2 ? '#e7b34e' : '#9b8362',
  height: 0.26, emoji: '📶', hidden: true, pickAs: 'quartz', glow: i % 2 === 1,
} as const))
export function stockSensorMode(id: string) {
  if (id === 'stock_sensor' || id === 'stock_sensor_on') return 'stock_sensor'
  if (id === 'full_stock_sensor' || id === 'full_stock_sensor_on') return 'full_stock_sensor'
}
export const stockSignal = (n: number) => n > 0 ? 1 + Math.floor(14 * n / CRATE_CAPACITY) : 0
