// たたかいの 画面を ちいさな ドットの キャンバスに かく。
//   えだ: よこから（よるの もり）
//   まるた: ななめから（ひるの もりの じめん）
//   きりかぶ: ななめから 回りこむ
// カメラは たたかって いる 2ひきに ちかよって ついていく。むしは ZOOM ばいの こまかさで かく。
// せいしした はいけい（そら・じめんの もよう・まるた・きりかぶ）は いちど だけ つくって とっておく。

import { atEdge, Direction, pressure } from './direction'
import { windupDuration } from './techniques'
import { StageCamera } from './stageCamera'
import { StumpCamera } from './stumpCamera'
import type { Battle, Fighter } from './battle'
import type { Fx, Particle } from './fx'
import { lengthPx } from './model'
import { fighterMotion, motionPosition, type FighterMotion } from './motion'
import { bayer, ditherIndex, hash2, hex, makeCanvas, packRgb, type Img, type Rgb } from './pixel'
import type { Species } from './species'
import { beetleSprite, type Sprite } from './sprite'
import { fallFloor, groundHeight, LOG_HALF, LOG_RADIUS, STUMP_RADIUS, type Stage } from './stages'

type G = CanvasRenderingContext2D

/** ばしょの 1 が なんドットか（むしの 絵の こまかさ）。 */
export const ZOOM = 1.5

/**
 * ドットの キャンバスの 大きさを きめる。minW × minH が かならず はいる いちばん 大きな ばいりつに する。
 * こまかい 画面（ばいりつ 3 いじょう）は せいすうばいで くっきり、あらい 画面では はんぱな ばいりつも つかって
 * どの 画面でも おなじくらいの 大きさに みえるように する。
 */
export function viewSize(cssW: number, cssH: number, dpr: number, minW: number, minH: number) {
  const dw = Math.max(1, Math.round(cssW * dpr)), dh = Math.max(1, Math.round(cssH * dpr))
  const fit = Math.min(dw / minW, dh / minH)
  const scale = fit >= 3 ? Math.floor(fit) : Math.max(1, fit)
  return { w: Math.ceil(dw / scale), h: Math.ceil(dh / scale), scale, dw, dh }
}

export type ViewSize = ReturnType<typeof viewSize>

/** ステージの カメラの まど（ばしょの 大きさ）を ドットに した 大きさ。 */
export function stageDots(stage: Stage) {
  return { w: Math.round(stage.viewW * ZOOM), h: Math.round(stage.viewH * ZOOM) }
}

/** チームの いろ（じぶん・あいて）。 */
export const TEAM_COLORS = ['#ff4a4a', '#3a9aff'] as const

// ---------------- うつしかた ----------------

type Cam = { axis: number; elevation: number; zoom: number; cx: number; cy: number; ca: number; sa: number; ce: number; se: number; camU: number; camV: number }

function makeCam(stage: Pick<Stage, 'axis' | 'elevation'>, cx: number, cy: number, camU = 0, camV = 0, zoom = 1): Cam {
  return { axis: stage.axis, elevation: stage.elevation, zoom, cx, cy, ca: Math.cos(stage.axis), sa: Math.sin(stage.axis), ce: Math.cos(stage.elevation), se: Math.sin(stage.elevation), camU, camV }
}

/** ばしょの ざひょう → 画面（x, y, おくゆき）。 */
function project(cam: Cam, u: number, v: number, z: number): [number, number, number] {
  const uu = u - cam.camU, vv = v - cam.camV
  const X = uu * cam.ca - vv * cam.sa
  const Y = uu * cam.sa + vv * cam.ca
  return [cam.cx + X * ZOOM * cam.zoom, cam.cy - (Y * cam.se + z * cam.ce) * ZOOM * cam.zoom, Y * cam.ce - z * cam.se]
}

// ---------------- どうぐ ----------------

/** ImageData に 1ドットずつ かく ための ちいさな いれもの。wrap なら はみだした ぶんを はんたいがわへ（くりかえし もよう）。 */
class Pixels {
  data: Uint32Array
  image: ImageData
  constructor(public g: G, public w: number, public h: number, private wrap = false) {
    this.image = g.createImageData(w, h)
    this.data = new Uint32Array(this.image.data.buffer)
  }
  set(x: number, y: number, c: Rgb) {
    let ix = Math.floor(x), iy = Math.floor(y)
    if (this.wrap) { ix = ((ix % this.w) + this.w) % this.w; iy = ((iy % this.h) + this.h) % this.h }
    if (ix < 0 || iy < 0 || ix >= this.w || iy >= this.h) return
    this.data[iy * this.w + ix] = packRgb(c)
  }
  done() { this.g.putImageData(this.image, 0, 0) }
}

const rgb = (ramp: readonly string[]) => ramp.map(hex)

function pixelCanvas(w: number, h: number, paint: (px: Pixels) => void, wrap = false) {
  const made = makeCanvas(w, h)
  if (!made) return null
  const px = new Pixels(made.ctx, made.canvas.width, made.canvas.height, wrap)
  paint(px)
  px.done()
  return made.canvas
}

// ---------------- えだ（よこから） ----------------

const NIGHT = rgb(['#070a22', '#0c1230', '#131a40', '#1c2050', '#272660', '#33306c'])
const BARK = rgb(['#1c120a', '#2c1c10', '#402a18', '#563a22', '#6e4c2e', '#8a6440'])
const BRANCH_T = Math.round(13 * ZOOM)
const TILE = 128

function makeNightSky(w: number, h: number) {
  return pixelCanvas(w, h, px => {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const t = Math.min(1, y / (h * .85))
        px.set(x, y, NIGHT[ditherIndex(t, NIGHT.length, x, y)])
        const star = hash2(x, y, 3)
        if (y < h * .6 && star > .9965) px.set(x, y, star > .9993 ? [255, 250, 220] : [150, 160, 210])
      }
    }
    // おつきさま。
    const mx = Math.round(w * .82), my = Math.round(h * .17), mr = Math.max(10, Math.round(Math.min(w, h) * .07))
    for (let y = -mr - 7; y <= mr + 7; y++) {
      for (let x = -mr - 7; x <= mr + 7; x++) {
        const d = Math.hypot(x, y)
        if (d <= mr) {
          const crater = hash2(Math.floor((x + 40) / 4), Math.floor((y + 40) / 4), 21) > .78
          const shade = x + y > mr * .6
          px.set(mx + x, my + y, crater ? [220, 214, 170] : shade ? [232, 226, 186] : [250, 246, 214])
        } else if (d <= mr + 6 && bayer(mx + x, my + y) < (1 - (d - mr) / 6) * .45) {
          px.set(mx + x, my + y, [70, 72, 120])
        }
      }
    }
  })
}

/** くりかえし つかえる もりの かげ（はばは TILE の ばいすう）。 */
function makeForestStrip(h: number, color: Rgb, seed: number, top: number, bumpy: number) {
  const W = TILE * 4
  return pixelCanvas(W, h, px => {
    for (let x = 0; x < W; x++) {
      // しゅうきてきな なみ（はじと はじが つながる）。
      const a = x / W * Math.PI * 2
      const crown = Math.sin(a * 3 + seed) * .5 + Math.sin(a * 7 + seed * 2) * .3 + Math.sin(a * 13 + seed * 3) * .2
      const y0 = Math.round(top + crown * bumpy)
      for (let y = Math.max(0, y0); y < h; y++) {
        if (y === y0 && hash2(x, seed, 7) < .5) continue
        px.set(x, y, color)
      }
      // みき。
      if ((x + seed * 37) % 97 < 8) for (let y = Math.max(0, y0 - 6); y < h; y++) px.set(x, y, color)
    }
  })
}

function makeBarkTile() {
  return pixelCanvas(TILE, BRANCH_T + 6, px => {
    for (let x = 0; x < TILE; x++) {
      const crack = hash2(x >> 1, 0, 41) < .14
      for (let y = 0; y < BRANCH_T; y++) {
        const round = 1 - Math.abs((y - BRANCH_T * .38) / (BRANCH_T * .62))
        let t = .15 + round * .7 + (hash2(x >> 1, y >> 1, 43) - .5) * .25
        if (y <= 1) t = 1
        if (crack && y > 2 && y < BRANCH_T - 3) t -= .35
        px.set(x, y, BARK[ditherIndex(t, BARK.length, x, y)])
      }
      // したの かげ。
      for (let y = BRANCH_T; y < BRANCH_T + 6; y++) if (bayer(x, y) < .5 - (y - BRANCH_T) * .09) px.set(x, y, [10, 8, 20])
    }
  })
}

// ---------------- じめん（ななめ・うえ） ----------------

const MOSS = rgb(['#24361a', '#2e4620', '#3a5626', '#4a6a2e', '#5c7e36'])
const DIRT = rgb(['#3a2c1c', '#4a3824', '#5a462c'])
const GROUND_TILE = 128

/** くりかえし しきつめる もりの じめん。 */
function makeGroundTile(seed: number) {
  const n = GROUND_TILE
  return pixelCanvas(n, n, px => {
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const k = hash2(x >> 2, y >> 2, seed) * .5 + hash2(x >> 3, y >> 3, seed + 1) * .5
        const t = .3 + k * .6
        px.set(x, y, k < .22 ? DIRT[ditherIndex(t, DIRT.length, x, y)] : MOSS[ditherIndex(t, MOSS.length, x, y)])
      }
    }
    // おちば と こいし。
    for (let i = 0; i < n * n / 300; i++) {
      const x = Math.floor(hash2(i, 1, seed + 5) * n), y = Math.floor(hash2(i, 2, seed + 5) * n)
      const kind = hash2(i, 3, seed + 5)
      const color: Rgb = kind < .35 ? [176, 110, 44] : kind < .6 ? [150, 70, 36] : kind < .8 ? [200, 160, 60] : [120, 116, 104]
      const big = kind < .8 ? 3 : 2
      for (let dy = 0; dy < big; dy++) for (let dx = 0; dx < big + 1; dx++) if (dx + dy < big + 1) px.set(x + dx, y + dy, color)
      if (kind < .8) px.set(x + big, y + big - 1, [color[0] * .6, color[1] * .6, color[2] * .6])
    }
    // くさ。
    for (let i = 0; i < n * n / 420; i++) {
      const x = Math.floor(hash2(i, 9, seed) * n), y = Math.floor(hash2(i, 8, seed) * n)
      for (let k = 0; k < 4; k++) px.set(x + k - 1, y - (k === 1 || k === 2 ? 4 : 2), [110, 160, 60])
      px.set(x, y - 1, [80, 130, 50]); px.set(x + 1, y - 1, [80, 130, 50])
      px.set(x, y - 2, [96, 146, 56])
    }
  }, true)
}

// ---------------- まるた（ななめから） ----------------

const LOG_BARK = rgb(['#24160c', '#382414', '#4e341c', '#664426', '#7e5832', '#9a7044'])
const LOG_WOOD = rgb(['#7a5432', '#966a40', '#b0844e', '#c89c62', '#dcb478'])
const LOG_MOSS = rgb(['#3a5a22', '#4e722a', '#669034'])

type Prop = { canvas: Img; ox: number; oy: number }

/** まるたの はんいを 画面に うつした ときの わく（原点が 0,0）。 */
function logBox(cam: Cam, pad: number) {
  const R = LOG_RADIUS, L = LOG_HALF + 6
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
  for (const u of [-L, L]) for (const v of [-R * 2.2, R * 1.2]) for (const z of [0, -2 * R]) {
    const [x, y] = project(cam, u, v, z)
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y)
  }
  return { x0: Math.floor(x0) - pad, y0: Math.floor(y0) - pad, w: Math.ceil(x1 - x0) + pad * 2, h: Math.ceil(y1 - y0) + pad * 2 }
}

/** まるたの かげ（じめんの うえ、てまえがわへ のびる）。 */
function makeLogShadow(stage: Stage): Prop | null {
  const cam = makeCam(stage, 0, 0)
  const box = logBox(cam, 8)
  const canvas = pixelCanvas(box.w, box.h, px => {
    for (let s = -LOG_HALF - 8; s <= LOG_HALF + 8; s += .4) {
      for (let v = -LOG_RADIUS * 1.9; v <= LOG_RADIUS * .4; v += .4) {
        const [x, y] = project(cam, s, v, -LOG_RADIUS * 2)
        const ix = Math.round(x - box.x0), iy = Math.round(y - box.y0)
        const edge = Math.min(LOG_HALF + 8 - Math.abs(s), v + LOG_RADIUS * 1.9) / 8
        if (bayer(ix, iy) < Math.min(.6, edge)) px.set(ix, iy, [22, 32, 14])
      }
    }
  })
  return canvas ? { canvas, ox: -box.x0, oy: -box.y0 } : null
}

/** まるたを ひかりの せんで かく（ななめから みた つつ）。 */
function makeLog(stage: Stage): Prop | null {
  const cam = makeCam(stage, 0, 0)
  const box = logBox(cam, 2)
  const R = LOG_RADIUS, L = LOG_HALF + 4
  const A = [cam.ca, cam.sa, 0] as const
  const Uv = [0, cam.se, cam.ce] as const, Fv = [0, cam.ce, -cam.se] as const
  const light = norm3([-.4, -.2, .9])
  const canvas = pixelCanvas(box.w, box.h, px => {
    for (let sy = 0; sy < box.h; sy++) {
      for (let sx = 0; sx < box.w; sx++) {
        // 画面の 点 → せかいの ひかりの すじ（まるたの じくは z = -R）。
        const X = (sx + box.x0 + .5) / ZOOM, Y = -(sy + box.y0 + .5) / ZOOM
        const o = [X - Fv[0] * 400, Uv[1] * Y - Fv[1] * 400, Uv[2] * Y - Fv[2] * 400 + R]
        // じくに すいちょくな せいぶん。
        const od = o[0] * A[0] + o[1] * A[1], fd = Fv[0] * A[0] + Fv[1] * A[1]
        const op = [o[0] - A[0] * od, o[1] - A[1] * od, o[2]]
        const fp = [Fv[0] - A[0] * fd, Fv[1] - A[1] * fd, Fv[2]]
        const a = fp[0] * fp[0] + fp[1] * fp[1] + fp[2] * fp[2]
        const b = 2 * (op[0] * fp[0] + op[1] * fp[1] + op[2] * fp[2])
        const c = op[0] * op[0] + op[1] * op[1] + op[2] * op[2] - R * R
        let best = Infinity, normal: number[] | null = null, cap = false, rr = 0, along = 0
        const disc = b * b - 4 * a * c
        if (disc >= 0) {
          const t = (-b - Math.sqrt(disc)) / (2 * a)
          const s = od + fd * t
          if (Math.abs(s) <= L) {
            best = t
            normal = norm3([op[0] + fp[0] * t, op[1] + fp[1] * t, op[2] + fp[2] * t])
            along = s
          }
        }
        // はしの まるい きりくち。
        for (const end of [L, -L]) {
          if (Math.abs(fd) < 1e-6) continue
          const t = (end - od) / fd
          if (t >= best) continue
          const p = [op[0] + fp[0] * t, op[1] + fp[1] * t, op[2] + fp[2] * t]
          const r = Math.hypot(p[0], p[1], p[2])
          if (r <= R) { best = t; normal = [A[0] * Math.sign(end), A[1] * Math.sign(end), 0]; cap = true; rr = r }
        }
        if (!normal) continue
        const lit = Math.max(0, normal[0] * light[0] + normal[1] * light[1] + normal[2] * light[2])
        if (cap) {
          const ring = Math.floor(rr / 3.2 + hash2(Math.floor(rr), 0, 5) * .6) % 2
          if (rr > R - 2.2) px.set(sx, sy, LOG_BARK[1])
          else px.set(sx, sy, LOG_WOOD[ditherIndex(.25 + lit * .6 + ring * .2 - (rr < 2 ? .3 : 0), LOG_WOOD.length, sx, sy)])
          continue
        }
        // かわの すじ（まわりの かくど と ながさの むき）。
        const ang = Math.atan2(normal[2], normal[0] * -A[1] + normal[1] * A[0])
        const ridge = hash2(Math.floor(ang * 9 + hash2(Math.floor(along / 7), 1, 2) * 1.2), 3, 31) < .3
        const moss = normal[2] > .55 && hash2(Math.floor(along / 5), Math.floor(ang * 6), 77) < .28
        const t = .12 + lit * .8 - (ridge ? .22 : 0)
        px.set(sx, sy, moss ? LOG_MOSS[ditherIndex(t, LOG_MOSS.length, sx, sy)] : LOG_BARK[ditherIndex(t, LOG_BARK.length, sx, sy)])
      }
    }
  })
  return canvas ? { canvas, ox: -box.x0, oy: -box.y0 } : null
}

function norm3(v: number[]) {
  const l = Math.hypot(v[0], v[1], v[2]) || 1
  return [v[0] / l, v[1] / l, v[2] / l]
}

// ---------------- きりかぶ（天面と樹皮） ----------------

const STUMP_WOOD = rgb(['#8a6038', '#a07046', '#b88454', '#cc9a64', '#dcb07a', '#e8c48e'])
const STUMP_BARK = rgb(['#2a1a0e', '#3c2614', '#52341c', '#684426'])

function makeStump(): Prop | null {
  const R = STUMP_RADIUS * ZOOM
  const half = Math.ceil(R + 26)
  const size = half * 2
  const canvas = pixelCanvas(size, size, px => {
    for (let y = -half; y < half; y++) {
      for (let x = -half; x < half; x++) {
        const d = Math.hypot(x, y)
        const ang = Math.atan2(y, x)
        const edge = R + 10 + Math.sin(ang * 23) * 1.8 + (hash2(Math.floor(ang * 50), 1, 9) - .5) * 3.5
        if (d > edge) continue
        const sx = x + half, sy = y + half
        const lit = .5 - (x + y) / (R * 4)
        if (d > R) {
          const ridge = hash2(Math.floor(ang * 80), 2, 13) < .35
          px.set(sx, sy, STUMP_BARK[ditherIndex(lit + .1 - (ridge ? .25 : 0), STUMP_BARK.length, sx, sy)])
          continue
        }
        // ねんりん。
        const wob = Math.sin(ang * 5 + d * .04) * 2 + Math.sin(ang * 11) * .9
        const ring = (d + wob) / (6.5 * ZOOM)
        const line = ring - Math.floor(ring) < .16
        const crack = Math.abs(Math.sin(ang * 3 + 1.1)) < .01 * (d / R) * 3 && d > 24 && d < R * .9
        let t = .45 + lit * .5 + (line ? -.3 : 0) + (hash2(sx >> 1, sy >> 1, 4) - .5) * .12
        if (d > R - 4) t -= .25
        if (d < 7) t -= .35
        if (crack) t = 0
        px.set(sx, sy, STUMP_WOOD[ditherIndex(t, STUMP_WOOD.length, sx, sy)])
      }
    }
  })
  return canvas ? { canvas, ox: half, oy: half } : null
}

/** 天面の絵は一度だけ作り、回転してから奥行き方向に縮める。 */
function drawStump(g: G, cam: Cam, top: Prop) {
  const [x, y] = project(cam, 0, 0, 0)
  const radius = STUMP_RADIUS * ZOOM + 9
  const depth = 60 * ZOOM * cam.ce
  g.save()
  g.translate(x, y)
  g.scale(cam.zoom, cam.zoom)
  g.fillStyle = 'rgba(14,23,9,.48)'
  g.beginPath()
  g.ellipse(9, depth + 6, radius + 8, (radius + 8) * cam.se, 0, 0, 2 * Math.PI)
  g.fill()
  // 円柱の手前半分。樹皮の縦じまは切り株上の角度に固定する。
  for (let i = -radius; i < radius; i += 2) {
    const angle = Math.acos((i + 1) / radius)
    const bottom = Math.sin(angle) * radius * cam.se
    const band = Math.floor((angle + cam.axis) * 32)
    const shade = hash2(band, 0, 9) + .25 * Math.sin(angle) - .28 * i / radius
    g.fillStyle = shade < .36 ? '#281a12' : shade < .65 ? '#43291a' : shade < .95 ? '#5b3922' : '#775032'
    g.fillRect(i, bottom - 12, 2, depth + 12)
    g.fillStyle = 'rgba(22,12,6,.38)'
    g.fillRect(i, bottom + depth * .73, 2, depth * .27)
  }
  g.scale(1, cam.se)
  g.rotate(-cam.axis)
  g.drawImage(top.canvas, -top.ox, -top.oy)
  g.restore()
}

// ---------------- かげ ----------------

const shadowCache = new Map<string, Img | null>()
function shadowSprite(rx: number, ry: number) {
  const key = `${rx}|${ry}`
  let img = shadowCache.get(key)
  if (img === undefined) {
    const made = makeCanvas(rx * 2 + 1, ry * 2 + 1)
    img = null
    if (made) {
      made.ctx.fillStyle = 'rgba(8,10,6,.55)'
      for (let y = -ry; y <= ry; y++) {
        for (let x = -rx; x <= rx; x++) {
          const d = (x * x) / (rx * rx) + (y * y) / (ry * ry)
          if (d <= 1 && bayer(x + rx, y + ry) < 1.05 - d * .55) made.ctx.fillRect(x + rx, y + ry, 1, 1)
        }
      }
      img = made.canvas
    }
    shadowCache.set(key, img)
  }
  return img
}

// ---------------- シーン ----------------

type Layers = {
  w: number; h: number
  sky?: Img | null; far?: Img | null; mid?: Img | null; bark?: Img | null
}

/** 1ドットの つぶを ZOOM に あわせた 大きさで。 */
const DOT = Math.max(1, Math.round(ZOOM))

export class Scene {
  readonly direction = new Direction()
  private layers: Layers | null = null
  private groundPattern?: CanvasPattern | null
  private ground: Img | null | undefined
  private props: { shadow?: Prop | null; body?: Prop | null } | null = null
  get camU() { return this.camera.u }
  private readonly camera: StageCamera | StumpCamera
  private lastCam: Cam | null = null
  private lastW = 1
  private lastH = 1

  private stump: boolean

  constructor(public stage: Stage) {
    this.stump = stage.id === 'stump'
    this.camera = this.stump ? new StumpCamera(stage) : new StageCamera(stage)
  }

  private ensure(w: number, h: number) {
    if (!this.layers || this.layers.w !== w || this.layers.h !== h) {
      this.layers = this.stage.id === 'branch'
        ? {
          w, h,
          sky: makeNightSky(w, h),
          far: makeForestStrip(h, [16, 22, 52], 1.3, h * .4, h * .08),
          mid: makeForestStrip(h, [12, 26, 34], 4.1, h * .74, h * .05),
          bark: makeBarkTile(),
        }
        : { w, h }
    }
    if (this.ground === undefined && this.stage.id !== 'branch') this.ground = makeGroundTile(this.stage.id === 'log' ? 3 : 8)
    if (!this.props) {
      this.props = this.stage.id === 'log' ? { shadow: makeLogShadow(this.stage), body: makeLog(this.stage) }
        : this.stage.id === 'stump' ? { body: makeStump() } : {}
    }
    return this.layers
  }

  /** ばしょの 点が 画面の どこに あるか（キャンバスの はば・たかさに たいする わりあい）。 */
  toScreen(u: number, v: number, z: number): [number, number] | null {
    if (!this.lastCam) return null
    const [x, y] = project(this.lastCam, u, v, z)
    return [x / this.lastW, y / this.lastH]
  }

  draw(g: G, battle: Battle, fx: Fx, time: number, w: number, h: number, dt: number, labels = true) {
    const layers = this.ensure(w, h)
    const stump = this.stump
    const camera = this.camera
    camera.update(battle, dt, w / ZOOM, h / ZOOM, fx.calm)
    g.imageSmoothingEnabled = false
    const rise = camera.height * Math.cos(camera.elevation) * ZOOM * camera.zoom
    const victory = battle.winner !== null && !fx.calm ? Math.min(h * .09, 20) * Math.min(1, battle.stateT * 2) : 0
    const cy = camera instanceof StageCamera ? h * camera.centerY : Math.round(h / 2) + victory
    const cam = makeCam(camera, Math.round(w / 2), cy + rise, camera.u, camera.v, camera.zoom)
    const shake = this.direction.shake
    cam.cx += Math.round(2 * shake * Math.sin(time * 79))
    cam.cy += Math.round(3 * shake * Math.cos(time * 92))
    this.lastCam = cam
    this.lastW = w
    this.lastH = h
    if (this.stage.id === 'branch') this.drawBranchBackground(g, layers, cam, fx.calm ? 0 : time)
    else this.drawGround(g, cam, w, h)
    const lightTime = fx.calm ? 0 : time
    const motions = battle.f.map(f => {
      const opponent = battle.f[1 - f.side]
      return fighterMotion(f, fx.calm, {
        readyTime: battle.stateT,
        edge: atEdge(battle, f),
        pressure: pressure(battle, f),
        recoil: this.direction.recoil,
        held: opponent.sp.id === 'hercules' && opponent.state === 'strike' && opponent.move === 'lift',
      })
    })
    const fighters = [...battle.f].sort((a, b) => project(cam, a.u, a.v, a.z)[2] < project(cam, b.u, b.v, b.z)[2] ? 1 : -1)
    // 足場のむこう側へ落ちた虫を先に描く。
    const behind = (f: Fighter) => f.z < -4 && (stump ? f.u * cam.sa + f.v * cam.ca > 0 : this.stage.id === 'log' && f.v > 0)
    this.drawProp(g, cam, this.props?.shadow)
    for (const f of fighters) if (behind(f)) this.drawFighter(g, cam, f, lightTime, labels, fx.calm, motions[f.side])
    if (stump && this.props?.body) drawStump(g, cam, this.props.body)
    else this.drawProp(g, cam, this.props?.body)
    this.drawSurface(g, cam, lightTime)
    this.drawShadows(g, cam, battle, motions)
    if (!fx.calm) {
      const charge = Math.max(...battle.f.map(f => f.state === 'windup' && f.move && f.move !== 'rush'
        ? Math.min(1, f.t / windupDuration(f.sp, f.move)) : 0))
      if (charge > 0) {
        g.fillStyle = `rgba(22,10,33,${charge * .26})`
        g.fillRect(0, 0, w, h)
      }
    }
    this.drawParticles(g, cam, fx.parts, true, w, h)
    for (const f of fighters) if (!behind(f)) this.drawFighter(g, cam, f, lightTime, labels, fx.calm, motions[f.side])
    if (this.stage.id !== 'branch') for (const f of fighters) {
      if (f.state === 'out' && !behind(f)) this.drawGrass(g, cam, f)
    }
    this.drawParticles(g, cam, fx.parts, false, w, h)
    if (this.stage.id === 'branch') this.drawBranchFront(g, cam, w)
  }

  private drawGround(g: G, cam: Cam, w: number, h: number) {
    const tile = this.ground
    if (!tile) {
      g.fillStyle = '#3a5626'
      g.fillRect(0, 0, w, h)
      return
    }
    // じめんの もようは せかいに くっついて うごく。
    const groundZ = this.stage.id === 'log' ? -LOG_RADIUS * 2 : 0
    const [ox, oy] = project(cam, 0, 0, groundZ)
    if (this.stump) {
      const pattern = this.groundPattern ??= g.createPattern(tile, 'repeat')
      if (pattern) {
        g.save()
        g.beginPath()
        g.rect(0, 0, w, h)
        g.translate(ox, oy + 60 * ZOOM * cam.ce * cam.zoom)
        g.scale(cam.zoom, cam.zoom * cam.se)
        g.rotate(-cam.axis)
        g.fillStyle = pattern
        g.fill()
        g.restore()
        return
      }
    }
    const n = Math.max(1, Math.round(GROUND_TILE * cam.zoom))
    const sx = ((Math.round(ox) % n) + n) % n, sy = ((Math.round(oy) % n) + n) % n
    for (let y = sy - n; y < h; y += n) for (let x = sx - n; x < w; x += n) g.drawImage(tile, x, y, n, n)
    // 足場の下に残る草と落ち葉。丸太より先に描く。
    if (this.stage.id === 'log') {
      for (let i = 0; i < 80; i++) {
        const u = (hash2(i, 1, 12) - .5) * 310, v = (hash2(i, 2, 12) - .5) * 150
        const [x, y] = project(cam, u, v, groundZ)
        if (i % 3) {
          g.fillStyle = i % 2 ? '#73933c' : '#386328'
          for (let j = -1; j <= 1; j++) line(g, x, y, x + j * 3, y - (7 - Math.abs(j) * 3) * cam.zoom, 1)
        } else {
          g.fillStyle = i % 2 ? '#ab7636' : '#bf963d'
          line(g, x, y, x + 3 * cam.zoom, y - 2 * cam.zoom, 2)
        }
      }
    }
  }

  private drawProp(g: G, cam: Cam, prop: Prop | null | undefined) {
    if (!prop) return
    const [x, y] = project(cam, 0, 0, 0)
    g.drawImage(prop.canvas, Math.round(x - prop.ox * cam.zoom), Math.round(y - prop.oy * cam.zoom),
      prop.canvas.width * cam.zoom, prop.canvas.height * cam.zoom)
  }

  private drawBranchBackground(g: G, layers: Layers, cam: Cam, time: number) {
    const { w, h } = layers
    const cy = cam.cy
    if (layers.sky) g.drawImage(layers.sky, 0, 0)
    else { g.fillStyle = '#131a40'; g.fillRect(0, 0, w, h) }
    // ほしの またたき。
    for (let i = 0; i < 8; i++) {
      const x = Math.floor(hash2(i, 1, 99) * w), y = Math.floor(hash2(i, 2, 99) * h * .45)
      if (Math.sin(time * 2 + i * 1.7) > .6) { g.fillStyle = '#fffbe0'; g.fillRect(x, y, 1, 1); g.fillRect(x - 1, y, 3, 1); g.fillRect(x, y - 1, 1, 3) }
    }
    const scroll = cam.camU * ZOOM
    const tile = (img: Img | null | undefined, k: number) => {
      if (!img) return
      const W = Math.round(img.width * (1 + (cam.zoom - 1) * k))
      const off = ((-scroll * k) % W + W) % W
      for (let x = off - W; x < w; x += W) g.drawImage(img, Math.floor(x), 0, W, h)
    }
    tile(layers.far, .2)
    tile(layers.mid, .45)
    // 枝の表面・小枝・樹液を同じ原点から拡縮する。
    g.save()
    g.translate(cam.cx, cy)
    g.scale(cam.zoom, cam.zoom)
    g.translate(-cam.cx, -cy)
    const half = w / (2 * cam.zoom) + 6
    if (layers.bark) {
      const off = ((cam.cx - scroll) % TILE + TILE) % TILE
      for (let x = off - Math.ceil(half / TILE) * TILE; x < cam.cx + half; x += TILE) g.drawImage(layers.bark, Math.floor(x), cy)
    } else {
      g.fillStyle = '#563a22'
      g.fillRect(cam.cx - half, cy, half * 2, BRANCH_T)
    }
    // えだの こえだ と はっぱ（おくがわ）。
    const span = w / (ZOOM * cam.zoom)
    const run = Math.sin(this.direction.scare * Math.PI)
    const sway = this.direction.shake * Math.sin(time * 65) * 4
    const first = Math.floor((cam.camU - span) / 40), last = Math.ceil((cam.camU + span) / 40)
    for (let k = first; k <= last; k++) {
      if ((Math.abs(k) !== 2 && hash2(k, 5, 61) > .45) || Math.abs(k * 40) < 30) continue
      const x = Math.round(cam.cx + (k * 40 + hash2(k, 6, 61) * 20 - cam.camU) * ZOOM)
      const up = Math.abs(k) === 2 || hash2(k, 7, 61) < .5
      const len = Math.round((8 + hash2(k, 8, 61) * 10) * ZOOM)
      g.fillStyle = '#3a2616'
      for (let i = 0; i < len; i++) g.fillRect(x + Math.floor(i * (.7 + sway / len)), up ? cy - i : cy + BRANCH_T - 3 + i, 3, 1)
      const lx = x + Math.floor(len * .7 + sway), ly = up ? cy - len : cy + BRANCH_T + len - 3
      g.fillStyle = '#1f4a26'
      g.fillRect(lx - 3, ly - 3, 9, 6)
      g.fillStyle = '#2e6a32'
      g.fillRect(lx - 2, ly - 3, 6, 3)
      if (up) spectator(g, lx - Math.round(run * len * .65), Math.round(ly - 5 + run * len), k < 0)
    }
    // じゅえき（まんなか）。
    const sapX = Math.round(cam.cx - cam.camU * ZOOM)
    if (Math.abs(sapX - cam.cx) < half + 30) {
      const drip = Math.floor((Math.sin(time * 1.3) + 1) * 2.5)
      g.fillStyle = '#7a3c0a'; g.fillRect(sapX - 9, cy + 1, 18, 8)
      g.fillStyle = '#c8701a'; g.fillRect(sapX - 8, cy + 1, 16, 6); g.fillRect(sapX - 2, cy + 7, 4, 4 + drip)
      g.fillStyle = '#f0a83a'; g.fillRect(sapX - 6, cy + 1, 9, 3)
      g.fillStyle = `rgba(255,235,159,${.2 + .6 * run})`
      g.fillRect(sapX - 6, cy + 1, 12, 4)
      g.fillStyle = '#ffe08a'; g.fillRect(sapX - 5, cy + 1, 3, 1); g.fillRect(sapX, cy + 9 + drip, 1, 1)
    }
    g.restore()
  }

  private drawBranchFront(g: G, cam: Cam, w: number) {
    // てまえの はっぱ（ときどき）。
    const span = w / (ZOOM * cam.zoom)
    const first = Math.floor((cam.camU - span) / 70), last = Math.ceil((cam.camU + span) / 70)
    for (let k = first; k <= last; k++) {
      if (hash2(k, 1, 71) > .35) continue
      const x = Math.round(project(cam, k * 70 + 30, 0, 0)[0])
      const y = Math.round(cam.cy + (BRANCH_T + 6 + hash2(k, 2, 71) * 14) * cam.zoom)
      g.fillStyle = '#0e2414'
      g.fillRect(x - 8, y, 17, 7)
      g.fillRect(x - 5, y - 3, 11, 13)
      g.fillStyle = '#183a1e'
      g.fillRect(x - 5, y, 9, 3)
    }
  }

  private drawSurface(g: G, cam: Cam, time: number) {
    if (this.stump) {
      // 木漏れ日と苔は年輪と一緒に回る。観客は衝撃で縁まで逃げる。
      for (let i = 0; i < 34; i++) {
        const a = i * 2.4
        const radius = 30 + hash2(i, 1, 8) * 65
        const u = Math.cos(a) * radius, v = Math.sin(a) * radius
        const [x, y] = project(cam, u, v, 0)
        const light = sunlight(u, v, time)
        if (light > 0) {
          g.fillStyle = `rgba(255,244,161,${light * .17})`
          for (let j = -3; j <= 3; j++) {
            const r = (9 - Math.abs(j) * 2) * cam.zoom
            g.fillRect(Math.round(x - r), Math.round(y + j * 2), Math.round(2 * r), 2)
          }
        }
        if (i % 3) continue
        const [mx, my] = project(cam, 98 * Math.cos(a), 98 * Math.sin(a), 0)
        for (let k = -4; k <= 4; k++) {
          const h = 2 + Math.floor(hash2(k, i, 1) * 4)
          g.fillStyle = k % 2 ? '#63742b' : '#849038'
          g.fillRect(Math.round(mx) + k * 2, Math.round(my) - h, 2, h)
        }
      }
      for (let i = 0; i < 6; i++) {
        const run = Math.sin(this.direction.scare * Math.PI)
        const a = i * Math.PI / 3 + .34 + .04 * Math.sin(time * 2 + i) + run * .17
        const r = 87 + run * 12
        const [px, py] = project(cam, Math.cos(a) * r, Math.sin(a) * r, 1)
        const x = Math.round(px), y = Math.round(py)
        spectator(g, x, y, i % 2 === 1)
      }
    }
    if (this.stage.id === 'log') {
      // 木漏れ日と苔を丸太の曲面上に固定する。
      for (let i = 0; i < 64; i++) {
        const u = (hash2(i, 1, 9) * 2 - 1) * (LOG_HALF - 7)
        const v = hash2(i, 2, 9) * 28 - 17
        const z = groundHeight('log', v)
        const [x, y] = project(cam, u, v, z)
        const [tx, ty] = project(cam, u + 6, v, z)
        g.fillStyle = v < -10 ? '#698138' : `rgba(255,239,159,${sunlight(u, v, time) * .32})`
        line(g, x, y, tx, ty, i % 3 + 1)
      }
      const run = Math.sin(this.direction.scare * Math.PI)
      for (const side of [-1, 1]) {
        for (const v of [-12, 10]) {
          const u = side * (92 + v * .45 + run * 15)
          const [x, y] = project(cam, u, v, groundHeight('log', v) + 2)
          spectator(g, Math.round(x), Math.round(y), v > 0)
        }
      }
    }
    for (const mark of this.direction.marks) {
      const { u, v, z, du, dv, deep } = mark
      const [x, y] = project(cam, u, v, z)
      const [tx, ty] = project(cam, u + du, v + dv, groundHeight(this.stage.id, v + dv))
      g.fillStyle = 'rgba(255,220,136,.56)'
      line(g, x, y + 1, tx, ty + 1, deep ? 2 : 1)
      g.fillStyle = 'rgba(79,37,18,.62)'
      line(g, x, y, tx, ty, deep ? 2 : 1)
    }
  }

  private drawGrass(g: G, cam: Cam, f: Fighter) {
    const [x, y] = project(cam, f.u, f.v, fallFloor(this.stage.id))
    const sway = this.direction.grass * Math.sin(this.direction.grass * 18)
    for (let i = -11; i <= 11; i++) {
      const h = 5 + hash2(i, 2, 3) * 13
      g.fillStyle = i % 2 ? '#48732d' : '#71963a'
      line(g, x + i * 2, y + 3, x + i * 2.5 + sway * 6, y - h, 2)
    }
  }

  private drawShadows(g: G, cam: Cam, battle: Battle, motions: FighterMotion[]) {
    const top = this.stage.id === 'stump'
    for (const f of battle.f) {
      if (f.state === 'out' || f.state === 'fall' || f.pose.hang) continue
      const pos = motionPosition(f, motions[f.side])
      const ground = groundHeight(this.stage.id, f.v)
      const [x, y] = project(cam, pos.u, pos.v, ground)
      const air = Math.max(0, pos.z - ground)
      const k = Math.max(.35, 1 - air / 75)
      // からだ（ツノ・あごを のぞく）くらいの まるい かげ。
      const body = f.rear * 1.15 * k * ZOOM * cam.zoom
      const rx = Math.max(3, Math.round(body)), ry = Math.max(2, Math.round(body * (top ? cam.se * .85 : this.stage.id === 'branch' ? .12 : .45)))
      const img = shadowSprite(rx, ry)
      if (img) g.drawImage(img, Math.round(x - rx + (top ? 4 : 0)), Math.round(y - ry + (top ? 6 : 1)))
    }
  }

  private drawFighter(g: G, cam: Cam, f: Fighter, time: number, labels: boolean, calm: boolean, motion: FighterMotion) {
    const pos = motionPosition(f, motion)
    const yaw = f.heading + cam.axis + motion.yaw
    // 虫の絵は5度刻みで再利用し、地面や座標は連続的に動かす。
    const elevation = this.stump ? Math.round(cam.elevation * 36 / Math.PI) * Math.PI / 36 : cam.elevation
    const sprite = beetleSprite(f.sp, motion.pose, yaw, elevation, lengthPx(f.sp) * ZOOM)
    if (!sprite?.canvas) return
    const [x, y] = project(cam, pos.u, pos.v, pos.z)
    const lean = -motion.pitch * Math.cos(yaw) * cam.ce
    if (f.pose.hang) {
      // えだの したに さかさに ぶらさがる。
      drawSprite(g, sprite, x, y + (BRANCH_T - Math.round(5 * ZOOM)) * cam.zoom, cam.zoom, spriteRotation(0, lean), sprite.ox, 0)
    } else {
      drawSprite(g, sprite, x, y, cam.zoom, spriteRotation(f.pose.spin, lean), sprite.ox, sprite.oy)
    }
    if (!f.pose.flipped && !f.pose.spin && (this.stump || f.state !== 'fall')) {
      const sun = sunlight(pos.u, pos.v, time)
      const [hx, hy] = project(cam, pos.u - Math.cos(f.heading) * f.rear * .42, pos.v - Math.sin(f.heading) * f.rear * .42, pos.z + f.rear * .62)
      const moon = this.stage.id === 'branch'
      g.fillStyle = moon ? 'rgba(185,221,255,.72)' : `rgba(255,251,206,${sun * .64})`
      g.fillRect(Math.round(hx) - 2, Math.round(hy), 5, 1)
      g.fillRect(Math.round(hx), Math.round(hy) - 1, 1, 3)
      if (!this.stump && f.state === 'win') {
        const shine = .5 + .5 * Math.cos(time * 6)
        g.fillStyle = moon ? `rgba(201,239,255,${shine})` : `rgba(255,248,192,${shine})`
        const reach = f.front * .72
        const [tx, ty] = project(cam, pos.u + Math.cos(f.heading) * reach, pos.v + Math.sin(f.heading) * reach, pos.z + reach)
        g.fillRect(Math.round(tx) - 4, Math.round(ty), 9, 1)
        g.fillRect(Math.round(tx), Math.round(ty) - 4, 1, 9)
      }
    }
    if (!labels || f.state === 'out') return
    // チームの めじるし（▼）。
    const [, headY] = project(cam, pos.u, pos.v, pos.z + (f.pose.flipped ? 16 : 26))
    const bob = calm ? 0 : Math.round(Math.sin(time * 5 + f.side) * 2)
    const marker = Math.min(headY - 6, y - sprite.oy * cam.zoom - 4)
    const mx = Math.round(x), my = Math.round(Math.max(this.stump ? 2 : this.lastH * .21, marker + bob))
    g.fillStyle = '#0c0806'
    for (let i = 0; i < 6; i++) g.fillRect(mx - 6 + i, my - 1 + i, 13 - i * 2, 1)
    g.fillRect(mx - 6, my - 1, 13, 2)
    g.fillStyle = TEAM_COLORS[f.side]
    for (let i = 0; i < 5; i++) g.fillRect(mx - 5 + i, my + i, 11 - i * 2, 1)
    g.fillStyle = 'rgba(255,255,255,.55)'
    g.fillRect(mx - 4, my, 3, 1)
  }

  private drawParticles(g: G, cam: Cam, parts: readonly Particle[], back: boolean, w: number, h: number) {
    for (const p of parts) {
      const isBack = p.kind === 'dust' || p.kind === 'ring'
      if (isBack !== back) continue
      const [x, y] = project(cam, p.u, p.v, p.z)
      const a = p.life / p.max
      const ix = Math.round(x), iy = Math.round(y)
      switch (p.kind) {
        case 'ring': {
          const r = Math.round(p.size * ZOOM * cam.zoom * (1.6 - a))
          g.fillStyle = p.color
          const steps = 12 + r * 2
          for (let i = 0; i < steps; i++) {
            const t = i / steps * Math.PI * 2
            g.fillRect(Math.round(x + Math.cos(t) * r), Math.round(y + Math.sin(t) * r * (this.stump ? cam.se : .7)), DOT, DOT)
          }
          break
        }
        case 'burst': {
          // どーんと ひろがる ひかりの すじ。
          const grow = 1 - a
          const r0 = p.size * ZOOM * cam.zoom * grow * .4, r1 = p.size * ZOOM * cam.zoom * (.5 + grow)
          g.fillStyle = p.color
          for (let i = 0; i < 8; i++) {
            const t = i / 8 * Math.PI * 2 + .2
            const long = i % 2 ? .65 : 1
            line(g, x + Math.cos(t) * r0, y + Math.sin(t) * r0, x + Math.cos(t) * r1 * long, y + Math.sin(t) * r1 * long, DOT)
          }
          break
        }
        case 'lines': {
          // しゅうちゅうせん（まわりから まんなかへ）。
          const far = Math.hypot(w, h)
          const near = p.size * ZOOM * cam.zoom * (1.4 + (1 - a))
          g.fillStyle = p.color
          for (let i = 0; i < 28; i++) {
            const t = hash2(i, Math.floor(p.max * 100), 5) * Math.PI * 2
            const r = near + hash2(i, 3, 7) * p.size * ZOOM * cam.zoom
            line(g, x + Math.cos(t) * far, y + Math.sin(t) * far, x + Math.cos(t) * r, y + Math.sin(t) * r, 1)
          }
          break
        }
        case 'flash':
          g.fillStyle = `rgba(255,255,240,${(a * .35).toFixed(3)})`
          g.fillRect(0, 0, w, h)
          break
        case 'star':
          g.fillStyle = p.color
          g.fillRect(ix - DOT, iy, DOT * 3, DOT); g.fillRect(ix, iy - DOT, DOT, DOT * 3)
          break
        case 'glow':
          if (Math.sin(p.life * 4) > -.2) { g.fillStyle = p.color; g.fillRect(ix, iy, DOT, DOT); if (a > .3 && bayer(ix, iy) < .5) { g.fillStyle = 'rgba(200,255,120,.35)'; g.fillRect(ix - 1, iy - 1, DOT + 2, DOT + 2) } }
          break
        case 'dust': {
          const s = (a > .5 ? 2 : 1) * DOT
          g.fillStyle = p.color
          g.fillRect(ix, iy, s, s)
          break
        }
        case 'chip':
          g.fillStyle = p.color
          line(g, ix, iy, ix + Math.cos(a * 9) * 4, iy + Math.sin(a * 9) * 4, 2)
          break
        case 'sap':
          g.fillStyle = p.color
          g.fillRect(ix, iy, 3, 4)
          g.fillStyle = '#fff4a1'
          g.fillRect(ix, iy, 2, 1)
          break
        case 'leaf':
          g.fillStyle = p.color
          g.fillRect(ix, iy, DOT * 2, DOT)
          if (Math.sin(p.life * 6) > 0) g.fillRect(ix + DOT, iy - DOT, DOT, DOT)
          break
        default:
          g.fillStyle = p.color
          g.fillRect(ix, iy, p.size * DOT, p.size * DOT)
      }
    }
  }
}

function spectator(g: G, x: number, y: number, ant: boolean) {
  g.fillStyle = '#362117'
  if (ant) {
    for (let j = -1; j <= 1; j++) g.fillRect(x + j * 3, y - 1, 2 + Number(j !== 0), 2)
    g.fillRect(x - 1, y - 2, 1, 4)
    g.fillRect(x + 2, y - 2, 1, 4)
  } else {
    g.fillRect(x - 3, y - 2, 7, 5)
    g.fillRect(x - 2, y - 3, 4, 7)
    g.fillStyle = '#d33720'
    g.fillRect(x - 2, y - 2, 4, 5)
    g.fillStyle = '#301616'
    g.fillRect(x - 1, y - 2, 1, 1)
    g.fillRect(x, y + 1, 1, 1)
  }
}

function sunlight(u: number, v: number, time: number) {
  return Math.max(0, Math.sin(u * .082 + v * .065 + Math.sin(time * 1.4) * .5))
}

/** ドットの せん。 */
function line(g: G, x0: number, y0: number, x1: number, y1: number, size: number) {
  const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)))
  for (let i = 0; i <= n; i++) {
    const t = n ? i / n : 0
    g.fillRect(Math.round(x0 + (x1 - x0) * t), Math.round(y0 + (y1 - y0) * t), size, size)
  }
}

/** なげられた 回転は あらい コマ、わざの 小さな かたむきは こまかい コマで のこす。 */
export function spriteRotation(spin: number, lean: number) {
  const spinStep = Math.PI / 8, leanStep = Math.PI / 64
  return Math.round(spin / spinStep) * spinStep + Math.round(lean / leanStep) * leanStep
}

function drawSprite(g: G, s: Sprite, x: number, y: number, scale: number, rot: number, ox: number, oy: number) {
  if (!s.canvas) return
  if (!rot && scale === 1) {
    g.drawImage(s.canvas, Math.round(x - ox), Math.round(y - oy))
    return
  }
  g.save()
  // まわすときは からだの まんなか あたりを ささえに する。
  const pivotY = s.h * .5
  g.translate(Math.round(x), Math.round(y - (oy - pivotY) * scale))
  g.rotate(rot)
  g.drawImage(s.canvas, -ox * scale, -pivotY * scale, s.w * scale, s.h * scale)
  g.restore()
}

// ---------------- ずかん・サムネイル ----------------

/** えらぶ がめんの むしの 絵（ななめ まえから）。たたかいより こまかく かく。 */
export const PORTRAIT_ZOOM = 2
export function portraitSprite(sp: Species, leg = 0, lift = 0) {
  return beetleSprite(sp, { leg, lift, jaw: sp.group === 'kuwagata' ? 1 : 0, flipped: false }, -.42, .38, lengthPx(sp) * PORTRAIT_ZOOM, true)
}

/** はじまる まえに よく つかう 絵を つくって おく（たたかいの とちゅうで カクカク しないように）。 */
export function warmSprites(stage: Stage, battle: Battle, count: number) {
  let made = 0
  for (const f of battle.f) {
    const yaw = f.heading + stage.axis
    for (let leg = 0; leg < 4 && made < count; leg++) {
      for (const lift of [0, .5, 1]) {
        for (const jaw of f.sp.group === 'kuwagata' ? [0, 1] : [0]) {
          if (beetleSprite(f.sp, { leg: leg / 4, lift, jaw, flipped: false }, yaw, stage.elevation, lengthPx(f.sp) * ZOOM)) made++
        }
      }
    }
  }
  return made
}
