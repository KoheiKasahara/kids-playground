// モンスターの ドット絵の もと（まるい パーツ・いろ・かおの ドット）。かきかたは pixel.ts。
import type { MonsterId } from './data'

/** 1いろに つき、こい→あかるい の 6だん。 */
export const RAMPS: Record<string, readonly string[]> = {
  orange: ['#5a1a12', '#a33a1c', '#d9582a', '#f5873a', '#ffb46a', '#ffe2b0'],
  orangeD: ['#4a0e0a', '#8a2414', '#c43a1c', '#e85a26', '#ff8a40', '#ffcc80'],
  cream: ['#7a4a2a', '#c9925e', '#e8bb84', '#f8dcae', '#fff0d4', '#ffffff'],
  cream2: ['#7a4a2a', '#c9925e', '#e8bb84', '#f8dcae', '#fff0d4', '#ffffff'],
  flame: ['#6a1010', '#b0231b', '#e5402a', '#ff6a3a', '#ff9a4a', '#ffd36a'],
  flameY: ['#8a4a10', '#e08a1a', '#ffbe2a', '#ffe05a', '#fff29a', '#ffffff'],
  flameB: ['#1a1060', '#3a2aa8', '#5a4ae0', '#7a7aff', '#a8b0ff', '#e8ecff'],
  flameW: ['#3a3a8a', '#8a9ae0', '#b8c8ff', '#dde6ff', '#f2f6ff', '#ffffff'],
  water: ['#122a5a', '#2557a8', '#3a82d8', '#5fb0f0', '#9ad6ff', '#e2f6ff'],
  waterD: ['#0a1e4a', '#163f8a', '#2462c0', '#3a8ae0', '#72bcf8', '#cdeeff'],
  white: ['#3a4a6a', '#9fb0c8', '#c8d6e6', '#e8f0f8', '#ffffff', '#ffffff'],
  bubble: ['#2a6a9a', '#6ab8e8', '#9ad8ff', '#c8ecff', '#eaf9ff', '#ffffff'],
  leaf: ['#123a1a', '#24702e', '#36a03c', '#5cc84e', '#9ae46a', '#d8ffb0'],
  leaf2: ['#123a1a', '#24702e', '#36a03c', '#5cc84e', '#9ae46a', '#d8ffb0'],
  leafD: ['#0e2a24', '#1e5a48', '#2e8a66', '#46b080', '#7ad4a0', '#c8f8dc'],
  tan: ['#5a3418', '#a8693a', '#d39a5a', '#ecc27e', '#f8dea6', '#fff6dc'],
  tanD: ['#4a2a10', '#8a5428', '#b87e44', '#d8a462', '#f0cc90', '#fff0d0'],
  pink: ['#6a2a3a', '#d0607a', '#f08aa0', '#ffb0c0', '#ffd0da', '#ffffff'],
  yel: ['#5a4208', '#b88a10', '#e6b81e', '#ffd83a', '#fff07a', '#ffffd0'],
  yelD: ['#4a3406', '#a07408', '#d4a010', '#f4c424', '#ffe060', '#fffcc0'],
  gold: ['#4a2e08', '#8a5a14', '#c08a22', '#e0aa3a', '#f4cc6a', '#fff0b0'],
  beak: ['#5a2a08', '#b85a14', '#e8862a', '#ffa84a', '#ffcc80', '#ffffff'],
  bulb: ['#6a5a10', '#e0c030', '#fff070', '#fffaa8', '#ffffe0', '#ffffff'],
  rock: ['#2a2430', '#5a5260', '#7c7486', '#a29aaa', '#c8c2ce', '#ecebf0'],
  rock2: ['#2a2430', '#5a5260', '#7c7486', '#a29aaa', '#c8c2ce', '#ecebf0'],
  rock3: ['#2a2430', '#5a5260', '#7c7486', '#a29aaa', '#c8c2ce', '#ecebf0'],
  rockD: ['#1e1a26', '#443e50', '#625a72', '#847c96', '#aaa2bc', '#dcd8e8'],
  rockD2: ['#1e1a26', '#443e50', '#625a72', '#847c96', '#aaa2bc', '#dcd8e8'],
  rockD3: ['#1e1a26', '#443e50', '#625a72', '#847c96', '#aaa2bc', '#dcd8e8'],
  crystal: ['#2a1a5a', '#5a3ab0', '#8a64e0', '#b494ff', '#d8c4ff', '#ffffff'],
  lav: ['#3a2a4a', '#6a5486', '#8e78ac', '#b4a0cc', '#d4c6e6', '#f4eeff'],
  navy: ['#0e1a3a', '#1d3466', '#2a4c8c', '#3a68b4', '#5a8ad6', '#a8c8f0'],
  navyD: ['#0a1230', '#16285a', '#203c80', '#2e56aa', '#4c7ccc', '#98bcec'],
  ice: ['#2a6a8a', '#6ac0e0', '#a0e0f4', '#d0f4ff', '#eefcff', '#ffffff'],
  scarf: ['#4a0a14', '#9a1a2a', '#cc2a3a', '#ee4a4a', '#ff8080', '#ffd0d0'],
  wax: ['#5a4a5a', '#b8a8b8', '#d8ccd8', '#f0eaf0', '#fcf8fc', '#ffffff'],
  wax2: ['#5a4a5a', '#b8a8b8', '#d8ccd8', '#f0eaf0', '#fcf8fc', '#ffffff'],
}

export type Pose = 'front' | 'back' | 'belly'

/** だえんの パーツ。z が 大きいほど まえ。only は その ポーズの ときだけ かく。 */
export type Part = { x: number; y: number; rx: number; ry: number; c: string; z: number; r: number; only?: 'front' | 'back' }
export type Dot = readonly [number, number, string]
export type Transform = (x: number, y: number) => readonly [number, number]
export type SpriteDef = {
  parts: readonly Part[]
  face: (pose: Pose, T: Transform) => Dot[]
  evolution: { recolor: Record<string, string>; add: readonly Part[] }
}

const E = (x: number, y: number, rx: number, ry: number, c: string, z: number, o: { r?: number; only?: 'front' | 'back' } = {}): Part =>
  ({ x, y, rx, ry, c, z, r: o.r ?? 0, ...(o.only ? { only: o.only } : {}) })
const F = { only: 'front' as const }
const B = { only: 'back' as const }

const DK = '#1a1426'
const eye = (T: Transform, x: number, y: number): Dot[] => {
  const [a, b] = T(x, y)
  return [[a, b, '#ffffff'], [a + 1, b, DK], [a, b + 1, DK], [a + 1, b + 1, DK], [a, b + 2, DK], [a + 1, b + 2, '#3a3466']]
}
const shut = (T: Transform, x: number, y: number): Dot[] => {
  const [a, b] = T(x, y)
  return [[a - 1, b + 1, DK], [a, b, DK], [a + 1, b, DK], [a + 2, b + 1, DK]]
}
const px = (T: Transform, list: readonly Dot[]): Dot[] => list.map(([x, y, c]) => [...T(x, y), c] as Dot)
/** まえ＝目、おなか＝とじた目、うしろ＝なし。 */
const face = (pose: Pose, T: Transform, a: number, b: number, y: number, extra: readonly Dot[] = []): Dot[] =>
  pose === 'back' ? [] : pose === 'belly' ? [...shut(T, a, y + 1), ...shut(T, b, y + 1), ...px(T, extra)] : [...eye(T, a, y), ...eye(T, b, y), ...px(T, extra)]

export const SPRITES: Record<MonsterId, SpriteDef> = {
  hinokoro: {
    parts: [
      E(34, 37, 7, 3.2, 'orange', 0, { r: -.55 }), E(40, 28, 4.5, 6.5, 'flame', 1, { r: .2 }), E(40, 29.5, 2.3, 3.8, 'flameY', 2, { r: .2 }),
      E(18, 42.5, 4.5, 2.6, 'orange', 3), E(30, 42.5, 4.5, 2.6, 'orange', 3), E(24, 34, 10, 9, 'orange', 4), E(24, 36, 6, 6, 'cream', 5, F),
      E(15, 33, 2.6, 3.6, 'orange', 6, { r: .5 }), E(33, 33, 2.6, 3.6, 'orange', 6, { r: -.5 }), E(24, 9.5, 2.8, 4.2, 'flameY', 6), E(24, 20, 12, 10.5, 'orange', 7),
      E(24, 24.5, 5, 3, 'cream', 8, F), E(24, 16, 3, 2.2, 'flame', 8, B), E(24, 30, 2.4, 1.8, 'flame', 8, B),
    ],
    face: (p, T) => face(p, T, 18, 29, 17, [[23, 25, '#5a1a12'], [24, 26, '#5a1a12'], [25, 25, '#5a1a12']]),
    evolution: {
      recolor: { orange: 'orangeD' },
      add: [E(9, 22, 5.5, 8.5, 'flame', 0, { r: -.55 }), E(39, 19, 5.5, 8.5, 'flame', 0, { r: .55 }), E(16.5, 10, 1.5, 4, 'cream', 8, { r: -.5 }), E(31.5, 10, 1.5, 4, 'cream', 8, { r: .5 }), E(24, 6, 3.5, 5.5, 'flame', 5)],
    },
  },
  rouson: {
    parts: [
      E(24, 43.5, 12, 2.6, 'gold', 0), E(14, 33, 2, 3, 'wax', 1, { r: .6 }), E(34, 33, 2, 3, 'wax', 1, { r: -.6 }), E(24, 31, 9, 12, 'wax', 2),
      E(17.5, 27, 1.8, 4, 'wax2', 3), E(30.5, 30, 1.8, 3.2, 'wax2', 3), E(24, 12, 6, 9, 'flame', 3), E(24, 14.5, 3.5, 5.5, 'flameY', 4),
    ],
    face: (p, T) => face(p, T, 20, 27, 27, [[23, 32, '#5a4a5a'], [24, 33, '#5a4a5a'], [25, 32, '#5a4a5a']]),
    evolution: {
      recolor: { flame: 'flameB', flameY: 'flameW' },
      add: [
        E(10, 34, 3.5, 7, 'wax2', 0), E(38, 34, 3.5, 7, 'wax2', 0), E(10, 24, 2.8, 4.5, 'flame', 1), E(38, 24, 2.8, 4.5, 'flame', 1),
        E(10, 25.5, 1.4, 2.4, 'flameY', 2), E(38, 25.5, 1.4, 2.4, 'flameY', 2), E(17, 40, 7, 1.5, 'gold', 1, { r: -.3 }), E(31, 40, 7, 1.5, 'gold', 1, { r: .3 }),
      ],
    },
  },
  mizupon: {
    parts: [
      E(24, 44, 7, 2.2, 'water', 0), E(10, 35, 6, 3, 'water', 1, { r: .6 }), E(38, 35, 6, 3, 'water', 1, { r: -.6 }), E(24, 32, 15, 11.5, 'water', 2),
      E(24, 35, 10, 8, 'white', 3, F), E(24, 21, 12, 10, 'water', 4), E(24, 25, 5, 3.2, 'white', 5, F), E(33, 9, 4, 4, 'bubble', 6), E(38.5, 3.5, 1.8, 1.8, 'bubble', 6),
      E(18, 26, 2, 1.5, 'white', 5, B), E(30, 26, 2, 1.5, 'white', 5, B),
    ],
    face: (p, T) => face(p, T, 18, 29, 19, [[23, 23, '#122a5a'], [24, 23, '#122a5a'], [16, 25, '#2557a8'], [32, 25, '#2557a8']]),
    evolution: {
      recolor: { water: 'waterD' },
      add: [E(16, 8, 2.6, 2.6, 'bubble', 6), E(24, 5, 3, 3, 'bubble', 6), E(31, 8, 2.6, 2.6, 'bubble', 6)],
    },
  },
  tsurappe: {
    parts: [
      E(19, 44.5, 3.5, 1.8, 'beak', 0), E(29, 44.5, 3.5, 1.8, 'beak', 0), E(20.5, 8, 1.4, 3.5, 'ice', 1, { r: -.45 }), E(27.5, 8, 1.4, 3.5, 'ice', 1, { r: .45 }), E(24, 6.5, 2, 5, 'ice', 2),
      E(12.5, 31, 3, 8, 'navy', 2, { r: .35 }), E(35.5, 31, 3, 8, 'navy', 2, { r: -.35 }), E(24, 31, 11, 13, 'navy', 3), E(24, 34, 7.5, 9.5, 'white', 4, F), E(24, 17, 10, 9, 'navy', 5),
      E(24, 19.5, 7, 5.5, 'white', 6, F), E(24, 22, 2.6, 1.6, 'beak', 7, F), E(24, 26, 8.5, 2, 'scarf', 8),
    ],
    face: (p, T) => face(p, T, 20, 27, 17),
    evolution: {
      recolor: { navy: 'navyD' },
      add: [E(24, 33, 15, 12.5, 'scarf', 0), E(18, 6.5, 1.6, 4.5, 'ice', 2, { r: -.5 }), E(30, 6.5, 1.6, 4.5, 'ice', 2, { r: .5 })],
    },
  },
  happamu: {
    parts: [
      E(13, 11, 4, 8, 'leaf', 0, { r: -.55 }), E(35, 11, 4, 8, 'leaf', 0, { r: .55 }), E(37, 39, 4, 2.5, 'leaf', 0, { r: -.4 }),
      E(18, 43, 4, 2.2, 'pink', 1), E(30, 43, 4, 2.2, 'pink', 1), E(24, 33, 12, 10, 'tan', 2), E(24, 35, 7.5, 7, 'cream', 3, F), E(24, 10.5, 2, 3.5, 'leaf', 3), E(27.5, 8.5, 3, 1.6, 'leaf', 3, { r: -.5 }),
      E(24, 22, 13, 10, 'tan', 4), E(20, 33, 2.2, 2, 'pink', 5, F), E(28, 33, 2.2, 2, 'pink', 5, F), E(14, 25, 3, 2, 'pink', 6, F), E(34, 25, 3, 2, 'pink', 6, F),
      E(24, 27, 3.5, 2.2, 'cream', 7, F), E(24, 20, 3, 4, 'leaf', 6, B),
    ],
    face: (p, T) => face(p, T, 18, 29, 20, [[24, 26, '#6a2a3a'], [23, 28, '#5a3418'], [25, 28, '#5a3418']]),
    evolution: {
      recolor: { tan: 'tanD' },
      add: [E(8, 17, 4, 7, 'leaf2', 0, { r: -1 }), E(40, 17, 4, 7, 'leaf2', 0, { r: 1 }), E(24, 6.5, 3.2, 2.6, 'pink', 7), E(24, 6.5, 1.2, 1.2, 'flameY', 8)],
    },
  },
  pokotake: {
    parts: [
      E(19, 43.5, 3.5, 2, 'tan', 0), E(29, 43.5, 3.5, 2, 'tan', 0), E(14.5, 35, 2, 3, 'cream', 1, { r: .5 }), E(33.5, 35, 2, 3, 'cream', 1, { r: -.5 }), E(24, 34, 9, 9, 'cream', 2),
      E(24, 18, 17, 11, 'leaf', 3), E(16, 13, 2.6, 2, 'cream2', 4), E(28, 10, 3, 2.2, 'cream2', 4), E(34, 17, 2.2, 1.8, 'cream2', 4), E(21, 20, 2, 1.6, 'cream2', 4),
    ],
    face: (p, T) => face(p, T, 20, 27, 31, [[23, 35, '#7a4a2a'], [24, 35, '#7a4a2a'], [18, 34, '#f08aa0'], [30, 34, '#f08aa0']]),
    evolution: {
      recolor: { leaf: 'leafD' },
      add: [E(9, 36, 1.6, 3, 'cream2', 4), E(9, 32, 5, 3.5, 'leaf2', 5), E(39, 38, 1.4, 3, 'cream2', 4), E(39, 35, 4.5, 3, 'leaf2', 5)],
    },
  },
  pikafuku: {
    parts: [
      E(19, 44, 3, 1.8, 'beak', 0), E(29, 44, 3, 1.8, 'beak', 0), E(15, 9, 2.6, 5, 'gold', 0, { r: -.45 }), E(33, 9, 2.6, 5, 'gold', 0, { r: .45 }), E(24, 7.5, 3, 3.4, 'bulb', 0),
      E(24, 31, 12, 13, 'yel', 1), E(12.5, 32, 4.5, 9, 'gold', 2, { r: .25 }), E(35.5, 32, 4.5, 9, 'gold', 2, { r: -.25 }), E(24, 35, 7, 7.5, 'cream', 2, F),
      E(24, 18, 12, 9.5, 'yel', 3), E(19, 19, 5, 5, 'cream', 4, F), E(29, 19, 5, 5, 'cream', 4, F), E(24, 23, 1.8, 2.2, 'beak', 5, F), E(24, 30, 6, 8, 'gold', 3, B),
    ],
    face: (p, T) => face(p, T, 18, 28, 18, [[22, 33, '#c08a22'], [23, 34, '#c08a22'], [24, 35, '#c08a22'], [25, 34, '#c08a22'], [26, 35, '#c08a22'], [27, 36, '#c08a22']]),
    evolution: {
      recolor: { yel: 'yelD' },
      add: [E(9, 30, 4.5, 9, 'gold', 0, { r: .8 }), E(39, 30, 4.5, 9, 'gold', 0, { r: -.8 }), E(24, 6, 4, 4.2, 'bulb', 1)],
    },
  },
  goromochi: {
    parts: [
      E(14, 44, 2.6, 1.8, 'lav', 0), E(20, 44.5, 2.6, 1.8, 'lav', 0), E(28, 44.5, 2.6, 1.8, 'lav', 0), E(34, 44, 2.6, 1.8, 'lav', 0),
      E(17, 34, 1, 5, 'lav', 0, { r: .7 }), E(31, 34, 1, 5, 'lav', 0, { r: -.7 }), E(24, 39, 9, 5.5, 'lav', 1, F),
      E(24, 17, 10, 6, 'rock3', 2), E(24, 23, 14, 9, 'rock2', 3), E(24, 29, 16, 10, 'rock', 4), E(30, 15, 4, 2, 'leaf', 5), E(17, 25, 2, 1.2, 'rock2', 5, B),
    ],
    face: (p, T) => p === 'back' ? [] : p === 'belly' ? [...shut(T, 20, 40), ...shut(T, 27, 40)] : [...eye(T, 20, 39), ...eye(T, 27, 39)],
    evolution: {
      recolor: { rock: 'rockD', rock2: 'rockD2', rock3: 'rockD3' },
      add: [E(17, 9, 2, 5, 'crystal', 1, { r: -.35 }), E(24.5, 6.5, 2.3, 6, 'crystal', 1), E(32, 10, 2, 4.5, 'crystal', 1, { r: .4 })],
    },
  },
}

/** もとの すがたは 48 ドット、しんかごは 56 ドット。 */
export const BASE_SIZE = 48
export const EVOLVED_SIZE = 56
export const EVOLVED_SCALE = 1.15
