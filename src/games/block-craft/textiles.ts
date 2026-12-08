/** 既存の「blue」は水色。保存してある羊と毛糸の色名を保つ。 */
export const CLASSIC_FLEECE = [
  { id: 'white', label: 'しろ', tint: '#f4f1ea', dye: 'oxeye_daisy' },
  { id: 'pink', label: 'ピンク', tint: '#f5a8c8', dye: 'flower' },
  { id: 'yellow', label: 'きいろ', tint: '#f3d75e', dye: 'sunflower' },
  { id: 'blue', label: 'みずいろ', tint: '#8fcdf2', dye: 'ice' },
] as const
export const MORE_FLEECE = [
  { id: 'red', label: 'あか', tint: '#b93d39', dye: 'poppy' },
  { id: 'orange', label: 'だいだい', tint: '#df8638', dye: 'pumpkin' },
  { id: 'magenta', label: 'あかむらさき', tint: '#bb5ca5', dye: 'coral' },
  { id: 'purple', label: 'むらさき', tint: '#8754aa', dye: 'crystal' },
  { id: 'navy', label: 'あお', tint: '#4163ad', dye: 'lapis' },
  { id: 'cyan', label: 'あおみどり', tint: '#348e98', dye: 'prismarine' },
  { id: 'green', label: 'みどり', tint: '#517d45', dye: 'kelp' },
  { id: 'lime', label: 'きみどり', tint: '#93bc4c', dye: 'cactus' },
  { id: 'brown', label: 'ちゃいろ', tint: '#865b42', dye: 'dirt' },
  { id: 'black', label: 'くろ', tint: '#39383d', dye: 'ink_sac' },
  { id: 'gray', label: 'はいいろ', tint: '#6c7076', dye: 'stone' },
  { id: 'light_gray', label: 'うすはいいろ', tint: '#b1b2ac', dye: 'clay' },
] as const
export const FLEECE = [...CLASSIC_FLEECE, ...MORE_FLEECE] as const
export type WoolColor = typeof FLEECE[number]['id']
export const WOOL_COLORS = FLEECE.map(({ id }) => id)
export const woolMaterial = (color: WoolColor) => `wool_${color}` as const
export const carpetMaterial = (color: WoolColor) => `carpet_${color}` as const

const dyes = new Map<string, WoolColor>(FLEECE.map(fleece => [fleece.dye, fleece.id]))
dyes.set('cornflower', 'navy')
dyes.set('charcoal', 'black')
export const dyeColor = (material: string) => dyes.get(material)

const mixes: readonly (readonly [WoolColor, WoolColor, WoolColor])[] = [
  ['white', 'black', 'gray'], ['white', 'gray', 'light_gray'], ['white', 'navy', 'blue'],
  ['white', 'green', 'lime'], ['white', 'red', 'pink'], ['red', 'yellow', 'orange'],
  ['red', 'navy', 'purple'], ['green', 'navy', 'cyan'], ['pink', 'purple', 'magenta'],
]

/** 混ぜられる色の親からは中間色、それ以外は小麦をあげた親と同じ色の子が生まれる。 */
export function lambColor(first: WoolColor, second?: WoolColor): WoolColor {
  return mixes.find(([a, b]) => (first === a && second === b) || (first === b && second === a))?.[2] ?? first
}
