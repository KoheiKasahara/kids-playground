// どうぶつ・き・えさ などの もけい（だえんたいの くみあわせ）。
// +X が まえ、+Y が うえ、あしもとが 原点。1 が 1マスの 大きさ。
// ポーズ（あるく・たべる・ねる など）と じかん（0〜1）で すこしずつ かたちを かえて アニメに する。

import { hash3, makeRamp, valueNoise3 } from './pixel'
import { I3, mulM, rotX, rotY, rotZ, apply, add, sub, norm, type Decal, type M3, type Material, type Model, type Prim, type V3 } from './sprite3d'
import type { SpeciesId, ObjectKind, FoodKind } from './data'

export type Pose = 'idle' | 'walk' | 'eat' | 'sleep' | 'act' | 'swim' | 'fly'

const TAU = Math.PI * 2
const deg = (d: number) => d * Math.PI / 180

// ---------------- もけいを くみたてる どうぐ ----------------

class Builder {
  prims: Prim[] = []
  decals: Decal[] = []

  e(c: V3, r: V3, mat: string, o: { m?: M3; fuzz?: number; bump?: number } = {}) {
    this.prims.push({ c, r, mat, m: o.m, fuzz: o.fuzz, bump: o.bump })
    return this
  }

  /** だえんたいの 表面（dir の むき）に め などを つける。 */
  mark(c: V3, r: V3, dir: V3, kind: Decal['kind'], color?: string, m: M3 = I3) {
    const d = norm(apply(transpose(m), dir))
    const local: V3 = [d[0] * r[0], d[1] * r[1], d[2] * r[2]]
    this.decals.push({ p: add(c, apply(m, local)), kind, color })
    return this
  }

  /** pivot を 中心に まわした グループ。 */
  group(pivot: V3, m: M3, fn: (b: Builder) => void, move: V3 = [0, 0, 0]) {
    const sub2 = new Builder()
    fn(sub2)
    const tf = (p: V3) => add(add(pivot, apply(m, sub(p, pivot))), move)
    for (const p of sub2.prims) this.prims.push({ ...p, c: tf(p.c), m: mulM(m, p.m ?? I3) })
    for (const d of sub2.decals) this.decals.push({ ...d, p: tf(d.p) })
    return this
  }

  /** hip から したへ のびる あし。swing は まえに ふる 角度。 */
  leg(hip: V3, len: number, r: number, swing: number, mat: string, foot?: string, footK = 1.15) {
    const m = rotZ(swing)
    const down = (k: number): V3 => add(hip, apply(m, [0, -k, 0]))
    this.e(down(len * .45), [r, len * .5 + r * .2, r], mat, { m })
    if (foot) this.e(down(len - r * .45), [r * footK, r * .62, r * footK * .95], foot, { m })
    return this
  }

  model(mats: Record<string, Material>): Model {
    return { prims: this.prims, decals: this.decals, mats }
  }
}

function transpose(m: M3): M3 {
  return [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]]
}

const ramp = (base: string, contrast = 1): readonly string[] => makeRamp(base, contrast)
const mat = (base: string, extra: Partial<Material> = {}, contrast = 1): Material => ({ ramp: ramp(base, contrast), ...extra })

// ---------------- 四つあしの どうぶつの ほね組み ----------------

type QuadSpec = {
  body: { c: V3; r: V3 }
  chest?: { c: V3; r: V3 }
  hind?: { c: V3; r: V3 }
  hipY: number
  legLen: number
  legR: number
  fx: number
  bx: number
  lz: number
  legMat: string
  footMat?: string
  footK?: number
  /** くびの つけね（あたまを まわす 中心）。 */
  pivot: V3
  head: (b: Builder, o: { closed: boolean; open: boolean }) => void
  tail?: (b: Builder, wag: number) => void
  eatAngle: number
  stride?: number
  bodyMat?: string
  /** ねる とき あたまを どれだけ さげるか。 */
  sleepHead?: number
}

function quad(spec: QuadSpec, pose: Pose, t: number) {
  const b = new Builder()
  const walk = pose === 'walk'
  const sleep = pose === 'sleep'
  const s = Math.sin(t * TAU)
  const swing = walk ? s * deg(spec.stride ?? 28) : 0
  const bob = walk ? Math.abs(Math.cos(t * TAU)) * .025 : pose === 'idle' ? Math.sin(t * TAU) * .006 : 0
  const drop = sleep ? spec.hipY - spec.legR * 1.6 : 0
  const lift: V3 = [0, bob - drop, 0]
  const bm = spec.bodyMat ?? 'body'
  const mv = (c: V3): V3 => add(c, lift)

  // あし（おくの あしから）
  const legs: [number, number, number][] = [
    [spec.fx, -spec.lz, swing], [spec.bx, -spec.lz, -swing], [spec.fx, spec.lz, -swing], [spec.bx, spec.lz, swing],
  ]
  for (const [x, z, sw] of legs) {
    if (sleep) {
      // おりたたんで からだの したへ。
      const front = x > 0
      b.leg([x + (front ? .02 : -.08), spec.legR * 1.1, z], spec.legLen * .62, spec.legR, deg(front ? 84 : 76), spec.legMat, spec.footMat, spec.footK)
    } else b.leg([x, spec.hipY + bob, z], spec.legLen + (walk ? .0 : 0), spec.legR, sw, spec.legMat, spec.footMat, spec.footK)
  }
  const breath = pose === 'idle' || sleep ? 1 + Math.sin(t * TAU) * .025 : 1
  b.e(mv(spec.body.c), [spec.body.r[0], spec.body.r[1] * breath, spec.body.r[2] * breath], bm)
  if (spec.chest) b.e(mv(spec.chest.c), spec.chest.r, bm)
  if (spec.hind) b.e(mv(spec.hind.c), spec.hind.r, bm)
  if (spec.tail) {
    const wag = pose === 'act' ? Math.sin(t * TAU * 2) : Math.sin(t * TAU) * (walk ? .6 : 1)
    b.group([0, 0, 0], I3, bb => spec.tail!(bb, sleep ? -.6 : wag), lift)
  }
  // あたま
  let angle: number
  if (pose === 'eat') angle = spec.eatAngle + Math.sin(t * TAU * 2) * deg(3)
  else if (sleep) angle = -(spec.sleepHead ?? deg(18))
  else if (pose === 'act') angle = deg(18) + Math.sin(t * TAU) * deg(4)
  else if (walk) angle = Math.cos(t * TAU * 2) * deg(2.5)
  else angle = Math.sin(t * TAU) * deg(2)
  b.group(spec.pivot, rotZ(angle), bb => spec.head(bb, { closed: sleep, open: pose === 'act' }), lift)
  return b
}

// ---------------- もよう ----------------

function stripes(freq: number, width: number, seed: number) {
  return (p: V3) => {
    const wob = (valueNoise3(p[0] * 3, p[1] * 3, p[2] * 3, seed) - .5) * 1.4
    const v = Math.sin((p[0] + p[1] * .25) * freq + wob)
    return v > 1 - width
  }
}

/** キリンの あみめ（3D の ボロノイ）。さかいめの 線なら true。 */
function giraffeLine(p: V3) {
  const k = 5.2
  const x = p[0] * k, y = p[1] * k, z = p[2] * k
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z)
  let d1 = 9, d2 = 9
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) {
    const cx = xi + a + hash3(xi + a, yi + b, zi + c, 1) * .8 + .1
    const cy = yi + b + hash3(xi + a, yi + b, zi + c, 2) * .8 + .1
    const cz = zi + c + hash3(xi + a, yi + b, zi + c, 3) * .8 + .1
    const d = Math.hypot(x - cx, y - cy, z - cz)
    if (d < d1) { d2 = d1; d1 = d } else if (d < d2) d2 = d
  }
  return d2 - d1 < .2
}

// ---------------- どうぶつ ----------------

function lion(pose: Pose, t: number, tiger = false) {
  const body = tiger ? 'body' : 'body'
  const spec: QuadSpec = {
    body: { c: [-.02, .56, 0], r: [.46, .24, .22] },
    chest: { c: [.28, .58, 0], r: [.24, .25, .22] },
    hind: { c: [-.3, .57, 0], r: [.22, .24, .215] },
    hipY: .5, legLen: .48, legR: .075, fx: .3, bx: -.32, lz: .12,
    legMat: 'body', footMat: 'paw', footK: 1.25,
    pivot: [.42, .7, 0], eatAngle: -deg(38), stride: 26, bodyMat: body,
    head: (b, o) => {
      if (!tiger) b.e([.5, .78, 0], [.23, .29, .3], 'mane', { fuzz: .55, bump: .5 })
      const face: V3 = [tiger ? .56 : .62, .79, 0], fr: V3 = tiger ? [.2, .19, .2] : [.17, .17, .17]
      b.e(face, fr, tiger ? 'face' : 'body')
      if (tiger) {
        b.e([.5, .72, 0], [.12, .14, .22], 'face')
      }
      const mz: V3 = [face[0] + fr[0] * .78, .71, 0], mr: V3 = [.1, .08, .1]
      b.e(mz, mr, 'muzzle')
      if (o.open) b.e([mz[0] + .02, .63, 0], [.07, .045, .07], 'mouth')
      b.mark(mz, mr, [.8, .7, 0], 'dot', '#3a1a1a')
      const ear = (z: number) => b.e([face[0] - .05, face[1] + fr[1] * .95, z], [.055, .06, .04], tiger ? 'face' : 'ear')
      ear(-.13); ear(.13)
      for (const z of [-.5, .5]) b.mark(face, fr, [.72, .28, z], o.closed ? 'closedEye' : 'eye')
    },
    tail: (b, wag) => {
      b.group([-.46, .64, 0], mulM(rotY(wag * .35), rotZ(deg(35 + wag * 10))), bb => {
        bb.e([-.66, .64, 0], [.2, .035, .035], 'body')
        bb.e([-.86, .64, 0], [.06, .06, .06], tiger ? 'tailTip' : 'mane', { fuzz: tiger ? 0 : .3 })
      })
    },
  }
  const b = quad(spec, pose, t)
  const mats: Record<string, Material> = tiger ? {
    body: mat('#e88a2c', { pattern: (p, n) => {
      if (n[1] < -.35 || p[1] < .42) return 'belly'
      return stripes(24, .55, 4)(p) ? 'stripe' : null
    } }),
    face: mat('#ec9234', { pattern: (p, n) => (n[1] < -.2 || (p[0] > .62 && p[1] < .78)) ? 'belly' : stripes(40, .4, 9)([p[1] * 1.2, p[0], p[2]]) && p[1] > .8 ? 'stripe' : null }),
    belly: mat('#f4ead8'),
    stripe: mat('#2a1c24', {}, .6),
    muzzle: mat('#f4ead8'),
    paw: mat('#f0e2cc'),
    tailTip: mat('#2a1c24', {}, .6),
    mouth: mat('#b83a4a'),
  } : {
    body: mat('#dca659', { pattern: (_p, n) => n[1] < -.45 ? 'belly' : null }),
    belly: mat('#f0d7a0'),
    mane: mat('#a4521e', {}, 1.1),
    muzzle: mat('#f6e6c0'),
    paw: mat('#e8c68a'),
    ear: mat('#c68e48'),
    mouth: mat('#b83a4a'),
  }
  return b.model(mats)
}

function elephant(pose: Pose, t: number) {
  const b = quad({
    body: { c: [-.05, .82, 0], r: [.55, .4, .36] },
    hind: { c: [-.38, .8, 0], r: [.28, .36, .33] },
    chest: { c: [.25, .84, 0], r: [.3, .38, .34] },
    hipY: .62, legLen: .62, legR: .13, fx: .28, bx: -.36, lz: .19,
    legMat: 'body', footMat: 'toe', footK: 1.08,
    pivot: [.48, 1.02, 0], eatAngle: -deg(18), stride: 18, sleepHead: deg(10),
    head: (b, o) => {
      const head: V3 = [.66, 1.08, 0], hr: V3 = [.3, .31, .29]
      b.e(head, hr, 'body')
      // みみ（うすい だえん）
      const earM = (z: number) => rotX(z > 0 ? deg(-12) : deg(12))
      for (const z of [-1, 1]) b.e([.52, 1.12, z * .3], [.22, .28, .05], 'ear', { m: earM(z) })
      // はな（3つの つぶで カーブ）
      const up = o.open ? 1 : 0
      const trunk: [V3, number][] = up
        ? [[[.9, 1.0, 0], .1], [[1.02, 1.1, 0], .08], [[1.1, 1.24, 0], .065]]
        : [[[.9, .92, 0], .1], [[.96, .74, 0], .085], [[.98, .56, 0], .07]]
      for (const [c, r] of trunk) b.e(c, [r, r * 1.25, r], 'body')
      for (const z of [-1, 1]) b.e([.86, .86, z * .12], [.1, .03, .03], 'tusk', { m: rotZ(deg(-30)) })
      for (const z of [-.55, .55]) b.mark(head, hr, [.7, .35, z], o.closed ? 'closedEye' : 'eye')
    },
    tail: (b, wag) => {
      b.group([-.62, .92, 0], mulM(rotY(wag * .3), rotZ(deg(70))), bb => {
        bb.e([-.76, .92, 0], [.16, .025, .025], 'body')
        bb.e([-.93, .92, 0], [.035, .04, .035], 'toe')
      })
    },
  }, pose, t)
  return b.model({
    body: mat('#9aa0b4', { pattern: (_p, n) => n[1] < -.5 ? 'under' : null }),
    under: mat('#7c8098'),
    ear: mat('#a8a2bc'),
    tusk: mat('#fff6e4'),
    toe: mat('#5e6070'),
  })
}

function giraffe(pose: Pose, t: number) {
  const b = quad({
    body: { c: [0, 1.28, 0], r: [.44, .26, .2] },
    chest: { c: [.24, 1.3, 0], r: [.24, .28, .2] },
    hipY: 1.2, legLen: 1.2, legR: .065, fx: .26, bx: -.3, lz: .11,
    legMat: 'gleg', footMat: 'hoof', footK: 1.1,
    pivot: [.34, 1.42, 0], eatAngle: -deg(88), stride: 22, sleepHead: deg(40),
    head: (b, o) => {
      // ながい くび
      b.e([.52, 1.9, 0], [.12, .52, .1], 'body', { m: rotZ(deg(-24)) })
      b.e([.58, 1.7, 0], [.05, .42, .03], 'maneG', { m: rotZ(deg(-24)) })
      b.group([.72, 2.36, 0], rotZ(deg(-10)), bb => {
        const head: V3 = [.76, 2.38, 0], hr: V3 = [.15, .13, .12]
        bb.e(head, hr, 'bodyHead')
        bb.e([.92, 2.32, 0], [.1, .08, .085], 'muzzle')
        bb.mark([.92, 2.32, 0], [.1, .08, .085], [.9, .3, .3], 'dot', '#3a2418')
        for (const z of [-1, 1]) {
          bb.e([.72, 2.52, z * .05], [.02, .07, .02], 'hoof')
          bb.e([.72, 2.6, z * .05], [.03, .03, .03], 'hoof')
          bb.e([.66, 2.46, z * .13], [.07, .03, .025], 'bodyHead', { m: rotY(z * deg(-20)) })
        }
        for (const z of [-.55, .55]) bb.mark(head, hr, [.55, .4, z], o.closed ? 'closedEye' : 'eye')
      })
    },
    tail: (b, wag) => {
      b.group([-.42, 1.38, 0], mulM(rotY(wag * .3), rotZ(deg(70))), bb => {
        bb.e([-.58, 1.38, 0], [.18, .025, .025], 'body')
        bb.e([-.78, 1.38, 0], [.04, .06, .04], 'maneG')
      })
    },
  }, pose, t)
  const pattern = (p: V3, n: V3) => (n[1] < -.6 ? null : giraffeLine(p) ? null : 'spot')
  return b.model({
    body: mat('#f6dca0', { pattern }),
    gleg: mat('#f6dca0', { flat: .55, pattern: (p, n) => p[1] > .95 ? pattern(p, n) : null }),
    bodyHead: mat('#f6dca0'),
    spot: mat('#c8703a'),
    maneG: mat('#8c4a26'),
    muzzle: mat('#e8c890'),
    hoof: mat('#5a3a2a'),
  })
}

function zebra(pose: Pose, t: number) {
  const b = quad({
    body: { c: [0, .72, 0], r: [.44, .22, .2] },
    chest: { c: [.26, .74, 0], r: [.22, .24, .19] },
    hind: { c: [-.28, .74, 0], r: [.2, .23, .19] },
    hipY: .66, legLen: .64, legR: .06, fx: .28, bx: -.3, lz: .1,
    legMat: 'leg', footMat: 'hoof', footK: 1.1,
    pivot: [.38, .86, 0], eatAngle: -deg(48), stride: 26,
    head: (b, o) => {
      b.e([.5, 1.0, 0], [.1, .24, .09], 'body', { m: rotZ(deg(-35)) })
      b.e([.46, 1.06, 0], [.045, .22, .03], 'mane', { m: rotZ(deg(-35)) })
      const head: V3 = [.66, 1.16, 0], hr: V3 = [.2, .1, .09]
      b.group(head, rotZ(deg(-38)), bb => {
        bb.e(head, hr, 'face')
        bb.e([.82, 1.16, 0], [.08, .085, .085], 'nose')
        for (const z of [-1, 1]) bb.e([.56, 1.26, z * .06], [.03, .07, .025], 'face', { m: rotX(z * deg(15)) })
        for (const z of [-.5, .5]) bb.mark(head, hr, [.2, .5, z], o.closed ? 'closedEye' : 'eye')
      })
    },
    tail: (b, wag) => {
      b.group([-.44, .82, 0], mulM(rotY(wag * .3), rotZ(deg(65))), bb => {
        bb.e([-.58, .82, 0], [.16, .025, .025], 'body')
        bb.e([-.76, .82, 0], [.05, .06, .04], 'mane')
      })
    },
  }, pose, t)
  const st = stripes(30, .75, 3)
  return b.model({
    body: mat('#f4f2f0', { pattern: (p, n) => n[1] < -.7 ? null : st([p[0], p[1] * .6, p[2]]) ? 'stripe' : null }),
    face: mat('#f4f2f0', { pattern: p => st([p[1] * 1.4, p[0] * .3, p[2]]) ? 'stripe' : null }),
    leg: mat('#f4f2f0', { pattern: p => Math.sin(p[1] * 42) > .25 ? 'stripe' : null }),
    stripe: mat('#2c2638', {}, .5),
    mane: mat('#2c2638', {}, .5),
    nose: mat('#3c3440', {}, .6),
    hoof: mat('#3c3440', {}, .6),
  })
}

function hippo(pose: Pose, t: number) {
  const b = quad({
    body: { c: [-.05, .5, 0], r: [.56, .32, .34] },
    chest: { c: [.22, .5, 0], r: [.3, .31, .32] },
    hipY: .36, legLen: .36, legR: .11, fx: .26, bx: -.34, lz: .19,
    legMat: 'body', footMat: 'toe', footK: 1.02,
    pivot: [.44, .58, 0], eatAngle: -deg(16), stride: 16, sleepHead: deg(6),
    head: (b, o) => {
      const head: V3 = [.6, .62, 0], hr: V3 = [.26, .24, .25]
      b.e(head, hr, 'body')
      const snout: V3 = [.84, .52, 0], sr: V3 = [.2, .17, .24]
      b.group(o.open ? [.72, .56, 0] : [0, 0, 0], o.open ? rotZ(deg(22)) : I3, bb => {
        bb.e(snout, sr, 'snout')
        for (const z of [-1, 1]) bb.mark(snout, sr, [.6, .7, z * .4], 'dot', '#4a2a3a')
      })
      if (o.open) {
        b.e([.84, .42, 0], [.18, .08, .2], 'snout')
        b.e([.84, .48, 0], [.16, .06, .17], 'mouth')
        for (const z of [-1, 1]) b.e([.94, .5, z * .12], [.02, .04, .02], 'tooth')
      }
      for (const z of [-1, 1]) b.e([.54, .84, z * .15], [.045, .05, .04], 'ear')
      for (const z of [-.55, .55]) b.mark(head, hr, [.45, .65, z], o.closed ? 'closedEye' : 'eye')
    },
    tail: (b, wag) => b.e([-.62, .55 + wag * .02, wag * .04], [.06, .04, .04], 'body'),
  }, pose, t)
  return b.model({
    body: mat('#8c7ea8', { pattern: (_p, n) => n[1] < -.4 ? 'belly' : null }),
    belly: mat('#c69ab0'),
    snout: mat('#a898bc', { pattern: (_p, n) => n[1] < -.3 ? 'belly' : null }),
    ear: mat('#c69ab0'),
    toe: mat('#6a5e84'),
    mouth: mat('#d0607a'),
    tooth: mat('#fff8ec'),
  })
}

function panda(pose: Pose, t: number) {
  const b = quad({
    body: { c: [-.02, .5, 0], r: [.36, .28, .27] },
    hind: { c: [-.2, .48, 0], r: [.22, .26, .26] },
    hipY: .36, legLen: .36, legR: .1, fx: .2, bx: -.22, lz: .15,
    legMat: 'black', footMat: 'black', footK: 1.05,
    pivot: [.28, .62, 0], eatAngle: -deg(22), stride: 20, sleepHead: deg(10),
    head: (b, o) => {
      const head: V3 = [.46, .74, 0], hr: V3 = [.24, .22, .24]
      b.e(head, hr, 'white')
      b.e([.66, .68, 0], [.08, .07, .09], 'white')
      b.mark([.66, .68, 0], [.08, .07, .09], [.9, .4, 0], 'dot')
      for (const z of [-1, 1]) {
        b.e([.4, .94, z * .16], [.07, .07, .05], 'black')
        b.e([.6, .78, z * .1], [.06, .07, .05], 'black', { m: rotZ(deg(30)) })
        b.mark([.6, .78, z * .1], [.06, .07, .05], [.7, .1, z * .7], o.closed ? 'closedEye' : 'shine', o.closed ? '#f8f8f8' : '#f8f8f8')
      }
    },
    tail: (b) => b.e([-.4, .58, 0], [.06, .06, .06], 'white'),
  }, pose, t)
  return b.model({
    white: mat('#f2f0ec'),
    body: mat('#f2f0ec', { pattern: p => p[0] > -.02 && p[0] < .2 && p[1] > .32 ? 'black' : null }),
    black: mat('#34303e', {}, .6),
  })
}

function monkey(pose: Pose, t: number) {
  const b = quad({
    body: { c: [0, .42, 0], r: [.24, .17, .15] },
    hind: { c: [-.14, .42, 0], r: [.15, .17, .15] },
    hipY: .36, legLen: .38, legR: .05, fx: .16, bx: -.16, lz: .09,
    legMat: 'body', footMat: 'skin', footK: 1.1,
    pivot: [.2, .52, 0], eatAngle: -deg(30), stride: 30,
    head: (b, o) => {
      const head: V3 = [.32, .64, 0], hr: V3 = [.16, .15, .15]
      b.e(head, hr, 'body')
      const face: V3 = [.42, .62, 0], fr: V3 = [.09, .11, .1]
      b.e(face, fr, 'skin')
      b.e([.48, .56, 0], [.06, .045, .065], 'skin')
      for (const z of [-1, 1]) {
        b.e([.3, .66, z * .16], [.045, .06, .03], 'skin')
      }
      for (const z of [-.45, .45]) b.mark(face, fr, [.8, .45, z], o.closed ? 'closedEye' : 'eye')
      if (o.open) b.e([.51, .53, 0], [.03, .025, .035], 'mouth')
    },
    tail: (b, wag) => {
      b.group([-.22, .5, 0], rotY(wag * .3), bb => {
        bb.e([-.32, .62, 0], [.03, .14, .03], 'body', { m: rotZ(deg(30)) })
        bb.e([-.38, .8, 0], [.07, .03, .03], 'body', { m: rotZ(deg(-10)) })
        bb.e([-.3, .82, 0], [.03, .04, .03], 'body')
      })
    },
  }, pose, t)
  return b.model({
    body: mat('#8a5a36'),
    skin: mat('#f0c29a'),
    mouth: mat('#a03040'),
  })
}

function rabbit(pose: Pose, t: number) {
  const b = new Builder()
  const hop = pose === 'walk' ? Math.max(0, Math.sin(t * TAU)) * .16 : pose === 'act' ? Math.max(0, Math.sin(t * TAU)) * .3 : 0
  const sleep = pose === 'sleep'
  const stretch = pose === 'walk' ? Math.sin(t * TAU) * deg(10) : 0
  b.group([0, .2, 0], rotZ(stretch), bb => {
    const y = hop + (sleep ? -.04 : 0)
    bb.e([-.02, .2 + y, 0], [.22, .17, .17], 'body')
    bb.e([-.14, .18 + y, 0], [.16, .15, .16], 'body')
    for (const z of [-1, 1]) {
      bb.e([-.1, .06 + y, z * .1], [.12, .05, .05], 'body')
      bb.e([.12, .06 + y + (pose === 'walk' ? -.02 : 0), z * .07], [.05, .06, .04], 'body')
    }
    bb.e([-.25, .26 + y, 0], [.06, .06, .06], 'white')
    const eat = pose === 'eat' ? -deg(24) + Math.sin(t * TAU * 3) * deg(3) : sleep ? -deg(10) : 0
    bb.group([.1, .3 + y, 0], rotZ(eat), hb => {
      const head: V3 = [.2, .38 + y, 0], hr: V3 = [.13, .12, .12]
      hb.e(head, hr, 'body')
      hb.e([.3, .33 + y, 0], [.05, .045, .06], 'white')
      hb.mark([.3, .33 + y, 0], [.05, .045, .06], [.9, .5, 0], 'dot', '#d06080')
      const earTilt = sleep ? deg(-70) : deg(-8)
      for (const z of [-1, 1]) {
        hb.e([.16, .56 + y, z * .05], [.035, .15, .03], 'body', { m: mulM(rotZ(earTilt), rotX(z * deg(10))) })
        hb.e([.165, .56 + y, z * .058], [.018, .11, .018], 'earIn', { m: mulM(rotZ(earTilt), rotX(z * deg(10))) })
      }
      for (const z of [-.5, .5]) hb.mark(head, hr, [.6, .35, z], sleep ? 'closedEye' : 'eye')
    })
  })
  return b.model({
    body: mat('#e8dcd0', { pattern: (_p, n) => n[1] < -.5 ? 'white' : null }),
    white: mat('#fbf8f2'),
    earIn: mat('#f0a8b8'),
  })
}

function penguin(pose: Pose, t: number) {
  const b = new Builder()
  const swim = pose === 'swim'
  const walk = pose === 'walk'
  const roll = walk ? Math.sin(t * TAU) * deg(10) : 0
  const flap = pose === 'act' ? Math.sin(t * TAU * 3) * deg(40) : walk ? deg(10) : swim ? Math.sin(t * TAU) * deg(20) : deg(4)
  const sleep = pose === 'sleep'
  const tilt = swim ? rotZ(deg(-62)) : sleep ? rotZ(deg(-8)) : I3
  const base: V3 = swim ? [0, -.02, 0] : [0, 0, 0]
  b.group([0, .3, 0], mulM(tilt, rotX(roll)), bb => {
    bb.e([0, .32, 0], [.18, .3, .17], 'body')
    const head: V3 = [.02, .66, 0], hr: V3 = [.14, .13, .13]
    bb.e(head, hr, 'body')
    bb.e([.17, .63, 0], [.07, .03, .035], 'beak')
    for (const z of [-1, 1]) {
      bb.group([0, .52, z * .16], rotX(z * flap), fb => fb.e([-.02, .36, z * .17], [.05, .18, .025], 'body', { m: rotZ(deg(10)) }))
      if (!swim) bb.e([.08, .02, z * .07], [.08, .025, .05], 'beak')
      bb.mark(head, hr, [.62, .3, z * .55], sleep ? 'closedEye' : 'eye')
      bb.mark(head, hr, [.5, .15, z * .75], 'dot', '#f08aa0')
    }
  }, base)
  return b.model({
    body: mat('#384058', { pattern: (p, n) => (n[0] > .25 && p[1] < .68 && p[1] > .08) || (n[0] > .45 && p[1] < .74) ? 'belly' : null }, .7),
    belly: mat('#f8f6f0'),
    beak: mat('#f4a030'),
  })
}

function bear(pose: Pose, t: number) {
  const b = quad({
    body: { c: [-.04, .6, 0], r: [.44, .3, .28] },
    chest: { c: [.22, .62, 0], r: [.26, .3, .27] },
    hind: { c: [-.3, .6, 0], r: [.24, .29, .27] },
    hipY: .46, legLen: .46, legR: .11, fx: .26, bx: -.3, lz: .16,
    legMat: 'body', footMat: 'paw', footK: 1.1,
    pivot: [.4, .72, 0], eatAngle: -deg(30), stride: 22, sleepHead: deg(14),
    head: (b, o) => {
      const head: V3 = [.56, .84, 0], hr: V3 = [.22, .21, .22]
      b.e(head, hr, 'body', { fuzz: .2 })
      const mz: V3 = [.74, .78, 0], mr: V3 = [.1, .08, .1]
      b.e(mz, mr, 'muzzle')
      b.mark(mz, mr, [.85, .55, 0], 'dot', '#2a1a14')
      if (o.open) b.e([.78, .7, 0], [.06, .04, .06], 'mouth')
      for (const z of [-1, 1]) {
        b.e([.48, 1.02, z * .14], [.06, .06, .04], 'body')
        b.e([.5, 1.02, z * .14], [.035, .035, .03], 'muzzle')
      }
      for (const z of [-.5, .5]) b.mark(head, hr, [.75, .35, z], o.closed ? 'closedEye' : 'eye')
    },
    tail: (b) => b.e([-.54, .7, 0], [.06, .06, .06], 'body'),
  }, pose, t)
  return b.model({
    body: mat('#8a5a3a', { pattern: (_p, n) => n[1] < -.5 ? 'under' : null }),
    under: mat('#6e4630'),
    muzzle: mat('#e2c29a'),
    paw: mat('#5a3826'),
    mouth: mat('#b83a4a'),
  })
}

function kangaroo(pose: Pose, t: number) {
  const b = new Builder()
  const hop = pose === 'walk' ? Math.max(0, Math.sin(t * TAU)) * .2 : pose === 'act' ? Math.max(0, Math.sin(t * TAU)) * .34 : 0
  const sleep = pose === 'sleep'
  const lean = pose === 'walk' ? -deg(24) - Math.sin(t * TAU) * deg(8) : pose === 'eat' ? -deg(40) : sleep ? -deg(8) : 0
  const y = hop + (sleep ? -.08 : 0)
  // しっぽ（じめんに つく）と おおきな あしは グループの そと。
  b.e([-.36, .14 + y * .6, 0], [.26, .06, .06], 'body', { m: rotZ(deg(14)) })
  for (const z of [-1, 1]) {
    b.e([.04, .04 + y, z * .1], [.18, .04, .05], 'body')
    b.e([-.06, .2 + y, z * .12], [.14, .14, .08], 'body', { m: rotZ(deg(-30)) })
  }
  b.group([-.04, .2 + y, 0], rotZ(lean), bb => {
    bb.e([-.02, .44 + y, 0], [.16, .28, .16], 'body')
    const head: V3 = [.06, .82 + y, 0], hr: V3 = [.11, .1, .1]
    const arm = pose === 'act' ? deg(-50) : deg(-20)
    for (const z of [-1, 1]) bb.e([.14, .52 + y, z * .08], [.03, .1, .03], 'body', { m: rotZ(arm) })
    bb.group([.02, .72 + y, 0], rotZ(pose === 'eat' ? -deg(30) : 0), hb => {
      hb.e(head, hr, 'body')
      hb.e([.18, .79 + y, 0], [.08, .055, .06], 'muzzle')
      hb.mark([.18, .79 + y, 0], [.08, .055, .06], [.9, .4, 0], 'dot', '#2a1a14')
      const earTilt = sleep ? deg(-60) : deg(-14)
      for (const z of [-1, 1]) {
        hb.e([.0, .96 + y, z * .06], [.035, .09, .025], 'body', { m: mulM(rotZ(earTilt), rotX(z * deg(18))) })
        hb.e([.005, .96 + y, z * .066], [.018, .06, .015], 'earIn', { m: mulM(rotZ(earTilt), rotX(z * deg(18))) })
      }
      for (const z of [-.5, .5]) hb.mark(head, hr, [.6, .35, z], sleep ? 'closedEye' : 'eye')
    })
  })
  return b.model({
    body: mat('#c88a5a', { pattern: (_p, n) => n[0] > .55 && n[1] < .3 ? 'belly' : null }),
    belly: mat('#f0d4b0'),
    muzzle: mat('#e0b088'),
    earIn: mat('#e8a0a0'),
  })
}

function crocodile(pose: Pose, t: number) {
  const b = quad({
    body: { c: [-.05, .24, 0], r: [.5, .12, .2] },
    chest: { c: [.3, .24, 0], r: [.22, .11, .18] },
    hipY: .2, legLen: .2, legR: .055, fx: .3, bx: -.32, lz: .2,
    legMat: 'body', footMat: 'body', footK: 1.3,
    pivot: [.48, .26, 0], eatAngle: -deg(10), stride: 30, sleepHead: deg(2),
    head: (b, o) => {
      const head: V3 = [.6, .28, 0], hr: V3 = [.14, .1, .14]
      b.e(head, hr, 'body')
      b.group([.6, .26, 0], o.open ? rotZ(deg(28)) : I3, bb => {
        bb.e([.88, .27, 0], [.24, .045, .1], 'body')
        for (const z of [-1, 1]) for (const x of [.74, .86, .98]) bb.e([x, .23, z * .085], [.012, .02, .012], 'tooth')
        bb.mark([1.08, .27, 0], [.06, .045, .08], [.6, .8, 0], 'dot', '#1e2a1a')
      })
      b.e([.86, .2, 0], [.22, .035, .09], o.open ? 'mouth' : 'body')
      for (const z of [-1, 1]) {
        b.e([.6, .38, z * .07], [.04, .04, .04], 'body')
        b.mark([.6, .38, z * .07], [.04, .04, .04], [.6, .6, z * .5], o.closed ? 'closedEye' : 'eye')
      }
    },
    tail: (b, wag) => {
      b.group([-.5, .24, 0], rotY(wag * .4), bb => {
        bb.e([-.72, .2, 0], [.26, .08, .12], 'body')
        bb.e([-1.02, .16, 0], [.18, .05, .07], 'body')
      })
    },
  }, pose, t)
  return b.model({
    body: mat('#5a8a48', { pattern: (p, n) => n[1] < -.3 ? 'belly' : n[1] > .7 && Math.sin(p[0] * 40) > .5 ? 'scute' : null }),
    belly: mat('#c8d0a0'),
    scute: mat('#3e6634'),
    tooth: mat('#fff8ec'),
    mouth: mat('#d0607a'),
  })
}

function flamingo(pose: Pose, t: number) {
  const b = new Builder()
  const walk = pose === 'walk'
  const oneLeg = pose === 'sleep' || pose === 'act' || pose === 'idle'
  const swing = walk ? Math.sin(t * TAU) * deg(24) : 0
  const bob = walk ? Math.abs(Math.cos(t * TAU)) * .02 : 0
  const hip = .66 + bob
  b.leg([0, hip, -.05], .66, .022, swing, 'leg', 'leg', 1.6)
  if (oneLeg) b.group([0, hip, .05], rotZ(deg(70)), bb => {
    bb.e([0, hip - .14, .05], [.022, .15, .022], 'leg')
    bb.e([-.02, hip - .24, .05], [.022, .12, .022], 'leg', { m: rotZ(deg(-140)) })
  })
  else b.leg([0, hip, .05], .66, .022, -swing, 'leg', 'leg', 1.6)
  b.e([-.02, hip + .14, 0], [.22, .13, .13], 'body', { fuzz: .2 })
  b.e([-.22, hip + .16, 0], [.1, .06, .08], 'wing', { m: rotZ(deg(-20)) })
  for (const z of [-1, 1]) b.e([-.06, hip + .16, z * .11], [.15, .08, .03], 'wing', { m: rotZ(deg(-10)) })
  const sleep = pose === 'sleep'
  const eat = pose === 'eat'
  // くび（S じ）と あたま
  const neck: [V3, number][] = sleep
    ? [[[.12, hip + .22, 0], .04], [[.04, hip + .3, .06], .035]]
    : eat
      ? [[[.2, hip + .14, 0], .035], [[.3, hip, 0], .032], [[.34, hip - .2, 0], .03], [[.36, hip - .4, 0], .03]]
      : [[[.16, hip + .26, 0], .035], [[.12, hip + .42, 0], .032], [[.18, hip + .56, 0], .03], [[.14, hip + .68, 0], .03]]
  for (const [c, r] of neck) b.e(c, [r, r * 1.6, r], 'body')
  const head: V3 = sleep ? [-.04, hip + .3, .08] : eat ? [.38, hip - .52, 0] : [.18, hip + .78, 0]
  const hr: V3 = [.06, .05, .05]
  b.e(head, hr, 'body')
  const beakM = sleep ? rotZ(deg(160)) : eat ? rotZ(deg(-70)) : rotZ(deg(-35))
  b.group(head, beakM, bb => {
    bb.e([head[0] + .08, head[1], head[2]], [.05, .025, .025], 'beak')
    bb.e([head[0] + .13, head[1] - .01, head[2]], [.025, .02, .02], 'tip')
  })
  for (const z of [-.6, .6]) b.mark(head, hr, [.4, .4, z], sleep ? 'closedEye' : 'eye')
  return b.model({
    body: mat('#f49ab0'),
    wing: mat('#e8708e'),
    leg: mat('#e88aa0'),
    beak: mat('#f8eee4'),
    tip: mat('#2a2230', {}, .6),
  })
}

function owl(pose: Pose, t: number, snowy = false) {
  const b = new Builder()
  const flap = pose === 'fly' ? Math.cos(t * TAU) : 0
  b.e([0, .28, 0], [.16, .23, .18], 'brown')
  for (const side of [-1, 1]) {
    b.e([.04, .06, side * .085], [.09, .035, .045], 'gold')
    const spread = pose === 'fly' ? .22 : 0
    b.e([-.03, .31 + flap * .07, side * (.15 + spread)], [.12, .13, .045 + spread], 'wing')
  }
  const bob = pose === 'act' || pose === 'eat' ? .03 * Math.cos(t * TAU) : 0
  b.e([.035, .52 + bob, 0], [.17, .15, .19], 'brown')
  for (const side of [-1, 1]) {
    const c: V3 = [.15, .535 + bob, side * .089], r: V3 = [.075, .095, .083]
    b.e(c, r, 'cream')
    b.mark(c, r, [.95, .06, side * .3], pose === 'sleep' ? 'closedEye' : 'eye')
  }
  b.e([.215, .485 + bob, 0], [.052, .052, .035], 'gold')
  return b.model({ brown: mat(snowy ? '#f3f2ed' : '#9a7355'), wing: mat(snowy ? '#d0d3d4' : '#70533d'), cream: mat(snowy ? '#eed15f' : '#f5e4bf'), gold: mat(snowy ? '#605b55' : '#e6ae51') })
}

function swan(pose: Pose, t: number) {
  const b = new Builder()
  const beat = Math.cos(t * TAU)
  const bob = pose === 'swim' ? beat * .02 : 0
  b.e([-.035, .28 + bob, 0], [.32, .165, .19], 'white')
  b.e([-.31, .34 + bob, 0], [.145, .069, .10], 'feather', { m: rotZ(-deg(17)) })
  for (const side of [-1, 1]) {
    const spread = pose === 'act' ? .65 + .28 * beat : .07
    b.group([-.01, .32 + bob, side * .13], rotX(-side * spread), wing => {
      wing.e([-.08, .34 + bob, side * .22], [.235, .082, .12], 'feather')
      wing.e([-.19, .37 + bob, side * .30], [.185, .045, .09], 'white')
    })
    const step = pose === 'walk' || pose === 'swim' ? side * beat * .055 : 0
    b.e([step, .065, side * .10], [.095, .03, .055], 'dark')
  }
  const tilt = pose === 'eat' ? -90 : pose === 'sleep' ? 48 : beat * 3
  b.group([.18, .33 + bob, 0], rotZ(deg(tilt)), head => {
    head.e([.22, .46 + bob, 0], [.078, .17, .08], 'white', { m: rotZ(-deg(15)) })
    head.e([.22, .66 + bob, 0], [.064, .14, .067], 'white', { m: rotZ(deg(15)) })
    const c: V3 = [.25, .78 + bob, 0], r: V3 = [.105, .082, .082]
    head.e(c, r, 'white')
    head.e([.34, .76 + bob, 0], [.058, .047, .057], 'dark')
    head.e([.395, .744 + bob, 0], [.075, .028, .049], 'bill')
    for (const side of [-1, 1]) head.mark(c, r, [.57, .13, side * .81], pose === 'sleep' ? 'closedEye' : 'eye')
  })
  return b.model({ white: mat('#fffdf3'), feather: mat('#e2e4de'), dark: mat('#383b41'), bill: mat('#ef9248') })
}

function duck(pose: Pose, t: number) {
  const b = new Builder()
  const swim = pose === 'swim'
  const step = pose === 'walk' || swim ? Math.cos(t * TAU) : 0
  const bob = swim ? step * .018 : Math.abs(step) * .016
  b.e([0, .25 + bob, 0], [.245, .14, .15], 'white')
  b.e([-.22, .29 + bob, 0], [.11, .065, .085], 'cream', { m: rotZ(-deg(22)) })
  for (const side of [-1, 1]) {
    b.e([-.04, .28 + bob, side * .115], [.15, .08, .045], 'cream')
    b.e([.025 + side * step * .045, .055, side * .08], [.08, .027, .05], 'foot')
  }
  const angle = pose === 'eat' ? -deg(53) : pose === 'sleep' ? deg(30) : 0
  b.group([.13, .32 + bob, 0], rotZ(angle), head => {
    head.e([.15, .37 + bob, 0], [.075, .115, .08], 'white')
    const c: V3 = [.19, .45 + bob, 0], r: V3 = [.115, .11, .105]
    head.e(c, r, 'white')
    const gape = pose === 'act' ? .018 * (1 + Math.cos(t * TAU)) : 0
    head.e([.32, .427 + bob, 0], [.115, .029, .068], 'bill')
    head.e([.32, .405 + bob - gape, 0], [.102, .018, .061], 'foot')
    for (const side of [-1, 1]) head.mark(c, r, [.6, .3, side * .75], pose === 'sleep' ? 'closedEye' : 'eye')
  })
  return b.model({ white: mat('#fff9e9'), cream: mat('#e8dfc9'), bill: mat('#f6b332'), foot: mat('#e38731') })
}

function ostrich(pose: Pose, t: number) {
  const b = new Builder()
  const stride = pose === 'walk' ? Math.sin(t * TAU) * deg(34) : 0
  const resting = pose === 'sleep'
  const y = resting ? -.42 : pose === 'walk' ? .04 * Math.abs(Math.cos(t * TAU)) : 0
  for (const side of [-1, 1]) {
    if (!resting) b.leg([0, .63 + y, side * .105], .63, .035, side * stride, 'leg', 'leg', 1.5)
    else b.e([.1, .06, side * .1], [.18, .04, .04], 'leg')
  }
  b.e([0, .8 + y, 0], [.36, .26, .22], 'body')
  b.e([-.32, .88 + y, 0], [.19, .11, .14], 'white', { fuzz: .6 })
  for (const side of [-1, 1]) {
    const lift = pose === 'act' ? .5 + .4 * Math.cos(t * TAU) : 0
    b.group([.1, .9 + y, side * .13], rotX(-side * lift), wing => {
      wing.e([-.04, .84 + y, side * .18], [.22, .12, .08], 'body')
      wing.e([-.19, .81 + y, side * .2], [.14, .08, .07], 'white')
    })
  }
  const bend = pose === 'eat' ? -deg(110) : resting ? -deg(65) : stride * .12
  b.group([.23, .89 + y, 0], rotZ(bend), head => {
    head.e([.29, 1.16 + y, 0], [.065, .33, .065], 'neck', { m: rotZ(-deg(9)) })
    const c: V3 = [.35, 1.49 + y, 0], r: V3 = [.13, .11, .10]
    head.e(c, r, 'neck').e([.48, 1.46 + y, 0], [.10, .035, .06], 'beak')
    for (const side of [-1, 1]) head.mark(c, r, [.5, .35, side * .8], resting ? 'closedEye' : 'eye')
  })
  return b.model({ body: mat('#48404b'), white: mat('#fff3d9'), neck: mat('#dcbca2'), leg: mat('#bf9279'), beak: mat('#dc9a74') })
}

function macaw(pose: Pose, t: number) {
  const b = new Builder()
  const flying = pose === 'fly'
  const sleeping = pose === 'sleep'
  const flap = flying || pose === 'act'
  const y = pose === 'walk' ? .025 * Math.abs(Math.cos(t * TAU)) : 0
  const tilt = flying ? -deg(52) : pose === 'eat' ? -deg(25) : 0
  b.group([0, .32, 0], rotZ(tilt), bird => {
    bird.e([0, .32 + y, 0], [.13, .2, .13], 'yellow')
    bird.e([-.12, .17 + y, 0], [.06, .21, .07], 'blue', { m: rotZ(-deg(30)) })
    const head: V3 = [.06, .52 + y, 0], radius: V3 = [.12, .12, .12]
    bird.e(head, radius, 'blue')
    bird.e([.13, .57 + y, 0], [.085, .07, .09], 'green')
    bird.e([.18, .49 + y, 0], [.065, .07, .065], 'beak')
    for (const side of [-1, 1]) {
      bird.e([.11, .51 + y, side * .083], [.067, .065, .047], 'cheek')
      bird.mark([.11, .51 + y, side * .083], [.067, .065, .047], [.5, .25, side * .8], sleeping ? 'closedEye' : 'eye')
      if (flap) {
        bird.group([0, .39 + y, side * .09], rotX(side * Math.cos(t * TAU) * .72), wing => {
          wing.e([-.02, .39 + y, side * .23], [.11, .04, .2], 'blue')
          wing.e([-.07, .39 + y, side * .43], [.075, .026, .09], 'tip')
        })
      } else bird.e([-.055, .32 + y, side * .10], [.08, .16, .055], 'blue')
      bird.e([.03, .12 + y, side * .065], [.065, .035, .025], 'beak')
    }
  })
  return b.model({ yellow: mat('#f6bc3c'), blue: mat('#249ccc'), tip: mat('#285898'), cheek: mat('#fff1d7'), green: mat('#72ac50'), beak: mat('#3b3941') })
}

function eagle(pose: Pose, t: number) {
  const b = new Builder()
  const mats = {
    body: mat('#6a4428', { pattern: p => valueNoise3(p[0] * 14, p[1] * 14, p[2] * 14, 7) > .7 ? 'body2' : null }),
    body2: mat('#54341e'),
    wing: mat('#5a3820', { pattern: (_p, n) => n[1] > .6 ? 'body' : null }),
    tip: mat('#2e2018', {}, .7),
    head: mat('#f6f2ea'),
    tail: mat('#f6f2ea'),
    beak: mat('#f4c030'),
    hook: mat('#d08a20'),
    leg: mat('#f0b830'),
  }
  // くちばし（かぎ がた）
  const beak = (bb: Builder, c: V3) => {
    bb.e([c[0] + .1, c[1] - .02, 0], [.07, .04, .04], 'beak')
    bb.e([c[0] + .16, c[1] - .05, 0], [.03, .035, .03], 'hook')
  }
  if (pose === 'fly') {
    // そらを とぶ：からだを よこに して おおきな はねで はばたく。
    const flap = Math.sin(t * TAU) * deg(38) + deg(6)
    const bob = -Math.sin(t * TAU) * .03
    b.e([0, .5 + bob, 0], [.27, .13, .14], 'body')
    b.e([-.32, .5 + bob, 0], [.16, .03, .13], 'tail')
    for (const z of [-1, 1]) {
      b.group([.02, .54 + bob, z * .1], rotX(-z * flap), bb => {
        bb.e([.0, .54 + bob, z * .42], [.17, .03, .34], 'wing')
        bb.e([-.04, .54 + bob, z * .8], [.13, .025, .12], 'tip')
        for (const k of [-1, 0, 1]) bb.e([-.08 + k * .07, .54 + bob, z * .9], [.04, .02, .08], 'tip')
      })
      b.e([-.12, .42 + bob, z * .05], [.06, .04, .035], 'leg')
    }
    const head: V3 = [.3, .55 + bob, 0], hr: V3 = [.11, .1, .1]
    b.e(head, hr, 'head')
    beak(b, [head[0], head[1], 0])
    for (const z of [-.5, .5]) b.mark(head, hr, [.6, .45, z], 'eye')
    return b.model(mats)
  }
  const walk = pose === 'walk'
  const sleep = pose === 'sleep'
  const act = pose === 'act'
  const hopY = walk ? Math.max(0, Math.sin(t * TAU)) * .03 : 0
  const y = hopY + (sleep ? -.05 : 0)
  // あし と つめ
  for (const z of [-1, 1]) {
    const sw = walk ? Math.sin(t * TAU) * deg(18) * z : 0
    b.leg([0, .24 + y, z * .07], .22, .03, sw, 'leg', 'leg', 1.4)
    b.e([.05, .015, z * .07], [.05, .015, .03], 'hook')
  }
  b.e([-.02, .42 + y, 0], [.17, .25, .16], 'body', { m: rotZ(deg(-22)) })
  b.e([-.2, .2 + y, 0], [.15, .04, .1], 'tail', { m: rotZ(deg(40)) })
  // はね：たたむ か、ひろげて ばさばさ。
  for (const z of [-1, 1]) {
    if (act) {
      const lift = deg(55) + Math.sin(t * TAU * 2) * deg(25)
      b.group([-.02, .52 + y, z * .13], rotX(-z * lift), bb => {
        bb.e([-.04, .52 + y, z * .44], [.16, .035, .32], 'wing')
        bb.e([-.08, .52 + y, z * .8], [.12, .025, .1], 'tip')
      })
    } else b.e([-.07, .42 + y, z * .14], [.2, .23, .05], 'wing', { m: rotZ(deg(-28)) })
  }
  // あたま
  const angle = pose === 'eat' ? -deg(50) + Math.sin(t * TAU * 2) * deg(6) : sleep ? -deg(30) : act ? deg(12) : Math.sin(t * TAU) * deg(5)
  b.group([.06, .6 + y, 0], rotZ(angle), bb => {
    const head: V3 = [.1, .72 + y, 0], hr: V3 = [.12, .11, .11]
    bb.e(head, hr, 'head')
    bb.e([.04, .62 + y, 0], [.1, .08, .1], 'head')
    beak(bb, [head[0], head[1], 0])
    for (const z of [-.5, .5]) bb.mark(head, hr, [.6, .4, z], sleep ? 'closedEye' : 'eye')
  })
  return b.model(mats)
}

function koala(pose: Pose, t: number) {
  // すわっている ことが おおい。あるく ときは よつあしで のそのそ。
  if (pose === 'walk') {
    const b = quad({
      body: { c: [-.02, .36, 0], r: [.24, .19, .18] },
      hipY: .26, legLen: .26, legR: .07, fx: .14, bx: -.16, lz: .1,
      legMat: 'body', footMat: 'dark', footK: 1.05,
      pivot: [.18, .44, 0], eatAngle: -deg(20), stride: 18,
      head: (bb, o) => koalaHead(bb, [.3, .52, 0], o.closed),
    }, pose, t)
    return b.model(koalaMats())
  }
  const b = new Builder()
  const sleep = pose === 'sleep'
  const act = pose === 'act'
  const breath = 1 + Math.sin(t * TAU) * .02
  const y = sleep ? -.04 : 0
  b.e([-.04, .28 + y, 0], [.2, .26 * breath, .2], 'body', { fuzz: .25 })
  b.e([.06, .26 + y, 0], [.1, .18, .14], 'belly')
  for (const z of [-1, 1]) {
    b.e([.08, .06, z * .1], [.1, .05, .06], 'body')
    b.e([.16, .05, z * .1], [.04, .035, .05], 'dark')
    // うで：ぎゅっ と まえで くむ / ばんざい
    const arm = act ? rotZ(deg(70) + Math.sin(t * TAU * 2) * deg(10)) : pose === 'eat' ? rotZ(deg(40)) : rotZ(deg(-35))
    b.group([.02, .4 + y, z * .14], arm, bb => bb.e([.12, .4 + y, z * .14], [.13, .05, .05], 'body'))
  }
  const tilt = sleep ? rotZ(-deg(25)) : pose === 'eat' ? rotZ(Math.sin(t * TAU * 3) * deg(4)) : rotZ(Math.sin(t * TAU) * deg(3))
  b.group([0, .5 + y, 0], tilt, bb => {
    koalaHead(bb, [.04, .62 + y, 0], sleep)
    if (pose === 'eat') {
      bb.e([.24, .5 + y, .02], [.08, .02, .04], 'leaf', { m: rotZ(deg(-20)) })
      bb.e([.3, .54 + y, -.03], [.06, .02, .03], 'leaf', { m: rotZ(deg(30)) })
    }
  })
  return b.model(koalaMats())
}

function koalaHead(b: Builder, c: V3, closed: boolean) {
  const hr: V3 = [.16, .15, .17]
  b.e(c, hr, 'body', { fuzz: .2 })
  for (const z of [-1, 1]) {
    b.e([c[0] - .04, c[1] + .1, z * .17], [.06, .09, .09], 'body', { fuzz: .5 })
    b.e([c[0] - .02, c[1] + .1, z * .19], [.03, .05, .05], 'earIn', { fuzz: .5 })
  }
  b.e([c[0] + .15, c[1] - .02, 0], [.05, .07, .05], 'dark')
  for (const z of [-.5, .5]) b.mark(c, hr, [.7, .25, z], closed ? 'closedEye' : 'eye')
}

function koalaMats(): Record<string, Material> {
  return {
    body: mat('#9a9aa8', { pattern: (_p, n) => n[1] < -.5 ? 'belly' : null }),
    belly: mat('#ece8e2'),
    earIn: mat('#f4f0ec'),
    dark: mat('#3a3640', {}, .6),
    leaf: mat('#6ab060'),
  }
}

function rhino(pose: Pose, t: number) {
  const b = quad({
    body: { c: [-.05, .66, 0], r: [.55, .32, .32] },
    chest: { c: [.26, .66, 0], r: [.28, .31, .3] },
    hind: { c: [-.36, .66, 0], r: [.27, .3, .3] },
    hipY: .5, legLen: .5, legR: .12, fx: .28, bx: -.36, lz: .18,
    legMat: 'body', footMat: 'toe', footK: 1.05,
    pivot: [.46, .72, 0], eatAngle: -deg(26), stride: 18, sleepHead: deg(10),
    head: (b, o) => {
      const head: V3 = [.66, .7, 0], hr: V3 = [.26, .2, .2]
      b.e(head, hr, 'body')
      b.e([.86, .62, 0], [.13, .13, .15], 'body')
      // おおきな つの と ちいさな つの
      b.e([.94, .82, 0], [.05, .14, .05], 'horn', { m: rotZ(deg(-22)) })
      b.e([.78, .86, 0], [.035, .07, .035], 'horn', { m: rotZ(deg(-15)) })
      if (o.open) b.e([.92, .54, 0], [.07, .03, .08], 'mouth')
      for (const z of [-1, 1]) b.e([.52, .9, z * .12], [.04, .07, .03], 'body', { m: rotX(z * deg(20)) })
      for (const z of [-.6, .6]) b.mark(head, hr, [.4, .4, z], o.closed ? 'closedEye' : 'eye')
    },
    tail: (b, wag) => {
      b.group([-.62, .74, 0], mulM(rotY(wag * .3), rotZ(deg(70))), bb => {
        bb.e([-.72, .74, 0], [.12, .025, .025], 'body')
        bb.e([-.86, .74, 0], [.03, .04, .03], 'toe')
      })
    },
  }, pose, t)
  return b.model({
    body: mat('#a4a0a8', { pattern: (p, n) => n[1] < -.5 ? 'under' : (Math.sin(p[0] * 26) > .92 && n[1] > -.2 ? 'fold' : null) }),
    under: mat('#8a8690'),
    fold: mat('#86828c'),
    horn: mat('#ece2cc'),
    toe: mat('#5e5a64'),
    mouth: mat('#c06070'),
  })
}

function capybara(pose: Pose, t: number) {
  const b = quad({
    body: { c: [-.02, .38, 0], r: [.34, .2, .2] },
    hind: { c: [-.2, .4, 0], r: [.2, .21, .2] },
    hipY: .26, legLen: .26, legR: .055, fx: .2, bx: -.22, lz: .11,
    legMat: 'body', footMat: 'dark', footK: 1.1,
    pivot: [.26, .46, 0], eatAngle: -deg(24), stride: 20, sleepHead: deg(6),
    head: (b, o) => {
      // しかくっぽい おおきな あたま
      const head: V3 = [.42, .52, 0], hr: V3 = [.2, .13, .12]
      b.e(head, hr, 'body')
      b.e([.58, .5, 0], [.08, .1, .1], 'body')
      b.mark([.58, .5, 0], [.08, .1, .1], [.9, .3, 0], 'dot', '#2a1a14')
      for (const z of [-1, 1]) b.e([.32, .64, z * .08], [.035, .035, .025], 'dark')
      for (const z of [-.6, .6]) b.mark(head, hr, [.3, .55, z], o.closed ? 'closedEye' : 'eye')
      // のんびり ゆず を のせる（おきにいり）
      if (o.open) b.e([.38, .7, 0], [.06, .05, .06], 'yuzu')
    },
  }, pose, t)
  return b.model({
    body: mat('#a87a50', { pattern: p => valueNoise3(p[0] * 12, p[1] * 12, p[2] * 12, 4) > .72 ? 'body2' : null }),
    body2: mat('#946a44'),
    dark: mat('#4a3424', {}, .7),
    yuzu: mat('#f8c830'),
  })
}

// ふさふさの しっぽ、もこもこの け、こうらで 見わけられる なかま。
function fox(pose: Pose, t: number, fennec = false) {
  return quad({
    body: { c: [0, .4, 0], r: [.3, .16, .15] },
    hipY: .3, legLen: .3, legR: .045, fx: .2, bx: -.2, lz: .09,
    legMat: 'body', footMat: 'dark', pivot: [.25, .5, 0], eatAngle: -deg(35),
    head: (b, o) => {
      const c: V3 = [.35, .57, 0], r: V3 = [.14, .14, .13]
      b.e(c, r, 'body').e([.5, .51, 0], [.14, .06, .07], 'cream')
      b.e([.63, .52, 0], [.025, .025, .025], 'dark')
      for (const z of [-1, 1]) {
        if (fennec) {
          const lift = pose === 'act' ? .03 * Math.sin(t) : 0
          b.e([.29, .79 + lift, z * .13], [.065, .18, .085], 'body')
          b.e([.33, .81 + lift, z * .13], [.04, .135, .059], 'pink')
        } else {
          b.e([.3, .74, z * .09], [.045, .11, .045], 'body')
          b.e([.32, .75, z * .09], [.025, .06, .025], 'cream')
        }
        b.mark(c, r, [.6, .4, z * .6], o.closed ? 'closedEye' : 'eye')
      }
    },
    tail: (b, wag) => b.group([-.28, .43, 0], rotY(wag * .65), bb => {
      bb.e([-.48, .45, 0], [.26, .12, .12], 'body', { fuzz: .4 })
      bb.e([-.7, .47, 0], [.12, .09, .09], 'cream', { fuzz: .4 })
    }),
  }, pose, t).model({ body: mat(fennec ? '#e9c489' : '#df823b'), cream: mat('#fff0d4'), dark: mat('#43302a'), pink: mat('#cf957d') })
}

function redPanda(pose: Pose, t: number) {
  return quad({
    body: { c: [0, .36, 0], r: [.32, .19, .17] },
    hipY: .28, legLen: .28, legR: .055, fx: .2, bx: -.2, lz: .11,
    legMat: 'dark', footMat: 'dark', pivot: [.22, .45, 0], eatAngle: -deg(36),
    head: (b, o) => {
      const c: V3 = [.32, .53, 0], r: V3 = [.16, .15, .17]
      b.e(c, r, 'rust').e([.46, .49, 0], [.08, .06, .09], 'cream')
      b.e([.53, .51, 0], [.025, .024, .032], 'dark')
      for (const side of [-1, 1]) {
        b.e([.27, .68, side * .13], [.05, .07, .045], 'cream')
        b.e([.30, .68, side * .13], [.03, .045, .03], 'dark')
        b.e([.38, .50, side * .135], [.08, .05, .045], 'cream')
        b.mark(c, r, [.58, .57, side * .6], 'dot', '#fff2d9')
        b.mark(c, r, [.7, .27, side * .65], o.closed ? 'closedEye' : 'eye')
      }
    },
    tail: (b, wag) => {
      const angle = pose === 'act' ? .65 * Math.cos(t * TAU) : wag * .3
      b.group([-.25, .34, 0], rotY(angle), bb => {
        for (let ring = 0; ring < 6; ring++) {
          const radius = .105 - ring * .008
          bb.e([-.3 - ring * .075, .34 - ring * .02, 0], [.09, radius, radius], ring % 2 ? 'gold' : 'rust')
        }
      })
    },
  }, pose, t).model({ body: mat('#a6502e'), rust: mat('#bf5931'), gold: mat('#e8a262'), cream: mat('#fff2d9'), dark: mat('#392d30') })
}

function camel(pose: Pose, t: number) {
  return quad({
    body: { c: [0, .82, 0], r: [.44, .23, .2] },
    hind: { c: [-.2, 1, 0], r: [.15, .25, .15] },
    chest: { c: [.14, 1, 0], r: [.15, .24, .15] },
    hipY: .73, legLen: .73, legR: .055, fx: .29, bx: -.28, lz: .13,
    legMat: 'body', footMat: 'foot', footK: 1.5, stride: 22,
    pivot: [.33, .84, 0], eatAngle: -deg(68),
    head: (b, o) => {
      b.e([.44, 1.02, 0], [.1, .29, .11], 'body', { m: rotZ(-deg(27)) })
      const c: V3 = [.58, 1.29, 0], r: V3 = [.14, .13, .11]
      b.e(c, r, 'body')
      const chew = o.open || pose === 'eat' ? Math.cos(t * TAU) * .025 : 0
      b.e([.71, 1.23 + chew, 0], [.1, .045, .08], 'muzzle')
      b.e([.71, 1.29, 0], [.11, .06, .09], 'muzzle')
      for (const z of [-1, 1]) {
        b.e([.5, 1.39, z * .085], [.04, .06, .03], 'body')
        b.mark(c, r, [.5, .3, z * .8], o.closed ? 'closedEye' : 'eye')
      }
    },
    tail: (b, wag) => {
      b.e([-.42, .7, wag * .04], [.035, .16, .034], 'body')
      b.e([-.43, .54, wag * .07], [.045, .07, .045], 'foot')
    },
  }, pose, t).model({ body: mat('#c5935a'), muzzle: mat('#efc997'), foot: mat('#725139') })
}

function beaver(pose: Pose, t: number) {
  return quad({
    body: { c: [-.03, .29, 0], r: [.30, .20, .19] },
    hipY: .21, legLen: .21, legR: .055, fx: .17, bx: -.17, lz: .12,
    legMat: 'body', footMat: 'paw', pivot: [.18, .32, 0], eatAngle: -deg(48),
    head: (b, { closed }) => {
      const c: V3 = [.24, .39, 0], r: V3 = [.16, .15, .15]
      b.e(c, r, 'body')
      for (const side of [-1, 1]) {
        b.e([.18, .51, side * .104], [.043, .049, .037], 'paw')
        b.e([.355, .356, side * .053], [.077, .062, .066], 'muzzle')
        b.e([.392, .30, side * .018], [.024, .041, .017], 'tooth')
        b.mark(c, r, [.61, .36, side * .7], closed ? 'closedEye' : 'eye')
      }
      b.e([.412, .389, 0], [.032, .026, .036], 'paw')
    },
    tail: b => {
      const angle = pose === 'act' ? -deg(25 + 24 * Math.cos(t * TAU)) : deg(8)
      b.group([-.24, .17, 0], rotZ(angle), tail => {
        tail.e([-.42, .15, 0], [.23, .042, .102], 'paddle')
      })
    },
  }, pose, t).model({ body: mat('#92613f'), paw: mat('#513c31'), paddle: mat('#6d5043'), muzzle: mat('#cda77a'), tooth: mat('#efc88b') })
}

function otter(pose: Pose, t: number) {
  return quad({
    body: { c: [0, .27, 0], r: [.35, .14, .13] },
    hipY: .2, legLen: .2, legR: .045, fx: .22, bx: -.22, lz: .09,
    legMat: 'body', footMat: 'paw', pivot: [.23, .33, 0], eatAngle: -deg(30),
    head: (b, o) => {
      const c: V3 = [.35, .39, 0], r: V3 = [.16, .13, .14]
      b.e(c, r, 'body')
      for (const z of [-1, 1]) {
        b.e([.27, .48, z * .11], [.045, .045, .025], 'body')
        b.e([.49, .36, z * .045], [.075, .055, .06], 'cream')
        b.mark(c, r, [.65, .4, z * .65], o.closed ? 'closedEye' : 'eye')
      }
      b.e([.54, .4, 0], [.035, .025, .035], 'paw')
    },
    tail: (b, wag) => b.group([-.27, .24, 0], rotY(pose === 'swim' ? .5 * Math.cos(t * TAU) : wag), bb => {
      bb.e([-.43, .22, 0], [.22, .07, .08], 'body')
      bb.e([-.65, .2, 0], [.14, .04, .045], 'body')
    }),
  }, pose, t).model({ body: mat('#986441'), cream: mat('#ecd1ab'), paw: mat('#4d342a') })
}

function reindeer(pose: Pose, t: number) {
  return quad({
    body: { c: [0, .61, 0], r: [.39, .205, .19] },
    hipY: .52, legLen: .52, legR: .05, fx: .245, bx: -.245, lz: .12,
    legMat: 'body', footMat: 'hoof', pivot: [.24, .60, 0], eatAngle: -deg(95),
    head: (head, { closed }) => {
      head.e([.29, .75, 0], [.11, .218, .115], 'ruff', { m: rotZ(-deg(20)) })
      const c: V3 = [.39, .90, 0], r: V3 = [.15, .126, .119]
      head.e(c, r, 'body')
      head.e([.51, .87, 0], [.112, .068, .077], 'ruff')
      head.e([.607, .879, 0], [.035, .036, .05], 'hoof')
      for (const side of [-1, 1]) {
        head.e([.305, .96, side * .135], [.071, .046, .082], 'body')
        head.e([.31, 1.085, side * .098], [.03, .15, .027], 'antler', { m: rotZ(deg(29)) })
        head.e([.25, 1.225, side * .106], [.024, .085, .021], 'antler')
        head.e([.307, 1.216, side * .108], [.022, .077, .021], 'antler', { m: rotZ(-deg(37)) })
        head.e([.367, 1.122, side * .099], [.023, .078, .022], 'antler', { m: rotZ(-deg(39)) })
        head.mark(c, r, [.52, .21, side * .83], closed ? 'closedEye' : 'eye')
      }
    },
    tail: (tail, wag) => tail.e([-.38, .63, wag * .025], [.08, .058, .048], 'ruff'),
  }, pose, t).model({ body: mat('#967351'), ruff: mat('#e2d1b7'), antler: mat('#b99a70'), hoof: mat('#4b403d') })
}

function goat(pose: Pose, t: number) {
  return quad({
    body: { c: [0, .49, 0], r: [.32, .19, .165] },
    hipY: .42, legLen: .42, legR: .045, fx: .20, bx: -.20, lz: .11,
    legMat: 'body', footMat: 'hoof', pivot: [.20, .50, 0], eatAngle: -deg(74),
    head: (head, { closed, open }) => {
      head.e([.25, .60, 0], [.10, .16, .10], 'body', { m: rotZ(-deg(24)) })
      const c: V3 = [.35, .72, 0], r: V3 = [.135, .12, .105]
      head.e(c, r, 'body')
      head.e([.455, .68, 0], [.087, .068, .075], 'cream')
      head.e([.50, .68, 0], [.035, .028, .048], 'hoof')
      head.e([.424, .57, 0], [.037, .084, .037], 'cream', { fuzz: .6 })
      if (open) head.e([.482, .635, 0], [.045, .017, .046], 'mouth')
      for (const side of [-1, 1]) {
        head.e([.285, .76, side * .13], [.068, .036, .079], 'cream')
        head.e([.305, .85, side * .064], [.033, .086, .029], 'horn', { m: rotZ(deg(18)) })
        head.e([.266, .93, side * .066], [.022, .055, .02], 'horn', { m: rotZ(deg(40)) })
        head.mark(c, r, [.53, .25, side * .81], closed ? 'closedEye' : 'eye')
      }
    },
    tail: (tail, wag) => tail.e([-.33, .56, wag * .027], [.085, .039, .043], 'cream', { m: rotZ(-deg(39)) }),
  }, pose, t).model({ body: mat('#e6d5b0'), cream: mat('#f9efda'), horn: mat('#947857'), hoof: mat('#534942'), mouth: mat('#bb8176') })
}

function sheep(pose: Pose, t: number) {
  const b = quad({
    body: { c: [0, .52, 0], r: [.36, .27, .26] },
    hipY: .34, legLen: .34, legR: .055, fx: .23, bx: -.23, lz: .14,
    legMat: 'face', footMat: 'hoof', pivot: [.3, .6, 0], eatAngle: -deg(40),
    head: (bb, o) => {
      const c: V3 = [.43, .66, 0], r: V3 = [.16, .18, .13]
      bb.e(c, r, 'face').e([.38, .83, 0], [.16, .08, .15], 'body', { fuzz: .8 })
      for (const z of [-1, 1]) {
        bb.e([.35, .73, z * .2], [.1, .04, .1], 'face')
        bb.mark(c, r, [.7, .3, z * .6], o.closed ? 'closedEye' : 'eye')
      }
      if (o.open) bb.e([.56, .57, 0], [.04, .035, .04], 'mouth')
    },
    tail: (bb, wag) => bb.e([-.39, .53, wag * .03], [.09, .07, .07], 'body', { fuzz: .7 }),
  }, pose, t)
  for (const p of b.prims) if (p.mat === 'body') { p.fuzz = .8; p.bump = .7 }
  return b.model({ body: mat('#f7efdb'), face: mat('#b19b84'), hoof: mat('#4b4143'), mouth: mat('#b96d79') })
}

function raccoon(pose: Pose, t: number) {
  const b = new Builder()
  const beat = Math.sin(t * TAU)
  const swing = pose === 'walk' ? beat * .06 : 0
  const rubbing = pose === 'act'
  const y = pose === 'sleep' ? .18 : .28
  b.e([-.035, y, 0], [.27, .18, .17], 'fur')
  for (let ring = 0; ring < 6; ring++) {
    const r = .085 - ring * .006
    b.e([-.22 - .066 * ring, y - .017 * ring, beat * .009 * ring], [.068, r, r], ring % 2 ? 'charcoal' : 'fur')
  }
  for (const side of [-1, 1]) {
    b.e([-.17 - side * swing, .1, side * .108], [.07, .09, .055], 'charcoal')
    const x = rubbing ? .245 + side * beat * .035 : .16 + side * swing
    b.e([x, rubbing ? .205 : .1, side * (rubbing ? .042 : .10)], [.074, .078, .046], 'charcoal')
  }
  const headY = y + (pose === 'eat' ? -.03 : .105)
  b.e([.19, headY, 0], [.155, .135, .15], 'fur')
  b.e([.319, headY - .034, 0], [.09, .065, .076], 'cream')
  b.e([.392, headY - .021, 0], [.032, .028, .036], 'charcoal')
  for (const side of [-1, 1]) {
    b.e([.143, headY + .112, side * .096], [.05, .074, .046], 'cream')
    b.e([.165, headY + .118, side * .10], [.034, .052, .036], 'charcoal')
    const c: V3 = [.255, headY + .015, side * .098], r: V3 = [.083, .054, .06]
    b.e(c, r, 'charcoal')
    b.mark(c, r, [.6, .2, side * .77], pose === 'sleep' ? 'closedEye' : 'eye')
  }
  return b.model({ fur: mat('#978f80'), charcoal: mat('#423e40'), cream: mat('#efe6d4') })
}

function alpaca(pose: Pose, t: number) {
  const b = quad({
    body: { c: [0, .57, 0], r: [.34, .24, .22] },
    hipY: .46, legLen: .46, legR: .055, fx: .21, bx: -.22, lz: .13,
    legMat: 'cream', footMat: 'hoof', pivot: [.23, .56, 0], eatAngle: -deg(112), sleepHead: deg(52),
    head: (head, { closed }) => {
      head.e([.27, .8, 0], [.105, .30, .1], 'body', { m: rotZ(-deg(9)) })
      const c: V3 = [.32, 1.08, 0], r: V3 = [.135, .125, .12]
      head.e(c, r, 'cream')
      head.e([.425, 1.05, 0], [.09, .065, .077], 'cream')
      head.e([.50, 1.064, 0], [.025, .024, .037], 'hoof')
      for (const side of [-1, 1]) {
        head.e([.275, 1.225, side * .067], [.039, .094, .034], 'cream')
        head.mark(c, r, [.55, .18, side * .82], closed ? 'closedEye' : 'eye')
      }
      head.e([.33, 1.173, 0], [.12, .058, .114], 'body')
    },
    tail: (tail, wag) => tail.e([-.325, .52, wag * .035], [.081, .116, .065], 'body'),
  }, pose, t)
  for (const p of b.prims) if (p.mat === 'body') { p.fuzz = .75; p.bump = .55 }
  return b.model({ body: mat('#e4c49c'), cream: mat('#f8ecd8'), hoof: mat('#67524c') })
}

function meerkat(pose: Pose, t: number) {
  const b = new Builder()
  const upright = pose === 'act'
  const swing = pose === 'walk' ? Math.sin(t * TAU) * .055 : 0
  b.e([-.04, upright ? .31 : .205, 0], upright ? [.125, .25, .115] : [.22, .125, .115], 'sand')
  b.e([-.28, .12, 0], [.20, .034, .033], 'sand', { m: rotZ(deg(13)) })
  b.e([-.46, .077, 0], [.06, .023, .022], 'dark')
  for (const side of [-1, 1]) {
    b.e([-.13 + side * swing, .09, side * .082], [.062, .09, .052], 'sand')
    b.e([.085 - side * swing, upright ? .33 : .1, side * .09], [.046, .087, .036], 'paw')
  }
  const x = upright ? .005 : .17
  const y = upright ? .59 : pose === 'eat' || pose === 'sleep' ? .195 : .32
  b.group([x, y, 0], rotY(upright ? Math.sin(t * TAU) * .55 : 0), head => {
    head.e([x, y, 0], [.12, .108, .1], 'sand')
    head.e([x + .11, y - .026, 0], [.078, .049, .055], 'cream')
    head.e([x + .177, y - .017, 0], [.028, .022, .028], 'dark')
    for (const side of [-1, 1]) {
      head.e([x - .065, y + .048, side * .084], [.041, .043, .025], 'dark')
      const c: V3 = [x + .043, y + .017, side * .083], r: V3 = [.05, .036, .029]
      head.e(c, r, 'mask')
      head.mark(c, r, [.35, .23, side * .9], pose === 'sleep' ? 'closedEye' : 'eye')
    }
  })
  return b.model({ sand: mat('#cda477'), cream: mat('#eee0be'), dark: mat('#514235'), mask: mat('#74604d'), paw: mat('#ab8058') })
}

function frog(pose: Pose, t: number) {
  const b = new Builder()
  const beat = (1 - Math.cos(t * TAU)) / 2
  const lift = pose === 'walk' ? beat * .17 : 0
  const kick = pose === 'swim' || pose === 'walk' ? beat : 0
  b.e([-.045, .14 + lift, 0], [.215, .13, .16], 'back')
  for (const side of [-1, 1]) {
    b.e([-.16 - kick * .05, .09 + lift, side * .13], [.115, .082, .07], 'back')
    b.e([-.17 - kick * .13, .035 + lift, side * .155], [.11, .023, .052], 'foot')
    b.e([.14, .045 + lift, side * .115], [.09, .028, .04], 'foot')
  }
  const y = .21 + lift - (pose === 'eat' ? .05 * beat : 0)
  b.e([.13, y - .046, 0], [.144, .07 + (pose === 'act' ? beat * .07 : 0), .13], 'belly')
  b.e([.125, y, 0], [.16, .093, .156], 'back')
  for (const side of [-1, 1]) {
    const c: V3 = [.158, y + .066, side * .099], r: V3 = [.06, .058, .055]
    b.e(c, r, 'back')
    b.mark(c, r, [.45, .23, side * .86], pose === 'sleep' ? 'closedEye' : 'eye')
  }
  return b.model({ back: mat('#7ab94d'), foot: mat('#9bc560'), belly: mat('#f1eac3') })
}

function hedgehog(pose: Pose, t: number) {
  const b = new Builder()
  const curled = pose === 'sleep' || pose === 'act'
  const stride = pose === 'walk' ? Math.sin(t * TAU) * .045 : 0
  b.e([0, curled ? .21 : .18, 0], [curled ? .21 : .26, curled ? .21 : .17, .18], 'spines')
  if (!curled) {
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      b.e([x * .13 + x * z * stride, .045, z * .1], [.05, .04, .045], 'paw')
    }
    const y = pose === 'eat' ? .11 : .17
    const c: V3 = [.205, y, 0], r: V3 = [.14, .105, .12]
    b.e(c, r, 'cream')
    b.e([.325, y - .032, 0], [.064, .048, .064], 'cream')
    b.e([.383, y - .032, 0], [.028, .03, .03], 'nose')
    for (const z of [-1, 1]) {
      b.mark(c, r, [.5, .28, z * .8], 'eye')
      b.e([.165, y + .08, z * .083], [.038, .048, .025], 'paw')
    }
  }
  return b.model({
    spines: mat('#86674e', { pattern: p => Math.cos(p[0] * 62 + p[1] * 31) * Math.cos(p[2] * 55) > .57 ? 'tip' : null }),
    tip: mat('#ddc5a3'), cream: mat('#e8cead'), paw: mat('#c7a48d'), nose: mat('#483937'),
  })
}

function chameleon(pose: Pose, t: number) {
  const b = new Builder()
  const step = pose === 'walk' ? .046 * Math.cos(t * TAU) : 0
  b.e([-.01, .215, 0], [.23, .15, .105], 'skin')
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    b.e([x * .13 + x * z * step, .09, z * .095], [.06, .08, .04], 'skin')
    b.e([x * .14 + x * z * step, .035, z * .12], [.066, .025, .042], 'foot')
  }
  for (let i = 0; i <= 12; i++) {
    const angle = -i * .43, radius = .118 - i * .006
    const thickness = .052 - i * .0024
    b.e([-.325 + Math.cos(angle) * radius, .179 + Math.sin(angle) * radius, 0],
      [thickness, thickness, thickness], 'skin')
  }
  const y = pose === 'eat' ? .21 : .31
  b.e([.18, y, 0], [.136, .126, .11], 'skin')
  b.e([.27, y - .035, 0], [.104, .058, .088], 'foot')
  for (const side of [-1, 1]) {
    const c: V3 = [.218, y + .035, side * .097], r: V3 = [.065, .064, .055]
    b.e(c, r, 'eyeRim')
    b.mark(c, r, [.42, .2, side * .86], pose === 'sleep' ? 'closedEye' : 'eye')
  }
  if (pose === 'eat') b.e([.37, y - .05, 0], [.08 + .04 * Math.cos(t * TAU), .017, .02], 'tongue')
  return b.model({ skin: mat(pose === 'act' ? '#40aea1' : '#83b94f'), foot: mat('#bfca69'), eyeRim: mat('#a7bd5a'), tongue: mat('#cb777f') })
}

function hamster(pose: Pose, t: number, holdsSeed: boolean) {
  const b = new Builder()
  const beat = Math.cos(t * TAU)
  const headY = pose === 'sleep' ? .21 : pose === 'eat' ? .24 + beat * .025 : .29
  const head: V3 = [.105, headY, 0], radius: V3 = [.146, .13, .143]
  b.e([-.064, .19, 0], [.212, .164, .163], 'coat')
  b.e([-.259, .118, 0], [.041, .035, .036], 'cream')
  b.e(head, radius, 'coat')
  for (const side of [-1, 1]) {
    b.e([.062, headY + .11, side * .096], [.046, .058, .043], 'ear')
    b.e([.165, headY - .047, side * .093], [.077, .067, .07], 'cream')
    b.mark(head, radius, [.57, .28, side * .77], pose === 'sleep' ? 'closedEye' : 'eye')
    const stride = pose === 'walk' ? side * beat * .042 : 0
    b.e([-.085 + stride, .057, side * .105], [.073, .031, .042], 'ear')
    const pawY = pose === 'act' ? headY + beat * .045 : pose === 'eat' ? headY - .09 : .075
    b.e([holdsSeed ? .219 : .16 - stride, pawY, side * (holdsSeed ? .047 : .12)], [.046, .035, .031], 'ear')
  }
  if (holdsSeed) {
    b.e([.252, headY - .081, 0], [.05, .075, .041], 'hull', { m: rotZ(.22) })
    for (const side of [-1, 1]) {
      b.e([.256, headY - .081, side * .035], [.018, .055, .012], 'cream', { m: rotZ(.22) })
    }
  }
  b.e([.247, headY - .019, 0], [.026, .022, .03], 'nose')
  return b.model({ hull: mat('#55483d'), coat: mat('#d79b50'), cream: mat('#fff0c7'), ear: mat('#e9af92'), nose: mat('#a95e56') })
}

function squirrel(pose: Pose, t: number, holdsAcorn: boolean, striped: boolean) {
  const b = new Builder()
  const beat = Math.sin(t * TAU)
  const stride = pose === 'walk' ? beat * .07 : 0
  const muzzleY = pose === 'sleep' ? .25 : pose === 'eat' ? .31 + .032 * Math.cos(t * TAU) : .4
  b.e([-.035, .21, 0], [.197, .173, .122], 'fur')
  if (striped) {
    for (const side of [-1, 1]) {
      b.e([-.047, .318, side * .089], [.155, .032, .028], 'stripe')
      b.e([-.047, .28, side * .111], [.15, .021, .019], 'cream')
      const cheek = pose === 'act' ? .079 + .013 * beat : .051
      b.e([.174, muzzleY - .043, side * .077], [.077, cheek, cheek], 'cream')
    }
  }
  b.e([.073, .225, 0], [.104, .135, .102], 'cream')
  const head: V3 = [.126, muzzleY, 0], radius: V3 = [.119, .106, .108]
  b.e(head, radius, 'fur')
  b.e([.237, muzzleY - .028, 0], [.044, .04, .053], 'cream')
  b.e([.271, muzzleY - .019, 0], [.018, .018, .022], 'nose')
  for (const side of [-1, 1]) {
    b.e([.079, muzzleY + .099, side * .066], [.037, .067, .029], 'fur')
    b.mark(head, radius, [.5, .2, side * .83], pose === 'sleep' ? 'closedEye' : 'eye')
    b.e([-.076 + side * stride, .059, side * .089], [.106, .045, .057], 'fur')
    const pawY = holdsAcorn ? muzzleY - .084 : .22 + side * stride
    b.e([holdsAcorn ? .198 : .151, pawY, side * .078], [.077, .032, .036], 'fur')
  }
  if (holdsAcorn) {
    b.e([.224, muzzleY - .098, 0], [.066, .078, .065], 'nut')
    b.e([.224, muzzleY - .135, 0], [.071, .041, .068], 'cap')
  }
  const sway = pose === 'act' ? .48 * beat : pose === 'walk' ? .16 * beat : .04 * beat
  b.group([-.18, .15, 0], rotX(sway), tail => {
    if (striped) {
      tail.e([-.30, .207, 0], [.165, .063, .056], 'tail', { m: rotZ(-.43) })
      tail.e([-.415, .294, 0], [.082, .051, .048], 'tip', { m: rotZ(-.83) })
      return
    }
    tail.e([-.25, .317, 0], [.115, .224, .106], 'tail', { m: rotZ(-.22) })
    tail.e([-.222, .483, 0], [.121, .125, .10], 'tail')
    tail.e([-.146, .503, 0], [.077, .076, .081], 'tip')
  })
  return b.model({ stripe: mat('#503324'), nut: mat('#c78947'), cap: mat('#704629'), fur: mat('#b76636'), cream: mat('#ead3a2'), tail: mat('#a95030'), tip: mat('#d68c52'), nose: mat('#503930') })
}

function seaTurtle(pose: Pose, t: number) {
  const b = new Builder()
  const beat = Math.cos(t * TAU)
  const stroke = pose === 'swim' || pose === 'act' ? .55 * beat : pose === 'walk' ? .17 * beat : 0
  b.e([-.03, .17, 0], [.32, .107, .226], 'rim')
  b.e([-.04, .214, 0], [.30, .135, .208], 'shell')
  for (const side of [-1, 1]) {
    b.group([.13, .145, side * .14], rotX(side * stroke), fin => {
      fin.e([.085, .141, side * .263], [.075, .037, .19], 'skin', { m: rotY(-side * .36) })
    })
    b.e([-.235, .103, side * .159], [.094, .033, .073], 'skin')
  }
  const y = pose === 'eat' ? .135 : .214
  const c: V3 = [.301, y, 0], r: V3 = [.136, .085, .088]
  b.e(c, r, 'skin')
  for (const side of [-1, 1]) b.mark(c, r, [.54, .25, side * .82], pose === 'sleep' ? 'closedEye' : 'eye')
  return b.model({
    shell: mat('#587647', { pattern: p => Math.abs(Math.sin(p[0] * 24 + p[2] * 11)) < .19 ? 'ridge' : null }),
    ridge: mat('#9eaa66'), rim: mat('#d6c992'), skin: mat('#89a86c'),
  })
}

function tortoise(pose: Pose, t: number) {
  const b = new Builder()
  const tucked = pose === 'sleep' ? .1 : pose === 'act' ? .55 + Math.sin(t * TAU) * .45 : 1
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    const sw = pose === 'walk' ? Math.sin(t * TAU + (x === z ? 0 : Math.PI)) * .04 : 0
    b.e([x * .22 + sw, .075, z * .2], [.1, .075, .085], 'skin')
  }
  b.e([0, .16, 0], [.34, .12, .27], 'edge')
  b.e([-.02, .27, 0], [.33, .23, .26], 'shell')
  const c: V3 = [.23 + tucked * .19, pose === 'eat' ? .1 : .19, 0], r: V3 = [.12, .09, .09]
  b.e(c, r, 'skin')
  for (const z of [-1, 1]) b.mark(c, r, [.6, .4, z * .6], pose === 'sleep' ? 'closedEye' : 'eye')
  b.e([-.36, .1, 0], [.08, .025, .025], 'skin')
  return b.model({
    shell: mat('#957343', { pattern: p => Math.abs(Math.sin(p[0] * 19)) < .16 || Math.abs(Math.sin(p[2] * 19)) < .16 ? 'edge' : null }),
    edge: mat('#d0ac67'), skin: mat('#929655'),
  })
}

export function animalModel(id: SpeciesId, pose: Pose, t: number, holdsFood = false): Model {
  switch (id) {
    case 'lion': return lion(pose, t)
    case 'tiger': return lion(pose, t, true)
    case 'elephant': return elephant(pose, t)
    case 'giraffe': return giraffe(pose, t)
    case 'zebra': return zebra(pose, t)
    case 'hippo': return hippo(pose, t)
    case 'panda': return panda(pose, t)
    case 'monkey': return monkey(pose, t)
    case 'rabbit': return rabbit(pose, t)
    case 'penguin': return penguin(pose, t)
    case 'bear': return bear(pose, t)
    case 'kangaroo': return kangaroo(pose, t)
    case 'crocodile': return crocodile(pose, t)
    case 'flamingo': return flamingo(pose, t)
    case 'raccoon': return raccoon(pose, t)
    case 'alpaca': return alpaca(pose, t)
    case 'meerkat': return meerkat(pose, t)
    case 'frog': return frog(pose, t)
    case 'hedgehog': return hedgehog(pose, t)
    case 'snowyOwl': return owl(pose, t, true)
    case 'owl': return owl(pose, t)
    case 'swan': return swan(pose, t)
    case 'duck': return duck(pose, t)
    case 'ostrich': return ostrich(pose, t)
    case 'macaw': return macaw(pose, t)
    case 'eagle': return eagle(pose, t)
    case 'koala': return koala(pose, t)
    case 'rhino': return rhino(pose, t)
    case 'capybara': return capybara(pose, t)
    case 'redPanda': return redPanda(pose, t)
    case 'camel': return camel(pose, t)
    case 'beaver': return beaver(pose, t)
    case 'otter': return otter(pose, t)
    case 'fennec': return fox(pose, t, true)
    case 'fox': return fox(pose, t)
    case 'reindeer': return reindeer(pose, t)
    case 'goat': return goat(pose, t)
    case 'sheep': return sheep(pose, t)
    case 'chameleon': return chameleon(pose, t)
    case 'hamster': return hamster(pose, t, holdsFood)
    case 'chipmunk':
    case 'squirrel': return squirrel(pose, t, holdsFood, id === 'chipmunk')
    case 'seaTurtle': return seaTurtle(pose, t)
    case 'tortoise': return tortoise(pose, t)
  }
}

// ---------------- き・いわ など ----------------

function tree(seed: number) {
  const b = new Builder()
  b.e([0, .45, 0], [.09, .5, .09], 'trunk', { bump: .3 })
  b.e([0, .08, 0], [.16, .1, .16], 'trunk')
  b.e([.1, .8, .05], [.04, .2, .04], 'trunk', { m: rotZ(deg(-40)) })
  const blobs: [V3, number][] = [
    [[0, 1.25, 0], .42], [[.22, 1.1, .18], .3], [[-.2, 1.08, -.2], .3], [[-.18, 1.12, .22], .28],
    [[.2, 1.14, -.2], .28], [[0, 1.52, 0], .28], [[.05, .98, .02], .3],
  ]
  blobs.forEach(([c, r], i) => {
    const j = hash3(seed, i, 3, 4) * .06
    b.e([c[0] + j, c[1], c[2] - j], [r, r * .88, r], 'leaf', { fuzz: .75, bump: .9 })
  })
  for (let i = 0; i < 5; i++) {
    const a = hash3(seed, i, 9) * TAU
    if (hash3(seed, i, 2) > .5) b.e([Math.cos(a) * .36, 1.0 + hash3(seed, i, 5) * .4, Math.sin(a) * .36], [.045, .045, .045], 'fruit')
  }
  return b.model({
    trunk: mat('#8a5a3a', { pattern: p => Math.sin(p[1] * 40 + Math.sin(p[0] * 30) * 2) > .7 ? 'bark' : null }),
    bark: mat('#6a4028'),
    leaf: mat('#4f9e3c', { pattern: p => valueNoise3(p[0] * 8, p[1] * 8, p[2] * 8, 5) > .72 ? 'leaf2' : null }, 1.15),
    leaf2: mat('#78bc48', {}, 1.1),
    fruit: mat('#e8483a'),
  })
}

function palm(seed: number) {
  const b = new Builder()
  for (let i = 0; i < 6; i++) {
    const y = .14 + i * .26
    b.e([Math.sin(i * .5) * .05 + i * .02, y, 0], [.085 - i * .004, .15, .085 - i * .004], 'trunk')
  }
  const top: V3 = [.14, 1.62, 0]
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU + hash3(seed, i, 1) * .4
    const m = mulM(rotY(a), rotZ(deg(-28)))
    const dir = apply(m, [1, 0, 0])
    b.e(add(top, [dir[0] * .42, dir[1] * .42 - .02, dir[2] * .42]), [.44, .035, .12], 'frond', { m, fuzz: .5 })
  }
  b.e(top, [.1, .08, .1], 'frond')
  for (let i = 0; i < 3; i++) b.e(add(top, [Math.cos(i * 2) * .07, -.1, Math.sin(i * 2) * .07]), [.05, .05, .05], 'coco')
  return b.model({
    trunk: mat('#a67a4c', { pattern: p => (p[1] * 7) % 1 < .2 ? 'ring' : null }),
    ring: mat('#7c5634'),
    frond: mat('#58ac44', {}, 1.1),
    coco: mat('#6a4a2a'),
  })
}

function bamboo(seed: number) {
  const b = new Builder()
  const stalks: [number, number, number][] = [[0, 0, 1.6], [.18, .12, 1.3], [-.14, .16, 1.45], [.1, -.18, 1.2]]
  stalks.forEach(([x, z, h], i) => {
    const seg = 5
    for (let k = 0; k < seg; k++) b.e([x, (k + .5) * h / seg, z], [.045, h / seg * .5, .045], 'stalk')
    for (let k = 0; k < 3; k++) {
      const a = hash3(seed, i, k) * TAU
      const m = mulM(rotY(a), rotZ(deg(-30)))
      const d = apply(m, [1, 0, 0])
      b.e([x + d[0] * .16, h * (.55 + k * .18) + d[1] * .16, z + d[2] * .16], [.16, .02, .05], 'bleaf', { m })
    }
  })
  return b.model({
    stalk: mat('#7cc05a', { pattern: p => ((p[1] * 3.2) % 1) < .12 ? 'node' : null }),
    node: mat('#4e8a3c'),
    bleaf: mat('#5aa848', {}, 1.1),
  })
}

function bush(seed: number) {
  const b = new Builder()
  const blobs: [V3, number][] = [[[0, .22, 0], .3], [[.18, .18, .12], .22], [[-.16, .18, -.1], .22], [[-.1, .2, .16], .2], [[.12, .2, -.16], .2], [[0, .38, 0], .2]]
  blobs.forEach(([c, r]) => b.e(c, [r, r * .85, r], 'leaf', { fuzz: .7, bump: .9 }))
  for (let i = 0; i < 6; i++) {
    const a = hash3(seed, i, 8) * TAU
    b.e([Math.cos(a) * .26, .2 + hash3(seed, i, 4) * .2, Math.sin(a) * .26], [.035, .035, .035], 'flower')
  }
  return b.model({
    leaf: mat('#3f8a3a', { pattern: p => valueNoise3(p[0] * 9, p[1] * 9, p[2] * 9, 3) > .7 ? 'leaf2' : null }, 1.15),
    leaf2: mat('#66ac48'),
    flower: mat('#f4f0ff'),
  })
}

function rock(seed: number) {
  const b = new Builder()
  b.e([0, .2, 0], [.36, .28, .3], 'rock', { bump: .5, m: rotY(seed) })
  b.e([.18, .14, .14], [.2, .16, .18], 'rock', { bump: .5 })
  b.e([-.2, .12, -.08], [.18, .13, .18], 'rock', { bump: .5 })
  b.e([-.05, .42, .02], [.18, .1, .16], 'moss', { bump: .6, fuzz: .3 })
  return b.model({
    rock: mat('#9a94a4', { pattern: p => valueNoise3(p[0] * 6, p[1] * 6, p[2] * 6, 2) > .68 ? 'rock2' : null }, 1.1),
    rock2: mat('#7c7688'),
    moss: mat('#7aa050'),
  })
}

function sunflower() {
  const b = new Builder()
  b.e([0, .32, 0], [.034, .34, .034], 'stem')
  for (const side of [-1, 1]) {
    b.e([side * .093, .27 + side * .068, 0], [.136, .047, .067], 'leaf', { m: rotZ(side * .35) })
  }
  for (let i = 0; i < 10; i++) {
    const a = i * TAU / 10
    b.e([Math.cos(a) * .145, .69 + Math.sin(a) * .145, 0], [.105, .058, .035], 'petal', { m: rotZ(a) })
  }
  b.e([0, .69, 0], [.125, .125, .065], 'seeds')
  return b.model({ stem: mat('#5a873d'), leaf: mat('#529446'), petal: mat('#ffd447'), seeds: mat('#75492e') })
}

function flowers(seed: number) {
  const b = new Builder()
  const colors = ['red', 'yellow', 'pink', 'white']
  for (let i = 0; i < 9; i++) {
    const x = (hash3(seed, i, 1) - .5) * .7, z = (hash3(seed, i, 2) - .5) * .7
    const h = .1 + hash3(seed, i, 3) * .08
    b.e([x, h / 2, z], [.015, h / 2, .015], 'stem')
    b.e([x + .03, .03, z], [.05, .02, .03], 'stem')
    b.e([x, h + .02, z], [.045, .035, .045], colors[i % 4])
  }
  return b.model({
    stem: mat('#4a9a3c'),
    red: mat('#ea4a5a'),
    yellow: mat('#f8d040'),
    pink: mat('#f890c0'),
    white: mat('#f4f4ff'),
  })
}

function perch() {
  const b = new Builder()
  b.e([0, .05, 0], [.24, .055, .21], 'base')
  b.e([0, .48, 0], [.075, .48, .075], 'wood')
  b.e([0, .91, 0], [.37, .065, .075], 'wood')
  b.e([-.17, .9, -.08], [.045, .045, .14], 'wood')
  b.e([-.18, .93, -.2], [.08, .03, .05], 'leaf')
  return b.model({ base: mat('#917252'), wood: mat('#ac7543'), leaf: mat('#68a34e') })
}

function lamp() {
  const b = new Builder()
  b.e([0, .05, 0], [.12, .05, .12], 'iron')
  b.e([0, .5, 0], [.035, .48, .035], 'iron')
  b.e([0, 1.02, 0], [.11, .1, .11], 'glass')
  b.e([0, 1.14, 0], [.13, .04, .13], 'iron')
  b.e([0, .9, 0], [.09, .02, .09], 'iron')
  return b.model({ iron: mat('#3c3a4c', {}, .8), glass: mat('#ffe890', { flat: .3 }) })
}

function exerciseWheel(frame: number) {
  const b = new Builder()
  b.e([0, .055, 0], [.32, .055, .21], 'stand')
  b.e([0, .24, -.14], [.052, .22, .042], 'stand')
  for (let i = 0; i < 18; i++) {
    const a = (i + frame / 4) * TAU / 18
    b.e([.33 * Math.cos(a), .43 + .33 * Math.sin(a), 0], [.085, .038, .095], i % 3 ? 'rim' : 'mark', { m: rotZ(a + Math.PI / 2) })
    if (i % 3 === 0) b.e([.16 * Math.cos(a), .43 + .16 * Math.sin(a), -.055], [.18, .016, .016], 'spoke', { m: rotZ(a) })
  }
  b.e([0, .43, 0], [.052, .052, .08], 'mark')
  return b.model({ stand: mat('#8c613f'), rim: mat('#519f9d'), mark: mat('#f5cb74'), spoke: mat('#a8d9bd') })
}

export function objectModel(kind: ObjectKind, seed = 1): Model {
  switch (kind) {
    case 'tree': return tree(seed)
    case 'palm': return palm(seed)
    case 'bamboo': return bamboo(seed)
    case 'bush': return bush(seed)
    case 'rock': return rock(seed)
    case 'wheel': return exerciseWheel(seed)
    case 'sunflower': return sunflower()
    case 'flowers': return flowers(seed)
    case 'perch': return perch()
    case 'lamp': return lamp()
    case 'pond': return rock(seed)
  }
}

// ---------------- えさ ----------------

export function foodModel(kind: FoodKind, left = 1): Model {
  const b = new Builder()
  const k = .6 + left * .4
  if (kind === 'meat') {
    b.e([0, .1, 0], [.17 * k, .1 * k, .13 * k], 'meat')
    b.e([.2, .1, 0], [.1, .03, .03], 'bone')
    b.e([.3, .12, .03], [.04, .04, .04], 'bone')
    b.e([.3, .08, -.03], [.04, .04, .04], 'bone')
    return b.model({ meat: mat('#c8483e', { pattern: (_p, n) => n[1] > .75 ? 'fat' : null }), fat: mat('#f09080'), bone: mat('#f8f0e0') })
  }
  if (kind === 'fish') {
    b.e([0, .08, 0], [.18 * k, .07, .06], 'fish')
    b.e([-.2, .08, 0], [.07, .06, .015], 'fin')
    b.mark([0, .08, 0], [.18 * k, .07, .06], [.8, .3, .5], 'eye')
    b.mark([0, .08, 0], [.18 * k, .07, .06], [.8, .3, -.5], 'eye')
    return b.model({ fish: mat('#7ab8e8', { pattern: (_p, n) => n[1] < -.2 ? 'belly' : null }), belly: mat('#e8f4fc'), fin: mat('#5a8ac8') })
  }
  if (kind === 'sunflowerSeed') {
    for (const side of [-1, 1]) {
      b.e([side * .06, .05 * k, side * .04], [.104 * k, .046 * k, .052 * k], 'hull', { m: rotY(side * .45) })
    }
    return b.model({ hull: mat('#493e38', { pattern: p => Math.abs(p[2]) < .015 ? 'stripe' : null }), stripe: mat('#e7d7b0') })
  }
  if (kind === 'acorn') {
    b.e([0, .11 * k, 0], [.11 * k, .14 * k, .11 * k], 'nut')
    b.e([0, .20 * k, 0], [.125 * k, .065 * k, .125 * k], 'cap')
    b.e([.015 * k, .275 * k, 0], [.022 * k, .047 * k, .021 * k], 'cap', { m: rotZ(-.3) })
    return b.model({ nut: mat('#c78947'), cap: mat('#704629') })
  }
  if (kind === 'seaweed') {
    for (const side of [-1, 0, 1]) {
      const lean = side * .46
      b.e([side * .045, .095 * k, side * .022], [.039, .10 * k, .018], 'blade', { m: rotZ(-lean) })
      b.e([side * .065, .198 * k, side * .022], [.045, .067 * k, .018], 'tip', { m: rotZ(lean * .65) })
    }
    return b.model({ blade: mat('#378067'), tip: mat('#73b67a') })
  }
  if (kind === 'twig') {
    b.e([0, .065, 0], [.22 * k, .038, .038], 'bark')
    b.e([.025, .103, .025], [.112 * k, .024, .024], 'bark', { m: rotZ(deg(32)) })
    b.e([.11, .162, .025], [.06 * k, .02, .035], 'leaf', { m: rotZ(deg(24)) })
    b.e([-.20 * k, .065, 0], [.026, .031, .031], 'wood')
    return b.model({ bark: mat('#925e39'), wood: mat('#e2bc85'), leaf: mat('#94b954') })
  }
  if (kind === 'cricket') {
    b.e([-.025, .09, 0], [.15 * k, .061, .055], 'wing')
    b.e([.104 * k, .108, 0], [.065, .065, .059], 'body')
    for (const side of [-1, 1]) {
      b.e([-.055, .078, side * .06], [.095, .023, .021], 'leg', { m: rotZ(deg(28)) })
      b.e([-.16, .056, side * .071], [.06, .014, .012], 'leg', { m: rotZ(-deg(42)) })
      b.e([.18, .19, side * .041], [.111, .009, .009], 'leg', { m: rotZ(deg(42)) })
      b.mark([.104 * k, .108, 0], [.065, .065, .059], [.5, .3, side * .8], 'eye')
    }
    return b.model({ wing: mat('#95683f'), body: mat('#634832'), leg: mat('#bea16e') })
  }
  if (kind === 'grass') {
    for (let i = 0; i < 7; i++) {
      const a = i / 7 * TAU
      const m = mulM(rotY(a), rotZ(deg(70)))
      b.e([Math.cos(a) * .06, .12 * k, -Math.sin(a) * .06], [.018, .14 * k, .03], i % 2 ? 'grass' : 'grass2', { m })
    }
    b.e([0, .06, 0], [.16 * k, .07 * k, .16 * k], 'grass', { fuzz: .5, bump: .8 })
    return b.model({ grass: mat('#6cb848'), grass2: mat('#a8d858') })
  }
  // くだもの（りんごと バナナ）
  b.e([0, .1, 0], [.11 * k, .1 * k, .11 * k], 'apple')
  b.e([0, .21, 0], [.012, .03, .012], 'stem')
  b.e([.03, .22, 0], [.03, .01, .02], 'leaf')
  if (left > .5) b.e([.14, .05, .1], [.14, .04, .05], 'banana', { m: rotY(deg(30)) })
  return b.model({ apple: mat('#e84040'), stem: mat('#6a4a2a'), leaf: mat('#58ac44'), banana: mat('#f8d850') })
}

// ---------------- そのほか ----------------

export function poopModel(): Model {
  const b = new Builder()
  b.e([0, .05, 0], [.1, .05, .1], 'poop')
  b.e([0, .11, 0], [.07, .04, .07], 'poop')
  b.e([.01, .16, 0], [.035, .03, .035], 'poop')
  return b.model({ poop: mat('#8a5a34') })
}

/** おきゃくさん（こどもと おとな）。 */
export function visitorModel(seed: number, t: number, walking: boolean): Model {
  const b = new Builder()
  const shirts = ['#e05050', '#4a8ae0', '#f0c030', '#50b070', '#c060d0', '#f08040']
  const hairs = ['#3a2418', '#6a3a1a', '#1c1c28', '#b07030']
  const skin = ['#f4c8a0', '#e0a878', '#c08058'][Math.floor(hash3(seed, 1, 1) * 3)]
  const kid = hash3(seed, 2, 2) > .45
  const k = kid ? .8 : 1.05
  const sw = walking ? Math.sin(t * TAU) * deg(28) : 0
  for (const z of [-1, 1]) b.leg([0, .3 * k, z * .06 * k], .3 * k, .04 * k, z * sw, 'pants', 'shoe', 1.2)
  b.e([0, .44 * k, 0], [.11 * k, .16 * k, .12 * k], 'shirt')
  for (const z of [-1, 1]) b.group([0, .56 * k, z * .13 * k], rotZ(-z * sw * .8), bb => bb.e([0, .44 * k, z * .14 * k], [.035 * k, .12 * k, .035 * k], 'shirt'))
  const head: V3 = [0, .72 * k, 0], hr: V3 = [.13 * k, .13 * k, .13 * k]
  b.e(head, hr, 'skin')
  b.e([-.03 * k, .78 * k, 0], [.13 * k, .1 * k, .135 * k], 'hair')
  if (hash3(seed, 3, 3) > .6) b.e([0, .86 * k, 0], [.15 * k, .03 * k, .15 * k], 'hat')
  for (const z of [-.45, .45]) b.mark(head, hr, [.8, 0, z], 'eye')
  return b.model({
    shirt: mat(shirts[Math.floor(hash3(seed, 4, 4) * shirts.length)]),
    pants: mat(['#3a4a7a', '#5a4a3a', '#6a6a78'][Math.floor(hash3(seed, 5, 5) * 3)]),
    shoe: mat('#3a2a2a'),
    skin: mat(skin),
    hair: mat(hairs[Math.floor(hash3(seed, 6, 6) * hairs.length)]),
    hat: mat('#f8e8a0'),
  })
}

/** さくの 1マスぶん（+X の むきに ながい）。 */
export function fenceModel(): Model {
  const b = new Builder()
  b.e([-.5, .26, 0], [.05, .27, .05], 'post')
  b.e([-.5, .55, 0], [.06, .03, .06], 'post')
  b.e([0, .38, 0], [.5, .03, .025], 'rail')
  b.e([0, .18, 0], [.5, .03, .025], 'rail')
  return b.model({ post: mat('#8a5c38'), rail: mat('#b07c48') })
}

/** さくの かどの はしら。 */
export function postModel(): Model {
  const b = new Builder()
  b.e([0, .28, 0], [.06, .29, .06], 'post')
  b.e([0, .58, 0], [.075, .035, .075], 'post')
  return b.model({ post: mat('#8a5c38') })
}

/** ホタルや ちょうちょ など ちいさな もの は 絵の がわで かく。ここは テスト用に ぜんぶの 種類を かえす。 */
export const ALL_POSES: Pose[] = ['idle', 'walk', 'eat', 'sleep', 'act', 'swim', 'fly']

export { hash3 }
export const _internal = { giraffeLine, rotX }
