import { PALETTE, QUICK_PALETTE_SIZE, type Material } from './world'

export type QuickSet = { items: readonly Material[]; selected: Material }
const key = (slot: number) => `kids-playground:block-craft:quick-set:v1:${slot}`
const available = new Set<string>(PALETTE.map(item => item.id))

function readSet(slot: number): QuickSet | null {
  try {
    const data = JSON.parse(localStorage.getItem(key(slot)) ?? 'null')
    const items: unknown = data?.items
    if (!Array.isArray(items) || items.length !== QUICK_PALETTE_SIZE || items[0] !== 'workbench'
      || new Set(items).size !== items.length || !items.every(id => available.has(id))
      || !items.includes(data.selected)) return null
    return { items, selected: data.selected }
  } catch { return null }
}

export const readQuickSets = () => [readSet(1), readSet(2), readSet(3)]

export function writeQuickSet(slot: number, set: QuickSet) {
  try {
    localStorage.setItem(key(slot), JSON.stringify(set))
    return true
  } catch { return false }
}
