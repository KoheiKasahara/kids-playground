import type { TypeId } from './data'
import { TYPE_LABEL } from './data'

export type IconKind = TypeId | 'star' | 'evo' | 'blank' | 'miss'

const ICON: Record<TypeId | 'star' | 'evo', { color: string; path: string; label: string }> = {
  fire: { color: '#f0582a', label: TYPE_LABEL.fire, path: 'M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-5 3-6 0 2 1 3 2 3 0-4-1-6 1-9z' },
  water: { color: '#2f8fe8', label: TYPE_LABEL.water, path: 'M12 2C9 7 5 11 5 15a7 7 0 0 0 14 0c0-4-4-8-7-13z' },
  leaf: { color: '#2f9e3c', label: TYPE_LABEL.leaf, path: 'M4 20C4 9 11 4 20 4c0 9-5 16-16 16z' },
  bolt: { color: '#e8b000', label: TYPE_LABEL.bolt, path: 'M13 2 4 14h7l-1 8 9-12h-7z' },
  rock: { color: '#8a6a48', label: TYPE_LABEL.rock, path: 'M5 19 3 11l5-6h8l5 6-3 8z' },
  star: { color: '#8c88a8', label: 'ほし', path: 'M12 2l3 7 7 .6-5.3 4.7L18.4 21 12 17.3 5.6 21l1.7-6.7L2 9.6 9 9z' },
  evo: { color: '#ffb800', label: 'しんか', path: 'M12 1l2.6 7.4L22 11l-7.4 2.6L12 21l-2.6-7.4L2 11l7.4-2.6z' },
}

function iconLabel(kind: IconKind) {
  return kind === 'blank' ? 'からっぽ' : kind === 'miss' ? 'はずれ' : ICON[kind].label
}

/** タイプ・★・しんかの マーク。かたちが ちがうので、いろが 見わけにくくても わかる。 */
export function Icon({ kind, className, decorative = false }: { kind: IconKind; className?: string; decorative?: boolean }) {
  const a11y = decorative ? { 'aria-hidden': true as const } : { role: 'img' as const, 'aria-label': iconLabel(kind) }
  if (kind === 'blank') {
    return <svg viewBox="0 0 24 24" className={className} {...a11y}><circle cx="12" cy="12" r="7" fill="none" stroke="#b8b4cc" strokeWidth="2.5" strokeDasharray="3 3" /></svg>
  }
  if (kind === 'miss') {
    return <svg viewBox="0 0 24 24" className={className} {...a11y}><path d="M7 7l10 10M17 7 7 17" stroke="#b8b4cc" strokeWidth="2.6" strokeLinecap="round" /></svg>
  }
  const icon = ICON[kind]
  return <svg viewBox="0 0 24 24" className={className} {...a11y}><path d={icon.path} fill={icon.color} stroke="#2a2640" strokeWidth="1.4" strokeLinejoin="round" /></svg>
}
