// まるい パーツに 左上からの 光と かげを つけて、ドット絵を やく。
// canvas が つかえない ところ（テストなど）では null を かえし、絵なしで すすむ。
import type { MonsterId, Orientation } from './data'
import { BASE_SIZE, EVOLVED_SCALE, EVOLVED_SIZE, RAMPS, SPRITES, type Part, type Pose, type Transform } from './sprites'

const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]
const LIGHT = (() => {
  const v = [-.45, -.6, .66]
  const m = Math.hypot(...v)
  return v.map(a => a / m)
})()

type Def = { size: number; parts: readonly Part[]; face: (pose: Pose) => ReturnType<typeof SPRITES.hinokoro.face> }

const identity: Transform = (x, y) => [x, y]
const defs = new Map<string, Def>()

/** しんかごは もとの パーツを 大きくして、つけたしと いろがえを する。 */
export function spriteDef(id: MonsterId, evolved: boolean): Def {
  const key = `${id}${evolved ? '+' : ''}`
  const cached = defs.get(key)
  if (cached) return cached
  const s = SPRITES[id]
  let def: Def
  if (!evolved) {
    def = { size: BASE_SIZE, parts: s.parts, face: pose => s.face(pose, identity) }
  } else {
    const k = EVOLVED_SCALE
    const cx = EVOLVED_SIZE / 2
    const by = EVOLVED_SIZE - 4
    const T: Transform = (x, y) => [Math.round(cx + (x - 24) * k), Math.round(by + (y - 44) * k)]
    const tf = (p: Part): Part => ({ ...p, x: cx + (p.x - 24) * k, y: by + (p.y - 44) * k, rx: p.rx * k, ry: p.ry * k, c: s.evolution.recolor[p.c] ?? p.c })
    def = { size: EVOLVED_SIZE, parts: [...s.parts, ...s.evolution.add].map(tf), face: pose => s.face(pose, T) }
  }
  defs.set(key, def)
  return def
}

type Shade = { owner: Int16Array; level: Int8Array; parts: readonly Part[]; size: number }

/** 1ドットずつ、いちばん まえの パーツと あかるさの だんを きめる。 */
export function shadeSprite(id: MonsterId, evolved: boolean, pose: Pose): Shade {
  const d = spriteDef(id, evolved)
  const S = d.size
  const parts = d.parts.filter(p => !p.only || (p.only === 'front' ? pose !== 'back' : p.only === pose))
  const owner = new Int16Array(S * S).fill(-1)
  const level = new Int8Array(S * S)
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      let best = -1, bz = -1e9, bl = 0
      parts.forEach((p, i) => {
        const c = Math.cos(p.r), s = Math.sin(p.r)
        const dx = x + .5 - p.x, dy = y + .5 - p.y
        const u = (dx * c + dy * s) / p.rx, v = (-dx * s + dy * c) / p.ry
        const dd = u * u + v * v
        if (dd <= 1 && p.z >= bz) {
          bz = p.z
          best = i
          const nx = u * c - v * s, ny = u * s + v * c, nz = Math.sqrt(Math.max(0, 1 - dd))
          const q = nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2] + (BAYER[y % 4][x % 4] / 16 - .5) * .16
          bl = q > .9 ? 5 : q > .52 ? 4 : q > .18 ? 3 : q > -.18 ? 2 : 1
        }
      })
      owner[y * S + x] = best
      level[y * S + x] = bl
    }
  }
  return { owner, level, parts, size: S }
}

/** やいた いろを RGBA の ならびで かえす（ふちどりは となりの いろの こい いろ）。 */
export function spritePixels(id: MonsterId, evolved: boolean, pose: Pose): Uint8ClampedArray {
  const { owner, level, parts, size: S } = shadeSprite(id, evolved, pose)
  const out = new Uint8ClampedArray(S * S * 4)
  const put = (x: number, y: number, hex: string) => {
    if (x < 0 || y < 0 || x >= S || y >= S) return
    const i = (y * S + x) * 4
    out[i] = parseInt(hex.slice(1, 3), 16)
    out[i + 1] = parseInt(hex.slice(3, 5), 16)
    out[i + 2] = parseInt(hex.slice(5, 7), 16)
    out[i + 3] = 255
  }
  const at = (x: number, y: number) => x < 0 || y < 0 || x >= S || y >= S ? -1 : owner[y * S + x]
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const o = owner[y * S + x]
      if (o < 0) {
        const near = ([[x + 1, y, 1], [x, y + 1, 1], [x - 1, y, 0], [x, y - 1, 0]] as const)
          .map(([a, b, lit]) => [at(a, b), lit] as const).filter(q => q[0] >= 0)
        if (near.length) {
          const [pi, lit] = near[0]
          put(x, y, RAMPS[parts[pi].c][lit && near.length < 2 ? 1 : 0])
        }
        continue
      }
      const p = parts[o]
      let l = level[y * S + x]
      const nb = [at(x + 1, y), at(x - 1, y), at(x, y + 1), at(x, y - 1)]
      // ちがう いろの パーツが うしろに ある さかいめは、こい いろの せんに する。
      if (nb.some(q => q >= 0 && q !== o && parts[q].z < p.z && parts[q].c !== p.c)) l = Math.min(l, 1)
      put(x, y, RAMPS[p.c][l])
    }
  }
  for (const [x, y, c] of spriteDef(id, evolved).face(pose)) put(x, y, c)
  return out
}

const baked = new Map<string, HTMLCanvasElement | null>()

function bake(id: MonsterId, evolved: boolean, pose: Pose): HTMLCanvasElement | null {
  const key = `${id}:${evolved ? 1 : 0}:${pose}`
  if (baked.has(key)) return baked.get(key) ?? null
  let result: HTMLCanvasElement | null = null
  if (typeof document !== 'undefined') {
    const S = spriteDef(id, evolved).size
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = S
    const ctx = canvas.getContext('2d')
    if (ctx) {
      const img = ctx.createImageData(S, S)
      img.data.set(spritePixels(id, evolved, pose))
      ctx.putImageData(img, 0, 0)
      result = canvas
    }
  }
  baked.set(key, result)
  return result
}

export function spriteSize(evolved: boolean) {
  return evolved ? EVOLVED_SIZE : BASE_SIZE
}

/** キャラダイスの むきで ポーズを えらび、まわしたり つぶしたり して かく。 */
export function drawMonster(target: HTMLCanvasElement, id: MonsterId, evolved: boolean, orientation: Orientation = 'tachi', options: { pose?: Pose; flip?: boolean; shadow?: boolean } = {}) {
  const S = spriteSize(evolved)
  if (target.width !== S) target.width = S
  if (target.height !== S) target.height = S
  const g = target.getContext('2d')
  if (!g) return false
  const pose: Pose = orientation === 'utsubuse' ? 'back' : orientation === 'aomuke' ? 'belly' : options.pose ?? 'front'
  const src = bake(id, evolved, pose)
  if (!src) return false
  g.clearRect(0, 0, S, S)
  g.imageSmoothingEnabled = false
  if (options.shadow !== false) {
    g.fillStyle = 'rgba(20,16,40,.18)'
    g.beginPath()
    g.ellipse(S / 2, S - 3, S * .27, 2.6, 0, 0, Math.PI * 2)
    g.fill()
  }
  g.save()
  g.translate(S / 2, S / 2)
  if (orientation === 'sakadachi') g.scale(1, -1)
  if (orientation === 'yokoL') g.rotate(-Math.PI / 2)
  if (orientation === 'yokoR') g.rotate(Math.PI / 2)
  if (orientation === 'utsubuse' || orientation === 'aomuke') {
    g.translate(0, S / 6)
    g.scale(1, .72)
  }
  if (options.flip) g.scale(-1, 1)
  g.drawImage(src, -S / 2, -S / 2)
  g.restore()
  return true
}
