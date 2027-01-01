/** ふつうの ベッドと、きん・エメラルド・ダイヤの ベッド。home は さいごに ねた ベッド（せかいに 1つ）。 */
export const BEDS = [
  { id: 'bed', home: 'home_bed' },
  { id: 'gold_bed', home: 'home_gold_bed' },
  { id: 'emerald_bed', home: 'home_emerald_bed' },
  { id: 'diamond_bed', home: 'home_diamond_bed' },
] as const

// ほぞんデータは なまえで よむので、せかいの ざいりょうの いちばん うしろに たす。
export const JEWEL_BED_BLOCKS = [
  { id: 'gold_bed', label: 'きんの ベッド', color: '#f4c430', emoji: '🛏️', height: 0.56 },
  { id: 'home_gold_bed', label: 'わがやの きんの ベッド', color: '#f4c430', emoji: '🛏️', height: 0.56, hidden: true, pickAs: 'gold_bed' },
  { id: 'emerald_bed', label: 'エメラルドの ベッド', color: '#38c172', emoji: '🛏️', height: 0.56 },
  { id: 'home_emerald_bed', label: 'わがやの エメラルドの ベッド', color: '#38c172', emoji: '🛏️', height: 0.56, hidden: true, pickAs: 'emerald_bed' },
  { id: 'diamond_bed', label: 'ダイヤの ベッド', color: '#5ee3e0', emoji: '🛏️', height: 0.56 },
  { id: 'home_diamond_bed', label: 'わがやの ダイヤの ベッド', color: '#5ee3e0', emoji: '🛏️', height: 0.56, hidden: true, pickAs: 'diamond_bed' },
] as const

export const isBed = (material: string | undefined) => BEDS.some(b => b.id === material || b.home === material)

/** かけぶとんの まんなかの かざり（y は したから うえ）。きんは かんむり、エメラルドは しかく、ダイヤは ひしがた。 */
const MOTIFS: Record<string, readonly string[]> = {
  gold_bed: ['#..##..#', '##.##.##', '########', '########', '.######.'],
  emerald_bed: ['.######.', '##....##', '#.####.#', '#.####.#', '##....##', '.######.'],
  diamond_bed: ['.######.', '##.##.##', '########', '.##..##.', '..####..', '...##...'],
}
export function bedMotif(material: string, x: number, y: number) {
  return MOTIFS[material]?.[8 - y]?.[x - 4] === '#'
}
