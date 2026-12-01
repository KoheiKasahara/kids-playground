export const scale = [
  { id: 'meadow', note: 'ド', pitch: 261.63 },
  { id: 'reed', note: 'レ', pitch: 293.66 },
  { id: 'sunny', note: 'ミ', pitch: 329.63 },
  { id: 'lily', note: 'ファ', pitch: 349.23 },
  { id: 'sky', note: 'ソ', pitch: 392 },
  { id: 'dusk', note: 'ラ', pitch: 440 },
  { id: 'peach', note: 'シ', pitch: 493.88 },
  { id: 'dawn', note: '高いド', pitch: 523.25 },
] as const

export type FrogVoice = typeof scale[number]['id']
type Degree = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8

function phrase(degrees: Degree[], beats = 1) {
  return degrees.map(degree => ({ voice: scale[degree - 1].id, beats }))
}

const twinkleA = [...phrase([1, 1, 5, 5, 6, 6]), ...phrase([5], 2)]
const twinkleB = [...phrase([4, 4, 3, 3, 2, 2]), ...phrase([1], 2)]
const twinkleC = [...phrase([5, 5, 4, 4, 3, 3]), ...phrase([2], 2)]

export const songs = [
  { title: 'かえるの がっしょう', notes: [
    ...phrase([1, 2, 3, 4, 3, 2]), ...phrase([1], 2),
    ...phrase([3, 4, 5, 6, 5, 4]), ...phrase([3], 2),
    ...phrase([1, 1, 1, 1], 2), ...phrase([1, 1, 2, 2, 3, 3, 4, 4], 0.5),
    ...phrase([3, 2]), ...phrase([1], 2),
  ] },
  { title: 'きらきらぼし', notes: [
    ...twinkleA, ...twinkleB, ...twinkleC, ...twinkleC, ...twinkleA, ...twinkleB,
  ] },
]
