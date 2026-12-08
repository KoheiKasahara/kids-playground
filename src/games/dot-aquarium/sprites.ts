// いきものの ドット絵の もけい（みぎむき）。model.ts で やきつけて つかう。
// 1しゅるい 4コマ（しっぽ・ひれ・かさ の うごき）を つくる。

import type { SpeciesId } from './data'
import { hash2 } from './pixel'
import type { Prim, Ramp, Sample } from './model'

// ---------------- いろ（こい → あかるい） ----------------

export const R = {
  orange: ['#5a1804', '#b23e08', '#ec6c14', '#ff9a3a', '#ffd08a'],
  white: ['#3c4260', '#8a92b0', '#cad2e4', '#eef2fa', '#ffffff'],
  black: ['#08060e', '#16121e', '#262030', '#3a3246', '#56506a'],
  neon: ['#06204e', '#0a5cb8', '#18a8f4', '#62e4ff', '#d0ffff'],
  red: ['#3a0610', '#8a1426', '#d42a36', '#f45a52', '#ffa08c'],
  silver: ['#2a3246', '#667490', '#a6b6cc', '#d8e4f0', '#ffffff'],
  olive: ['#1a2210', '#3a4a22', '#6a7a3a', '#a0ac60', '#d6dca0'],
  fin: ['#4a6078', '#8aa4c0', '#c0d8ec', '#e4f2ff', '#ffffff'],
  gold: ['#4a2806', '#9a5a0a', '#e0a018', '#ffd040', '#fff6b0'],
  royal: ['#0a1450', '#1434a0', '#2462dc', '#4c9cff', '#a8dcff'],
  navy: ['#04061c', '#0a1038', '#161e5a', '#26307a', '#3c4a9a'],
  tan: ['#3a2c10', '#7a6230', '#bea060', '#e6d090', '#fff4cc'],
  brown: ['#1e1206', '#3e2810', '#664420', '#8a6434', '#b08a58'],
  cream: ['#4a4030', '#8a7c60', '#cabca0', '#eee4cc', '#fffcf0'],
  jelly: ['#5a2270', '#a04ab4', '#e08ee0', '#ffc6f2', '#ffffff'],
  jellyIn: ['#7a2a60', '#c04a90', '#f07ab8', '#ffb0d8', '#ffe8f4'],
  crab: ['#3a0806', '#7e1a0c', '#cc3818', '#f26a34', '#ffb07a'],
  eel: ['#4a4a44', '#8e8c80', '#cfcbb8', '#f0ecdc', '#ffffff'],
  shell: ['#141e0a', '#32461a', '#5a7428', '#8ca040', '#c8d470'],
  shellRim: ['#2a200a', '#5a4418', '#94742c', '#c8a44c', '#f0d890'],
  skin: ['#1c2c28', '#3a5a4c', '#62866e', '#90b490', '#cce4c0'],
  shark: ['#141c2c', '#2e3e58', '#566c88', '#8aa0b8', '#c2d4e4'],
  seahorse: ['#4a1a04', '#9a4a0a', '#e08a18', '#ffbe3a', '#fff0a0'],
  octo: ['#2e0a0a', '#6c1e18', '#a8432c', '#d0704c', '#f2a880'],
  octoLip: ['#8a3a44', '#d07a84', '#f6bcba', '#ffdad6', '#fff2f0'],
  squid: ['#5a3a4a', '#a07888', '#e0c2cc', '#f8e6ec', '#ffffff'],
  squidDot: ['#4a1a10', '#8a3420', '#c85a34', '#e88a58', '#ffc49a'],
  moray: ['#1a1e06', '#3e4610', '#72801c', '#a8b432', '#dce274'],
  morayDark: ['#0c0e04', '#1e2408', '#34400e', '#4e5c1a', '#6e7c2c'],
  ray: ['#16181e', '#343c4c', '#5e6a82', '#909eb4', '#cad6e4'],
  sunfish: ['#1e2634', '#45566e', '#7a8ca6', '#b0c0d4', '#e2ecf6'],
  lemon: ['#4a3a04', '#9a7a08', '#e6c218', '#fff060', '#ffffc0'],
  lion: ['#3a0a06', '#7a1e10', '#c04424', '#e8784a', '#ffb890'],
} satisfies Record<string, Ramp>

export type Model = { w: number; h: number; prims: Prim[] }

const TAU = Math.PI * 2

/** しましま（たての おび）: px が band の なかなら 色を かえる。 */
function stripe(px: number, center: number, half: number, edge: number, fill: Ramp, rim: Ramp) {
  const d = Math.abs(px - center)
  if (d < half) return fill
  if (d < half + edge) return rim
  return null
}

// ---------------- さかな ----------------

function clown(f: number): Model {
  const w = 25, h = 16, cy = 8
  const wag = Math.sin(f / 4 * TAU)
  const bandPat = (s: Sample) => {
    const v = s.v
    const a = stripe(s.px, 16.2 - v * v * 1.4, 1.05, .7, R.white, R.black)
    if (a) return { ramp: a }
    const b = stripe(s.px, 10.8 + v * v * .6, 1.15, .7, R.white, R.black)
    if (b) return { ramp: b }
    return undefined
  }
  const finRim = (limit: (s: Sample) => boolean) => (s: Sample) => (limit(s) ? { ramp: R.black, flat: .45 } : undefined)
  return {
    w, h, prims: [
      { t: 'ell', x: 3.8, y: cy + wag * .9, rx: 3.1, ry: 4.6, ramp: R.orange, flat: .62, pat: s => (s.u < -.62 ? { ramp: R.black, flat: .5 } : { shift: s.v * -.1 }) },
      { t: 'poly', pts: [[7.5, cy - 3], [9.5, cy - 6.6], [12, cy - 7.2], [14, cy - 5.6], [15.5, cy - 7], [18, cy - 6], [19, cy - 3]], ramp: R.orange, flat: .6, pat: finRim(s => s.py < cy - 5.7) },
      { t: 'poly', pts: [[9.5, cy + 3], [11, cy + 6.8], [13.8, cy + 6.4], [15, cy + 3]], ramp: R.orange, flat: .6, pat: finRim(s => s.py > cy + 5.6) },
      {
        t: 'ell', x: 7.2, y: cy + wag * .25, rx: 2.8, ry: 2.8, ramp: R.orange,
        pat: s => { const r = stripe(s.px, 6.3, .8, .7, R.white, R.black); return r ? { ramp: r } : undefined },
      },
      { t: 'ell', x: 14, y: cy, rx: 9, ry: 5.1, ramp: R.orange, gloss: .35, pat: bandPat },
      { t: 'ell', x: 13.4, y: cy + 2.4, rx: 1.8, ry: 1.1, rot: .45 + wag * .25, ramp: R.orange, flat: .9, alpha: .85, pat: s => (s.u > .55 ? { ramp: R.black, flat: .5 } : undefined) },
      { t: 'eye', x: 20, y: cy - 1.3, r: 1.2, iris: '#f0a040' },
      { t: 'px', x: 22.6, y: cy + 1.2, color: '#7a2a08' },
    ],
  }
}

function neon(f: number): Model {
  const w = 16, h = 9, cy = 4.5
  const wag = Math.sin(f / 4 * TAU)
  return {
    w, h, prims: [
      { t: 'poly', pts: [[4.5, cy - .7], [1, cy - 3 + wag], [2.6, cy + wag * .4], [1, cy + 3 + wag], [4.5, cy + .7]], ramp: R.fin, flat: .7, alpha: .6 },
      { t: 'poly', pts: [[6.5, cy - 1.6], [8, cy - 4], [9.4, cy - 1.8]], ramp: R.fin, flat: .7, alpha: .55 },
      {
        t: 'ell', x: 8.8, y: cy, rx: 6.2, ry: 2.5, ramp: R.silver, gloss: .5,
        pat: s => {
          if (s.v < -.62) return { ramp: R.olive }
          if (s.v < .04 && s.u > -.85) return { ramp: R.neon, shift: .22 }
          if (s.v >= .04 && s.u < .42) return { ramp: R.red, shift: .08 }
          return undefined
        },
      },
      { t: 'eye', x: 13, y: cy - .6, r: .9, iris: '#bfe6ff' },
    ],
  }
}

function angel(f: number): Model {
  const w = 22, h = 29, cy = 14.5
  const wag = Math.sin(f / 4 * TAU)
  const bands = (px: number) => stripe(px, 8.6, .9, 0, R.black, R.black) ?? stripe(px, 13.3, .8, 0, R.black, R.black) ?? stripe(px, 17, .5, 0, R.black, R.black)
  const finPat = (s: Sample) => { const b = bands(s.px); return b ? { ramp: b, flat: .45, alpha: .85 } : undefined }
  return {
    w, h, prims: [
      { t: 'poly', pts: [[7, cy - 1.8], [2.2, cy - 5.5 + wag], [.8, cy - 5 + wag], [2.8, cy + wag * .3], [.8, cy + 5 + wag], [2.2, cy + 5.5 + wag], [7, cy + 1.8]], ramp: R.silver, flat: .7, alpha: .6 },
      { t: 'poly', pts: [[14.5, cy - 5.6], [5.6 + wag * .3, cy - 14], [3.6 + wag * .3, cy - 13], [6, cy - 3]], ramp: R.silver, flat: .68, alpha: .8, pat: finPat },
      { t: 'poly', pts: [[14.5, cy + 5.6], [5.6 + wag * .3, cy + 14], [3.6 + wag * .3, cy + 13], [6, cy + 3]], ramp: R.silver, flat: .62, alpha: .8, pat: finPat },
      { t: 'cap', x1: 13.5, y1: cy + 4, x2: 11.5 + wag * .4, y2: cy + 13.5, r1: .8, r2: .4, ramp: R.silver, flat: .8, alpha: .85 },
      {
        t: 'ell', x: 12.5, y: cy, rx: 7, ry: 6.6, ramp: R.silver, gloss: .6,
        pat: s => { const b = bands(s.px); if (b) return { ramp: b, flat: .45 }; if (s.v < -.55) return { ramp: R.gold, shift: -.05 }; return undefined },
      },
      { t: 'ell', x: 15.5, y: cy + 2.2, rx: 1.8, ry: 1, rot: .6 + wag * .3, ramp: R.fin, flat: .8, alpha: .7 },
      { t: 'eye', x: 17.6, y: cy - 1.6, r: 1.1, iris: '#d42a2a' },
      { t: 'px', x: 19.2, y: cy + 1, color: '#48506a' },
    ],
  }
}

function tang(f: number): Model {
  const w = 27, h = 18, cy = 9
  const wag = Math.sin(f / 4 * TAU)
  const cx = 15, rx = 9.8, ry = 6
  // くろい「パレット」もよう。
  const palette = (s: Sample) => {
    const u = (s.px - cx) / rx, v = (s.py - cy) / ry
    const o = ((u + .05) / .78) ** 2 + ((v + .22) / .56) ** 2
    const i = ((u + .02) / .42) ** 2 + ((v + .28) / .24) ** 2
    if (o < 1 && i > 1) return true
    if (u < -.55 && Math.abs(v - (.12 + (u + .55) * .25)) < .22) return true
    return false
  }
  return {
    w, h, prims: [
      {
        t: 'poly', pts: [[6, cy - 2], [1, cy - 6.2 + wag], [2.8, cy + wag * .4], [1, cy + 6.2 + wag], [6, cy + 2]], ramp: R.gold, flat: .7,
        pat: s => (Math.abs(s.py - cy - wag * .5) > 4.4 ? { ramp: R.navy, flat: .5 } : undefined),
      },
      { t: 'poly', pts: [[7, cy - 4], [9, cy - 7.6], [18.5, cy - 7.6], [22, cy - 4.6]], ramp: R.navy, flat: .55, pat: s => (s.py < cy - 6.7 ? { ramp: R.royal, flat: .8 } : undefined) },
      { t: 'poly', pts: [[8, cy + 4], [9.5, cy + 7.4], [17.5, cy + 7.4], [20, cy + 4.6]], ramp: R.navy, flat: .55, pat: s => (s.py > cy + 6.6 ? { ramp: R.royal, flat: .8 } : undefined) },
      { t: 'ell', x: 7, y: cy + wag * .2, rx: 3, ry: 2.4, ramp: R.royal },
      { t: 'ell', x: cx, y: cy, rx, ry, ramp: R.royal, gloss: .4, pat: s => (palette(s) ? { ramp: R.navy, shift: .05 } : undefined) },
      { t: 'ell', x: 17.2, y: cy + 1.8, rx: 2.5, ry: 1.3, rot: .45 + wag * .25, ramp: R.gold, flat: .75, edge: true, alpha: .9 },
      { t: 'px', x: 6.5, y: cy - .5, color: '#ffe060' },
      { t: 'eye', x: 21.6, y: cy - 1.8, r: 1.25 },
      { t: 'px', x: 24.4, y: cy + .6, color: '#0a1038' },
    ],
  }
}

function spots(s: Sample, scale: number, density: number) {
  return hash2(Math.floor(s.px / scale), Math.floor(s.py / scale), 71) < density
}

function puffer(f: number): Model {
  const w = 23, h = 18, cy = 9
  const wag = Math.sin(f / 4 * TAU)
  return {
    w, h, prims: [
      { t: 'poly', pts: [[5, cy - 1.6], [1, cy - 3.8 + wag], [1.8, cy + wag * .3], [1, cy + 3.8 + wag], [5, cy + 1.6]], ramp: R.tan, flat: .65, alpha: .85 },
      { t: 'poly', pts: [[6.5, cy - 4.5], [5, cy - 7.4 + wag * .4], [8.5, cy - 5.4]], ramp: R.tan, flat: .6, alpha: .8 },
      {
        t: 'ell', x: 12.5, y: cy, rx: 8.6, ry: 6.4, ramp: R.tan, gloss: .3,
        pat: s => {
          if (s.v > .4) return { ramp: R.cream }
          if (spots(s, 2.6, .28) && s.v < .25) return { ramp: R.brown, shift: .15 }
          if ((Math.floor(s.px) + Math.floor(s.py) * 2) % 5 === 0 && s.v < .3) return { shift: -.18 }
          return undefined
        },
      },
      { t: 'ell', x: 15.2, y: cy + 1.4, rx: 1.6, ry: 1.8 + wag * .5, ramp: R.tan, flat: .75, alpha: .8, edge: true },
      { t: 'eye', x: 18, y: cy - 2.4, r: 1.9, iris: '#c8d858' },
      { t: 'px', x: 21.4, y: cy + 1, color: '#5a4418' },
    ],
  }
}

/** ふくらんだ ハリセンボン。 */
export function pufferPuffed(f: number): Model {
  const w = 29, h = 28, cx = 14, cy = 14, r = 9.6
  const wag = Math.sin(f / 4 * TAU)
  const prims: Prim[] = [
    { t: 'poly', pts: [[5.5, cy - 1.4], [1.5, cy - 3.2 + wag], [1.5, cy + 3.2 + wag], [5.5, cy + 1.4]], ramp: R.tan, flat: .65, alpha: .85 },
  ]
  for (let i = 0; i < 22; i++) {
    const a = i / 22 * TAU + .1
    prims.push({ t: 'cap', x1: cx + Math.cos(a) * (r - 1), y1: cy + Math.sin(a) * (r - 1), x2: cx + Math.cos(a) * (r + 3.4), y2: cy + Math.sin(a) * (r + 3.4), r1: 1.1, r2: .35, ramp: R.tan, flat: .75 })
  }
  prims.push(
    {
      t: 'ell', x: cx, y: cy, rx: r, ry: r, ramp: R.tan, gloss: .45,
      pat: s => {
        if (s.v > .45) return { ramp: R.cream }
        if (spots(s, 3, .26) && s.v < .3) return { ramp: R.brown, shift: .15 }
        return undefined
      },
    },
    { t: 'ell', x: cx + 3, y: cy + 3, rx: 1.6, ry: 1.8 + wag * .5, ramp: R.tan, flat: .75, alpha: .8, edge: true },
    { t: 'eye', x: cx + 5.2, y: cy - 3, r: 2.1, iris: '#c8d858' },
    { t: 'ell', x: cx + 8.6, y: cy + 1.4, rx: 1.3, ry: 1.1, ramp: R.brown, flat: .3 },
  )
  return { w, h, prims }
}

function seahorse(f: number): Model {
  const w = 15, h = 23
  const flutter = Math.sin(f / 4 * TAU)
  const ridge = (s: Sample) => (Math.floor(s.py) % 2 === 0 ? { shift: -.12 } : undefined)
  // しっぽの うずまき。
  const tail: [number, number, number][] = [[6.6, 14, 2.2], [6.8, 16.5, 1.7], [7.6, 18.6, 1.4], [8.8, 20, 1.1], [9.6, 19, .9], [9, 17.8, .8], [8, 18.3, .7]]
  const prims: Prim[] = [
    { t: 'ell', x: 3.4, y: 11, rx: 1.6 + flutter * .5, ry: 2.4, ramp: R.gold, flat: .75, alpha: .6 },
  ]
  for (let i = 0; i < tail.length - 1; i++) {
    const [x1, y1, r1] = tail[i], [x2, y2, r2] = tail[i + 1]
    prims.push({ t: 'cap', x1, y1, x2, y2, r1, r2, ramp: R.seahorse, pat: ridge })
  }
  prims.push(
    { t: 'ell', x: 6.8, y: 10.6, rx: 3.3, ry: 4.8, ramp: R.seahorse, pat: ridge, gloss: .2 },
    { t: 'ell', x: 8, y: 11.6, rx: 2.6, ry: 3.6, ramp: R.seahorse, pat: s => (Math.floor(s.py) % 2 === 0 ? { shift: -.08 } : { shift: .08 }) },
    { t: 'cap', x1: 6.4, y1: 7, x2: 6.8, y2: 4.2, r1: 2.2, r2: 2.3, ramp: R.seahorse, pat: ridge },
    { t: 'ell', x: 7.4, y: 3.8, rx: 2.8, ry: 2.3, ramp: R.seahorse, gloss: .3 },
    { t: 'cap', x1: 9, y1: 4.2, x2: 13, y2: 5, r1: 1.2, r2: .9, ramp: R.seahorse },
    { t: 'cap', x1: 6.2, y1: 2.2, x2: 5.4, y2: .9, r1: .9, r2: .6, ramp: R.seahorse, shift: .1 },
    { t: 'ell', x: 7.8, y: 7.4, rx: 1.3, ry: .9, ramp: R.gold, flat: .7, alpha: .7, edge: true },
    { t: 'eye', x: 8, y: 3.4, r: .95, iris: '#fff0a0' },
  )
  return { w, h, prims }
}

function jelly(f: number): Model {
  const w = 19, h = 26, cx = 9.5
  const p = (Math.sin(f / 4 * TAU) + 1) / 2
  const rx = 7.4 - p * 1.3, ry = 5.4 + p * .9, top = 2.2
  const bell = top + ry
  const prims: Prim[] = []
  // ほそい しょくしゅ。
  for (let i = 0; i < 5; i++) {
    const x = cx - rx * .8 + i * rx * .4
    const sway = Math.sin(f / 4 * TAU + i) * 1.2
    prims.push({ t: 'cap', x1: x, y1: bell - 1, x2: x + sway, y2: bell + 7 + p * 2, r1: .5, r2: .5, ramp: R.jelly, flat: .7, alpha: .45 })
    prims.push({ t: 'cap', x1: x + sway, y1: bell + 7 + p * 2, x2: x - sway * .6, y2: bell + 13 - p, r1: .5, r2: .4, ramp: R.jelly, flat: .75, alpha: .38 })
  }
  // くちの うで。
  for (let i = 0; i < 3; i++) {
    const x = cx - 2 + i * 2
    const s = Math.sin(f / 4 * TAU + i * 2) * 1.4
    prims.push({ t: 'cap', x1: x, y1: bell - 1.5, x2: x + s, y2: bell + 5, r1: 1.2, r2: 1, ramp: R.jellyIn, flat: .7, alpha: .7 })
    prims.push({ t: 'cap', x1: x + s, y1: bell + 5, x2: x - s * .5, y2: bell + 9.5, r1: 1, r2: .5, ramp: R.jellyIn, flat: .75, alpha: .6 })
  }
  prims.push(
    { t: 'ell', x: cx, y: bell, rx, ry, ramp: R.jelly, alpha: .62, gloss: .8, pat: s => (s.v > .15 ? { skip: true } : undefined) },
  )
  // なかの よつば もよう。
  for (let i = 0; i < 4; i++) {
    const a = (i + .5) / 4 * Math.PI
    prims.push({ t: 'ell', x: cx - Math.cos(a) * rx * .45, y: bell - ry * .35 + Math.sin(a) * .6, rx: 1.2, ry: 1, ramp: R.jellyIn, flat: .78, alpha: .75 })
  }
  // かさの ふち。
  for (let i = 0; i <= 6; i++) {
    const x = cx - rx + i * rx / 3
    prims.push({ t: 'ell', x, y: bell + .6, rx: 1.3, ry: .9, ramp: R.jelly, flat: .82, alpha: .7 })
  }
  return { w, h, prims }
}

/** カニ（しょうめん）。wave は はさみを あげる。 */
export function crabModel(f: number, wave: boolean): Model {
  const w = 24, h = 15
  const step = Math.sin(f / 4 * TAU)
  const prims: Prim[] = []
  // あし。
  for (let side = -1; side <= 1; side += 2) {
    for (let i = 0; i < 3; i++) {
      const lift = (i % 2 === 0 ? step : -step) * side
      const bx = 12 + side * (3.5 + i * 1.3), by = 9.8 + i * .5
      const kx = 12 + side * (7.2 + i * 1.6), ky = 8.6 + i * .9 - Math.max(0, lift) * 1.2
      const fx = 12 + side * (8.6 + i * 1.8), fy = 13.6
      prims.push({ t: 'cap', x1: bx, y1: by, x2: kx, y2: ky, r1: .95, r2: .8, ramp: R.crab, shift: -.1 })
      prims.push({ t: 'cap', x1: kx, y1: ky, x2: fx, y2: fy - Math.max(0, lift) * 1.2, r1: .8, r2: .45, ramp: R.crab, shift: -.1 })
    }
  }
  prims.push({ t: 'ell', x: 12, y: 8.4, rx: 6.8, ry: 3.9, ramp: R.crab, gloss: .45, pat: s => (spots(s, 2, .12) && s.v < .2 ? { shift: .18 } : undefined) })
  // め。
  prims.push(
    { t: 'cap', x1: 9.8, y1: 5.6, x2: 9.4, y2: 2.6, r1: .7, r2: .6, ramp: R.crab },
    { t: 'cap', x1: 14.2, y1: 5.6, x2: 14.6, y2: 2.6, r1: .7, r2: .6, ramp: R.crab },
  )
  // はさみ。
  for (let side = -1; side <= 1; side += 2) {
    const up = wave ? (f % 2 === 0 ? 1 : .6) : .2
    const ax = 12 + side * 5.2, ay = 8.6
    const cx = 12 + side * (8.6 + up * .6), cy = 6 - up * 3.2
    prims.push({ t: 'cap', x1: ax, y1: ay, x2: cx, y2: cy + 1.4, r1: 1.2, r2: 1.1, ramp: R.crab })
    prims.push({ t: 'ell', x: cx, y: cy, rx: 2.3, ry: 2, ramp: R.crab, gloss: .5, edge: true })
    const open = wave ? (f % 2 === 0 ? 1.2 : .4) : .5
    prims.push({ t: 'ell', x: cx + side * .9, y: cy - 2 - open * .4, rx: .9, ry: 1.4, rot: side * (.4 + open * .3), ramp: R.crab, shift: .08, edge: true })
  }
  prims.push({ t: 'eye', x: 9.4, y: 2.3, r: .85 }, { t: 'eye', x: 14.6, y: 2.3, r: .85 })
  prims.push({ t: 'px', x: 11, y: 10.2, color: '#5a0a06' }, { t: 'px', x: 12, y: 10.6, color: '#5a0a06' }, { t: 'px', x: 13, y: 10.2, color: '#5a0a06' })
  return { w, h, prims }
}

/** チンアナゴ（たて。した が すな の なか）。 */
function eel(f: number, striped = false): Model {
  const w = 12, h = 30
  const ph = f / 4 * TAU
  const pts: [number, number][] = []
  const N = 14
  for (let i = 0; i <= N; i++) {
    const s = i / N
    let x = 5 + Math.sin(s * 3.2 + ph) * 1.5 * s
    if (s > .82) x += (s - .82) * 10
    pts.push([x, h - 1 - s * 25])
  }
  const prims: Prim[] = []
  const dots = (s: Sample) => (hash2(Math.floor(s.px), Math.floor(s.py), 5) < .07 ? { ramp: R.black, flat: .55 } : undefined)
  const pattern = striped ? (s: Sample) => Math.floor(s.py / 4) % 2 ? { ramp: R.orange } : { ramp: R.white } : dots
  for (let i = 0; i < N; i++) {
    const [x1, y1] = pts[i], [x2, y2] = pts[i + 1]
    prims.push({ t: 'cap', x1, y1, x2, y2, r1: 1.8, r2: 1.8, ramp: R.eel, pat: pattern })
  }
  const [hx, hy] = pts[N]
  prims.push(
    { t: 'ell', x: hx + .6, y: hy + .4, rx: 2.3, ry: 2, ramp: striped ? R.orange : R.eel, gloss: .3 },
    { t: 'eye', x: hx + 1.3, y: hy - .2, r: 1.05 },
    { t: 'px', x: hx + 2.6, y: hy + 1.4, color: '#4a4a44' },
  )
  return { w, h, prims }
}

/** ウミガメの こうら（ほねもよう）。 */
function scutes(s: Sample) {
  const cells: [number, number][] = [[15, 7], [20.5, 6.2], [26, 7.4], [12, 10.6], [18, 10.4], [24, 10.8], [29.5, 10.4]]
  let a = Infinity, b = Infinity
  for (const [x, y] of cells) {
    const d = Math.hypot((s.px - x) * .9, (s.py - y) * 1.3)
    if (d < a) { b = a; a = d } else if (d < b) b = d
  }
  return b - a < .9
}

function turtle(f: number): Model {
  const w = 44, h = 24
  const swing = Math.sin(f / 4 * TAU)
  return {
    w, h, prims: [
      { t: 'cap', x1: 12, y1: 13, x2: 6.5, y2: 15.5 + swing * 1.5, r1: 2.2, r2: 1.1, ramp: R.skin, shift: -.1 },
      { t: 'cap', x1: 28, y1: 11.5, x2: 35, y2: 5.5 - swing * 2.4, r1: 2.3, r2: 1, ramp: R.skin, shift: -.25 },
      { t: 'cap', x1: 9.5, y1: 12.5, x2: 6.5, y2: 13, r1: 1.2, r2: .6, ramp: R.skin },
      { t: 'ell', x: 21, y: 13.8, rx: 10.5, ry: 2.8, ramp: R.cream, shift: -.05 },
      { t: 'cap', x1: 30, y1: 12, x2: 34, y2: 10.8, r1: 2.4, r2: 2.2, ramp: R.skin },
      {
        t: 'ell', x: 21, y: 11, rx: 11.6, ry: 7, ramp: R.shell, gloss: .5,
        pat: s => {
          if (s.v > .62) return { skip: true }
          if (s.v > .36) return { ramp: R.shellRim, shift: Math.floor(s.px) % 3 === 0 ? -.25 : 0 }
          if (scutes(s)) return { ramp: R.shell, shift: -.35 }
          return { ramp: hash2(Math.floor(s.px / 2), Math.floor(s.py / 2), 9) < .3 ? R.shellRim : R.shell }
        },
      },
      {
        t: 'ell', x: 36.4, y: 10, rx: 4.2, ry: 3.1, ramp: R.skin, gloss: .3,
        pat: s => (hash2(Math.floor(s.px / 1.5), Math.floor(s.py / 1.5), 3) < .22 ? { shift: -.2 } : undefined),
      },
      { t: 'cap', x1: 27, y1: 14, x2: 34, y2: 18.5 + swing * 2.6, r1: 2.8, r2: 1.1, ramp: R.skin, edge: true, pat: s => (s.u > .4 && hash2(Math.floor(s.px), Math.floor(s.py), 4) < .25 ? { shift: -.2 } : undefined) },
      { t: 'eye', x: 37.6, y: 9.2, r: 1.05 },
      { t: 'px', x: 40, y: 11.2, color: '#1c2c28' },
      { t: 'px', x: 39, y: 11.6, color: '#1c2c28' },
    ],
  }
}

function shark(f: number): Model {
  const w = 60, h = 26, cy = 13
  const wg = Math.sin(f / 4 * TAU) * 1.6
  const belly = (s: Sample) => {
    const edge = cy + 1.2 + Math.sin(s.px * .4) * .3
    if (s.py > edge + .8) return { ramp: R.white, shift: -.05 }
    if (s.py > edge - .4 && hash2(Math.floor(s.px), Math.floor(s.py), 2) < .5) return { ramp: R.white, shift: -.1 }
    return undefined
  }
  return {
    w, h, prims: [
      {
        t: 'poly', pts: [[12, cy - 2.2], [3 + wg, cy - 11 + wg * .5], [1 + wg, cy - 10.4 + wg * .5], [6.5 + wg * .5, cy - .4], [3 + wg, cy + 6.8 + wg * .5], [5 + wg, cy + 7 + wg * .5], [12, cy + 2.2]],
        ramp: R.shark, shift: -.05,
      },
      { t: 'poly', pts: [[20, cy + 3], [18.5 + wg * .2, cy + 6.4], [23, cy + 3.8]], ramp: R.shark, flat: .45 },
      { t: 'poly', pts: [[16, cy - 3], [17.4, cy - 6.4], [20.4, cy - 3]], ramp: R.shark, flat: .5 },
      { t: 'cap', x1: 10.5, y1: cy + wg * .3, x2: 22, y2: cy, r1: 2, r2: 4.6, ramp: R.shark, pat: belly },
      {
        t: 'poly', pts: [[27, cy - 5], [31.5, cy - 12.6], [33.8, cy - 12.2], [38.5, cy - 5]], ramp: R.shark,
        pat: s => ({ flat: .5 + (s.px - 27) * .025 }),
      },
      {
        t: 'ell', x: 32, y: cy, rx: 21, ry: 6, ramp: R.shark, gloss: .35,
        pat: s => {
          const b = belly(s)
          if (b) return b
          if (Math.abs(s.v) < .45 && (Math.abs(s.px - 42.3) < .5 || Math.abs(s.px - 43.9) < .5 || Math.abs(s.px - 45.5) < .5)) return { shift: -.3 }
          return undefined
        },
      },
      { t: 'ell', x: 49, y: cy + .3, rx: 9, ry: 4.6, ramp: R.shark, gloss: .35, pat: belly },
      { t: 'poly', pts: [[37, cy + 3], [32.5, cy + 10.6], [35, cy + 10.8], [42.5, cy + 3.6]], ramp: R.shark, edge: true, pat: s => ({ flat: .62 - (s.py - cy - 3) * .05 }) },
      { t: 'eye', x: 51.5, y: cy - 1.6, r: 1.15 },
      { t: 'px', x: 53, y: cy + 2.4, color: '#2e3e58' },
      { t: 'px', x: 54, y: cy + 2.6, color: '#2e3e58' },
      { t: 'px', x: 55, y: cy + 2.6, color: '#2e3e58' },
      { t: 'px', x: 56, y: cy + 2.3, color: '#2e3e58' },
    ],
  }
}

/** タコ（しょうめん。うしろに ふくらんだ どうと、よこに でっぱった めに よこながの ひとみ、まだらの はだ、きゅうばんの ある 8ほんの あし）。 */
function octopus(f: number): Model {
  const w = 30, h = 25, cx = 15
  const ph = f / 4 * TAU
  const prims: Prim[] = []
  // まだらの はだ（こい しみ と あかるい つぶつぶ）。
  const mottle = (s: Sample) => {
    const n = hash2(Math.floor(s.px / 2), Math.floor(s.py / 2), 57)
    if (n < .26) return { shift: -.14 }
    if (hash2(Math.floor(s.px), Math.floor(s.py), 59) < .07) return { shift: .16 }
    return undefined
  }
  // 8ほんの あし。おくの 4ほん（くらい）→ てまえの 4ほん の じゅんに かき、
  // つけねから そとへ ひろがって さきは そとがわへ くるっと まく。
  const arms = [[-.62, .2], [-.2, .2], [.2, .2], [.62, .2], [-1, 0], [-.42, 0], [.42, 0], [1, 0]]
  arms.forEach(([k, back], i) => {
    const side = Math.sign(k)
    const sway = Math.sin(ph + i * .9) * .14
    let x = cx + k * 4, y = 15.4, a = k * 1.05 + sway
    const len = back ? 2.4 : 2.9 - Math.abs(k) * .3
    for (let j = 0; j < 4; j++) {
      const nx = x + Math.sin(a) * len, ny = y + Math.cos(a) * len
      const r1 = 1.6 - j * .34, r2 = 1.26 - j * .34
      prims.push({ t: 'cap', x1: x, y1: y, x2: nx, y2: ny, r1, r2: Math.max(.45, r2), ramp: R.octo, shift: -back, edge: !back })
      // うちがわの きゅうばん。
      if (j === 2 && !back) prims.push({ t: 'px', x: (x + nx) / 2 - side * .9, y: (y + ny) / 2 + .6, color: '#f6cbb2' })
      x = nx; y = ny; a += side * (j < 2 ? .06 : .6)
    }
  })
  prims.push(
    // あしの つけねの まく。
    { t: 'ell', x: cx, y: 15.2, rx: 5.6, ry: 2.4, ramp: R.octo, shift: -.06, pat: mottle },
    // うしろへ ふくらんだ どう（すこし かたむける）。
    { t: 'ell', x: cx + .8, y: 6.4, rx: 5.4, ry: 6.4, rot: .2, ramp: R.octo, gloss: .3, pat: mottle },
    // めの ある あたま。
    { t: 'ell', x: cx, y: 12.4, rx: 5.8, ry: 3.2, ramp: R.octo },
  )
  // よこに でっぱった め（きんいろの めに よこながの ひとみ）。
  for (const side of [-1, 1]) {
    const ex = cx + side * 4.2, ey = 11.4
    prims.push(
      { t: 'ell', x: ex, y: ey - .2, rx: 2.1, ry: 2, ramp: R.octo, gloss: .25, edge: true, pat: s => (s.v < -.55 ? { shift: .12 } : undefined) },
      { t: 'ell', x: ex, y: ey + .3, rx: 1.4, ry: 1, ramp: R.gold, flat: .5 },
      { t: 'px', x: ex - .5, y: ey + .3, color: '#140a08' }, { t: 'px', x: ex + .5, y: ey + .3, color: '#140a08' },
      { t: 'px', x: ex - side * .6, y: ey - .7, color: '#fff6dc' },
    )
  }
  return { w, h, prims }
}

/** イカ（うでが まえ・さんかくの ひれが うしろ）。 */
function squid(f: number, firefly = false): Model {
  const w = 28, h = 13, cy = 6.5
  const body = firefly ? R.jelly : R.squid
  const ph = f / 4 * TAU
  const fin = Math.sin(ph)
  const prims: Prim[] = [
    { t: 'poly', pts: [[9.5, cy], [4.5, cy - 5.6 - fin * .6], [1, cy], [4.5, cy + 5.6 + fin * .6]], ramp: body, flat: .7, alpha: .8 },
  ]
  // うで 2ほん（ながい）。
  for (let i = 0; i < 2; i++) {
    const sway = Math.sin(ph + i * 2) * .9
    const ey = cy - .8 + i * 1.6 + sway
    prims.push(
      { t: 'cap', x1: 19, y1: cy - .4 + i * .8, x2: 25.6, y2: ey, r1: .5, r2: .45, ramp: body, shift: -.08 },
      { t: 'ell', x: 26, y: ey, rx: 1.1, ry: .8, ramp: body, flat: .7 },
    )
  }
  prims.push(
    {
      t: 'cap', x1: 4, y1: cy, x2: 16.5, y2: cy, r1: 1.4, r2: 3.4, ramp: body, gloss: .65, alpha: .95,
      pat: s => (hash2(Math.floor(s.px), Math.floor(s.py), 23) < .16 ? { ramp: R.squidDot, shift: .1 } : undefined),
    },
    { t: 'ell', x: 18.2, y: cy, rx: 2.6, ry: 2.4, ramp: body, edge: true },
  )
  // みじかい うで。
  for (let i = 0; i < 4; i++) {
    const sway = Math.sin(ph + i * 1.3) * .7
    prims.push({ t: 'cap', x1: 19.6, y1: cy - 1.5 + i, x2: 23.8, y2: cy - 2.1 + i * 1.4 + sway, r1: .8, r2: .4, ramp: body, shift: -.04, pat: s => (s.u > .5 && hash2(Math.floor(s.px), Math.floor(s.py), 3) < .3 ? { ramp: R.squidDot } : undefined) })
  }
  prims.push({ t: 'eye', x: 18.4, y: cy - .6, r: 1.3, iris: '#60c8ff' })
  return { w, h, prims }
}

/** ウツボ（ながい からだを くねくね）。 */
function moray(f: number): Model {
  const w = 46, h = 14
  const ph = f / 4 * TAU
  const N = 16
  const pts: [number, number, number][] = []
  for (let i = 0; i <= N; i++) {
    const s = i / N
    pts.push([2 + s * 36, 7.6 + Math.sin(s * 5 - ph) * 2.2 * (1 - s * .8), .9 + Math.min(1, s * 2.2) * 2.6])
  }
  const mottle = (s: Sample) => (hash2(Math.floor(s.px / 2), Math.floor(s.py / 2), 13) < .38 ? { ramp: R.morayDark, shift: .1 } : undefined)
  const prims: Prim[] = []
  // せびれ。
  for (let i = 2; i < N - 2; i++) {
    const [x1, y1, r1] = pts[i], [x2, y2, r2] = pts[i + 1]
    prims.push({ t: 'cap', x1, y1: y1 - r1 + .2, x2, y2: y2 - r2 + .2, r1: 1, r2: 1, ramp: R.moray, flat: .75, alpha: .9 })
  }
  for (let i = 0; i < N; i++) {
    const [x1, y1, r1] = pts[i], [x2, y2, r2] = pts[i + 1]
    prims.push({ t: 'cap', x1, y1, x2, y2, r1, r2, ramp: R.moray, gloss: .3, pat: mottle })
  }
  const [hx, hy] = pts[N]
  const open = f % 2 === 0 ? 1.4 : .5
  prims.push(
    { t: 'cap', x1: hx, y1: hy + 1.2, x2: hx + 6, y2: hy + 1.4 + open, r1: 1.6, r2: 1, ramp: R.moray, shift: -.1 },
    { t: 'ell', x: hx + 2.4, y: hy - .4, rx: 4.6, ry: 2.8, ramp: R.moray, gloss: .4, pat: mottle },
    { t: 'cap', x1: hx + 4, y1: hy - .2, x2: hx + 7, y2: hy + .3, r1: 1.6, r2: 1, ramp: R.moray },
    { t: 'px', x: hx + 5.4, y: hy + 1.6, color: '#fffce8' },
    { t: 'px', x: hx + 3.8, y: hy + 1.4, color: '#fffce8' },
    { t: 'eye', x: hx + 3.4, y: hy - 1.6, r: 1.05, iris: '#e8e060' },
  )
  return { w, h, prims }
}

/** エイ（ななめうえ から みた ひらたい からだ）。 */
function ray(f: number): Model {
  const w = 36, h = 16, cy = 8
  const flap = Math.sin(f / 4 * TAU)
  const dots = (s: Sample) => (s.v < .2 && hash2(Math.floor(s.px), Math.floor(s.py), 31) < .12 ? { ramp: R.white, flat: .85 } : undefined)
  return {
    w, h, prims: [
      { t: 'cap', x1: 13, y1: cy + .5, x2: 1, y2: cy - 1 + flap * .8, r1: 1, r2: .35, ramp: R.ray, shift: -.12 },
      { t: 'poly', pts: [[14, cy - .5], [20, cy - 5.5 - flap * 1.8], [26, cy - 1.5]], ramp: R.ray, shift: -.22, pat: dots },
      { t: 'ell', x: 20.5, y: cy, rx: 9, ry: 3.4, ramp: R.ray, gloss: .45, pat: s => (s.v > .55 ? { ramp: R.cream } : dots(s)) },
      { t: 'poly', pts: [[13, cy + 1], [21, cy + 5.5 + flap * 1.8], [27.5, cy + 1.5]], ramp: R.ray, edge: true, pat: dots },
      { t: 'ell', x: 29, y: cy + .3, rx: 3.6, ry: 2.4, ramp: R.ray, gloss: .3 },
      { t: 'eye', x: 29.8, y: cy - .9, r: 1 },
      { t: 'px', x: 32.2, y: cy + 1.4, color: '#343c4c' },
    ],
  }
}

/** マンボウ（たかい まるい からだに、うえと したの ながい ひれ）。 */
function sunfish(f: number): Model {
  const w = 32, h = 38, cy = 19
  const fl = Math.sin(f / 4 * TAU)
  const prims: Prim[] = [
    // せびれ・しりびれ（こうごに ゆっくり ふる）。
    { t: 'poly', pts: [[12, cy - 8], [13 + fl * 1.6, cy - 18], [16 + fl * 1.6, cy - 18.4], [18.5, cy - 9]], ramp: R.sunfish, shift: -.08 },
    { t: 'poly', pts: [[12, cy + 8], [13 - fl * 1.6, cy + 18], [16 - fl * 1.6, cy + 18.4], [18.5, cy + 9]], ramp: R.sunfish, shift: -.12, edge: true },
    // うしろの ひらひら（かじびれ）。
    {
      t: 'ell', x: 4.6, y: cy, rx: 3.6, ry: 10, ramp: R.sunfish, flat: .55,
      pat: s => (s.u < -.55 && Math.floor(s.py) % 3 === 0 ? { skip: true } : undefined),
    },
    {
      t: 'ell', x: 15, y: cy, rx: 11.5, ry: 10.6, ramp: R.sunfish, gloss: .45,
      pat: s => {
        if (s.v > .5) return { ramp: R.white, shift: -.15 }
        if (hash2(Math.floor(s.px / 2), Math.floor(s.py / 2), 41) < .1 && s.v < .3) return { shift: .15 }
        return undefined
      },
    },
    { t: 'ell', x: 17, y: cy + 2, rx: 1, ry: 2.4 + fl * .6, rot: -.3, ramp: R.sunfish, flat: .45, edge: true },
    { t: 'eye', x: 21.8, y: cy - 2.8, r: 1.9 },
    { t: 'ell', x: 26.2, y: cy + .8, rx: 1, ry: 1.1, ramp: R.sunfish, flat: .25 },
  ]
  return { w, h, prims }
}

/** チョウチョウウオ（きいろい まるい からだに くろい めの おび）。 */
function butterfly(f: number): Model {
  const w = 23, h = 21, cy = 10.5
  const wag = Math.sin(f / 4 * TAU)
  const band = (s: Sample) => {
    const d = Math.abs(s.px - 16.2 - (s.py - cy) * .15)
    return d < 1.25 ? { ramp: R.black, flat: .4 } : d < 2 ? { ramp: R.white, flat: .85 } : undefined
  }
  return {
    w, h, prims: [
      { t: 'poly', pts: [[6, cy - 1.6], [1.4, cy - 4 + wag], [2.6, cy + wag * .3], [1.4, cy + 4 + wag], [6, cy + 1.6]], ramp: R.lemon, flat: .72, alpha: .85 },
      {
        t: 'poly', pts: [[7, cy - 4], [8, cy - 8.6], [12.5, cy - 9.6], [16.5, cy - 6.4]], ramp: R.lemon, flat: .66,
        // せびれの にせものの め。
        pat: s => (Math.hypot(s.px - 9.6, s.py - (cy - 6.4)) < 1.3 ? { ramp: R.black, flat: .4 } : s.py < cy - 8.4 ? { ramp: R.white, flat: .8 } : undefined),
      },
      { t: 'poly', pts: [[7, cy + 4], [8, cy + 8.4], [12, cy + 9], [15.5, cy + 5.8]], ramp: R.lemon, flat: .6, pat: s => (s.py > cy + 7.9 ? { ramp: R.black, flat: .45 } : undefined) },
      {
        t: 'ell', x: 12.4, y: cy, rx: 7.2, ry: 6.6, ramp: R.lemon, gloss: .45,
        pat: s => {
          const b = band(s)
          if (b) return b
          // ななめの ほそい せん。
          if ((Math.floor(s.px) + Math.floor(s.py)) % 4 === 0 && s.u < .4) return { shift: -.14 }
          return undefined
        },
      },
      { t: 'cap', x1: 18.6, y1: cy + .2, x2: 21.6, y2: cy + .8, r1: 1.4, r2: .8, ramp: R.lemon, shift: -.05 },
      { t: 'ell', x: 14.6, y: cy + 2, rx: 1.6, ry: .9, rot: .5 + wag * .3, ramp: R.fin, flat: .8, alpha: .7 },
      { t: 'eye', x: 16.4, y: cy - 1.4, r: .95, dark: '#08060e' },
      { t: 'px', x: 22, y: cy + .8, color: '#5a4404' },
    ],
  }
}

/** ハコフグ（しかくい きいろい からだに くろい みずたま）。 */
function boxfish(f: number): Model {
  const w = 23, h = 16, cy = 8
  const wag = Math.sin(f / 4 * TAU)
  const flick = Math.sin(f / 2 * TAU)
  return {
    w, h, prims: [
      { t: 'poly', pts: [[5, cy - 1.4], [1.2, cy - 3.6 + wag * .8], [1.2, cy + 3.6 + wag * .8], [5, cy + 1.4]], ramp: R.lemon, flat: .7, alpha: .85 },
      { t: 'cap', x1: 4.5, y1: cy, x2: 7, y2: cy, r1: 1.6, r2: 2.4, ramp: R.lemon },
      {
        t: 'rect', x: 6, y: cy - 5.4, w: 12, h: 10.6, bevel: 2.6, ramp: R.lemon, gloss: .45,
        pat: s => {
          const cx = Math.floor((s.px - 6) / 3), cyy = Math.floor((s.py - cy + 5.4) / 3)
          const dx = (s.px - 6) - (cx * 3 + 1.5), dy = (s.py - cy + 5.4) - (cyy * 3 + 1.5)
          if ((s.u < .08 || s.u > .92) && (s.v < .1 || s.v > .9)) return { skip: true }
          if ((cx + cyy) % 2 === 0 && dx * dx + dy * dy < .9) return { ramp: R.black, flat: .45 }
          if (s.v > .82) return { ramp: R.cream, shift: -.1 }
          return undefined
        },
      },
      { t: 'ell', x: 13, y: cy + 2.2, rx: 1.2, ry: 1.6 + flick * .5, ramp: R.lemon, flat: .78, alpha: .85, edge: true },
      { t: 'eye', x: 15.6, y: cy - 2.2, r: 1.25 },
      { t: 'ell', x: 19.2, y: cy + 1.2, rx: 1.2, ry: 1, ramp: R.lemon, flat: .5 },
      { t: 'px', x: 20, y: cy + 1.2, color: '#5a4404' },
    ],
  }
}

/** ミノカサゴ（しましまの からだと、おうぎの ような ながい ひれ）。 */
function lionfish(f: number): Model {
  const w = 34, h = 28, cy = 13
  const ph = f / 4 * TAU
  const stripes = (s: Sample) => (Math.floor(s.px / 1.6 + s.py * .25) % 2 === 0 ? { ramp: R.cream, shift: -.05 } : undefined)
  const prims: Prim[] = [
    { t: 'poly', pts: [[8, cy - 1.6], [3, cy - 4.6 + Math.sin(ph)], [4, cy + Math.sin(ph) * .3], [3, cy + 4.6 + Math.sin(ph)], [8, cy + 1.6]], ramp: R.lion, flat: .7, alpha: .7, pat: stripes },
  ]
  // せなかの とげ。
  for (let i = 0; i < 6; i++) {
    const x = 11 + i * 2.2, sway = Math.sin(ph + i * .8) * .6
    prims.push({ t: 'cap', x1: x, y1: cy - 3.4, x2: x - 2 + sway, y2: cy - 11.5 + Math.abs(i - 2) * .9, r1: .55, r2: .3, ramp: R.lion, flat: .65, pat: s => (Math.floor(s.py) % 3 === 0 ? { ramp: R.cream } : undefined) })
  }
  // おうぎの ような むなびれ（うしろ した へ ひろがる）。
  for (let i = 0; i < 6; i++) {
    const a = .5 + i * .32 + Math.sin(ph + i * .7) * .07
    const len = 11 + (i % 2) * 2
    prims.push({ t: 'cap', x1: 19, y1: cy + 2, x2: 19 - Math.cos(a) * len, y2: cy + 2 + Math.sin(a) * len, r1: 1.1, r2: .4, ramp: R.lion, flat: .7, alpha: .8, pat: s => (Math.floor(s.u * 6) % 2 === 0 ? { ramp: R.cream, flat: .8 } : undefined) })
  }
  prims.push(
    { t: 'ell', x: 17, y: cy, rx: 9.4, ry: 4.6, ramp: R.lion, gloss: .4, pat: stripes },
    { t: 'ell', x: 24.6, y: cy - .2, rx: 3.6, ry: 3.4, ramp: R.lion, gloss: .3 },
    { t: 'cap', x1: 24.6, y1: cy - 3, x2: 26.6, y2: cy - 6.2, r1: .4, r2: .3, ramp: R.cream, flat: .8 },
    { t: 'eye', x: 25.6, y: cy - 1.2, r: 1.1, iris: '#f0a040' },
    { t: 'px', x: 28, y: cy + 1, color: '#7a1e10' },
  )
  return { w, h, prims }
}

function dolphin(f: number): Model {
  const wag = Math.sin(f / 4 * TAU) * 2
  return { w: 48, h: 25, prims: [
    { t: 'poly', pts: [[12, 12], [2, 5 + wag], [5, 12 + wag], [2, 19 + wag]], ramp: R.neon },
    { t: 'poly', pts: [[20, 10], [25, 2], [29, 11]], ramp: R.neon },
    { t: 'ell', x: 25, y: 13, rx: 16, ry: 7, ramp: R.neon, gloss: .4, pat: s => s.v > .35 ? { ramp: R.silver } : undefined },
    { t: 'cap', x1: 36, y1: 15, x2: 45, y2: 15, r1: 3, r2: 1.5, ramp: R.neon },
    { t: 'poly', pts: [[29, 15], [23 + wag, 23], [34, 17]], ramp: R.royal },
    { t: 'eye', x: 37, y: 11, r: 1.3 },
  ] }
}

function penguin(f: number): Model {
  const flap = Math.sin(f / 4 * TAU) * 3
  return { w: 33, h: 27, prims: [
    { t: 'poly', pts: [[9, 13], [2, 9], [3, 17]], ramp: R.gold },
    { t: 'ell', x: 16, y: 13, rx: 11, ry: 7, ramp: R.navy },
    { t: 'ell', x: 18, y: 15, rx: 8, ry: 4.5, ramp: R.white },
    { t: 'ell', x: 25, y: 10, rx: 5, ry: 5, ramp: R.navy },
    { t: 'ell', x: 27, y: 11, rx: 2.5, ry: 3, ramp: R.white },
    { t: 'poly', pts: [[28, 11], [32, 13], [28, 14]], ramp: R.gold },
    { t: 'cap', x1: 18, y1: 12, x2: 12, y2: 22 + flap, r1: 2.5, r2: 1, ramp: R.navy },
    { t: 'eye', x: 27, y: 9, r: 1 },
  ] }
}

function starfish(f: number): Model {
  const prims: Prim[] = []
  for (let i = 0; i < 5; i++) {
    const angle = i * TAU / 5 - Math.PI / 2 + Math.sin(f / 4 * TAU) * .06
    prims.push({ t: 'cap', x1: 13, y1: 13, x2: 13 + Math.cos(angle) * 10, y2: 13 + Math.sin(angle) * 10, r1: 4, r2: 1.1, ramp: R.orange })
  }
  prims.push({ t: 'ell', x: 13, y: 13, rx: 4.5, ry: 4.5, ramp: R.orange, gloss: .25,
    pat: s => (Math.floor(s.px) + Math.floor(s.py) * 2) % 5 === 0 ? { ramp: R.cream } : undefined })
  return { w: 26, h: 26, prims }
}

function sardine(f: number): Model {
  const wag = Math.sin(f / 4 * TAU)
  return { w: 24, h: 12, prims: [
    { t: 'poly', pts: [[7, 6], [1, 2 + wag], [3, 6 + wag], [1, 10 + wag]], ramp: R.silver },
    { t: 'poly', pts: [[10, 4], [12, 1], [15, 4]], ramp: R.neon },
    { t: 'ell', x: 14, y: 6, rx: 8.5, ry: 3.6, ramp: R.silver, gloss: .55,
      pat: s => {
        if (s.v < -.28) return { ramp: R.neon }
        if (Math.abs(s.v) < .18 && s.u < .4 && Math.floor(s.px) % 3 === 0) return { ramp: R.navy }
        return undefined
      } },
    { t: 'eye', x: 19, y: 5, r: 1.2 },
  ] }
}

function sandDollar(f: number): Model {
  const crawl = Math.sin(f / FRAMES * TAU)
  const prims: Prim[] = []
  for (let i = 0; i < 8; i++) {
    const x = 3 + i * 2.6
    const y = 8 + 5 * Math.sin(i / 7 * Math.PI)
    prims.push({ t: 'cap', x1: x, y1: y - 1, x2: x + crawl, y2: y + 1, r1: .8, r2: .6, ramp: R.brown })
  }
  prims.push({ t: 'ell', x: 12, y: 8, rx: 10, ry: 6, ramp: R.brown })
  for (let i = 0; i < 5; i++) {
    const angle = i / 5 * TAU - Math.PI / 2
    const dx = Math.cos(angle), dy = Math.sin(angle)
    prims.push({ t: 'cap', x1: 12 + dx * 2, y1: 7.5 + dy, x2: 12 + dx * 6, y2: 7.5 + dy * 4, r1: 1.1, r2: .55, ramp: R.tan })
  }
  return { w: 25, h: 16, prims }
}

function nautilus(f: number): Model {
  const wave = Math.sin(f / FRAMES * TAU)
  const stripes = (s: Sample) => Math.cos(Math.atan2(s.py - 10, s.px - 11) * 9) > .5 ? { ramp: R.tan } : undefined
  return { w: 30, h: 23, prims: [
    { t: 'ell', x: 11, y: 10, rx: 9, ry: 9, ramp: R.white, pat: stripes },
    { t: 'ell', x: 11, y: 10, rx: 3, ry: 3, ramp: R.tan },
    { t: 'ell', x: 12, y: 10, rx: 1.5, ry: 1.5, ramp: R.white },
    { t: 'ell', x: 18, y: 15, rx: 5, ry: 4, ramp: R.tan },
    ...[-1, 0, 1].map(i => ({ t: 'cap' as const, x1: 21, y1: 15 + i, x2: 27 - Math.abs(i), y2: 16 + i * 3 + wave, r1: 1, r2: .6, ramp: R.white })),
    { t: 'eye', x: 20, y: 14, r: 1.4 },
  ] }
}

function pipefish(f: number): Model {
  const sway = Math.sin(f / FRAMES * TAU)
  const rings = (s: Sample) => Math.floor(s.px) % 4 === 0 ? { ramp: R.tan } : undefined
  return { w: 39, h: 12, prims: [
    { t: 'poly', pts: [[7, 7], [1, 4 + sway], [2, 9 + sway]], ramp: R.fin, alpha: .8 },
    { t: 'cap', x1: 5, y1: 7 + sway, x2: 17, y2: 8, r1: .9, r2: 1.7, ramp: R.olive, pat: rings },
    { t: 'poly', pts: [[15, 7], [14 + sway, 3], [20, 6]], ramp: R.fin, alpha: .7 },
    { t: 'cap', x1: 17, y1: 8, x2: 27, y2: 6, r1: 1.7, r2: 2, ramp: R.olive, pat: rings },
    { t: 'ell', x: 28, y: 5.5, rx: 3, ry: 2.3, ramp: R.olive },
    { t: 'cap', x1: 30, y1: 5.5, x2: 37, y2: 5, r1: 1.1, r2: .8, ramp: R.tan },
    { t: 'eye', x: 29, y: 5, r: 1 },
  ] }
}

function yellowtailDamsel(f: number): Model {
  const flick = Math.sin(f / FRAMES * TAU)
  return { w: 22, h: 17, prims: [
    { t: 'poly', pts: [[8, 8], [2, 4 + flick], [2, 12 + flick], [8, 10]], ramp: R.lemon },
    { t: 'poly', pts: [[7, 7], [8, 3], [13, 2], [17, 4], [18, 7]], ramp: R.royal },
    { t: 'poly', pts: [[8, 11], [9, 15], [16, 12]], ramp: R.navy },
    { t: 'ell', x: 13, y: 8.5, rx: 6.7, ry: 5.1, ramp: R.royal, gloss: .55 },
    { t: 'poly', pts: [[14, 9], [10 + flick, 12], [13, 11]], ramp: R.fin },
    { t: 'eye', x: 17, y: 7, r: 1.25 },
  ] }
}

function yellowtailFusilier(f: number): Model {
  const flick = Math.sin(f / FRAMES * TAU)
  return { w: 29, h: 15, prims: [
    { t: 'poly', pts: [[9, 7], [2, 2 + flick], [4, 7 + flick], [1, 13 + flick], [9, 9]], ramp: R.lemon },
    { t: 'poly', pts: [[9, 6], [15, 2], [20, 3], [21, 6]], ramp: R.lemon },
    { t: 'ell', x: 17, y: 8, rx: 10, ry: 4.2, ramp: R.royal, gloss: .4,
      pat: s => s.py < 6.8 && s.px < 21 ? { ramp: R.lemon } : undefined },
    { t: 'poly', pts: [[18, 8], [13 + flick, 11], [17, 10]], ramp: R.fin },
    { t: 'eye', x: 23, y: 7, r: 1.2 },
  ] }
}

function anthias(f: number): Model {
  const flick = Math.sin(f / FRAMES * TAU)
  return { w: 24, h: 15, prims: [
    { t: 'poly', pts: [[8, 8], [1, 2 + flick], [4, 8 + flick], [1, 13 + flick], [8, 9]], ramp: R.orange },
    { t: 'poly', pts: [[8, 7], [13, 3], [17, 2], [18, 7]], ramp: R.gold },
    { t: 'ell', x: 14, y: 8, rx: 8, ry: 4.1, ramp: R.orange, gloss: .45,
      pat: s => s.v > .48 ? { ramp: R.gold } : undefined },
    { t: 'cap', x1: 19, y1: 7, x2: 16, y2: 10, r1: .65, r2: .65, ramp: R.jelly },
    { t: 'poly', pts: [[14, 9], [10 + flick, 13], [16, 10]], ramp: R.gold },
    { t: 'eye', x: 19, y: 7, r: 1.2 },
  ] }
}

function moorishIdol(f: number): Model {
  const wave = Math.sin(f / FRAMES * TAU)
  return { w: 29, h: 26, prims: [
    { t: 'poly', pts: [[9, 15], [2, 11 + wave], [3, 19 + wave]], ramp: R.black },
    { t: 'cap', x1: 17, y1: 9, x2: 12, y2: 4, r1: 1.8, r2: 1.1, ramp: R.white },
    { t: 'cap', x1: 12, y1: 4, x2: 3, y2: 3 + wave * 2, r1: 1.1, r2: .6, ramp: R.white },
    { t: 'poly', pts: [[10, 18], [8, 24], [17, 20]], ramp: R.gold },
    { t: 'ell', x: 16, y: 15, rx: 9, ry: 8, ramp: R.white, gloss: .4,
      pat: s => {
        const band = s.u + .2 * s.v
        if (band < -.48 || (band > .16 && band < .55)) return { ramp: R.black }
        if (band < -.05) return { ramp: R.gold }
        return undefined
      } },
    { t: 'cap', x1: 22, y1: 16, x2: 26, y2: 17, r1: 1.8, r2: 1, ramp: R.cream },
    { t: 'eye', x: 22, y: 13, r: 1.2 },
  ] }
}

function horseshoeCrab(f: number): Model {
  const step = Math.sin(f / FRAMES * TAU)
  const prims: Prim[] = [
    { t: 'cap', x1: 15, y1: 10, x2: 1, y2: 12 + step, r1: 1.5, r2: .5, ramp: R.brown },
  ]
  for (let i = 0; i < 4; i++) {
    const x = 17 + 3 * i
    prims.push({ t: 'cap', x1: x, y1: 12, x2: x - 2 + (i % 2 ? step : -step), y2: 16, r1: 1, r2: .6, ramp: R.brown })
  }
  prims.push(
    { t: 'poly', pts: [[12, 9], [19, 5], [23, 8], [21, 14], [17, 13], [14, 15]], ramp: R.shellRim },
    { t: 'ell', x: 26, y: 9, rx: 9, ry: 6, ramp: R.olive, gloss: .35 },
    { t: 'poly', pts: [[22, 10], [18, 15], [28, 13]], ramp: R.olive },
    { t: 'eye', x: 29, y: 7, r: 1 },
  )
  return { w: 37, h: 18, prims }
}

function fireGoby(f: number): Model {
  const sway = Math.sin(f / FRAMES * TAU)
  return { w: 26, h: 19, prims: [
    { t: 'poly', pts: [[7, 12], [1, 8 + sway], [2, 15 + sway]], ramp: R.red },
    { t: 'cap', x1: 16, y1: 10, x2: 13 + sway * 2, y2: 1, r1: 1.4, r2: .7, ramp: R.cream },
    { t: 'poly', pts: [[9, 11], [6, 7], [14, 10]], ramp: R.orange },
    { t: 'ell', x: 14, y: 12, rx: 9.5, ry: 3.4, ramp: R.white, gloss: .45,
      pat: s => s.u < -.45 ? { ramp: R.red } : s.u < -.05 ? { ramp: R.orange } : undefined },
    { t: 'poly', pts: [[16, 13], [12 + sway, 17], [18, 14]], ramp: R.fin, alpha: .8 },
    { t: 'eye', x: 20, y: 11, r: 1.2 },
  ] }
}

function bandedShrimp(f: number): Model {
  const stride = Math.sin(f / FRAMES * TAU)
  const bands = (s: Sample) => Math.floor(s.px / 3) % 2 ? { ramp: R.red } : undefined
  const prims: Prim[] = []
  for (let i = 0; i < 4; i++) {
    const x = 8 + i * 2
    prims.push({ t: 'cap', x1: x, y1: 11, x2: x - 2 + (i % 2 ? stride : -stride), y2: 16, r1: .9, r2: .5, ramp: R.white })
  }
  prims.push(
    { t: 'poly', pts: [[2, 8], [7, 11], [2, 13]], ramp: R.red },
    { t: 'cap', x1: 5, y1: 11, x2: 14, y2: 9, r1: 1.4, r2: 3, ramp: R.white, pat: bands },
    { t: 'ell', x: 16, y: 9, rx: 4, ry: 2.8, ramp: R.white, pat: bands },
    { t: 'cap', x1: 14, y1: 11, x2: 22, y2: 13 + stride, r1: 1.2, r2: 1.6, ramp: R.white, pat: bands },
    { t: 'cap', x1: 18, y1: 8, x2: 27, y2: 2 + stride, r1: .65, r2: .5, ramp: R.white },
    { t: 'cap', x1: 18, y1: 8, x2: 29, y2: 6 - stride, r1: .65, r2: .5, ramp: R.white },
    { t: 'eye', x: 18, y: 7, r: 1 },
  )
  return { w: 31, h: 18, prims }
}

function clione(f: number): Model {
  const beat = Math.sin(f / FRAMES * TAU)
  const spread = 7 + beat * 2
  const tipY = 10 - beat * 4
  const prims: Prim[] = []
  for (const side of [-1, 1]) {
    prims.push({ t: 'poly', pts: [[11, 10], [11 + side * spread, tipY], [11 + side * (spread - 1), tipY + 3], [11, 14]], ramp: R.fin, alpha: .76 })
  }
  prims.push(
    { t: 'cap', x1: 11, y1: 10, x2: 10 + beat, y2: 20, r1: 3.3, r2: .8, ramp: R.white, alpha: .76 },
    { t: 'ell', x: 11, y: 8, rx: 3.2, ry: 3.8, ramp: R.fin, alpha: .85 },
    { t: 'ell', x: 11, y: 11, rx: 1.4, ry: 2.5, ramp: R.orange },
    { t: 'cap', x1: 9, y1: 6, x2: 8, y2: 3, r1: 1.2, r2: .7, ramp: R.orange },
    { t: 'cap', x1: 13, y1: 6, x2: 14, y2: 3, r1: 1.2, r2: .7, ramp: R.orange },
  )
  return { w: 23, h: 23, prims }
}

export function hermit(f: number, hidden = false): Model {
  const shell: Prim[] = [
    { t: 'ell', x: 9, y: 8, rx: 8, ry: 7, ramp: R.tan },
    { t: 'ell', x: 8, y: 8, rx: 4.5, ry: 4, ramp: R.shellRim },
    { t: 'ell', x: 9, y: 8, rx: 2, ry: 2, ramp: R.tan },
  ]
  if (hidden) return { w: 27, h: 19, prims: shell }
  const stride = Math.sin(f / 4 * TAU) * 2
  const prims: Prim[] = []
  for (let i = 0; i < 3; i++) {
    const x = 11 + i * 3
    prims.push({ t: 'cap', x1: x, y1: 12, x2: x - 2 + (i % 2 ? stride : -stride), y2: 17, r1: 1.6, r2: .8, ramp: R.crab })
  }
  prims.push(
    { t: 'ell', x: 15, y: 12, rx: 6, ry: 3, ramp: R.orange },
    ...shell,
    { t: 'cap', x1: 18, y1: 11, x2: 20, y2: 7, r1: 1.2, r2: 1, ramp: R.orange },
    { t: 'eye', x: 20, y: 7, r: 1.2 },
    { t: 'ell', x: 22, y: 12 + stride / 2, rx: 3, ry: 2, ramp: R.crab },
  )
  return { w: 27, h: 19, prims }
}

export const FRAMES = 4

export function creatureModel(id: SpeciesId, f: number): Model {
  switch (id) {
    case 'clown': return clown(f)
    case 'neon': return neon(f)
    case 'angel': return angel(f)
    case 'tang': return tang(f)
    case 'puffer': return puffer(f)
    case 'seahorse': return seahorse(f)
    case 'jelly': return jelly(f)
    case 'crab': return crabModel(f, false)
    case 'eel': return eel(f)
    case 'splendidEel': return eel(f, true)
    case 'turtle': return turtle(f)
    case 'shark': return shark(f)
    case 'octopus': return octopus(f)
    case 'squid': return squid(f)
    case 'fireflySquid': return squid(f, true)
    case 'moray': return moray(f)
    case 'ray': return ray(f)
    case 'sunfish': return sunfish(f)
    case 'butterfly': return butterfly(f)
    case 'boxfish': return boxfish(f)
    case 'lionfish': return lionfish(f)
    case 'dolphin': return dolphin(f)
    case 'penguin': return penguin(f)
    case 'yellowtailDamsel': return yellowtailDamsel(f)
    case 'yellowtailFusilier': return yellowtailFusilier(f)
    case 'sandDollar': return sandDollar(f)
    case 'nautilus': return nautilus(f)
    case 'pipefish': return pipefish(f)
    case 'anthias': return anthias(f)
    case 'moorishIdol': return moorishIdol(f)
    case 'horseshoeCrab': return horseshoeCrab(f)
    case 'fireGoby': return fireGoby(f)
    case 'bandedShrimp': return bandedShrimp(f)
    case 'clione': return clione(f)
    case 'hermit': return hermit(f)
    case 'sardine': return sardine(f)
    case 'nudibranch': {
      const sway = Math.sin(f / FRAMES * TAU)
      return { w: 24, h: 14, prims: [
        { t: 'ell', x: 12, y: 9, rx: 10, ry: 3.5, ramp: R.gold },
        { t: 'ell', x: 12, y: 8, rx: 9, ry: 3, ramp: R.royal },
        { t: 'cap', x1: 7, y1: 7, x2: 5 + sway, y2: 4, r1: 2, r2: 1, ramp: R.orange },
        { t: 'cap', x1: 16, y1: 7, x2: 16 + sway, y2: 3, r1: 1, r2: 1, ramp: R.orange },
        { t: 'cap', x1: 19, y1: 7, x2: 20 + sway, y2: 4, r1: 1, r2: 1, ramp: R.orange },
      ] }
    }
    case 'starfish': return starfish(f)
  }
}
