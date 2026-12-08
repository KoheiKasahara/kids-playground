import { FLEECE, type WoolColor } from './textiles'

export const MOTIFS = [
  { id: 'plain', label: 'むじ', symbol: '▰' },
  { id: 'stripe', label: 'しま', symbol: '≡' },
  { id: 'cross', label: 'じゅうじ', symbol: '✚' },
  { id: 'diamond', label: 'ひしがた', symbol: '◆' },
  { id: 'flower', label: 'はなもよう', symbol: '✿' },
] as const
export type Motif = typeof MOTIFS[number]['id']
export type Banner = { color: WoolColor; motif: Motif; axis: 'x' | 'z' }
export const bannerBase = (motif: Motif) => `banner_${motif}` as const
export const bannerId = ({ color, motif, axis }: Banner) =>
  color === 'white' && axis === 'z' ? bannerBase(motif) : `flag_${color}_${motif}_${axis}` as const

export const BANNER_BLOCKS = FLEECE.flatMap(fleece => MOTIFS.flatMap(motif => (['z', 'x'] as const).map(axis => {
  const banner = { color: fleece.id, motif: motif.id, axis }
  const id = bannerId(banner), base = bannerBase(motif.id)
  return {
    id, banner, label: (id === base ? '' : fleece.label + 'の ') + motif.label + 'の はた',
    color: fleece.tint, emoji: '🚩', height: 0.98, passable: true, cutout: true,
    width: axis === 'z' ? 0.86 : 0.08, depth: axis === 'z' ? 0.08 : 0.86,
    ...(id === base ? {} : { hidden: true, pickAs: base }),
  }
})))

const FLOWER = [
  '...##...',
  '..####..',
  '...##...',
  '.##..##.',
  '###..###',
  '.##..##.',
  '...##...',
  '..####..',
  '...##...',
] as const

/** テクスチャの下を0とする。地色の上に模様を織り、下には木の柄がのぞく。 */
export function bannerThread(motif: Motif, x: number, y: number) {
  if (y === 15) return 'wood'
  if (x < 1 || x > 14 || y < 4 || (y === 4 && x % 4 === 1)) return x === 7 || x === 8 ? 'wood' : 'air'
  const dx = Math.abs(x - 7.5), dy = Math.abs(y - 9)
  const marked = motif === 'stripe' ? y === 7 || y === 8 || y === 11 || y === 12
    : motif === 'cross' ? dx < 1 || dy === 0 || y === 10
    : motif === 'diamond' ? dx + dy < 4
    : motif === 'flower' ? FLOWER[y - 5]?.[x - 4] === '#'
    : false
  return marked ? 'motif' : 'wool'
}
