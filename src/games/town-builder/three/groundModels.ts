import * as THREE from 'three'
import { colOf, COLS, railMask, roadMask, rowOf, ROWS, waterMask, type Ground, type Town } from '../town'
import { directions, segmentsOf } from '../trackGeometry'
import { Frame, matrixOf, type Mat, type TownKit } from './townKit'
import { tileCenter, tileNoise, type Point } from './townLayout'

// じめん・かわ・みち・せんろ。マスの うえの めんが y=0。
// みちと せんろの かたちは 2D と おなじ trackGeometry の せんから つくる。

const LAND: Record<Exclude<Ground, 'water'>, readonly [string, string]> = {
  grass: ['#9bd66f', '#92ce66'],
  sand: ['#f4dfa6', '#eed597'],
  snow: ['#fbfdff', '#edf3f9'],
}
const SOIL = '#b07a4a'
const WATER = '#5bbde8'
const BRIDGE = '#8d6e52'
const BRIDGE_RAIL = '#c8a27a'
const SIDEWALK = '#d9d4c7'
const BRIDGE_WALK = '#e8dcc8'
const ASPHALT = '#5d6470'
const LINE = '#ffffff'
const BALLAST = '#c2b59b'
const SLEEPER = '#8b5a2b'
const RAIL = '#5f6b78'

/** みちの はば など（1マス = 1）。 */
const ROAD = { walk: 0.62, asphalt: 0.48 }
const TRACK = { ballast: 0.42, sleeper: 0.34, gauge: 0.11, rail: 0.026 }

type Segment =
  | { kind: 'line'; ax: number; az: number; bx: number; bz: number }
  | { kind: 'arc'; cx: number; cz: number; a0: number; a1: number }

/** 2D の 0〜100 の せんを、マスの まんなかが 0 の 3D の せんへ。 */
function segmentsFor(mask: number): { segments: Segment[]; junction: boolean } {
  const { segments, junction } = segmentsOf(mask)
  const p = (point: readonly [number, number]) => [point[0] / 100 - 0.5, point[1] / 100 - 0.5] as const
  return {
    junction,
    segments: segments.map(({ from, to, center }) => {
      const [ax, az] = p(from)
      const [bx, bz] = p(to)
      if (!center) return { kind: 'line', ax, az, bx, bz }
      const [cx, cz] = p(center)
      const a0 = Math.atan2(az - cz, ax - cx)
      let a1 = Math.atan2(bz - cz, bx - cx)
      // 90ど だけ まわる ほうに そろえる。
      if (a1 - a0 > Math.PI) a1 -= Math.PI * 2
      if (a0 - a1 > Math.PI) a1 += Math.PI * 2
      return { kind: 'arc', cx, cz, a0, a1 }
    }),
  }
}

/** せんの うえの t（0〜1）の いちと、すすむ むきへ x じくを むける かいてん。 */
function sample(segment: Segment, t: number): { x: number; z: number; angle: number } {
  if (segment.kind === 'line') {
    const dx = segment.bx - segment.ax
    const dz = segment.bz - segment.az
    return { x: segment.ax + dx * t, z: segment.az + dz * t, angle: Math.atan2(-dz, dx) }
  }
  const angle = segment.a0 + (segment.a1 - segment.a0) * t
  const sign = Math.sign(segment.a1 - segment.a0)
  const tx = -Math.sin(angle) * sign
  const tz = Math.cos(angle) * sign
  return { x: segment.cx + Math.cos(angle) * 0.5, z: segment.cz + Math.sin(angle) * 0.5, angle: Math.atan2(-tz, tx) }
}

function lengthOf(segment: Segment): number {
  if (segment.kind === 'line') return Math.hypot(segment.bx - segment.ax, segment.bz - segment.az)
  return Math.abs(segment.a1 - segment.a0) * 0.5
}

/** せんに そった おびを おく。offset は せんから よこへの ずれ。 */
function strip(f: Frame, segment: Segment, material: Mat, width: number, y0: number, y1: number, offset = 0): void {
  if (segment.kind === 'arc') {
    const radius = 0.5 + offset
    f.put(f.kit.arc(segment.cx, segment.cz, radius - width / 2, radius + width / 2, segment.a0, segment.a1, y0, y1), material, [0, 0, 0], [1, 1, 1])
    return
  }
  const dx = segment.bx - segment.ax
  const dz = segment.bz - segment.az
  const length = Math.hypot(dx, dz)
  const nx = -dz / length
  const nz = dx / length
  f.box(material, [length, y1 - y0, width], [(segment.ax + segment.bx) / 2 + nx * offset, y0, (segment.az + segment.bz) / 2 + nz * offset], [0, Math.atan2(-dz, dx), 0])
}

/** 白線は上面だけ。交差点の各入口には横断歩道を描く。 */
function markings(f: Frame, segment: Segment, junction: boolean, dead: boolean): void {
  if (junction) {
    const { x, z, angle } = sample(segment, 0.36)
    const rotation = [-Math.PI / 2, 0, angle] as const
    for (let i = -2; i <= 2; i++) {
      const offset = i * 0.085
      f.put(f.kit.plane(), LINE, [x + Math.sin(angle) * offset, 0.034, z + Math.cos(angle) * offset], [0.105, 0.05, 1], rotation)
    }
    return
  }
  const count = segment.kind === 'arc' ? 3 : dead ? 2 : 4
  for (const t of steps(count)) {
    const point = sample(segment, t)
    f.put(f.kit.plane(), LINE, [point.x, 0.034, point.z], [0.09, 0.022, 1], [-Math.PI / 2, 0, point.angle])
  }
}

/** まくらぎ。 */
function along(f: Frame, segment: Segment, material: Mat, size: readonly [number, number, number], y: number, ts: readonly number[]): void {
  for (const t of ts) {
    const point = sample(segment, t)
    f.box(material, size, [point.x, y, point.z], [0, point.angle, 0])
  }
}

/** まんなかの いた（こうさてん・いきどまり）。 */
function hub(f: Frame, material: Mat, width: number, y0: number, y1: number, round: boolean): void {
  if (round) f.cyl(material, width / 2, y1 - y0, [0, y0, 0], 16)
  else f.box(material, [width, y1 - y0, width], [0, y0, 0])
}

function steps(count: number): number[] {
  return Array.from({ length: count }, (_, index) => (index + 0.5) / count)
}

/** 直線の橋はアーチと支柱、曲線と行き止まりは道に沿った欄干。 */
function bridgeRails(f: Frame, segments: Segment[], offset: number): void {
  for (const segment of segments) {
    for (const side of [-offset, offset]) {
      if (segment.kind !== 'line' || lengthOf(segment) < 1) {
        strip(f, segment, BRIDGE_RAIL, 0.035, 0, 0.1, side)
        continue
      }
      // 円弧を垂直に立て、両端を橋げたに合わせる。
      const { angle } = sample(segment, 0.5)
      const rail = new Frame(f.kit, f.base.clone().multiply(matrixOf([0, 0, 0], [0, angle, 0])), false)
      const span = Math.asin(0.48 / 0.7)
      const arch = f.kit.arc(0, 0.51, 0.68, 0.7, -Math.PI / 2 - span, -Math.PI / 2 + span, -0.017, 0.017)
      rail.put(arch, '#c85841', [0, 0, side], [1, 1, 1], [-Math.PI / 2, 0, 0])
      for (const x of [-0.3, 0, 0.3]) {
        rail.box(BRIDGE_RAIL, [0.035, x === 0 ? 0.18 : 0.11, 0.032], [x, 0, side])
      }
    }
  }
}

function road(f: Frame, mask: number, bridge: boolean): void {
  const walk = bridge ? BRIDGE_WALK : SIDEWALK
  if (mask === 0) {
    // つながって いない みちは まるい ひろば。
    if (bridge) f.cyl(BRIDGE, 0.36, 0.07, [0, -0.07, 0], 18)
    f.cyl(walk, 0.33, 0.02, [0, 0, 0], 18)
    f.cyl(ASPHALT, 0.26, 0.012, [0, 0.02, 0], 18)
    f.cyl(LINE, 0.08, 0.004, [0, 0.032, 0], 12)
    return
  }
  const { segments, junction } = segmentsFor(mask)
  const dead = directions(mask).length === 1
  if (bridge) {
    for (const segment of segments) strip(f, segment, BRIDGE, 0.72, -0.07, 0)
    if (junction || dead) hub(f, BRIDGE, 0.72, -0.07, 0, dead)
    if (!junction) bridgeRails(f, segments, 0.35)
  }
  for (const segment of segments) strip(f, segment, walk, ROAD.walk, 0, 0.02)
  if (junction || dead) hub(f, walk, ROAD.walk, 0, 0.02, dead)
  for (const segment of segments) strip(f, segment, ASPHALT, ROAD.asphalt, 0.02, 0.03)
  if (junction || dead) hub(f, ASPHALT, ROAD.asphalt, 0.02, 0.03, dead)
  for (const segment of segments) markings(f, segment, junction, dead)
}

function rail(f: Frame, mask: number, bridge: boolean, overRoad: boolean): void {
  const { segments, junction } = segmentsFor(mask)
  if (bridge && !overRoad) {
    for (const segment of segments) strip(f, segment, BRIDGE, 0.56, -0.07, 0)
    if (junction) hub(f, BRIDGE, 0.56, -0.07, 0, false)
    if (!junction) bridgeRails(f, segments, 0.27)
  }
  const base = overRoad ? 0.03 : 0.04
  if (!overRoad) {
    for (const segment of segments) strip(f, segment, BALLAST, TRACK.ballast, 0, 0.025)
    if (junction) hub(f, BALLAST, TRACK.ballast, 0, 0.025, false)
    for (const segment of segments) {
      const count = Math.max(2, Math.round(lengthOf(segment) * 8))
      along(f, segment, SLEEPER, [0.055, 0.015, TRACK.sleeper], 0.025, steps(count))
    }
  }
  for (const segment of segments) {
    for (const side of [-TRACK.gauge, TRACK.gauge]) strip(f, segment, RAIL, TRACK.rail, base, base + 0.022, side)
  }
}

export type Crossing = { index: number; center: Point; lamps: THREE.Mesh[] }

/**
 * ふみきりの けいほうき。でんしゃが ちかい ときに あかい ランプが こうごに ひかる。
 * はしらや ばってんは うごかないので まちと いっしょに まとめ、ランプは ひだり・みぎ の くみごとに 1つの Mesh に する。
 */
function crossingSignals(kit: TownKit, index: number, root: THREE.Group): Crossing {
  const center = tileCenter(index)
  const sides: { geometry: THREE.BufferGeometry; matrix: THREE.Matrix4 }[][] = [[], []]
  // かどは みち・せんろが とおらない（カーブも かどから 0.19 より うちがわ）。
  for (const [cx, cz] of [[0.4, -0.4], [-0.4, 0.4]] as const) {
    const base = matrixOf([center.x + cx, 0, center.z + cz], [0, Math.atan2(-cx, -cz), 0])
    const signal = new Frame(kit, base)
    signal.cyl('#3d3d3d', 0.018, 0.44, [0, 0, 0], 8)
    signal.box('#ffd43b', [0.17, 0.035, 0.012], [0, 0.38, 0.02], [0, 0, Math.PI / 4])
    signal.box('#ffd43b', [0.17, 0.035, 0.012], [0, 0.38, 0.02], [0, 0, -Math.PI / 4])
    signal.box('#3d3d3d', [0.14, 0.03, 0.02], [0, 0.27, 0.01])
    ;[-0.05, 0.05].forEach((side, n) => {
      sides[n].push({ geometry: kit.ball(0), matrix: matrixOf([side, 0.3, 0.03], [0, 0, 0], [0.03, 0.03, 0.03]).premultiply(base) })
    })
  }
  const lamps = sides.map((parts) => kit.joined(parts, '#5a1d1d'))
  root.add(...lamps)
  return { index, center, lamps }
}

/** よるの がいとうの あかりの わ（ひるは みえない）。 */
export function createPoolMaterial(kit: TownKit): THREE.MeshBasicMaterial {
  return kit.own(new THREE.MeshBasicMaterial({
    color: '#ffe680',
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  }))
}

function lamp(f: Frame, pool: THREE.Material): void {
  f.cyl('#7b8794', 0.016, 0.36, [-0.41, 0, -0.41], 8)
  f.box('#7b8794', [0.12, 0.016, 0.016], [-0.36, 0.35, -0.41])
  f.flatBall(f.kit.glow('bulb'), 0.035, [-0.31, 0.34, -0.41], 0)
  f.flatPut(f.kit.disc(12), pool, [-0.31, 0.035, -0.41], [0.34, 1, 0.34])
}

function addTufts(matrices: THREE.Matrix4[], center: Point, index: number): void {
  const count = Math.floor(tileNoise(index, 7) * 3)
  for (let n = 0; n < count; n += 1) {
    const x = (tileNoise(index, 10 + n) - 0.5) * 0.7
    const z = (tileNoise(index, 20 + n) - 0.5) * 0.7
    const radius = 0.05 + tileNoise(index, 30 + n) * 0.03
    matrices.push(matrixOf([center.x + x, 0, center.z + z], undefined, [radius, radius * 1.1, radius]))
  }
}

export type GroundResult = { crossings: Crossing[]; pool: THREE.MeshBasicMaterial }

/** じめん・かわ・みち・せんろを kit に おき、ふみきりの けいほうきを root に たす。 */
export function buildGround(kit: TownKit, town: Town, root: THREE.Group): GroundResult {
  const pool = createPoolMaterial(kit)
  const crossings: Crossing[] = []
  // 草は区画ごとに同じ形を使い回し、描画とタップ判定の範囲を絞る。
  const patchSize = 16
  const patches = new Map<number, THREE.Matrix4[]>()
  const surface = kit.own(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2))
  const waterMaterial = kit.mat(WATER, { rough: 0.18, metal: 0.05 })
  // ちずの したの つち。
  new Frame(kit, new THREE.Matrix4(), false).box(SOIL, [COLS, 0.55, ROWS], [0, -0.65, 0])
  new Frame(kit, new THREE.Matrix4(), false).box('#8a5a32', [COLS - 0.6, 0.25, ROWS - 0.6], [0, -0.9, 0])
  town.forEach((tile, index) => {
    const center = tileCenter(index)
    const ground = tile.ground
    const water = ground === 'water'
    const col = colOf(index)
    const row = rowOf(index)
    const material = water ? waterMaterial : LAND[ground][(col + row) % 2]
    const part = tile.part
    // ちずの ふち・みずぎわは よこも みえる。それいがいの マスは うえの めんだけで よい。
    const edge = col === 0 || col === COLS - 1 || row === 0 || row === ROWS - 1
    const needBox = edge || (!water && waterMask(town, index) !== 0)
    const hasTrack = part === 'road' || part === 'rail' || part === 'crossing'
    if (needBox || hasTrack) {
      const base = matrixOf([center.x, 0, center.z])
      const flat = new Frame(kit, base, false)
      if (needBox) flat.box(material, [1, water ? 0.06 : 0.1, 1], [0, -0.1, 0])
      else if (water) kit.place(surface, material, matrixOf([center.x, -0.04, center.z]), false)
      else kit.place(surface, material, base, false)
      if (part === 'road' || part === 'crossing') road(flat, roadMask(town, index), water)
      if (part === 'rail' || part === 'crossing') rail(flat, railMask(town, index), water, part === 'crossing')
      if (part === 'crossing') crossings.push(crossingSignals(kit, index, root))
      if (part === 'road' && !water && (col + row) % 2 === 0) lamp(new Frame(kit, base), pool)
    } else if (water) {
      kit.place(surface, material, matrixOf([center.x, -0.04, center.z]), false)
    } else {
      kit.place(surface, material, matrixOf([center.x, 0, center.z]), false)
    }
    if (!part && ground === 'grass') {
      const key = Math.floor(row / patchSize) * Math.ceil(COLS / patchSize) + Math.floor(col / patchSize)
      let matrices = patches.get(key)
      if (!matrices) {
        matrices = []
        patches.set(key, matrices)
      }
      addTufts(matrices, center, index)
    }
  })
  for (const matrices of patches.values()) {
    if (!matrices.length) continue
    const grass = kit.instanced(kit.tuft(), '#6fbf4a', matrices.length, false)
    matrices.forEach((matrix, index) => grass.setMatrixAt(index, matrix))
    grass.computeBoundingSphere()
    grass.frustumCulled = true
    root.add(grass)
  }
  return { crossings, pool }
}
