import * as THREE from 'three'
import type { Ground } from '../town'
import type { BuildingId } from '../parts'
import { GLASS_RATIO, type Frame, type Mat, type V3 } from './townKit'

// たてもの・しぜん・あそびばの 3D。いろは 2D の え（PartArt.tsx）に あわせる。
// しょうめんは ローカルの +z、じめんは y=0。1マスの ものは -0.5〜0.5、
// よこ 2マスの ものは x が -1〜1、2×2 の ものは x・z とも -1〜1 に おさめる（おおきく おく ときは まるごと ばいに する）。
// うごく ものは いっしょに うごく ぶんを 1つに まとめ（kit.moving）、おなじ かたちが ならぶ ものは InstancedMesh に して、えがく かいすうを へらす。

/** うごく ものの まいフレームの しごと。seconds は みはじめてからの びょう。 */
export type Tick = (seconds: number) => void

export type BuildContext = {
  readonly ground: Ground
  /** みちに つながって いて、よるに まどの あかりが つくか。 */
  readonly lit: boolean
  /** このマスで きまった 0〜1 の かず。 */
  readonly noise: (salt: number) => number
  /** うごく ものを まちに たす。 */
  readonly animate: (object: THREE.Object3D, tick: Tick) => void
}

type Win = readonly [x: number, y: number, width: number, height: number]

const FORWARD = new THREE.Vector3(0, 0, 1)
const scratch = { matrix: new THREE.Matrix4(), position: new THREE.Vector3(), quaternion: new THREE.Quaternion(), scale: new THREE.Vector3(), color: new THREE.Color() }

function floatingModel(draw: (frame: Frame) => void) {
  return (f: Frame, c: BuildContext) => {
    if (c.ground !== 'water') return draw(f)
    const pivot = f.group([0, 0, 0])
    const { frame, cluster } = f.kit.moving()
    draw(frame)
    const model = cluster.build()
    pivot.add(model)
    const phase = c.noise(1) * Math.PI * 2
    c.animate(pivot, (seconds) => {
      const wave = seconds * 1.4 + phase
      model.position.y = Math.sin(wave) * 0.018
      model.rotation.z = Math.cos(wave) * 0.055
    })
  }
}

function grid(xs: readonly number[], ys: readonly number[], width: number, height: number): Win[] {
  return ys.flatMap((y) => xs.map((x) => [x, y, width, height] as const))
}

function windowMat(f: Frame, c: BuildContext): THREE.Material {
  return f.kit.glow(c.lit ? 'window' : 'windowOff')
}

function framedWindow(f: Frame, glass: Mat, width: number, height: number, at: V3, angle: number): void {
  const rotation: V3 = [0, angle, 0]
  f.flatPut(f.kit.windowFrame(), '#536d82', at, [width, height, 0.01], rotation)
  const [x, y, z] = at
  f.flatPut(f.kit.plane(), glass, [x + Math.sin(angle) * 0.01, y, z + Math.cos(angle) * 0.01], [width * GLASS_RATIO, height * GLASS_RATIO, 1], rotation)
}

/** しょうめん（+z）と うしろの かべの まど。z は かべの まんなか、depth は おくゆき。 */
function frontWindows(f: Frame, c: BuildContext, depth: number, list: readonly Win[], z = 0, back = false): void {
  const material = windowMat(f, c)
  for (const [x, y, width, height] of list) {
    framedWindow(f, material, width, height, [x, y, z + depth / 2], 0)
    if (back) framedWindow(f, material, width, height, [x, y, z - depth / 2], Math.PI)
  }
}

/** みぎ・ひだりの かべの まど。list の x は おくゆきの いち。 */
function sideWindows(f: Frame, c: BuildContext, width: number, list: readonly Win[], x = 0): void {
  const material = windowMat(f, c)
  for (const [z, y, size, height] of list) {
    for (const side of [-1, 1]) framedWindow(f, material, size, height, [x + (side * width) / 2, y, z], side * Math.PI / 2)
  }
}

function door(f: Frame, material: Mat, width: number, height: number, x: number, depth: number, z = 0): void {
  f.flatBox(material, [width, height, 0.02], [x, 0, z + depth / 2])
}

function balconies(f: Frame, width: number, roof: number, floors: number[]): void {
  for (const y of floors) {
    f.box('#c98d5c', [width, 0.025, 0.1], [0, y, 0.325])
    f.flatBox('#fff4dc', [width, 0.058, 0.015], [0, y + 0.025, 0.367])
  }
  f.box('#edd5b4', [0.19, 0.09, 0.16], [-width * 0.24, roof, -0.1])
  f.flatBox('#89776c', [0.21, 0.02, 0.18], [-width * 0.24, roof + 0.09, -0.1])
}

function awning(f: Frame, color: string, y: number): void {
  for (let i = -3; i <= 3; i++) {
    f.box(i % 2 ? color : '#fff8e8', [0.08, 0.026, 0.13], [i * 0.08, y, 0.31], [0.35, 0, 0])
  }
}

/** かべに はりつけた まるい とけい。 */
function clock(f: Frame, x: number, y: number, z: number, radius: number): void {
  f.cyl('#ffffff', radius, 0.014, [x, y, z], 16, 1, [Math.PI / 2, 0, 0])
  f.box('#46404f', [0.01, radius * 0.7, 0.006], [x, y, z + 0.014])
  f.box('#46404f', [radius * 0.55, 0.01, 0.006], [x + radius * 0.27, y - 0.005, z + 0.014])
}

function tree(f: Frame, leaves: string, light: string, x: number, z: number, size: number): void {
  f.cyl('#8d5a2b', 0.045 * size, 0.26 * size, [x, 0, z], 5, 0.62)
  f.put(f.kit.foliage(3), leaves, [x, 0.38 * size, z], [0.215 * size, 0.22 * size, 0.22 * size])
  f.flatPut(f.kit.foliage(2), light, [x - 0.09 * size, 0.525 * size, z + 0.045 * size], [0.165 * size, 0.145 * size, 0.165 * size])
  f.flatPut(f.kit.foliage(2), leaves, [x + 0.145 * size, 0.415 * size, z - 0.035 * size], [0.125 * size, 0.14 * size, 0.13 * size])
}

function grove(f: Frame, c: BuildContext, leaves: string, light: string): void {
  const size = 0.85 + c.noise(1) * 0.35
  const x = (c.noise(2) - 0.5) * 0.16
  const z = (c.noise(3) - 0.5) * 0.16
  if (c.noise(4) > 0.45) {
    tree(f, leaves, light, x - 0.12, z - 0.1, size * 0.85)
    tree(f, leaves, light, x + 0.2, z + 0.2, size * 0.55)
  } else {
    tree(f, leaves, light, x, z, size)
  }
}

/** さく（x0〜x1、z0〜z1 の しかく）。 */
function fence(f: Frame, x0: number, x1: number, z0: number, z1: number, color = '#8d5a2b'): void {
  const w = x1 - x0
  const d = z1 - z0
  for (const z of [z0, z1]) f.box(color, [w, 0.02, 0.015], [(x0 + x1) / 2, 0.08, z])
  for (const x of [x0, x1]) f.box(color, [0.015, 0.02, d], [x, 0.08, (z0 + z1) / 2])
  for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]] as const) f.box(color, [0.025, 0.11, 0.025], [x, 0, z])
}

function cow(f: Frame, x: number, z: number, turn: number): void {
  const along = (forward: number, side: number): [number, number] => [x + Math.sin(turn) * forward + Math.cos(turn) * side, z + Math.cos(turn) * forward - Math.sin(turn) * side]
  f.box('#ffffff', [0.09, 0.08, 0.16], [x, 0.07, z], [0, turn, 0])
  const [sx, sz] = along(-0.02, 0)
  f.box('#46404f', [0.092, 0.04, 0.05], [sx, 0.1, sz], [0, turn, 0])
  const [hx, hz] = along(0.1, 0)
  f.box('#ffffff', [0.06, 0.06, 0.06], [hx, 0.11, hz], [0, turn, 0])
  const [nx, nz] = along(0.135, 0)
  f.box('#ffc9c9', [0.05, 0.03, 0.02], [nx, 0.11, nz], [0, turn, 0])
  for (const [forward, side] of [[0.05, 0.03], [0.05, -0.03], [-0.05, 0.03], [-0.05, -0.03]] as const) {
    const [lx, lz] = along(forward, side)
    f.box('#46404f', [0.02, 0.07, 0.02], [lx, 0, lz])
  }
}

const FLOWER_COLORS = ['#ff6b81', '#ffd43b', '#b197fc', '#ff8cc6', '#74c0fc', '#ff922b', '#ffd43b', '#ff6b81', '#ffffff'] as const
const GONDOLA_COLORS = ['#ffd43b', '#4dabf7', '#69db7c', '#ff8787', '#b197fc', '#ffa94d', '#63e6be', '#f783ac'] as const
const HORSE_COLORS = ['#ffffff', '#ffc9c9', '#d0ebff', '#ffffff', '#fff3bf', '#d3f9d8'] as const
const TEACUP_COLORS = ['#ff8787', '#ffd43b', '#69db7c', '#74c0fc'] as const
/** 2D の もり（200×200）の き（cx, cy, はんけい, はの いろ）。 */
const FOREST_TREES = [
  [124, 40, 26, '#4caf50'], [56, 48, 24, '#3f9b46'], [168, 78, 20, '#3f9b46'], [90, 92, 26, '#4caf50'],
  [38, 112, 22, '#5cb85c'], [148, 124, 26, '#3f9b46'], [70, 150, 22, '#4caf50'], [118, 162, 18, '#5cb85c'],
] as const

/** instanced の i ばんめを at に おく。 */
function setInstance(mesh: THREE.InstancedMesh, index: number, x: number, y: number, z: number, sx: number, sy = sx, sz = sx, quaternion?: THREE.Quaternion): void {
  scratch.matrix.compose(scratch.position.set(x, y, z), quaternion ?? scratch.quaternion.identity(), scratch.scale.set(sx, sy, sz))
  mesh.setMatrixAt(index, scratch.matrix)
}

/** ジェットコースターの せんろ（0〜1 で 1しゅう）。 */
function coasterPoint(t: number, out = new THREE.Vector3()): THREE.Vector3 {
  const angle = t * Math.PI * 2
  return out.set(Math.cos(angle) * 0.7, 0.3 + 0.2 * Math.sin(angle * 2 + 0.6) + 0.12 * Math.sin(angle), Math.sin(angle) * 0.55)
}

const BUILDERS: Record<BuildingId, (f: Frame, c: BuildContext) => void> = {
  house: (f, c) => {
    f.box('#fff3d6', [0.56, 0.36, 0.48], [0, 0, 0])
    f.gable('#ef5a4f', [0.66, 0.26, 0.62], [0, 0.36, 0])
    f.box('#a65b3e', [0.08, 0.23, 0.08], [0.16, 0.39, -0.1])
    f.box('#824630', [0.11, 0.035, 0.11], [0.16, 0.62, -0.1])
    f.box('#fff0cf', [0.65, 0.032, 0.61], [0, 0.33, 0])
    f.box('#d9c1a4', [0.16, 0.025, 0.22], [0, 0, 0.35])
    door(f, '#b9773f', 0.11, 0.2, 0, 0.48)
    for (const x of [-0.17, 0.17]) {
      f.box('#fff8e7', [0.15, 0.145, 0.06], [x, 0.145, 0.265])
      f.flatBox('#c85844', [0.17, 0.018, 0.085], [x, 0.29, 0.275])
      f.flatBall('#65ab53', 0.085, [x, 0.05, 0.34], 0, 0.82)
    }
    frontWindows(f, c, 0.59, [[-0.17, 0.22, 0.11, 0.1], [0.17, 0.22, 0.11, 0.1]])
    sideWindows(f, c, 0.56, [[0, 0.2, 0.12, 0.1]])
  },
  'house-blue': (f, c) => {
    f.box('#f4f0ff', [0.52, 0.42, 0.5], [0, 0, 0])
    f.pyramid('#4d8be8', [0.64, 0.24, 0.62], [0, 0.42, 0])
    f.box('#fff8e8', [0.62, 0.03, 0.6], [0, 0.39, 0])
    f.box('#426db5', [0.2, 0.03, 0.14], [0.14, 0.21, 0.3])
    f.box('#ddd2bf', [0.16, 0.025, 0.22], [0.14, 0, 0.36])
    door(f, '#7a5a44', 0.1, 0.19, 0.14, 0.5)
    frontWindows(f, c, 0.5, [[-0.13, 0.31, 0.11, 0.1], [0.13, 0.31, 0.11, 0.1], [-0.13, 0.13, 0.11, 0.1]])
    sideWindows(f, c, 0.52, [[0, 0.28, 0.12, 0.1]])
  },
  apartment: (f, c) => {
    f.box('#f6d7a7', [0.66, 0.92, 0.56], [0, 0, 0])
    f.box('#b97a4b', [0.72, 0.06, 0.62], [0, 0.92, 0])
    door(f, '#7b5a43', 0.12, 0.17, 0, 0.56)
    balconies(f, 0.66, 0.98, [0.31, 0.51, 0.71])
    frontWindows(f, c, 0.56, [...grid([-0.2, 0, 0.2], [0.42, 0.62, 0.82], 0.12, 0.1), [-0.2, 0.15, 0.12, 0.1], [0.2, 0.15, 0.12, 0.1]], 0, true)
    sideWindows(f, c, 0.66, grid([-0.13, 0.13], [0.2, 0.42, 0.62, 0.82], 0.1, 0.1))
  },
  tower: (f, c) => {
    f.box('#8fc1ea', [0.46, 2, 0.46], [0, 0, 0])
    f.box('#4f78a8', [0.52, 0.08, 0.52], [0, 2, 0])
    f.box('#4f78a8', [0.22, 0.12, 0.22], [0, 2.08, 0])
    f.cyl('#7b8794', 0.012, 0.25, [0.13, 2.08, 0.13], 6)
    f.flatBall(f.kit.glow('red'), 0.026, [0.13, 2.35, 0.13], 0)
    door(f, '#3f5f86', 0.14, 0.16, 0, 0.46)
    const rows = Array.from({ length: 11 }, (_, index) => 0.32 + index * 0.16)
    frontWindows(f, c, 0.46, grid([-0.1, 0.1], rows, 0.13, 0.07), 0, true)
    sideWindows(f, c, 0.46, grid([-0.1, 0.1], rows, 0.13, 0.07))
  },
  'big-apartment': (f, c) => {
    f.box('#f9e0b8', [1.76, 0.8, 0.56], [0, 0, 0])
    f.box('#b97a4b', [1.84, 0.06, 0.62], [0, 0.8, 0])
    balconies(f, 1.76, 0.86, [0.3, 0.55])
    door(f, '#7b5a43', 0.16, 0.18, 0, 0.56)
    frontWindows(f, c, 0.56, [...grid([-0.72, -0.5, -0.28, 0.28, 0.5, 0.72], [0.45, 0.7], 0.13, 0.1), ...grid([-0.72, -0.5, 0.5, 0.72], [0.2], 0.13, 0.1)], 0, true)
    sideWindows(f, c, 1.76, grid([-0.13, 0.13], [0.45, 0.7], 0.1, 0.1))
  },
  shop: (f, c) => {
    f.box('#ffffff', [0.7, 0.34, 0.56], [0, 0, 0])
    f.box('#e9ecef', [0.72, 0.03, 0.58], [0, 0.34, 0])
    f.box('#2fa56b', [0.74, 0.07, 0.6], [0, 0.27, 0])
    f.box('#f08c2e', [0.74, 0.025, 0.6], [0, 0.245, 0])
    frontWindows(f, c, 0.56, [[-0.12, 0.15, 0.32, 0.17], [0.2, 0.12, 0.14, 0.22]])
    f.cyl('#7b8794', 0.014, 0.42, [-0.3, 0, 0.36], 6)
    f.box('#2fa56b', [0.14, 0.1, 0.03], [-0.3, 0.36, 0.36])
  },
  cake: (f, c) => {
    f.box('#ffe1ec', [0.62, 0.34, 0.52], [0, 0, 0])
    f.box('#f06d9b', [0.68, 0.06, 0.6], [0, 0.34, 0])
    for (let n = 0; n < 6; n += 1) f.flatBall('#f06d9b', 0.036, [-0.27 + n * 0.108, 0.34, 0.3], 0)
    f.cyl('#fff8f0', 0.16, 0.12, [0, 0.4, 0], 14)
    f.cyl('#ff9ec0', 0.166, 0.035, [0, 0.5, 0], 14)
    f.ball('#e53935', 0.045, [0, 0.58, 0], 0)
    awning(f, '#f06d9b', 0.275)
    door(f, '#b26a4a', 0.12, 0.22, 0.18, 0.52)
    frontWindows(f, c, 0.52, [[-0.12, 0.15, 0.24, 0.14]])
  },
  icecream: (f, c) => {
    f.box('#fff0f6', [0.62, 0.34, 0.52], [0, 0, 0])
    f.box('#74c0fc', [0.68, 0.06, 0.58], [0, 0.34, 0])
    for (let n = 0; n < 5; n += 1) f.box('#ffffff', [0.06, 0.062, 0.585], [-0.24 + n * 0.12, 0.34, 0])
    f.cone('#e0a458', 0.07, 0.16, [0, 0.56, 0], 10, [Math.PI, 0, 0])
    f.ball('#ff8cc6', 0.065, [-0.035, 0.6, 0], 1)
    f.ball('#fff3bf', 0.06, [0.04, 0.6, 0.02], 1)
    f.ball('#8ce99a', 0.055, [0, 0.67, 0], 1)
    awning(f, '#4dabf7', 0.31)
    door(f, '#c2255c', 0.12, 0.22, 0.18, 0.52)
    frontWindows(f, c, 0.52, [[-0.12, 0.22, 0.24, 0.14]])
  },
  bakery: (f, c) => {
    f.box('#fbe3c0', [0.62, 0.36, 0.52], [0, 0, 0])
    f.gable('#a0522d', [0.7, 0.2, 0.6], [0, 0.36, 0])
    f.box('#8d5a2b', [0.08, 0.2, 0.08], [0.18, 0.42, -0.12])
    f.box('#ffffff', [0.24, 0.1, 0.02], [-0.12, 0.27, 0.27])
    f.ball('#e8a849', 0.06, [-0.12, 0.32, 0.29], 1, 0.5)
    awning(f, '#da7042', 0.24)
    door(f, '#8d5a2b', 0.12, 0.2, 0.18, 0.52)
    frontWindows(f, c, 0.52, [[-0.12, 0.17, 0.22, 0.12]])
  },
  office: (f, c) => {
    f.box('#aebfd3', [0.6, 1.4, 0.56], [0, 0, 0])
    f.box('#6f7f95', [0.64, 0.06, 0.6], [0, 1.4, 0])
    f.box('#c5cdd8', [0.16, 0.08, 0.12], [0.12, 1.46, -0.1])
    door(f, '#4c5a6e', 0.16, 0.17, 0, 0.56)
    const rows = [0.36, 0.54, 0.72, 0.9, 1.08, 1.26]
    frontWindows(f, c, 0.56, [...grid([-0.18, 0, 0.18], rows, 0.13, 0.09), [-0.18, 0.12, 0.13, 0.09], [0.18, 0.12, 0.13, 0.09]], 0, true)
    sideWindows(f, c, 0.6, grid([-0.14, 0.14], rows, 0.13, 0.09))
  },
  depart: (f, c) => {
    f.box('#f3dfbf', [0.82, 0.72, 0.74], [0, 0, 0])
    f.box('#c0504d', [0.86, 0.08, 0.78], [0, 0.72, 0])
    f.cyl('#46404f', 0.012, 0.32, [0, 0.8, 0], 6)
    f.box('#ffd43b', [0.15, 0.09, 0.012], [0.075, 0.98, 0])
    f.box('#c0504d', [0.34, 0.025, 0.1], [0, 0.24, 0.41])
    frontWindows(f, c, 0.74, [...grid([-0.29, -0.1, 0.1, 0.29], [0.42, 0.6], 0.14, 0.1), [0, 0.11, 0.24, 0.2]])
    sideWindows(f, c, 0.82, grid([-0.2, 0.2], [0.42, 0.6], 0.14, 0.1))
  },
  factory: (f, c) => {
    f.box('#cfc6b8', [0.56, 0.26, 0.62], [-0.08, 0, 0])
    for (const z of [-0.2, 0, 0.2]) f.gable('#a9a196', [0.56, 0.12, 0.2], [-0.08, 0.26, z])
    f.cyl('#b5583a', 0.06, 0.9, [0.28, 0, -0.2], 10)
    f.cyl('#ffffff', 0.063, 0.06, [0.28, 0.7, -0.2], 10)
    door(f, '#7e7468', 0.16, 0.17, -0.08, 0.62)
    frontWindows(f, c, 0.62, [[-0.28, 0.18, 0.08, 0.06], [0.12, 0.18, 0.08, 0.06]])
    // えんとつの けむり。のぼりながら ふくらみ、きえて また でる。3つの たまを 1かいで えがく。
    const smoke = f.group([0.28, 0.92, -0.2])
    const puffs = f.kit.instanced(f.kit.ball(0), f.kit.mat('#eef1f4', { opacity: 0.9, rough: 1 }), 3, false)
    smoke.add(puffs)
    c.animate(smoke, (seconds) => {
      for (let index = 0; index < 3; index += 1) {
        const phase = (seconds * 0.35 + index / 3 + c.noise(5)) % 1
        const size = (0.05 + phase * 0.09) * (phase < 0.85 ? 1 : (1 - phase) / 0.15)
        setInstance(puffs, index, phase * 0.15, phase * 0.6, 0, Math.max(0.001, size))
      }
      puffs.instanceMatrix.needsUpdate = true
    })
  },
  supermarket: (f, c) => {
    f.box('#fffaf0', [1.8, 0.4, 0.6], [0, 0, 0])
    f.box('#e8590c', [1.86, 0.08, 0.66], [0, 0.4, 0])
    for (let n = 0; n < 9; n += 1) f.box('#ffd8a8', [0.1, 0.06, 0.012], [-0.8 + n * 0.2, 0.33, 0.305])
    f.box('#ffd43b', [0.6, 0.18, 0.04], [0, 0.48, 0.24])
    f.box('#46404f', [0.12, 0.04, 0.01], [-0.12, 0.55, 0.262])
    f.flatBall('#e03131', 0.035, [0.15, 0.57, 0.27], 0)
    f.flatBall('#fd7e14', 0.032, [0.22, 0.57, 0.27], 0)
    f.box('#b9773f', [0.32, 0.1, 0.16], [-0.66, 0, 0.42])
    for (const [x, color] of [[-0.76, '#e03131'], [-0.66, '#fd7e14'], [-0.56, '#82c91e']] as const) f.flatBall(color, 0.04, [x, 0.13, 0.42], 0)
    frontWindows(f, c, 0.6, [[-0.45, 0.24, 0.5, 0.16], [0.5, 0.24, 0.5, 0.16], [0, 0.15, 0.24, 0.3]])
  },
  school: (f, c) => {
    f.box('#fff1d6', [0.84, 0.36, 0.44], [0, 0, 0.04])
    f.box('#8d6e63', [0.88, 0.04, 0.48], [0, 0.36, 0.04])
    f.box('#fff1d6', [0.22, 0.26, 0.22], [0, 0.36, 0.04])
    f.pyramid('#e57373', [0.28, 0.16, 0.28], [0, 0.62, 0.04])
    f.box('#aa6748', [0.26, 0.035, 0.26], [0, 0.585, 0.04])
    clock(f, 0, 0.495, 0.15, 0.076)
    f.gable('#d86254', [0.19, 0.085, 0.25], [0, 0.215, 0.34], [0, Math.PI / 2, 0])
    for (const x of [-0.095, 0.095]) f.box('#fff9eb', [0.03, 0.215, 0.03], [x, 0, 0.405])
    door(f, '#a0703c', 0.13, 0.19, 0, 0.44, 0.04)
    frontWindows(f, c, 0.44, grid([-0.33, -0.18, 0.18, 0.33], [0.12, 0.27], 0.11, 0.09), 0.04, true)
    f.cyl('#adb5bd', 0.01, 0.42, [0.36, 0, 0.36], 6)
    f.box('#ff6b6b', [0.1, 0.06, 0.008], [0.41, 0.34, 0.36])
  },
  hospital: (f, c) => {
    f.box('#ffffff', [0.7, 0.6, 0.56], [0, 0, 0])
    f.box('#9fb3c8', [0.74, 0.05, 0.6], [0, 0.6, 0])
    f.box('#e53935', [0.06, 0.2, 0.06], [0, 0.3, 0.305])
    for (const x of [-0.065, 0.065]) f.box('#e53935', [0.07, 0.06, 0.06], [x, 0.37, 0.305])
    f.box('#e53935', [0.32, 0.035, 0.2], [0, 0.215, 0.37])
    for (const x of [-0.13, 0.13]) f.box('#d9e4ed', [0.026, 0.215, 0.026], [x, 0, 0.44])
    f.flatBox('#b3c6d2', [0.24, 0.012, 0.21], [0, 0, 0.385])
    f.cyl('#7c8a99', 0.17, 0.01, [0, 0.65, 0], 16)
    for (const x of [-0.045, 0.045]) f.box('#ffffff', [0.02, 0.006, 0.12], [x, 0.66, 0])
    f.box('#ffffff', [0.09, 0.006, 0.02], [0, 0.66, 0])
    frontWindows(f, c, 0.56, [...grid([-0.22, 0.22], [0.29, 0.47], 0.12, 0.1), [0, 0.1, 0.16, 0.18]])
    sideWindows(f, c, 0.7, grid([-0.13, 0.13], [0.15, 0.31, 0.47], 0.12, 0.1))
  },
  fire: (f, c) => {
    f.box('#e2483d', [0.72, 0.44, 0.56], [0, 0, 0])
    f.box('#9e2a22', [0.76, 0.06, 0.6], [0, 0.44, 0])
    for (const x of [-0.17, 0.17]) {
      f.box('#f1eee8', [0.24, 0.24, 0.02], [x, 0, 0.28])
      for (const y of [0.07, 0.14]) f.box('#c9c2b8', [0.22, 0.01, 0.024], [x, y, 0.28])
    }
    frontWindows(f, c, 0.56, grid([-0.22, 0, 0.22], [0.35], 0.12, 0.09))
    f.box('#e2483d', [0.14, 0.88, 0.14], [0.26, 0, -0.17])
    f.box('#9e2a22', [0.18, 0.05, 0.18], [0.26, 0.88, -0.17])
    f.flatBall(f.kit.glow('red'), 0.032, [0.26, 0.96, -0.17], 0)
  },
  police: (f, c) => {
    f.box('#eef3fb', [0.68, 0.42, 0.52], [0, 0, 0])
    f.box('#2f4fa2', [0.72, 0.08, 0.56], [0, 0.42, 0])
    f.cyl('#46404f', 0.04, 0.03, [0, 0.5, 0], 10)
    f.flatBall(f.kit.glow('red'), 0.045, [0, 0.55, 0], 0)
    f.cyl('#ffd43b', 0.05, 0.012, [0, 0.46, 0.28], 5, 1, [Math.PI / 2, 0, 0])
    door(f, '#6a7fb3', 0.13, 0.21, 0, 0.52)
    frontWindows(f, c, 0.52, grid([-0.2, 0.2], [0.13, 0.31], 0.13, 0.1))
    sideWindows(f, c, 0.68, [[0, 0.26, 0.14, 0.1]])
  },
  station: (f, c) => {
    f.box('#f2e4c9', [0.8, 0.36, 0.5], [0, 0, 0])
    f.pyramid('#5f7d95', [0.92, 0.2, 0.62], [0, 0.36, 0])
    f.box('#f2e4c9', [0.2, 0.21, 0.17], [0, 0.405, 0.115])
    f.pyramid('#41647c', [0.24, 0.095, 0.21], [0, 0.615, 0.115])
    clock(f, 0, 0.531, 0.2, 0.069)
    f.box('#c6b6a2', [0.88, 0.035, 0.22], [0, 0, 0.36])
    f.flatBox('#ffd253', [0.88, 0.008, 0.025], [0, 0.035, 0.435])
    f.box('#497c94', [0.88, 0.03, 0.21], [0, 0.26, 0.37], [0.12, 0, 0])
    for (const x of [-0.36, 0.36]) f.box('#426078', [0.03, 0.24, 0.03], [x, 0.03, 0.42])
    f.flatBox('#fffefa', [0.22, 0.075, 0.02], [0, 0.19, 0.46])
    f.flatBox('#21966e', [0.22, 0.025, 0.022], [0, 0.2, 0.46])
    f.flatBox('#30485b', [0.08, 0.013, 0.022], [0, 0.237, 0.46])
    frontWindows(f, c, 0.5, [[-0.27, 0.18, 0.12, 0.1], [0.27, 0.18, 0.12, 0.1], [0, 0.1, 0.18, 0.2]], 0, true)
    sideWindows(f, c, 0.8, [[0, 0.18, 0.14, 0.1]])
  },
  chalet: (f, c) => {
    f.box('#875f43', [0.77, 0.05, 0.7], [0, 0, 0])
    f.gable('#448e92', [0.73, 0.63, 0.6], [0, 0.05, 0])
    f.gable('#e7bb87', [0.61, 0.53, 0.02], [0, 0.05, 0.3])
    door(f, '#905533', 0.13, 0.21, 0, 0.65)
    frontWindows(f, c, 0.65, [[0, 0.32, 0.09, 0.09]])
  },
  'log-house': (f, c) => {
    f.box('#c8874f', [0.56, 0.36, 0.48], [0, 0, 0])
    for (const y of [0.09, 0.18, 0.27]) f.box('#8d5a2b', [0.57, 0.014, 0.49], [0, y, 0])
    f.gable('#2f9e44', [0.66, 0.26, 0.62], [0, 0.36, 0])
    f.box('#868e96', [0.08, 0.23, 0.08], [0.16, 0.39, -0.1])
    door(f, '#6b3e1e', 0.11, 0.2, 0, 0.48)
    frontWindows(f, c, 0.48, [[-0.17, 0.24, 0.11, 0.1], [0.17, 0.24, 0.11, 0.1]])
    sideWindows(f, c, 0.56, [[0, 0.22, 0.12, 0.1]])
  },
  'bread-cart': (f) => {
    for (const x of [-0.23, 0.23]) {
      for (const z of [-0.14, 0.14]) f.ball('#48535b', 0.07, [x, 0.07, z], 1)
      f.box('#93623e', [0.035, 0.33, 0.035], [x, 0.2, -0.12])
    }
    f.box('#ddb579', [0.66, 0.13, 0.36], [0, 0.12, 0])
    f.gable('#81ada1', [0.74, 0.11, 0.45], [0, 0.51, 0])
    for (const x of [-0.18, 0, 0.18]) {
      f.put(f.kit.ball(1), '#d99b54', [x, 0.29, 0.03], [0.055, 0.055, 0.14], [-0.32, 0.18, 0])
    }
  },
  'flower-cart': (f) => {
    f.box('#d69a68', [0.66, 0.18, 0.36], [0, 0.14, 0])
    f.box('#825c44', [0.15, 0.04, 0.05], [-0.39, 0.26, 0])
    for (const x of [-0.21, 0.21]) for (const z of [-0.18, 0.18]) {
      f.cyl('#63524d', 0.1, 0.04, [x, 0.08, z], 12, 1, [Math.PI / 2, 0, 0])
    }
    for (const [i, color] of ['#ea849a', '#f7c454', '#b397e4'].entries()) {
      const x = (i - 1) * 0.2
      f.cyl('#578957', 0.018, 0.16, [x, 0.32, 0], 6)
      for (const dx of [-0.045, 0, 0.045]) f.ball(color, 0.055, [x + dx, dx === 0 ? 0.52 : 0.48, 0], 1)
      f.ball('#ffe7a6', 0.027, [x, 0.49, 0.044], 1)
    }
  },
  'vegetable-stall': (f) => {
    f.box('#c9985e', [0.68, 0.22, 0.38], [0, 0, 0])
    for (const x of [-0.29, 0.29]) f.box('#85613d', [0.04, 0.48, 0.04], [x, 0.15, -0.13])
    f.gable('#8fbc66', [0.78, 0.16, 0.48], [0, 0.61, 0])
    for (const z of [-0.06, 0.1]) {
      for (const x of [-0.23, -0.1]) {
        f.ball('#ea903f', 0.045, [x, 0.26, z], 1, 1.6)
        f.ball('#56824c', 0.026, [x, 0.34, z], 1)
      }
      for (const x of [0.09, 0.24]) f.ball('#83aa5e', 0.075, [x, 0.27, z], 1, 0.85)
    }
  },
  'apple-juice-stand': (f) => {
    f.box('#d9a268', [0.67, 0.26, 0.40], [0, 0, 0])
    for (const x of [-0.30, 0.30]) f.box('#976843', [0.04, 0.66, 0.045], [x, 0, -0.12])
    for (let stripe = 0; stripe < 7; stripe++) {
      f.box(stripe % 2 ? '#ffedc9' : '#c95f4d', [0.11, 0.04, 0.56], [(stripe - 3) * 0.11, 0.64, 0], [0.10, 0, 0])
    }
    f.cyl('#efb44f', 0.093, 0.18, [-0.15, 0.26, 0.07], 12)
    f.cyl('#675f55', 0.10, 0.025, [-0.15, 0.44, 0.07], 12)
    for (const x of [0.07, 0.20]) f.cyl('#fff2d4', 0.037, 0.09, [x, 0.26, 0.09], 10, 1.3)
  },
  'lemonade-stand': (f) => {
    f.box('#e6bf51', [0.68, 0.28, 0.38], [0, 0, 0])
    for (const x of [-0.29, 0.29]) f.cyl('#88684e', 0.023, 0.38, [x, 0.28, -0.1], 8)
    f.box('#66ac9c', [0.74, 0.09, 0.18], [0, 0.62, -0.1])
    f.ball('#ffdb56', 0.13, [0, 0.69, 0], 1, 0.68)
    f.ball('#5a935d', 0.052, [0.075, 0.775, 0], 1, 0.55)
    for (const x of [-0.18, 0, 0.18]) {
      f.cyl('#fff1a4', 0.041, 0.094, [x, 0.28, 0.06], 10, 1.23)
      f.cyl('#d47669', 0.009, 0.055, [x, 0.374, 0.06], 6, 1, [0, 0, -0.3])
    }
  },
  'yoyo-fishing': (f) => {
    f.cyl('#498daf', 0.39, 0.22, [0, 0, 0], 20)
    f.cyl('#ade8eb', 0.36, 0.012, [0, 0.22, 0], 20)
    for (const [x, z, color] of [[-0.18, 0.05, '#fa7184'], [0.02, 0.14, '#ffcb51'], [0.17, -0.07, '#9993de']] as const) {
      f.ball(color, 0.083, [x, 0.25, z])
      f.cyl('#fff3d6', 0.083, 0.012, [x, 0.25, z], 12)
    }
  },
  'ekiben-stall': (f) => {
    f.box('#bd895c', [0.7, 0.3, 0.43], [0, 0, 0])
    for (const x of [-0.3, 0.3]) f.cyl('#825b40', 0.024, 0.42, [x, 0.3, -0.16], 8)
    f.box('#508579', [0.78, 0.065, 0.46], [0, 0.71, -0.04])
    for (const x of [-0.16, 0.16]) {
      f.box('#944c40', [0.26, 0.055, 0.17], [x, 0.30, 0.08])
      f.box('#fff2d8', [0.23, 0.015, 0.14], [x, 0.355, 0.08])
      f.ball('#c95650', 0.022, [x - 0.06, 0.375, 0.08])
      f.box('#eab751', [0.075, 0.03, 0.085], [x + 0.065, 0.37, 0.08])
    }
  },
  'candy-apple-stall': (f) => {
    f.box('#e9b97e', [0.68, 0.25, 0.4], [0, 0, 0])
    for (const x of [-0.3, 0.3]) f.cyl('#805743', 0.025, 0.43, [x, 0.25, -0.14], 8)
    f.box('#cb5059', [0.78, 0.07, 0.49], [0, 0.68, 0])
    for (const x of [-0.21, 0, 0.21]) {
      f.cyl('#9f744c', 0.012, 0.13, [x, 0.25, 0.08], 8)
      f.ball('#dc3f42', 0.083, [x, 0.42, 0.08])
      f.ball('#fff1d8', 0.018, [x - 0.03, 0.45, 0.15])
    }
  },
  'shaved-ice': (f) => {
    f.box('#77bccc', [0.68, 0.23, 0.4], [0, 0, 0])
    for (const x of [-0.29, 0.29]) f.cyl('#88664e', 0.021, 0.39, [x, 0.23, -0.12], 8)
    f.box('#77bccc', [0.76, 0.065, 0.23], [0, 0.6, -0.12])
    f.box('#fff5e1', [0.18, 0.16, 0.018], [0.18, 0.44, 0])
    f.box('#de777d', [0.022, 0.09, 0.012], [0.18, 0.48, 0.012])
    for (const side of [-1, 1]) f.box('#de777d', [0.065, 0.018, 0.012], [0.18 + side * 0.037, 0.51, 0.012], [0, 0, side * -0.65])
    f.cyl('#b9e1ea', 0.085, 0.08, [-0.09, 0.23, 0.06], 12, 1.5)
    f.ball('#ef9aab', 0.113, [-0.09, 0.32, 0.06], 1, 0.92)
  },
  'beach-hut': (f) => {
    f.box('#e8ce9d', [0.66, 0.4, 0.52], [0, 0, 0])
    f.gable('#5aa6a4', [0.8, 0.22, 0.64], [0, 0.4, 0])
    f.box('#53696b', [0.48, 0.17, 0.022], [0, 0.16, 0.265])
    f.box('#bc8c60', [0.55, 0.035, 0.15], [0, 0.14, 0.29])
    for (let stripe = 0; stripe < 5; stripe++) {
      const color = stripe % 2 ? '#e99677' : '#fff1ca'
      f.box(color, [0.115, 0.026, 0.17], [(stripe - 2) * 0.115, 0.33, 0.31], [0.22, 0, 0])
    }
  },
  'fruit-stand': (f) => {
    for (const x of [-0.32, 0.32]) {
      for (const z of [-0.19, 0.19]) f.box('#815636', [0.04, 0.52, 0.04], [x, 0, z])
    }
    for (let i = 0; i < 5; i++) {
      f.box(i % 2 ? '#e67753' : '#ffd77f', [0.16, 0.04, 0.61], [(i - 2) * 0.16, 0.53, 0], [0.12, 0, 0])
    }
    f.box('#c68c56', [0.74, 0.2, 0.35], [0, 0, 0.1])
    const colors = ['#d7463c', '#f8a42d', '#84ad45']
    colors.forEach((color, i) => {
      const x = (i - 1) * 0.23
      for (const offset of [-0.05, 0.05]) f.ball(color, 0.06, [x + offset, 0.24, 0.15], 1)
      f.ball(color, 0.06, [x, 0.29, 0.09], 1)
    })
  },
  'flower-shop': (f, c) => {
    f.box('#fff9db', [0.62, 0.36, 0.5], [0, 0, 0])
    f.box('#51cf66', [0.68, 0.04, 0.56], [0, 0.36, 0])
    f.box('#51cf66', [0.66, 0.03, 0.16], [0, 0.31, 0.3], [0.35, 0, 0])
    for (let n = 0; n < 4; n += 1) f.box('#ffffff', [0.08, 0.032, 0.161], [-0.24 + n * 0.16, 0.31, 0.3], [0.35, 0, 0])
    f.cyl('#ff8cc6', 0.07, 0.02, [0, 0.48, 0.2], 10, 1, [Math.PI / 2, 0, 0])
    f.cyl('#ffd43b', 0.03, 0.022, [0, 0.48, 0.202], 8, 1, [Math.PI / 2, 0, 0])
    f.box('#ffffff', [0.012, 0.08, 0.012], [0, 0.4, 0.2])
    for (const [x, color] of [[-0.22, '#ff6b81'], [-0.1, '#ffd43b'], [0.02, '#b197fc']] as const) {
      f.cyl('#c0703c', 0.04, 0.06, [x, 0, 0.32], 8, 0.8)
      f.ball(color, 0.04, [x, 0.09, 0.32], 1)
    }
    door(f, '#2b8a3e', 0.12, 0.22, 0.18, 0.5)
    frontWindows(f, c, 0.5, [[-0.12, 0.27, 0.26, 0.13]])
  },
  sushi: (f, c) => {
    f.box('#f3e5c8', [0.64, 0.34, 0.52], [0, 0, 0])
    f.pyramid('#495057', [0.78, 0.18, 0.66], [0, 0.34, 0])
    f.box('#ffffff', [0.3, 0.12, 0.03], [0, 0.42, 0.24])
    for (const [x, color] of [[-0.06, '#ff8a65'], [0.06, '#e03131']] as const) {
      f.box('#ffffff', [0.07, 0.03, 0.03], [x, 0.45, 0.26])
      f.box(color, [0.08, 0.015, 0.035], [x, 0.48, 0.26])
    }
    f.box('#c8a26b', [0.24, 0.24, 0.02], [0.08, 0, 0.26])
    for (let n = 0; n < 3; n += 1) f.box('#1c3f7a', [0.075, 0.12, 0.012], [-0.005 + n * 0.085, 0.18, 0.275])
    f.ball(f.kit.glow('red'), 0.04, [0.26, 0.2, 0.29], 1, 1.3)
    frontWindows(f, c, 0.52, [[-0.2, 0.26, 0.12, 0.13]])
    sideWindows(f, c, 0.64, [[0, 0.24, 0.14, 0.1]])
  },
  library: (f, c) => {
    f.box('#d8ccb8', [0.78, 0.04, 0.6], [0, 0, 0])
    f.box('#f8f0e3', [0.68, 0.38, 0.4], [0, 0.04, -0.04])
    for (const x of [-0.27, -0.15, 0.15, 0.27]) f.cyl('#ffffff', 0.03, 0.38, [x, 0.04, 0.22], 8)
    f.box('#f8f0e3', [0.72, 0.04, 0.56], [0, 0.42, 0])
    f.gable('#7b5ea7', [0.6, 0.2, 0.76], [0, 0.46, 0], [0, Math.PI / 2, 0])
    f.box('#ffffff', [0.16, 0.06, 0.02], [0, 0.49, 0.31])
    door(f, '#8d5a2b', 0.12, 0.22, 0, 0.4, -0.04)
    frontWindows(f, c, 0.4, [[0, 0.38, 0.14, 0.08]], -0.04)
    sideWindows(f, c, 0.68, [[-0.04, 0.3, 0.16, 0.12]])
  },
  museum: (f, c) => {
    f.box('#ced4da', [0.8, 0.04, 0.62], [0, 0, 0])
    f.box('#f8f9fa', [0.68, 0.36, 0.4], [0, 0.04, -0.06])
    for (const x of [-0.28, -0.17, 0.17, 0.28]) f.cyl('#ffffff', 0.03, 0.36, [x, 0.04, 0.22], 8)
    f.box('#f8f9fa', [0.74, 0.04, 0.58], [0, 0.4, 0])
    f.gable('#adb5bd', [0.62, 0.18, 0.78], [0, 0.44, 0], [0, Math.PI / 2, 0])
    // まえに きょうりゅうの ほねの かざり。
    f.box('#ffffff', [0.18, 0.025, 0.02], [0, 0.5, 0.3])
    for (const x of [-0.06, 0.06]) f.box('#ffffff', [0.02, 0.06, 0.02], [x, 0.44, 0.3])
    f.box('#ffffff', [0.07, 0.05, 0.02], [0.1, 0.52, 0.3])
    door(f, '#8d5a2b', 0.12, 0.22, 0, 0.4, -0.06)
    frontWindows(f, c, 0.4, [[0, 0.36, 0.16, 0.07]], -0.06)
    sideWindows(f, c, 0.68, [[-0.06, 0.28, 0.16, 0.12]])
  },
  'city-hall': (f, c) => {
    f.box('#fff3bf', [0.84, 0.36, 0.46], [0, 0, 0.02])
    f.box('#868e96', [0.88, 0.04, 0.5], [0, 0.36, 0.02])
    f.box('#fff3bf', [0.22, 0.24, 0.22], [0, 0.4, 0.02])
    f.pyramid('#1c7ed6', [0.28, 0.12, 0.28], [0, 0.64, 0.02])
    clock(f, 0, 0.53, 0.14, 0.07)
    // てっぺんの はた。
    f.cyl('#adb5bd', 0.008, 0.16, [0, 0.76, 0.02], 6)
    f.box('#e03131', [0.08, 0.05, 0.006], [0.04, 0.87, 0.02])
    door(f, '#a0703c', 0.14, 0.2, 0, 0.46, 0.02)
    frontWindows(f, c, 0.46, grid([-0.33, -0.18, 0.18, 0.33], [0.13, 0.28], 0.1, 0.09), 0.02, true)
  },
  pizza: (f, c) => {
    f.box('#fff4e6', [0.64, 0.34, 0.52], [0, 0, 0])
    f.box('#2f9e44', [0.7, 0.04, 0.58], [0, 0.34, 0])
    for (let n = 0; n < 5; n += 1) f.box(n % 2 === 0 ? '#ffffff' : '#e03131', [0.14, 0.04, 0.012], [-0.28 + n * 0.14, 0.32, 0.29])
    // やねの うえの おおきな ピザ。チーズと トマトを のせる。
    f.cyl('#e0a458', 0.17, 0.03, [0, 0.38, 0], 16)
    f.cyl('#ffd43b', 0.15, 0.012, [0, 0.41, 0], 16)
    for (const [x, z] of [[0.06, 0.04], [-0.07, 0.05], [0.02, -0.08], [-0.05, -0.04], [0.09, -0.05]] as const) f.cyl('#e03131', 0.025, 0.008, [x, 0.422, z], 10)
    door(f, '#8d5a2b', 0.14, 0.24, 0.17, 0.52)
    frontWindows(f, c, 0.52, [[-0.12, 0.27, 0.24, 0.14]])
    sideWindows(f, c, 0.64, [[0, 0.24, 0.14, 0.1]])
  },
  'toy-shop': (f, c) => {
    f.box('#e7f5ff', [0.64, 0.34, 0.52], [0, 0, 0])
    f.box('#7950f2', [0.7, 0.05, 0.58], [0, 0.34, 0])
    // やねに つみきを ならべ、ふうせんを うかべる。
    for (const [x, color] of [[-0.18, '#ff6b6b'], [0, '#ffd43b'], [0.18, '#4dabf7']] as const) f.box(color, [0.12, 0.12, 0.12], [x, 0.39, 0.04])
    f.box('#ffffff', [0.006, 0.16, 0.006], [-0.1, 0.51, 0.04])
    f.ball('#69db7c', 0.06, [-0.1, 0.71, 0.04], 1, 1.15)
    door(f, '#ae3ec9', 0.14, 0.22, 0, 0.52)
    frontWindows(f, c, 0.52, [[-0.2, 0.26, 0.14, 0.13], [0.2, 0.26, 0.14, 0.13]])
    sideWindows(f, c, 0.64, [[0, 0.24, 0.14, 0.1]])
  },
  donut: (f, c) => {
    f.box('#fff4e6', [0.6, 0.34, 0.5], [0, 0, 0])
    f.box('#f783ac', [0.66, 0.04, 0.56], [0, 0.34, 0])
    f.box('#f783ac', [0.66, 0.03, 0.16], [0, 0.31, 0.3], [0.35, 0, 0])
    for (let n = 0; n < 4; n += 1) f.box('#ffffff', [0.08, 0.032, 0.161], [-0.24 + n * 0.16, 0.31, 0.3], [0.35, 0, 0])
    // やねの うえの おおきな ドーナツ。まえに ピンクの チョコと カラフルな つぶ。
    f.box('#ffffff', [0.02, 0.06, 0.02], [0, 0.38, 0])
    f.put(f.kit.torus(0.09, 0.045), '#e0a458', [0, 0.52, 0], [1, 1, 1])
    f.put(f.kit.torus(0.09, 0.04), '#f783ac', [0, 0.52, 0.015], [1, 1, 1])
    for (const [angle, color] of [[0.5, '#ffd43b'], [1.7, '#74c0fc'], [2.9, '#8ce99a'], [4.1, '#ffffff'], [5.3, '#ffd43b']] as const) {
      f.box(color, [0.03, 0.01, 0.01], [Math.cos(angle) * 0.09, 0.52 + Math.sin(angle) * 0.09, 0.07], [0, 0, angle])
    }
    door(f, '#a61e4d', 0.12, 0.22, 0.18, 0.5)
    frontWindows(f, c, 0.5, [[-0.12, 0.27, 0.26, 0.13]])
    sideWindows(f, c, 0.6, [[0, 0.24, 0.14, 0.1]])
  },
  ramen: (f, c) => {
    f.box('#fff9db', [0.64, 0.34, 0.52], [0, 0, 0])
    f.box('#e03131', [0.7, 0.07, 0.58], [0, 0.34, 0])
    // やねの うえの ラーメンの どんぶりと おはし。
    f.cyl('#ffffff', 0.13, 0.1, [0, 0.41, 0.02], 14, 1.35)
    f.cyl('#e03131', 0.17, 0.02, [0, 0.47, 0.02], 14)
    f.cyl('#ffd43b', 0.16, 0.01, [0, 0.5, 0.02], 14)
    for (const x of [0.05, 0.1]) f.box('#c0703c', [0.015, 0.26, 0.015], [x, 0.47, 0.02], [0, 0, -0.5])
    door(f, '#8d5a2b', 0.16, 0.24, 0, 0.52)
    for (const x of [-0.055, 0, 0.055]) f.box('#1c3f7a', [0.05, 0.08, 0.012], [x, 0.16, 0.272])
    f.ball(f.kit.glow('red'), 0.04, [0.24, 0.2, 0.29], 1, 1.3)
    frontWindows(f, c, 0.52, [[-0.2, 0.26, 0.12, 0.13]])
    sideWindows(f, c, 0.64, [[0, 0.24, 0.14, 0.1]])
  },
  cinema: (f, c) => {
    f.box('#5f3dc4', [0.7, 0.44, 0.56], [0, 0, -0.02])
    f.box('#46404f', [0.74, 0.04, 0.6], [0, 0.44, -0.02])
    // やねの まえの かんばん。フィルムの こまと まわりの でんきゅう。
    f.box('#fff3bf', [0.56, 0.14, 0.04], [0, 0.46, 0.24])
    f.box('#46404f', [0.36, 0.07, 0.01], [0, 0.495, 0.262])
    for (let n = 0; n < 4; n += 1) f.box('#ffffff', [0.06, 0.045, 0.005], [-0.12 + n * 0.08, 0.507, 0.268])
    for (let n = 0; n < 7; n += 1) f.flatBall(f.kit.glow('bulb'), 0.016, [-0.25 + (n * 0.5) / 6, 0.6, 0.26], 0)
    door(f, '#e03131', 0.2, 0.22, 0, 0.56, -0.02)
    f.box('#46404f', [0.008, 0.22, 0.022], [0, 0, 0.26])
    f.box('#e03131', [0.36, 0.02, 0.1], [0, 0.25, 0.31])
    frontWindows(f, c, 0.56, [[-0.24, 0.34, 0.12, 0.2], [0.24, 0.34, 0.12, 0.2]], -0.02)
    sideWindows(f, c, 0.7, [[-0.02, 0.3, 0.16, 0.12]])
  },
  onsen: (f, c) => {
    f.box('#f3e5c8', [0.6, 0.3, 0.46], [0, 0, -0.04])
    f.pyramid('#5c7cfa', [0.76, 0.2, 0.62], [0, 0.3, -0.04])
    door(f, '#8d5a2b', 0.16, 0.22, 0, 0.46, -0.04)
    f.box('#e03131', [0.17, 0.07, 0.012], [0, 0.15, 0.195])
    frontWindows(f, c, 0.46, [[-0.2, 0.22, 0.1, 0.09], [0.2, 0.22, 0.1, 0.09]], -0.04)
    // おんせんの しるしの かんばん。
    f.box('#ffffff', [0.2, 0.12, 0.02], [0, 0.3, 0.21])
    f.box('#e03131', [0.1, 0.015, 0.005], [0, 0.32, 0.222])
    for (const x of [-0.03, 0, 0.03]) f.box('#e03131', [0.012, 0.045, 0.005], [x, 0.345, 0.222])
    // やねの うえに ゆげが ふわふわ のぼる。3つの たまを 1かいで えがく。
    const steam = f.group([0, 0.5, -0.04])
    const puffs = f.kit.instanced(f.kit.ball(0), f.kit.mat('#ffffff', { opacity: 0.8, rough: 1 }), 3, false)
    steam.add(puffs)
    const updateSteam = (seconds: number) => {
      for (let index = 0; index < 3; index += 1) {
        const phase = (seconds * 0.3 + index / 3 + c.noise(5)) % 1
        const size = (0.04 + phase * 0.07) * (phase < 0.8 ? 1 : (1 - phase) / 0.2)
        setInstance(puffs, index, (index - 1) * 0.12 + Math.sin(phase * 6) * 0.02, phase * 0.4, 0, Math.max(0.001, size))
      }
      puffs.instanceMatrix.needsUpdate = true
    }
    updateSteam(0)
    c.animate(steam, updateSteam)
  },
  bowling: (f, c) => {
    f.box('#d0ebff', [0.76, 0.36, 0.5], [0, 0, 0])
    f.box('#1971c2', [0.8, 0.05, 0.54], [0, 0.36, 0])
    // やねの うえの おおきな ピンと ボール。
    f.cyl('#ffffff', 0.05, 0.12, [-0.04, 0.41, 0], 12, 0.6)
    f.cyl('#ffffff', 0.03, 0.06, [-0.04, 0.53, 0], 12, 1.4)
    f.cyl('#e03131', 0.043, 0.02, [-0.04, 0.56, 0], 12)
    f.ball('#ffffff', 0.042, [-0.04, 0.62, 0], 1)
    f.ball('#e03131', 0.07, [0.16, 0.48, 0.04], 1)
    for (let n = 0; n < 4; n += 1) f.ball(f.kit.glow('bulb'), 0.014, [-0.3 + n * 0.2, 0.34, 0.255], 0)
    door(f, '#495057', 0.14, 0.22, 0, 0.5)
    frontWindows(f, c, 0.5, [[-0.24, 0.26, 0.16, 0.12], [0.24, 0.26, 0.16, 0.12]])
    sideWindows(f, c, 0.76, [[0, 0.24, 0.16, 0.1]])
  },
  teacup: (f, c) => {
    f.cyl('#d0ebff', 0.44, 0.05, [0, 0, 0], 20)
    // まんなかの ポットと まわりの カップが いっしょに くるくる まわる。
    const holder = f.group([0, 0.05, 0])
    const kit = f.kit
    const { frame: m, cluster } = kit.moving()
    m.ball('#f783ac', 0.12, [0, 0.1, 0], 1, 0.8)
    m.ball('#f783ac', 0.045, [0, 0.2, 0], 0)
    m.cone('#f783ac', 0.03, 0.12, [0.1, 0.1, 0], 6, [0, 0, -0.9])
    TEACUP_COLORS.forEach((color, index) => {
      const angle = (index / TEACUP_COLORS.length) * Math.PI * 2
      const x = Math.cos(angle) * 0.3
      const z = Math.sin(angle) * 0.3
      m.cyl(color, 0.07, 0.1, [x, 0, z], 12, 1.3)
      m.cyl('#ffffff', 0.088, 0.006, [x, 0.1, z], 12)
    })
    const ride = cluster.build()
    holder.add(ride)
    c.animate(holder, (seconds) => { ride.rotation.y = seconds * 0.9 })
  },
  kindergarten: (f, c) => {
    f.box('#fff3bf', [0.56, 0.3, 0.46], [-0.12, 0, -0.06])
    f.box('#ff922b', [0.62, 0.05, 0.52], [-0.12, 0.3, -0.06])
    // やねの うえの にじ（したの はんぶんは たてものの なかに かくれる）。
    for (const [radius, color] of [[0.14, '#ff6b6b'], [0.11, '#ffd43b'], [0.08, '#4dabf7']] as const) {
      f.put(f.kit.torus(radius, 0.016), color, [-0.12, 0.35, -0.02], [1, 1, 1])
    }
    door(f, '#74c0fc', 0.1, 0.18, -0.12, 0.46, -0.06)
    frontWindows(f, c, 0.46, [[-0.3, 0.24, 0.1, 0.09], [0.06, 0.24, 0.1, 0.09]], -0.06, true)
    sideWindows(f, c, 0.56, [[-0.06, 0.22, 0.12, 0.09]], -0.12)
    // うしろに すべりだい。
    f.box('#fcc419', [0.1, 0.2, 0.08], [0.36, 0, -0.38])
    f.box('#ff6b6b', [0.08, 0.012, Math.hypot(0.2, 0.28)], [0.36, 0.1, -0.2], [Math.atan2(0.2, 0.28), 0, 0])
    // まえに ぶらんこ。すわる ところが ゆらゆら ゆれる。
    for (const x of [0.2, 0.46]) f.cyl('#4dabf7', 0.012, 0.26, [x, 0, 0.3], 6)
    f.cyl('#4dabf7', 0.012, 0.28, [0.19, 0.26, 0.3], 6, 1, [0, 0, -Math.PI / 2])
    const holder = f.group([0.33, 0.26, 0.3])
    const { frame: m, cluster } = f.kit.moving()
    for (const x of [-0.04, 0.04]) m.box('#868e96', [0.006, 0.18, 0.006], [x, -0.2, 0])
    m.box('#ff922b', [0.1, 0.015, 0.06], [0, -0.2, 0])
    const swing = cluster.build()
    holder.add(swing)
    c.animate(holder, (seconds) => { swing.rotation.x = Math.sin(seconds * 2.2) * 0.45 })
  },
  'post-office': (f, c) => {
    f.box('#fff5f0', [0.56, 0.4, 0.5], [-0.06, 0, 0])
    f.box('#e03131', [0.62, 0.07, 0.56], [-0.06, 0.4, 0])
    f.cyl('#ffffff', 0.08, 0.02, [-0.06, 0.58, 0.18], 14, 1, [Math.PI / 2, 0, 0])
    f.box('#e03131', [0.08, 0.016, 0.01], [-0.06, 0.61, 0.2])
    f.box('#e03131', [0.08, 0.016, 0.01], [-0.06, 0.58, 0.2])
    f.box('#e03131', [0.016, 0.05, 0.01], [-0.06, 0.53, 0.2])
    f.box('#ffffff', [0.016, 0.1, 0.016], [-0.06, 0.47, 0.18])
    door(f, '#a61e1e', 0.12, 0.22, -0.06, 0.5)
    frontWindows(f, c, 0.5, [[-0.24, 0.3, 0.11, 0.1], [0.12, 0.3, 0.11, 0.1]])
    sideWindows(f, c, 0.56, [[0, 0.28, 0.14, 0.1]], -0.06)
    // あかい ポスト。
    f.box('#46404f', [0.03, 0.08, 0.03], [0.36, 0, 0.32])
    f.box('#e03131', [0.1, 0.16, 0.08], [0.36, 0.08, 0.32])
    f.cyl('#e03131', 0.05, 0.08, [0.36, 0.24, 0.32], 10, 1, [0, 0, Math.PI / 2])
  },
  'gas-station': (f, c) => {
    f.box('#ced4da', [0.94, 0.02, 0.9], [0, 0, 0])
    f.box('#f1f3f5', [0.36, 0.32, 0.36], [0.24, 0.02, -0.22])
    door(f, '#495057', 0.1, 0.2, 0.28, 0.36, -0.22)
    frontWindows(f, c, 0.36, [[0.16, 0.28, 0.1, 0.1]], -0.22)
    for (const [x, z] of [[-0.36, 0.06], [-0.36, 0.34], [0.36, 0.34], [0.06, 0.06], [0.06, 0.34]] as const) f.box('#dee2e6', [0.04, 0.4, 0.04], [x, 0.02, z])
    f.box('#1c7ed6', [0.86, 0.06, 0.4], [-0.02, 0.42, 0.2])
    f.box('#fcc419', [0.862, 0.02, 0.402], [-0.02, 0.43, 0.2])
    f.box(f.kit.glow('bulb'), [0.6, 0.01, 0.06], [-0.02, 0.415, 0.2])
    for (const x of [-0.24, -0.06]) {
      f.box('#e03131', [0.08, 0.18, 0.06], [x, 0.02, 0.2])
      f.box('#ffffff', [0.05, 0.04, 0.005], [x, 0.14, 0.232])
    }
  },
  heliport: (f, c) => {
    f.box('#7d8590', [0.86, 0.04, 0.86], [0, 0, 0])
    f.cyl('#fcc419', 0.32, 0.006, [0, 0.04, 0], 24)
    f.cyl('#7d8590', 0.29, 0.008, [0, 0.04, 0], 24)
    for (const x of [-0.09, 0.09]) f.box('#ffffff', [0.04, 0.01, 0.24], [x, 0.042, 0])
    f.box('#ffffff', [0.18, 0.01, 0.04], [0, 0.042, 0])
    f.put(f.kit.ball(1), '#e03131', [0, 0.15, 0.03], [0.1, 0.08, 0.13])
    f.put(f.kit.ball(1), windowMat(f, c), [0, 0.17, 0.1], [0.06, 0.045, 0.06])
    f.box('#e03131', [0.03, 0.03, 0.24], [0, 0.14, -0.18])
    f.box('#e03131', [0.012, 0.08, 0.05], [0, 0.15, -0.29])
    for (const x of [-0.07, 0.07]) f.box('#46404f', [0.012, 0.012, 0.22], [x, 0.05, 0.03])
    f.box('#46404f', [0.02, 0.06, 0.02], [0, 0.22, 0.03])
    for (const x of [-0.38, 0.38]) for (const z of [-0.38, 0.38]) f.flatBall(f.kit.glow('bulb'), 0.02, [x, 0.05, z], 0)
    // くるくる まわる プロペラ。
    const holder = f.group([0, 0.28, 0.03])
    const { frame: m, cluster } = f.kit.moving()
    m.box('#46404f', [0.56, 0.008, 0.03], [0, 0, 0])
    m.box('#46404f', [0.03, 0.008, 0.56], [0, 0, 0])
    const rotor = cluster.build()
    holder.add(rotor)
    c.animate(holder, (seconds) => { rotor.rotation.y = seconds * 7 })
  },
  shrine: (f) => {
    f.box('#f1e3c6', [0.3, 0.22, 0.26], [0, 0, -0.18])
    f.gable('#5c5f66', [0.42, 0.14, 0.36], [0, 0.22, -0.18])
    f.box('#c92a2a', [0.08, 0.12, 0.02], [0, 0, -0.045])
    f.box('#d9d4c7', [0.12, 0.01, 0.34], [0, 0, 0.14])
    for (const x of [-0.17, 0.17]) f.cyl('#e8590c', 0.025, 0.42, [x, 0, 0.2], 8)
    f.box('#e8590c', [0.52, 0.04, 0.06], [0, 0.42, 0.2])
    f.box('#e8590c', [0.42, 0.03, 0.04], [0, 0.34, 0.2])
  },
  lighthouse: (f, c) => {
    f.cyl('#9aa5b1', 0.32, 0.06, [0, 0, 0], 9)
    f.cyl('#ffffff', 0.15, 0.9, [0, 0.06, 0], 14, 0.7)
    f.cyl('#e03131', 0.141, 0.12, [0, 0.27, 0], 14, 0.957)
    f.cyl('#e03131', 0.126, 0.12, [0, 0.57, 0], 14, 0.95)
    f.box(windowMat(f, c), [0.05, 0.07, 0.02], [0, 0.42, 0.13])
    f.cyl('#46404f', 0.14, 0.03, [0, 0.96, 0], 14)
    f.cyl(f.kit.glow('bulb'), 0.08, 0.12, [0, 0.99, 0], 10)
    f.cone('#e03131', 0.11, 0.12, [0, 1.11, 0], 10)
    // くるくる まわる あかり。
    const holder = f.group([0, 1.03, 0])
    const { flat: m, cluster } = f.kit.moving()
    m.box(f.kit.glow('bulb'), [0.035, 0.03, 0.28], [0, -0.015, 0.14])
    m.box(f.kit.glow('bulb'), [0.035, 0.03, 0.28], [0, -0.015, -0.14])
    const beam = cluster.build()
    holder.add(beam)
    c.animate(holder, (seconds) => { beam.rotation.y = seconds * 1.4 })
  },
  airport: (f, c) => {
    f.box('#c9ced6', [1.92, 0.02, 1.92], [0, 0, 0])
    f.box('#5d6470', [1.84, 0.012, 0.44], [0, 0.02, -0.56])
    for (let n = 0; n < 6; n += 1) f.box('#ffffff', [0.14, 0.004, 0.03], [-0.75 + n * 0.3, 0.032, -0.56])
    // ひこうき。
    f.box('#ffffff', [0.62, 0.09, 0.1], [0, 0.05, -0.56])
    f.ball('#ffffff', 0.05, [0.31, 0.095, -0.56], 1)
    f.box('#4dabf7', [0.14, 0.015, 0.62], [0.02, 0.08, -0.56])
    f.box('#e8590c', [0.08, 0.13, 0.015], [-0.27, 0.13, -0.56])
    f.box('#4dabf7', [0.08, 0.012, 0.24], [-0.27, 0.12, -0.56])
    f.box(windowMat(f, c), [0.4, 0.025, 0.104], [0.02, 0.1, -0.56])
    // ターミナルと かんせいとう。
    f.box('#eef3fb', [1.2, 0.36, 0.56], [-0.3, 0.02, 0.5])
    f.box('#4f78a8', [1.26, 0.05, 0.62], [-0.3, 0.38, 0.5])
    frontWindows(f, c, 0.56, grid([-0.75, -0.5, -0.25, 0, 0.15], [0.26], 0.16, 0.12), 0.5)
    door(f, '#6a7fb3', 0.16, 0.16, -0.3, 0.56, 0.5)
    f.cyl('#eef3fb', 0.07, 0.8, [0.7, 0.02, 0.45], 10)
    f.cyl(windowMat(f, c), 0.13, 0.1, [0.7, 0.82, 0.45], 10)
    f.cyl('#4f78a8', 0.15, 0.04, [0.7, 0.92, 0.45], 10)
    f.flatBall(f.kit.glow('red'), 0.025, [0.7, 0.99, 0.45], 0)
  },
  willow: (f, c) => {
    f.cyl('#916a45', 0.055, 0.47, [0, 0, 0], 8, 0.7)
    f.ball('#83b65f', 0.31, [0, 0.51, 0], 1, 0.62)
    const turn = c.noise(1) * Math.PI * 2
    for (let branch = 0; branch < 8; branch++) {
      const angle = turn + branch * Math.PI / 4
      f.ball(branch % 2 ? '#83b65f' : '#6b9f55', 0.075,
        [0.24 * Math.sin(angle), 0.36, 0.24 * Math.cos(angle)], 1, 2.1 + 0.6 * c.noise(branch + 2))
    }
  },
  'apple-tree': (f, c) => {
    tree(f, '#659e49', '#8cbe60', 0, 0, 1.2)
    const turn = c.noise(2) * Math.PI * 2
    for (let i = 0; i < 6; i++) {
      const angle = turn + i * Math.PI / 3
      f.ball('#df463f', 0.05, [0.24 * Math.cos(angle), 0.41 + (i % 2) * 0.1, 0.24 * Math.sin(angle)], 1)
    }
  },
  tree: (f, c) => grove(f, c, '#4caf50', '#7dd181'),
  sakura: (f, c) => grove(f, c, '#f8bbd0', '#ff86b0'),
  flowers: (f) => {
    f.cyl('#7cc35a', 0.42, 0.04, [0, 0, 0], 18)
    FLOWER_COLORS.forEach((color, index) => {
      const angle = (index / FLOWER_COLORS.length) * Math.PI * 2
      const radius = index === FLOWER_COLORS.length - 1 ? 0 : 0.26
      const x = Math.cos(angle) * radius
      const z = Math.sin(angle) * radius
      f.cyl('#4f9a3a', 0.008, 0.07, [x, 0.04, z], 4)
      f.flatPut(f.kit.bloom(), color, [x, 0.11, z], [0.064, 0.064, 0.064], [0, angle, 0])
      f.flatBall('#fff6cc', 0.018, [x, 0.14, z], 0)
    })
  },
  farm: (f) => {
    f.box('#b07a4a', [0.84, 0.04, 0.84], [0, 0, 0])
    for (const z of [-0.3, -0.1, 0.1, 0.3]) {
      f.box('#8a5a32', [0.74, 0.035, 0.09], [0, 0.04, z])
      for (const x of [-0.27, -0.09, 0.09, 0.27]) f.cone('#5cb85c', 0.035, 0.09, [x, 0.075, z], 5)
    }
  },
  park: (f) => {
    f.box('#a8e07a', [0.86, 0.02, 0.86], [0, 0, 0])
    f.cyl('#d9c08a', 0.155, 0.03, [-0.17, 0.02, 0.17], 14)
    f.cyl('#f1d9a6', 0.13, 0.035, [-0.17, 0.02, 0.17], 14)
    f.cyl('#8d5a2b', 0.03, 0.15, [-0.22, 0.02, -0.2], 7)
    f.ball('#43a047', 0.13, [-0.22, 0.28, -0.2], 0)
    for (const x of [0.08, 0.2]) f.box('#ff8a3d', [0.03, 0.26, 0.03], [x, 0.02, -0.22])
    f.box('#ff8a3d', [0.16, 0.025, 0.1], [0.14, 0.26, -0.2])
    f.box('#ffb703', [0.1, 0.02, 0.38], [0.14, 0.14, 0.01], [0.6, 0, 0])
    f.box('#a86d36', [0.22, 0.09, 0.018], [0.2, 0.1, 0.335])
    f.box('#8d5a2b', [0.22, 0.03, 0.07], [0.2, 0.09, 0.3])
    for (const x of [0.11, 0.29]) f.box('#6d4c2f', [0.02, 0.08, 0.05], [x, 0.02, 0.3])
  },
  fountain: (f, c) => {
    f.cyl('#cfd8dc', 0.36, 0.09, [0, 0, 0], 18)
    f.cyl(f.kit.mat('#64c4ef', { rough: 0.15 }), 0.31, 0.004, [0, 0.09, 0], 18)
    f.cyl('#b0bec5', 0.04, 0.2, [0, 0.09, 0], 10)
    f.cyl('#cfd8dc', 0.12, 0.03, [0, 0.27, 0], 14)
    // ふきあがる みずと、まわりに おちる しずく（4つを 1かいで えがく）。
    const water = f.kit.mat('#9ee3ff', { opacity: 0.8, rough: 0.2 })
    const spray = f.group([0, 0.3, 0])
    const jet = f.kit.mesh(f.kit.cyl(8, 0.35), water, [0, 0, 0], [0.035, 0.2, 0.035], [0, 0, 0], false)
    spray.add(jet)
    const drops = f.kit.instanced(f.kit.ball(0), water, 4, false)
    spray.add(drops)
    const updateSpray = (seconds: number) => {
      jet.scale.y = 0.2 * (1 + Math.sin(seconds * 5) * 0.2)
      for (let index = 0; index < 4; index += 1) {
        const phase = (seconds * 0.9 + index / 4) % 1
        const angle = (index * Math.PI) / 2 + Math.PI / 4
        const radius = 0.1 + phase * 0.17
        setInstance(drops, index, Math.cos(angle) * radius, 0.14 * Math.sin(Math.PI * phase) - 0.2 * phase, Math.sin(angle) * radius, 0.025)
      }
      drops.instanceMatrix.needsUpdate = true
    }
    updateSpray(0)
    c.animate(spray, updateSpray)
  },
  beach: (f) => {
    f.box('#f6dfa0', [0.9, 0.03, 0.9], [0, 0, 0])
    f.box(f.kit.mat('#5bbde8', { rough: 0.18 }), [0.9, 0.012, 0.22], [0, 0.03, 0.34])
    f.cyl('#8d5a2b', 0.012, 0.36, [0.05, 0.03, -0.05], 6)
    f.cone('#ff6b6b', 0.24, 0.1, [0.05, 0.36, -0.05], 8)
    f.box('#4dabf7', [0.16, 0.01, 0.28], [-0.22, 0.03, -0.05], [0, 0.15, 0])
    f.ball('#ffd43b', 0.05, [0.26, 0.08, 0.1], 1)
  },
  ranch: (f) => {
    f.box('#b2e08a', [1.9, 0.02, 0.88], [0, 0, 0])
    f.box('#d9480f', [0.5, 0.38, 0.46], [-0.62, 0.02, 0])
    f.gable('#a61e4d', [0.56, 0.18, 0.52], [-0.62, 0.4, 0])
    f.box('#ffffff', [0.18, 0.22, 0.02], [-0.62, 0.02, 0.235])
    fence(f, -0.25, 0.9, -0.38, 0.38)
    cow(f, 0.1, 0.05, 0.8)
    cow(f, 0.55, -0.12, -1.2)
    f.cyl('#f6dfa0', 0.06, 0.1, [0.72, 0.08, 0.2], 10, 1, [0, 0, Math.PI / 2])
  },
  forest: (f) => {
    f.box('#7fbf5a', [1.86, 0.02, 1.86], [0, 0, 0])
    for (const [cx, cy, r, leaves] of FOREST_TREES) tree(f, leaves, '#9be29b', cx / 100 - 1, cy / 100 - 1, (r / 24) * 1.25)
    f.cyl('#fff3d6', 0.015, 0.05, [0.62, 0.02, 0.72], 6)
    f.put(f.kit.ball(1), '#e03131', [0.62, 0.07, 0.72], [0.05, 0.03, 0.05])
  },
  mountain: (f) => {
    for (const [x, z, radius, height, turn, color] of [
      [-0.2, 0.18, 0.78, 1.3, 0, '#92ac72'], [0.38, -0.38, 0.61, 1, 2.3, '#718a68'],
    ] as const) {
      for (const snow of [false, true]) {
        f.put(f.kit.mountain(snow), snow ? '#fffaff' : color, [x, 0, z], [radius, height, radius], [0, turn, 0])
      }
    }
    for (const [x, z] of [[-0.8, 0.8], [0.78, 0.72], [0.82, 0.2], [-0.75, -0.75]] as const) tree(f, '#3f7d34', '#5cb85c', x, z, 0.75)
  },
  ferris: (f, c) => {
    f.box('#6d6875', [0.62, 0.03, 0.24], [0, 0, 0])
    const length = Math.hypot(0.25, 0.62)
    const tilt = Math.asin(0.25 / length)
    for (const z of [-0.08, 0.08]) {
      f.box('#6d6875', [0.035, length, 0.035], [-0.25, 0, z], [0, 0, -tilt])
      f.box('#6d6875', [0.035, length, 0.035], [0.25, 0, z], [0, 0, tilt])
    }
    for (const z of [-0.08, 0.08]) f.box('#f2b849', [0.4, 0.036, 0.04], [0, 0.135, z])
    f.cyl('#46404f', 0.03, 0.2, [0, 0.62, -0.1], 10, 1, [Math.PI / 2, 0, 0])
    const kit = f.kit
    // むきを もつ はこの なかで まわす（はこ じたいの かいてんを かきかえない）。わは 1つに まとめる。
    const holder = f.group([0, 0.62, 0])
    const { frame: m, flat, cluster } = kit.moving()
    m.put(kit.torus(0.42, 0.016), '#e05d8f', [0, 0, 0], [1, 1, 1])
    m.put(kit.torus(0.2, 0.012), '#e05d8f', [0, 0, 0], [1, 1, 1])
    for (let n = 0; n < 4; n += 1) {
      const angle = (n * Math.PI) / 4
      m.box('#e05d8f', [0.012, 0.84, 0.012], [0.42 * Math.sin(angle), -0.42 * Math.cos(angle), 0], [0, 0, angle])
    }
    for (let n = 0; n < 8; n += 1) {
      const angle = ((n + 0.5) * Math.PI) / 4
      flat.ball(kit.glow('bulb'), 0.022, [Math.cos(angle) * 0.42, Math.sin(angle) * 0.42, 0.02], 0)
    }
    m.ball('#ffffff', 0.045, [0, 0, 0], 0)
    const wheel = cluster.build()
    holder.add(wheel)
    // ゴンドラは いつも まっすぐ さがる ので、わと べつに 8つを 1かいで えがく。
    const bodies = kit.instanced(kit.gondola(), kit.mat('#ffffff'), GONDOLA_COLORS.length)
    GONDOLA_COLORS.forEach((color, index) => bodies.setColorAt(index, scratch.color.set(color)))
    const glass = kit.instanced(kit.box(), windowMat(f, c), GONDOLA_COLORS.length, false)
    const rods = kit.instanced(kit.box(), '#46404f', GONDOLA_COLORS.length, false)
    holder.add(bodies, glass, rods)
    c.animate(holder, (seconds) => {
      wheel.rotation.z = seconds * 0.25
      for (let index = 0; index < GONDOLA_COLORS.length; index += 1) {
        const angle = (index * Math.PI) / 4 + wheel.rotation.z
        const x = Math.cos(angle) * 0.42
        const y = Math.sin(angle) * 0.42
        setInstance(rods, index, x, y - 0.024, 0, 0.008, 0.024, 0.008)
        setInstance(bodies, index, x, y - 0.125, 0, 1)
        setInstance(glass, index, x, y - 0.09, 0, 0.082, 0.043, 0.082)
      }
      rods.instanceMatrix.needsUpdate = true
      bodies.instanceMatrix.needsUpdate = true
      glass.instanceMatrix.needsUpdate = true
    })
  },
  merry: (f, c) => {
    f.cyl('#f3d9fa', 0.42, 0.06, [0, 0, 0], 20)
    f.cyl('#ffd43b', 0.035, 0.62, [0, 0.06, 0], 8)
    // うまと やねが いっしょに まわる。
    const holder = f.group([0, 0.06, 0])
    const kit = f.kit
    const { frame: m, flat, cluster } = kit.moving()
    m.cone('#e64980', 0.46, 0.2, [0, 0.44, 0], 12)
    m.cyl('#ffffff', 0.465, 0.04, [0, 0.4, 0], 20)
    HORSE_COLORS.forEach((color, index) => {
      const angle = (index / HORSE_COLORS.length) * Math.PI * 2
      const x = Math.cos(angle) * 0.3
      const z = Math.sin(angle) * 0.3
      const y = 0.14 + (index % 2) * 0.05
      m.cyl('#ffd43b', 0.01, 0.36, [x, 0.02, z], 6)
      m.box(color, [0.06, 0.06, 0.14], [x, y, z], [0, -angle, 0])
      m.box(color, [0.04, 0.07, 0.04], [x - Math.sin(angle) * 0.07, y + 0.04, z + Math.cos(angle) * 0.07], [0, -angle, 0])
    })
    for (let n = 0; n < 12; n += 1) {
      const angle = (n / 12) * Math.PI * 2
      flat.ball(kit.glow('bulb'), 0.018, [Math.cos(angle) * 0.47, 0.42, Math.sin(angle) * 0.47], 0)
    }
    const top = cluster.build()
    holder.add(top)
    c.animate(holder, (seconds) => { top.rotation.y = seconds * 0.8 })
  },
  circus: (f) => {
    f.cyl('#ffffff', 0.38, 0.3, [0, 0, 0], 12)
    for (let n = 0; n < 6; n += 1) {
      const angle = (n / 6) * Math.PI * 2 + Math.PI / 6
      f.box('#e03131', [0.12, 0.3, 0.02], [Math.sin(angle) * 0.372, 0, Math.cos(angle) * 0.372], [0, angle, 0])
    }
    f.cone('#4c6ef5', 0.43, 0.32, [0, 0.3, 0], 12)
    f.cyl('#46404f', 0.008, 0.16, [0, 0.6, 0], 4)
    f.box('#ffd43b', [0.08, 0.05, 0.008], [0.04, 0.7, 0])
    f.box('#46404f', [0.14, 0.2, 0.02], [0, 0, 0.39])
    for (let n = 0; n < 10; n += 1) {
      const angle = (n / 10) * Math.PI * 2
      f.flatBall(f.kit.glow('bulb'), 0.018, [Math.cos(angle) * 0.42, 0.31, Math.sin(angle) * 0.42], 0)
    }
  },
  castle: (f, c) => {
    f.box('#e8e1d5', [0.62, 0.26, 0.3], [0, 0, 0.06])
    for (const x of [-0.24, -0.08, 0.08, 0.24]) f.box('#e8e1d5', [0.07, 0.06, 0.07], [x, 0.26, 0.17])
    f.box('#efe8dc', [0.28, 0.58, 0.28], [0, 0, -0.08])
    f.cone('#e64980', 0.21, 0.32, [0, 0.58, -0.08], 8)
    for (const x of [-0.3, 0.3]) {
      f.cyl('#ddd4c4', 0.1, 0.56, [x, 0, 0.06], 10)
      f.cyl('#f6c453', 0.105, 0.045, [x, 0.515, 0.06], 10, 1.16)
      f.cone('#5c7cfa', 0.13, 0.26, [x, 0.56, 0.06], 10)
      f.cyl('#46404f', 0.006, 0.12, [x, 0.8, 0.06], 4)
      f.box('#ffd43b', [0.08, 0.05, 0.008], [x + 0.04, 0.87, 0.06])
    }
    f.box('#afa596', [0.78, 0.085, 0.35], [0, 0, 0.05])
    for (const x of [-0.09, 0.09]) f.box('#bcac95', [0.04, 0.17, 0.06], [x, 0, 0.235])
    f.cyl('#bcac95', 0.11, 0.055, [0, 0.15, 0.21], 12, 1, [Math.PI / 2, 0, 0])
    f.cyl('#784c36', 0.07, 0.06, [0, 0.15, 0.21], 12, 1, [Math.PI / 2, 0, 0])
    f.box('#784c36', [0.14, 0.15, 0.045], [0, 0, 0.25])
    frontWindows(f, c, 0.28, [[0, 0.44, 0.07, 0.1]], -0.08)
    frontWindows(f, c, 0.2, [[-0.3, 0.38, 0.05, 0.08], [0.3, 0.38, 0.05, 0.08]], 0.06)
  },
  'tv-tower': (f, c) => {
    f.cyl('#f76707', 0.22, 1.25, [0, 0, 0], 4, 0.18, [0, Math.PI / 4, 0])
    f.cyl('#ffffff', 0.17, 0.05, [0, 0.38, 0], 4, 0.95, [0, Math.PI / 4, 0])
    f.cyl('#ffffff', 0.112, 0.05, [0, 0.76, 0], 4, 0.95, [0, Math.PI / 4, 0])
    f.cyl('#ffffff', 0.15, 0.12, [0, 0.95, 0], 14)
    f.cyl(windowMat(f, c), 0.153, 0.04, [0, 0.99, 0], 14)
    f.cyl('#f76707', 0.06, 0.25, [0, 1.07, 0], 8, 0.5)
    f.cyl('#f76707', 0.012, 0.35, [0, 1.3, 0], 6)
    f.flatBall(f.kit.glow('red'), 0.03, [0, 1.66, 0], 0)
  },
  watermill: (f, c) => {
    f.box('#e2bf89', [0.5, 0.32, 0.41], [-0.12, 0, -0.04])
    f.gable('#8c624c', [0.61, 0.23, 0.51], [-0.12, 0.32, -0.04])
    door(f, '#80573e', 0.11, 0.18, -0.22, 0.34)
    const axle = f.group([0.18, 0.21, 0.21])
    const { frame, cluster } = f.kit.moving()
    frame.put(f.kit.torus(0.17, 0.018), '#754b34', [0, 0, 0], [1, 1, 1])
    for (let spoke = 0; spoke < 8; spoke++) {
      const angle = spoke * Math.PI / 4
      frame.box('#80573e', [0.018, 0.17, 0.03], [0, 0, 0], [0, 0, angle])
      frame.box('#c79461', [0.09, 0.04, 0.12], [-0.17 * Math.sin(angle), 0.17 * Math.cos(angle), 0], [0, 0, angle])
    }
    const wheel = cluster.build()
    axle.add(wheel)
    c.animate(axle, (seconds) => { wheel.rotation.z = seconds * 0.65 })
  },
  windmill: (f, c) => {
    f.cyl('#f2e2c4', 0.19, 0.5, [0, 0, 0], 8, 0.72)
    f.cone('#c0504d', 0.17, 0.18, [0, 0.5, 0], 8)
    door(f, '#8d5a2b', 0.09, 0.15, 0, 0.37)
    frontWindows(f, c, 0.32, [[0, 0.32, 0.07, 0.08]])
    const holder = f.group([0, 0.47, 0.2])
    const { frame: m, cluster } = f.kit.moving()
    m.ball('#6d6875', 0.04, [0, 0, 0], 0)
    for (let n = 0; n < 4; n += 1) {
      const angle = (n * Math.PI) / 2
      m.box('#ffffff', [0.07, 0.3, 0.012], [-0.03 * Math.sin(angle), 0.03 * Math.cos(angle), 0], [0, 0, angle])
    }
    const blades = cluster.build()
    holder.add(blades)
    c.animate(holder, (seconds) => { blades.rotation.z = -seconds * 0.9 })
  },
  rocket: (f, c) => {
    f.cyl('#868e96', 0.32, 0.05, [0, 0, 0], 12)
    f.box('#adb5bd', [0.06, 0.9, 0.06], [0.27, 0.05, 0])
    for (const y of [0.4, 0.7]) f.box('#adb5bd', [0.14, 0.03, 0.03], [0.2, y, 0])
    f.cyl('#46404f', 0.07, 0.06, [0, 0.09, 0], 10)
    f.cyl('#ffffff', 0.11, 0.66, [0, 0.15, 0], 14)
    f.cone('#e03131', 0.11, 0.24, [0, 0.81, 0], 14)
    f.cyl(windowMat(f, c), 0.045, 0.012, [0, 0.62, 0.105], 12, 1, [Math.PI / 2, 0, 0])
    for (let n = 0; n < 3; n += 1) {
      const angle = (n / 3) * Math.PI * 2
      f.box('#e03131', [0.014, 0.17, 0.12], [Math.sin(angle) * 0.13, 0.15, Math.cos(angle) * 0.13], [0, angle, 0])
    }
    // ほのおが ちらちら ゆれる。
    const holder = f.group([0, 0.09, 0])
    const flame = f.kit.mesh(f.kit.cone(8), f.kit.glow('fire'), [0, 0, 0], [0.06, 0.12, 0.06], [Math.PI, 0, 0], false)
    holder.add(flame)
    c.animate(holder, (seconds) => { flame.scale.y = 0.12 * (1 + Math.sin(seconds * 17) * 0.25) })
  },
  aquarium: (f, c) => {
    f.box('#e7f5ff', [1.76, 0.42, 0.6], [0, 0, 0])
    f.box('#1971c2', [1.82, 0.06, 0.66], [0, 0.42, 0])
    f.put(f.kit.ball(2), '#4dabf7', [0, 0.46, -0.02], [0.4, 0.34, 0.26])
    door(f, '#1864ab', 0.2, 0.26, 0, 0.6)
    frontWindows(f, c, 0.6, [[-0.5, 0.34, 0.58, 0.24], [0.5, 0.34, 0.58, 0.24]], 0, true)
    sideWindows(f, c, 1.76, [[0, 0.32, 0.3, 0.16]])
    // ドームの うえで さかなが ゆらゆら およぐ。
    const holder = f.group([0, 0.86, 0.04])
    const { frame: m, cluster } = f.kit.moving()
    m.ball('#ffa94d', 0.08, [0, 0, 0], 1, 0.6)
    m.cone('#ffa94d', 0.06, 0.08, [-0.12, 0, 0], 6, [0, 0, -Math.PI / 2])
    m.ball('#46404f', 0.012, [0.05, 0.015, 0.045], 0)
    const fish = cluster.build()
    holder.add(fish)
    c.animate(holder, (seconds) => {
      fish.position.y = Math.sin(seconds * 2) * 0.03
      fish.rotation.y = Math.sin(seconds * 0.8) * 0.5
    })
  },
  pool: (f) => {
    f.box('#f1e3c6', [1.9, 0.04, 0.86], [0, 0, 0])
    f.box('#ffffff', [1.6, 0.05, 0.56], [0, 0, 0])
    f.box(f.kit.mat('#4dc3f0', { rough: 0.1 }), [1.5, 0.054, 0.46], [0, 0, 0])
    for (const z of [-0.08, 0.08]) f.box('#ff8787', [1.48, 0.012, 0.012], [0, 0.055, z])
    f.put(f.kit.torus(1, 0.3), '#ff6b6b', [0.3, 0.06, 0.12], [0.05, 0.05, 0.05], [Math.PI / 2, 0, 0])
    f.ball('#ffd43b', 0.04, [-0.2, 0.07, -0.12], 1)
    for (const x of [0.66, 0.74]) f.box('#adb5bd', [0.012, 0.14, 0.012], [x, 0.04, -0.27])
    f.box('#ff922b', [0.1, 0.02, 0.42], [-0.82, 0.04, 0.08], [0.35, 0, 0])
    f.cyl('#8d5a2b', 0.01, 0.3, [-0.85, 0.04, -0.32], 6)
    f.cone('#ffd43b', 0.14, 0.07, [-0.85, 0.32, -0.32], 8)
  },
  coaster: (f, c) => {
    f.box('#cfe8a5', [1.9, 0.02, 1.9], [0, 0, 0])
    // ぐるっと 1しゅうする せんろと はしら。
    const steps = 48
    for (let n = 0; n < steps; n += 1) {
      const a = coasterPoint(n / steps)
      const b = coasterPoint((n + 1) / steps)
      const direction = b.clone().sub(a)
      const length = direction.length()
      const quaternion = new THREE.Quaternion().setFromUnitVectors(FORWARD, direction.normalize())
      const matrix = new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5).setY((a.y + b.y) / 2 - 0.0125), quaternion, new THREE.Vector3(0.08, 0.025, length + 0.01))
      f.kit.place(f.kit.box(), '#e03131', f.base.clone().multiply(matrix))
      if (n % 4 === 0) f.cyl('#adb5bd', 0.012, a.y, [a.x, 0, a.z], 6)
    }
    f.box('#f08c00', [0.34, 0.1, 0.2], [-0.62, 0.02, 0.72])
    // はしる くるま（2りょう）。
    const holder = f.group()
    const cars = ['#fcc419', '#4dabf7'].map((color) => {
      const { frame: m, cluster } = f.kit.moving()
      m.box(color, [0.1, 0.06, 0.15], [0, 0, 0])
      m.box('#46404f', [0.08, 0.02, 0.06], [0, 0.06, 0.02])
      const car = cluster.build()
      holder.add(car)
      return car
    })
    const at = new THREE.Vector3()
    const heading = new THREE.Vector3()
    c.animate(holder, (seconds) => {
      cars.forEach((car, index) => {
        const t = (seconds * 0.11 + c.noise(7) - index * 0.03 + 1) % 1
        coasterPoint(t, at)
        car.position.copy(at)
        car.quaternion.setFromUnitVectors(FORWARD, coasterPoint((t + 0.01) % 1, heading).sub(at).normalize())
      })
    })
  },
  stadium: (f) => {
    f.cyl('#d0d7e2', 0.92, 0.22, [0, 0, 0], 24)
    f.cyl('#4dabf7', 0.8, 0.004, [0, 0.22, 0], 24)
    f.cyl('#a5d8ff', 0.7, 0.006, [0, 0.22, 0], 24)
    f.cyl('#69c048', 0.6, 0.01, [0, 0.222, 0], 24)
    for (const x of [-0.42, 0, 0.42]) f.box('#ffffff', [0.012, 0.004, 0.62], [x, 0.232, 0])
    for (const z of [-0.31, 0.31]) f.box('#ffffff', [0.84, 0.004, 0.012], [0, 0.232, z])
    for (const x of [-0.4, 0.4]) f.box('#ffffff', [0.02, 0.06, 0.14], [x, 0.232, 0])
    f.ball('#ffffff', 0.025, [0.12, 0.257, 0.05], 1)
    for (const [x, z] of [[-0.86, -0.86], [0.86, -0.86], [-0.86, 0.86], [0.86, 0.86]] as const) {
      f.cyl('#6d6875', 0.02, 0.7, [x, 0, z], 6)
      f.box(f.kit.glow('bulb'), [0.16, 0.08, 0.03], [x, 0.7, z], [0, Math.atan2(-x, -z), 0])
    }
  },
  zoo: (f) => {
    const pond = f.kit.mat('#5bbde8', { rough: 0.15 })
    f.box('#cfe8a5', [1.9, 0.02, 1.9], [0, 0, 0])
    f.box('#f1d9a6', [0.16, 0.012, 0.9], [0, 0.02, 0.5])
    f.box('#f1d9a6', [1.6, 0.012, 0.16], [0, 0.02, 0.04])
    // きりん
    fence(f, -0.86, -0.14, -0.86, -0.14)
    for (const [x, z] of [[-0.58, -0.54], [-0.42, -0.54], [-0.58, -0.46], [-0.42, -0.46]] as const) f.box('#c07a2c', [0.025, 0.18, 0.025], [x, 0, z])
    f.box('#f4c542', [0.22, 0.1, 0.12], [-0.5, 0.17, -0.5])
    f.box('#f4c542', [0.05, 0.34, 0.05], [-0.4, 0.22, -0.5], [0, 0, -0.35])
    f.box('#f4c542', [0.1, 0.05, 0.06], [-0.32, 0.53, -0.5])
    // ぞう
    fence(f, 0.14, 0.86, -0.86, -0.14)
    for (const [x, z] of [[0.44, -0.56], [0.6, -0.56], [0.44, -0.44], [0.6, -0.44]] as const) f.cyl('#9aa5b1', 0.03, 0.12, [x, 0, z], 8)
    f.ball('#9aa5b1', 0.14, [0.52, 0.2, -0.5], 1, 0.8)
    f.ball('#9aa5b1', 0.08, [0.36, 0.26, -0.5], 1)
    f.cyl('#8a95a1', 0.022, 0.16, [0.3, 0.06, -0.5], 6)
    for (const z of [-0.58, -0.42]) f.put(f.kit.ball(1), '#b6c0cb', [0.38, 0.26, z], [0.02, 0.07, 0.05])
    // ライオン
    fence(f, -0.86, -0.14, 0.18, 0.86)
    f.box('#f4b942', [0.2, 0.08, 0.08], [-0.45, 0.06, 0.55])
    f.ball('#c8641e', 0.07, [-0.58, 0.13, 0.55], 1)
    f.ball('#f4c542', 0.045, [-0.62, 0.13, 0.55], 1)
    // ペンギンの いけ
    f.cyl(pond, 0.3, 0.03, [0.5, 0.02, 0.52], 20)
    for (const [x, z] of [[0.42, 0.46], [0.58, 0.6], [0.66, 0.4]] as const) {
      f.cyl('#2b2d42', 0.03, 0.09, [x, 0.04, z], 8)
      f.ball('#ffffff', 0.022, [x, 0.08, z + 0.02], 0)
    }
    // いりぐち
    for (const x of [-0.12, 0.12]) f.box('#8d5a2b', [0.04, 0.24, 0.04], [x, 0, 0.88])
    f.box('#f08c00', [0.34, 0.08, 0.04], [0, 0.24, 0.88])
  },
  igloo: (f, c) => {
    f.ball('#eef7ff', 0.36, [0, 0, 0], 1, 0.82)
    f.cyl('#dcebf7', 0.13, 0.16, [0, 0, 0.3], 10, 0.9)
    door(f, '#5b6b82', 0.13, 0.13, 0, 0.52, 0.17)
    f.box(windowMat(f, c), [0.08, 0.06, 0.02], [0, 0.05, 0.435])
  },
  'clock-tower': (f) => {
    f.box('#96715d', [0.48, 0.08, 0.48], [0, 0, 0])
    f.box('#c88b66', [0.32, 0.55, 0.32], [0, 0.08, 0])
    f.box('#e4b28b', [0.42, 0.34, 0.42], [0, 0.63, 0])
    clock(f, 0, 0.8, 0.21, 0.14)
    f.pyramid('#426c70', [0.5, 0.22, 0.5], [0, 0.97, 0])
  },
  streetlamp: (f, c) => {
    f.cyl('#44605d', 0.12, 0.06, [0, 0, 0], 8)
    f.cyl('#44605d', 0.035, 0.46, [0, 0.06, 0], 8)
    f.cyl(windowMat(f, c), 0.11, 0.16, [0, 0.52, 0], 4)
    f.cone('#44605d', 0.15, 0.1, [0, 0.68, 0], 4)
  },
  observatory: (f, c) => {
    f.box('#dfd7cc', [0.66, 0.35, 0.6], [0, 0, 0])
    f.ball('#7782ae', 0.33, [0, 0.33, 0], 2, 0.84)
    f.cyl('#354467', 0.075, 0.24, [0.09, 0.51, 0.04], 12, 1, [0, 0, -0.65])
    f.cyl('#a5c8d4', 0.065, 0.09, [0.23, 0.7, 0.04], 12, 1, [0, 0, -0.65])
    door(f, '#706c83', 0.12, 0.2, 0, 0.6)
    frontWindows(f, c, 0.6, [[-0.2, 0.22, 0.1, 0.09], [0.2, 0.22, 0.1, 0.09]])
  },
  'lookout-deck': (f) => {
    for (const x of [-0.31, 0.31]) {
      for (const z of [-0.24, 0.24]) f.box('#805c42', [0.055, 0.32, 0.055], [x, 0, z])
      f.box('#835c39', [0.04, 0.04, 0.52], [x, 0.3, 0])
    }
    for (let plank = -2; plank <= 2; plank++) {
      f.box('#ddb278', [0.72, 0.06, 0.106], [0, 0.09, plank * 0.112])
    }
    f.box('#835c39', [0.65, 0.04, 0.04], [0, 0.3, -0.24])
    f.cyl('#455f61', 0.03, 0.21, [0, 0.15, 0], 8)
    f.cyl('#448b96', 0.048, 0.22, [-0.1, 0.32, 0], 12, 1.4, [0, 0, -1.15])
  },
  duck: floatingModel((frame) => {
    frame.ball('#ffe48b', 0.21, [-0.04, 0.12, 0], 1, 0.68)
    frame.ball('#fff0a0', 0.12, [0.13, 0.29, 0], 1)
    frame.box('#eb923d', [0.11, 0.04, 0.105], [0.26, 0.254, 0])
    for (const z of [-0.09, 0.09]) frame.ball('#3a3028', 0.018, [0.18, 0.32, z], 1)
  }),
  turtle: floatingModel((f) => {
    f.ball('#748846', 0.19, [0, 0.065, 0], 1, 0.62)
    f.cyl('#a4ad62', 0.079, 0.016, [0, 0.18, 0], 6)
    f.ball('#a5c774', 0.075, [0.205, 0.076, 0], 1, 0.83)
    for (const side of [-1, 1]) {
      f.ball('#343e32', 0.014, [0.239, 0.097, side * 0.056], 1)
      for (const x of [-0.11, 0.11]) {
        f.ball('#92ac63', 0.056, [x, 0.025, side * 0.14], 1, 0.51)
      }
    }
  }),
  dragonfly: (f) => {
    f.cyl('#bf4b39', 0.022, 0.28, [0, 0.29, -0.11], 8, 0.65, [Math.PI / 2, 0, 0])
    f.ball('#cf5946', 0.055, [0, 0.29, 0.055], 1)
    for (const side of [-1, 1]) {
      f.ball('#904532', 0.036, [side * 0.031, 0.30, 0.116], 1)
      f.box('#d5f4f3', [0.24, 0.014, 0.052], [side * 0.125, 0.3, 0.10], [0, -side * 0.33, 0])
      f.box('#b9e1e4', [0.21, 0.014, 0.06], [side * 0.11, 0.3, 0.008], [0, side * 0.28, 0])
    }
  },
  frog: (f) => {
    f.cyl('#4a9462', 0.29, 0.02, [0, -0.027, 0], 16)
    f.ball('#91cc65', 0.17, [0, 0.08, 0], 1, 0.68)
    for (const side of [-1, 1]) {
      f.ball('#68a94d', 0.09, [side * 0.15, 0.042, -0.05], 1, 0.64)
      f.ball('#91cc65', 0.068, [side * 0.09, 0.172, 0.065], 1)
      f.ball('#fff6d0', 0.041, [side * 0.09, 0.182, 0.115], 1)
      f.ball('#354337', 0.021, [side * 0.09, 0.183, 0.146], 1)
    }
  },
  cattails: (f) => {
    for (const [x, z, height] of [[-0.13, 0.04, 0.38], [0, -0.08, 0.48], [0.14, 0.06, 0.32]]) {
      f.cyl('#65894a', 0.012, height, [x, height / 2 - 0.04, z], 6)
      f.ball('#875236', 0.036, [x, height - 0.02, z], 1, 2.3)
      f.cyl('#78a557', 0.028, height * 0.7, [x + 0.05, height * 0.23, z], 6, 0.12, [0, 0, -0.42])
    }
  },
  'water-lily': (f) => {
    f.cyl('#63a66d', 0.21, 0.015, [-0.08, -0.026, 0.05], 16)
    f.cyl('#8cc57a', 0.14, 0.015, [0.19, -0.026, -0.16], 16)
    for (let petal = 0; petal < 6; petal++) {
      const angle = petal * Math.PI / 3
      f.ball('#f2a5c9', 0.065, [-0.08 + 0.07 * Math.sin(angle), 0.023, 0.05 + 0.07 * Math.cos(angle)], 1, 0.55)
    }
    f.ball('#ffd464', 0.045, [-0.08, 0.053, 0.05], 1, 0.7)
  },
  'lifebuoy-stand': (f) => {
    f.box('#616f70', [0.32, 0.055, 0.29], [0, 0, 0])
    f.cyl('#616f70', 0.03, 0.75, [0, 0.055, 0], 10)
    for (let i = 0; i < 16; i++) {
      const angle = i * Math.PI / 8
      const color = i % 4 === 0 ? '#fff3df' : '#e87948'
      f.ball(color, 0.073, [0.19 * Math.cos(angle), 0.52 + 0.19 * Math.sin(angle), 0.07])
    }
  },
  'harbor-bell': (f) => {
    for (const x of [-0.29, 0.29]) f.box('#805d45', [0.06, 0.81, 0.07], [x, 0, 0])
    f.box('#805d45', [0.66, 0.06, 0.07], [0, 0.78, 0])
    f.cyl('#504e47', 0.022, 0.11, [0, 0.67, 0], 10)
    f.cyl('#deb45d', 0.16, 0.25, [0, 0.43, 0], 16, 0.42)
    f.cyl('#deb45d', 0.18, 0.03, [0, 0.41, 0], 16)
    f.ball('#936836', 0.051, [0, 0.39, 0])
    f.cyl('#805d45', 0.012, 0.12, [0, 0.25, 0], 8)
  },
  'floating-dock': (f) => {
    for (const x of [-0.25, 0.25]) f.box('#426573', [0.15, 0.13, 0.7], [x, 0, 0])
    for (let i = 0; i < 5; i++) f.box('#d2a470', [0.8, 0.065, 0.135], [0, 0.13, (i - 2) * 0.145])
    for (const x of [-0.33, 0.33]) f.cyl('#845c40', 0.032, 0.24, [x, 0.195, -0.26], 10)
    for (const side of [-1, 1]) f.box('#ddc79b', [0.34, 0.018, 0.018], [side * 0.165, 0.36, -0.26], [0, 0, side * 0.22])
  },
  buoy: floatingModel((f) => {
    f.cyl('#ba453e', 0.21, 0.08, [0, -0.04, 0], 12)
    f.cyl('#e65d50', 0.145, 0.14, [0, 0.04, 0], 12, 0.78)
    f.cyl('#fff4db', 0.113, 0.09, [0, 0.18, 0], 12, 0.8)
    f.cyl('#e65d50', 0.09, 0.1, [0, 0.27, 0], 12, 0.68)
    f.cyl('#425b65', 0.025, 0.08, [0, 0.37, 0], 8)
    f.ball(f.kit.glow('bulb'), 0.045, [0, 0.46, 0], 1)
  }),
  sailboat: floatingModel((f) => {
    f.ball('#286c85', 0.32, [0, 0.04, 0], 1, 0.23)
    f.cyl('#805438', 0.015, 0.53, [0, 0.06, 0], 8)
    f.gable('#fff7db', [0.29, 0.38, 0.025], [-0.1, 0.17, 0])
    f.gable('#ed784e', [0.2, 0.26, 0.025], [0.12, 0.17, 0])
  }),
  seesaw: (f, c) => {
    f.cone('#38a89d', 0.17, 0.24, [0, 0, 0], 4)
    const pivot = f.group([0, 0.22, 0])
    const { frame, cluster } = f.kit.moving()
    frame.box('#f4a553', [0.84, 0.045, 0.12], [0, 0, 0])
    for (const side of [-1, 1]) {
      frame.box(side < 0 ? '#ef776c' : '#68b3e4', [0.16, 0.035, 0.18], [side * 0.34, 0.045, 0])
      frame.cyl('#426067', 0.014, 0.1, [side * 0.21, 0.045, 0], 8)
      frame.box('#426067', [0.035, 0.025, 0.13], [side * 0.21, 0.14, 0])
    }
    const beam = cluster.build()
    pivot.add(beam)
    const phase = c.noise(1) * Math.PI * 2
    c.animate(pivot, (seconds) => { beam.rotation.z = Math.sin(seconds * 1.6 + phase) * 0.28 })
  },
  'picnic-table': (f) => {
    for (const x of [-0.23, 0.23]) {
      for (const z of [-0.11, 0.11]) f.box('#815b3a', [0.045, 0.26, 0.045], [x, 0, z])
      f.box('#815b3a', [0.05, 0.045, 0.64], [x, 0.11, 0])
    }
    for (const z of [-0.27, 0.27]) f.box('#c7915b', [0.72, 0.04, 0.12], [0, 0.15, z])
    f.box('#dba36a', [0.76, 0.05, 0.34], [0, 0.26, 0])
    f.cyl('#40635a', 0.055, 0.02, [0, 0.31, 0], 8)
    f.cyl(f.kit.glow('bulb'), 0.043, 0.08, [0, 0.33, 0], 8)
    f.cone('#40635a', 0.06, 0.045, [0, 0.41, 0], 8)
  },
  'town-map-board': (f) => {
    for (const x of [-0.22, 0.22]) f.box('#705849', [0.05, 0.39, 0.05], [x, 0.2, 0])
    f.box('#e9dbbb', [0.69, 0.37, 0.075], [0, 0.48, 0])
    f.box('#80aa84', [0.17, 0.11, 0.012], [-0.19, 0.55, 0.04])
    f.box('#fff9e7', [0.58, 0.026, 0.014], [0, 0.44, 0.04])
    f.box('#fff9e7', [0.028, 0.31, 0.014], [-0.02, 0.48, 0.04])
    f.ball('#d85e4c', 0.055, [0.16, 0.53, 0.056], 1)
    f.ball('#fff9e7', 0.021, [0.16, 0.53, 0.106], 1)
  },
  'bike-rack': (f) => {
    f.box('#c9cebc', [0.72, 0.035, 0.58], [0, 0.02, 0])
    for (const [z, color] of [[-0.14, '#539c95'], [0.14, '#d97e58']] as const) {
      for (const x of [-0.17, 0.17]) f.put(f.kit.torus(0.095, 0.014), '#414f54', [x, 0.146, z], [1, 1, 1])
      f.box(color, [0.15, 0.024, 0.025], [-0.095, 0.146, z])
      f.box(color, [0.20, 0.024, 0.025], [0, 0.26, z])
      for (const x of [-0.125, 0.055]) f.box(color, [0.022, 0.16, 0.026], [x, 0.21, z], [0, 0, -0.61])
      f.box(color, [0.025, 0.20, 0.026], [0.13, 0.23, z], [0, 0, 0.42])
      f.box('#414f54', [0.09, 0.023, 0.045], [-0.09, 0.28, z])
      f.box('#414f54', [0.025, 0.022, 0.09], [0.09, 0.32, z])
    }
  },
  'shopping-arch': (f) => {
    for (const side of [-1, 1]) {
      f.cyl('#536e73', 0.032, 0.57, [side * 0.34, 0.285, 0], 8)
      f.cyl('#526a6c', 0.068, 0.055, [side * 0.34, 0.028, 0], 10)
      f.box('#c75e56', [0.25, 0.10, 0.08], [side * 0.24, 0.59, 0], [0, 0, -side * 0.48])
    }
    f.box('#c75e56', [0.28, 0.10, 0.08], [0, 0.64, 0])
    for (const [x, y] of [[-0.32, 0.55], [-0.17, 0.62], [0, 0.65], [0.17, 0.62], [0.32, 0.55]]) {
      f.ball(f.kit.glow('bulb'), 0.023, [x, y, 0.048], 1)
    }
    for (const x of [-0.20, 0, 0.20]) {
      f.cyl('#ffd166', 0.047, 0.10, [x, x === 0 ? 0.55 : 0.50, 0], 3, 0.08, [0, 0, Math.PI])
    }
  },
  'flower-bucket': (f) => {
    f.cyl('#8aa5a5', 0.12, 0.20, [0, 0.10, 0], 12, 1.25)
    for (const [x, z, height, color] of [[-0.09, 0.02, 0.32, '#e587a1'], [0, -0.06, 0.40, '#f2c953'], [0.09, 0.03, 0.34, '#b99acd']] as const) {
      f.cyl('#59824e', 0.012, height - 0.16, [x, (height + 0.16) / 2, z], 6)
      for (let n = 0; n < 5; n++) {
        const angle = n * Math.PI * 2 / 5
        f.ball(color, 0.039, [x + 0.035 * Math.cos(angle), height, z + 0.035 * Math.sin(angle)], 1, 0.6)
      }
      f.ball('#fff1b6', 0.024, [x, height + 0.019, z], 1)
    }
  },
  taiko: (f) => {
    for (const tilt of [-0.55, 0.55]) f.box('#72523f', [0.055, 0.33, 0.22], [0, 0.14, 0], [0, 0, tilt])
    f.cyl('#bb6651', 0.235, 0.27, [0, 0.32, 0], 20)
    f.cyl('#fff1c9', 0.24, 0.025, [0, 0.46, 0], 20)
    for (let n = 0; n < 12; n++) {
      const angle = n * Math.PI / 6
      f.ball('#583e35', 0.016, [0.235 * Math.cos(angle), 0.425, 0.235 * Math.sin(angle)], 0)
    }
  },
  'music-stand': (f) => {
    f.cyl('#465357', 0.021, 0.48, [0, 0.24, 0], 8)
    for (const angle of [0, Math.PI / 3, -Math.PI / 3]) {
      f.box('#465357', [0.31, 0.025, 0.035], [0, 0.02, 0], [0, angle, 0])
    }
    for (const side of [-1, 1]) {
      f.box('#fff4d2', [0.20, 0.23, 0.025], [side * 0.10, 0.51, 0.02], [0, side * 0.10, 0])
      for (const y of [0.48, 0.51, 0.54]) f.box('#ab9e87', [0.14, 0.008, 0.012], [side * 0.10, y, 0.045])
      f.ball('#475459', 0.021, [side * 0.09, 0.50, 0.052], 1, 0.72)
      f.box('#475459', [0.011, 0.069, 0.012], [side * 0.09 + 0.016, 0.53, 0.052])
    }
  },
  'street-piano': (f) => {
    f.box('#698f91', [0.59, 0.45, 0.21], [0, 0.24, -0.07])
    f.box('#fff5de', [0.58, 0.03, 0.16], [0, 0.25, 0.11])
    for (const x of [-0.20, -0.12, 0.04, 0.12, 0.20]) f.box('#36454d', [0.037, 0.025, 0.09], [x, 0.278, 0.08])
    for (const x of [-0.26, 0.26]) f.box('#526e70', [0.045, 0.24, 0.045], [x, 0.12, 0.14])
    f.box('#fff1c7', [0.16, 0.085, 0.02], [0, 0.36, 0.046])
  },
  'music-shop': (f) => {
    f.box('#b7a1c5', [0.65, 0.48, 0.45], [0, 0.24, 0])
    f.gable('#71607f', [0.73, 0.13, 0.52], [0, 0.50, 0])
    f.box('#d5e4d9', [0.25, 0.18, 0.02], [-0.14, 0.25, 0.23])
    f.box('#586a74', [0.15, 0.32, 0.02], [0.17, 0.16, 0.23])
    f.box('#383946', [0.53, 0.16, 0.045], [0, 0.47, 0.25])
    for (let key = 0; key < 7; key++) {
      f.box('#fff9dd', [0.068, 0.14, 0.015], [(key - 3) * 0.073, 0.47, 0.28])
    }
    for (const gap of [0, 1, 3, 4, 5]) {
      f.box('#383946', [0.038, 0.085, 0.016], [(gap - 2.5) * 0.073, 0.497, 0.29])
    }
  },
  'photo-shop': (f) => {
    f.box('#a9bac8', [0.67, 0.48, 0.44], [0, 0.24, 0])
    f.box('#596a80', [0.73, 0.075, 0.50], [0, 0.51, 0])
    f.box('#536c79', [0.15, 0.34, 0.02], [0.20, 0.17, 0.23])
    f.box('#fff8df', [0.28, 0.20, 0.02], [-0.13, 0.26, 0.23])
    f.gable('#79a78b', [0.23, 0.09, 0.015], [-0.13, 0.23, 0.25])
    f.box('#344958', [0.31, 0.17, 0.09], [0, 0.57, 0.22])
    f.box('#344958', [0.11, 0.035, 0.075], [0, 0.67, 0.22])
    f.cyl('#b8d6d9', 0.068, 0.032, [0, 0.57, 0.28], 16, 1, [Math.PI / 2, 0, 0])
    f.cyl('#536880', 0.043, 0.026, [0, 0.57, 0.30], 16, 1, [Math.PI / 2, 0, 0])
  },
  barbershop: (f, c) => {
    f.box('#d69d87', [0.61, 0.49, 0.44], [0, 0.245, 0])
    f.gable('#815d59', [0.70, 0.12, 0.50], [0, 0.51, 0])
    f.box('#50757f', [0.17, 0.32, 0.02], [-0.15, 0.16, 0.225])
    f.box('#c4e1da', [0.18, 0.18, 0.02], [0.09, 0.28, 0.225])
    f.cyl('#fff5e5', 0.047, 0.27, [0.29, 0.31, 0.25], 12)
    const holder = f.group([0.29, 0.31, 0.25])
    const { flat, cluster } = f.kit.moving()
    for (const [index, color] of ['#cc5750', '#507cab', '#cc5750', '#507cab'].entries()) {
      flat.cyl(color, 0.049, 0.027, [0, -0.096 + index * 0.058, 0], 12, 1, [0, 0, 0.20])
    }
    const stripes = cluster.build()
    holder.add(stripes)
    c.animate(holder, (seconds) => { stripes.rotation.y = seconds * 1.4 })
    f.ball('#fff5e5', 0.05, [0.29, 0.47, 0.25], 1)
  },
  'stationery-shop': (f) => {
    f.box('#87b4ba', [0.66, 0.50, 0.43], [0, 0.25, 0])
    f.box('#47778b', [0.72, 0.07, 0.49], [0, 0.53, 0])
    f.box('#486878', [0.19, 0.35, 0.02], [-0.16, 0.18, 0.22])
    f.box('#d2ebdf', [0.23, 0.20, 0.02], [0.14, 0.28, 0.22])
    f.cyl('#edbd55', 0.048, 0.38, [0, 0.55, 0.26], 6, 1, [0, 0, -Math.PI / 2])
    f.cyl('#d98c89', 0.048, 0.07, [-0.22, 0.55, 0.26], 6, 1, [0, 0, -Math.PI / 2])
    f.cyl('#e8d4a5', 0.048, 0.09, [0.235, 0.55, 0.26], 6, 0.16, [0, 0, -Math.PI / 2])
    f.ball('#494950', 0.012, [0.28, 0.55, 0.26], 1)
  },
  bookshop: (f) => {
    f.box('#c18c70', [0.68, 0.56, 0.46], [0, 0.28, 0])
    f.gable('#775b53', [0.76, 0.15, 0.53], [0, 0.56, 0])
    f.box('#574b43', [0.36, 0.24, 0.02], [-0.11, 0.27, 0.24])
    f.box('#83ada6', [0.14, 0.36, 0.025], [0.21, 0.19, 0.24])
    for (const side of [-1, 1]) f.box('#fff0c8', [0.16, 0.11, 0.025], [side * 0.076, 0.50, 0.25], [0, 0, side * 0.15])
    for (const [i, color] of ['#dd9674', '#89bca7', '#e8c666'].entries()) {
      f.box(color, [0.075, 0.13, 0.022], [-0.21 + i * 0.10, 0.24, 0.26])
    }
  },
  newsstand: (f) => {
    f.box('#548574', [0.59, 0.52, 0.39], [0, 0.26, 0])
    f.box('#334e4a', [0.49, 0.23, 0.015], [0, 0.36, 0.20])
    f.gable('#79ab89', [0.70, 0.13, 0.51], [0, 0.53, 0])
    f.box('#bf945d', [0.61, 0.045, 0.13], [0, 0.21, 0.24])
    for (const x of [-0.16, 0, 0.16]) {
      f.box('#fff3d9', [0.145, 0.17, 0.025], [x, 0.32, 0.23])
      for (const y of [0.30, 0.34, 0.37]) f.box('#56676b', [0.10, 0.009, 0.008], [x, y, 0.246])
    }
  },
  'phone-booth': (f) => {
    f.box('#c05147', [0.43, 0.68, 0.36], [0, 0.34, 0])
    f.box('#dc6c58', [0.48, 0.065, 0.41], [0, 0.71, 0])
    for (const x of [-0.216, 0.216]) f.box('#bedcd7', [0.012, 0.42, 0.26], [x, 0.34, 0])
    f.box('#bedcd7', [0.32, 0.40, 0.015], [0, 0.34, 0.18])
    f.box(f.kit.glow('bulb'), [0.31, 0.07, 0.015], [0, 0.61, 0.18])
    f.box('#60956a', [0.19, 0.20, 0.024], [0, 0.35, 0.20])
    f.box('#304842', [0.032, 0.14, 0.03], [-0.059, 0.36, 0.22])
    for (const y of [0.33, 0.37]) f.box('#e4eed1', [0.065, 0.015, 0.012], [0.035, y, 0.217])
  },
  'taxi-stand': (f) => {
    f.box('#58646a', [0.24, 0.04, 0.16], [0, 0.02, 0])
    f.box('#58646a', [0.045, 0.43, 0.045], [0, 0.23, 0])
    f.box('#314e61', [0.52, 0.31, 0.06], [0, 0.54, 0])
    f.box('#ffcb55', [0.36, 0.076, 0.018], [0, 0.52, 0.035])
    f.box('#ffcb55', [0.20, 0.07, 0.018], [0, 0.585, 0.035])
    f.box('#d6f2f3', [0.15, 0.045, 0.015], [0, 0.584, 0.045])
    for (const x of [-0.11, 0.11]) f.cyl('#172c38', 0.034, 0.022, [x, 0.478, 0.046], 12, 1, [Math.PI / 2, 0, 0])
  },
  'bus-timetable': (f) => {
    f.box('#596d72', [0.22, 0.04, 0.16], [0, 0.02, 0])
    f.box('#596d72', [0.045, 0.34, 0.045], [0, 0.19, 0])
    f.box('#fff6d9', [0.36, 0.41, 0.055], [0, 0.48, 0])
    f.box('#47798c', [0.36, 0.10, 0.062], [0, 0.64, 0])
    for (const y of [0.37, 0.44, 0.51]) f.box('#96a89b', [0.28, 0.012, 0.012], [0, y, 0.03])
    f.box('#96a89b', [0.012, 0.23, 0.013], [-0.053, 0.44, 0.03])
  },
  'bus-stop': (f) => {
    f.box('#cce6e9', [0.54, 0.25, 0.025], [-0.07, 0.16, -0.14])
    for (const x of [-0.34, 0.2]) {
      f.box('#4b626b', [0.035, 0.49, 0.035], [x, 0, -0.14])
      f.box('#996a46', [0.035, 0.16, 0.035], [x, 0, 0])
    }
    f.box('#996a46', [0.59, 0.035, 0.12], [-0.07, 0.16, 0])
    f.box('#5496ae', [0.7, 0.055, 0.48], [-0.07, 0.48, 0])
    f.cyl('#4b626b', 0.022, 0.44, [0.35, 0, 0.14], 8)
    f.cyl('#ffcf69', 0.078, 0.025, [0.35, 0.45, 0.13], 16, 1, [Math.PI / 2, 0, 0])
    f.box('#436575', [0.085, 0.033, 0.01], [0.35, 0.435, 0.16])
  },
  'flower-clock': (f) => {
    f.cyl('#93b865', 0.4, 0.06, [0, 0, 0], 24)
    for (let hour = 0; hour < 12; hour++) {
      const angle = hour * Math.PI / 6
      f.ball(hour % 2 ? '#ffd478' : '#ed86ae', 0.05, [0.32 * Math.sin(angle), 0.075, -0.32 * Math.cos(angle)], 1, 0.65)
    }
    f.box('#374d53', [0.027, 0.018, 0.23], [0, 0.07, -0.115])
    f.box('#374d53', [0.17, 0.018, 0.03], [0.085, 0.07, 0])
    f.ball('#fff4cc', 0.035, [0, 0.092, 0], 1)
  },
  'drinking-fountain': (f) => {
    f.cyl('#549699', 0.12, 0.29, [0, 0, 0], 12)
    f.cyl('#79babb', 0.18, 0.1, [0, 0.29, 0], 16, 1.35)
    f.cyl('#caf0ed', 0.2, 0.01, [0, 0.39, 0], 16)
    f.cyl('#576d74', 0.025, 0.12, [-0.17, 0.39, 0], 8)
    f.box('#576d74', [0.1, 0.04, 0.045], [-0.14, 0.49, 0])
    for (let step = 0; step <= 9; step++) {
      const t = step / 9
      f.ball('#4cb9df', 0.019, [-0.095 + 0.15 * t, 0.5 + 0.12 * t - 0.22 * t * t, 0], 1)
    }
  },
  signpost: (f) => {
    f.box('#805535', [0.07, 0.68, 0.07], [0, 0, 0])
    for (const [direction, height, color] of [[1, 0.5, '#e7b371'], [-1, 0.31, '#b97f45']] as const) {
      f.box(color, [0.44, 0.12, 0.045], [direction * 0.025, height, 0.06])
      f.box(color, [0.085, 0.085, 0.04], [direction * 0.245, height + 0.0175, 0.06], [0, 0, Math.PI / 4])
    }
  },
  'vending-machine': (f) => {
    f.box('#548abb', [0.48, 0.72, 0.29], [0, 0, 0])
    f.box(f.kit.glow('bulb'), [0.38, 0.31, 0.016], [0, 0.34, 0.15])
    for (const y of [0.36, 0.5]) {
      for (const [i, color] of ['#e57c59', '#62ac75', '#efb94c'].entries()) {
        f.cyl(color, 0.03, 0.1, [(i - 1) * 0.11, y, 0.17], 8)
      }
    }
    f.box('#2e475a', [0.28, 0.07, 0.015], [0, 0.09, 0.15])
  },
  postbox: (f) => {
    f.box('#53616a', [0.09, 0.28, 0.09], [0, 0, 0])
    f.box('#d74a3e', [0.38, 0.36, 0.26], [0, 0.28, 0])
    f.box('#442f30', [0.26, 0.035, 0.012], [0, 0.55, 0.13])
    for (const y of [0.46, 0.5]) f.box('#fff7e8', [0.17, 0.016, 0.012], [0, y, 0.13])
    f.box('#fff7e8', [0.02, 0.07, 0.012], [0, 0.39, 0.13])
  },
  'ema-rack': (f) => {
    for (const x of [-0.32, 0.32]) f.box('#855936', [0.055, 0.75, 0.07], [x, 0, 0])
    f.box('#955b42', [0.82, 0.07, 0.29], [0, 0.74, 0])
    f.box('#855936', [0.69, 0.05, 0.06], [0, 0.60, 0])
    for (const x of [-0.21, 0, 0.21]) {
      f.cyl('#ba5046', 0.01, 0.09, [x, 0.53, 0.04], 8)
      f.box('#efc68c', [0.16, 0.15, 0.035], [x, 0.39, 0.04])
      f.ball('#bd6153', 0.026, [x, 0.46, 0.06])
    }
  },
  'festival-lantern': (f) => {
    f.cyl('#694834', 0.035, 0.94, [-0.24, 0, 0], 8)
    f.box('#694834', [0.53, 0.05, 0.06], [0, 0.91, 0])
    f.cyl('#493c37', 0.018, 0.10, [0.16, 0.83, 0], 8)
    f.cyl('#ee6955', 0.16, 0.31, [0.16, 0.49, 0], 16)
    for (const y of [0.46, 0.80]) f.cyl('#493c37', 0.12, 0.03, [0.16, y, 0], 16)
    for (const y of [0.57, 0.70]) f.cyl(f.kit.glow('bulb'), 0.164, 0.02, [0.16, y, 0], 16)
  },
  'camp-lantern': (f) => {
    f.cyl('#487971', 0.18, 0.07, [0, 0, 0], 12)
    f.cyl(f.kit.glow('bulb'), 0.13, 0.24, [0, 0.07, 0], 12)
    for (const x of [-0.14, 0.14]) f.cyl('#487971', 0.015, 0.25, [x, 0.07, 0], 8)
    f.cyl('#487971', 0.18, 0.07, [0, 0.31, 0], 12, 0.7)
    for (const x of [-0.08, 0.08]) f.cyl('#395c58', 0.013, 0.09, [x, 0.38, 0], 8)
    f.box('#395c58', [0.18, 0.025, 0.025], [0, 0.46, 0])
  },
  telescope: (f) => {
    for (let leg = 0; leg < 3; leg++) {
      const angle = leg * Math.PI * 2 / 3
      const x = Math.cos(angle)
      const z = Math.sin(angle)
      f.cyl('#655f68', 0.022, 0.44, [0.19 * x, 0, 0.19 * z], 8, 1, [-0.45 * z, 0, 0.45 * x])
    }
    f.ball('#515366', 0.07, [0, 0.42, 0], 1)
    f.cyl('#515366', 0.035, 0.12, [-0.23, 0.32, 0], 10, 1, [0, 0, -1.03])
    f.cyl('#848dbd', 0.07, 0.37, [-0.14, 0.38, 0], 12, 1, [0, 0, -1.03])
    f.cyl('#b8daeb', 0.09, 0.065, [0.17, 0.57, 0], 12, 1, [0, 0, -1.03])
  },
  'beach-pail': (f) => {
    f.cyl('#e58a68', 0.14, 0.27, [-0.1, 0, 0], 12, 1.32)
    f.cyl('#f6c282', 0.165, 0.008, [-0.1, 0.27, 0], 12)
    for (let i = 0; i <= 12; i++) {
      const angle = Math.PI * i / 12
      f.ball('#e7b74d', 0.025, [-0.1 + 0.18 * Math.cos(angle), 0.26 + 0.17 * Math.sin(angle), 0], 1)
    }
    f.box('#69bcc0', [0.13, 0.12, 0.035], [0.21, 0, 0.1], [0, 0, -0.33])
    f.cyl('#51a3ae', 0.017, 0.27, [0.23, 0.1, 0.1], 8, 1, [0, 0, -0.33])
    f.box('#69bcc0', [0.09, 0.04, 0.035], [0.32, 0.35, 0.1], [0, 0, -0.33])
  },
  'beach-chair': (f) => {
    for (const x of [-0.17, 0.17]) {
      for (const z of [-0.16, 0.16]) f.box('#836247', [0.035, 0.17, 0.035], [x, 0, z])
    }
    for (let stripe = 0; stripe < 5; stripe++) {
      const x = (stripe - 2) * 0.082
      const color = stripe % 2 === 0 ? '#62a9bb' : '#fff4d8'
      f.box(color, [0.082, 0.034, 0.42], [x, 0.17, 0.05])
      f.box(color, [0.082, 0.42, 0.036], [x, 0.18, -0.15], [-0.48, 0, 0])
    }
  },
  surfboard: (f) => {
    for (let segment = 0; segment < 12; segment++) {
      const t = (segment + 0.5) / 12
      const width = 0.065 * (1 - t) + 0.23 * Math.sin(Math.PI * t)
      const x = 0.17 * t
      const y = segment * 0.059
      f.box(segment === 6 ? '#529caa' : '#eb9178', [width, 0.063, 0.044], [x, y, 0], [0, 0, -0.23])
      f.box('#fff3c7', [0.02, 0.063, 0.009], [x, y, 0.024], [0, 0, -0.23])
    }
  },
  'beach-ball': floatingModel((f) => {
    f.ball('#fff1be', 0.22, [0, 0.21, 0], 2)
    for (const [height, radius, color] of [[0.14, 0.212, '#5baeb8'], [0.25, 0.219, '#e57a60']] as const) {
      f.cyl(color, radius, 0.045, [0, height, 0], 24)
    }
    f.ball('#f5b353', 0.032, [0, 0.428, 0], 1, 0.4)
  }),
  'swim-ring': floatingModel((f) => {
    f.put(f.kit.torus(0.23, 0.076), '#ea806a', [0, 0.065, 0], [1, 1, 1], [Math.PI / 2, 0, 0])
    for (let i = 0; i < 4; i++) {
      const angle = i * Math.PI / 2
      f.cyl('#fff3cd', 0.078, 0.09, [0.23 * Math.cos(angle) + 0.045 * Math.sin(angle), 0.065, 0.23 * Math.sin(angle) - 0.045 * Math.cos(angle)], 12, 1, [Math.PI / 2, -angle, 0])
    }
  }),
  sandcastle: (f) => {
    f.box('#e4bd7a', [0.45, 0.32, 0.29], [0, 0, -0.06])
    for (const x of [-0.26, 0.26]) {
      f.cyl('#edcb88', 0.14, 0.26, [x, 0, 0.09], 10, 0.82)
      for (const dx of [-0.067, 0.067]) for (const z of [0.03, 0.15]) {
        f.box('#edcb88', [0.055, 0.05, 0.055], [x + dx, 0.26, z])
      }
    }
    f.box('#956b47', [0.12, 0.14, 0.012], [0, 0, 0.09])
    f.cyl('#825e43', 0.012, 0.21, [0, 0.32, -0.06], 6)
    f.box('#df7861', [0.15, 0.075, 0.016], [0.075, 0.445, -0.06])
  },
  hammock: (f) => {
    for (const x of [-0.37, 0.37]) f.cyl('#8f6442', 0.032, 0.49, [x, 0, 0], 8)
    for (let segment = -4; segment <= 4; segment++) {
      const x = segment * 0.082
      const y = 0.2 + 1.9 * x * x
      const width = 0.25 - 0.54 * Math.abs(x)
      const tilt = Math.atan(3.8 * x)
      f.box('#54aea2', [0.084 / Math.cos(tilt), 0.024, width], [x, y, 0], [0, 0, tilt])
      f.box('#fff2bd', [0.084 / Math.cos(tilt), 0.008, 0.024], [x, y + 0.024, 0], [0, 0, tilt])
    }
  },
  'sunflower-bed': (f) => {
    f.box('#b07a52', [0.8, 0.12, 0.38], [0, 0, 0])
    for (const [x, y] of [[-0.2, 0.48], [0.18, 0.60]]) {
      f.cyl('#53804e', 0.022, y - 0.12, [x, 0.12, 0], 8)
      f.ball('#659854', 0.07, [x + 0.05, 0.32, 0], 1, 0.5)
      for (let i = 0; i < 8; i++) {
        const angle = i * Math.PI / 4
        f.ball('#f7be32', 0.065, [x + Math.cos(angle) * 0.10, y + Math.sin(angle) * 0.10, 0])
      }
      f.ball('#754d32', 0.082, [x, y, 0.035])
    }
  },
  'tulip-bed': (f) => {
    f.box('#bc8462', [0.78, 0.12, 0.43], [0, 0, 0])
    f.box('#78563d', [0.71, 0.015, 0.36], [0, 0.12, 0])
    for (const [i, color] of ['#e77373', '#ffd265', '#bb93d6'].entries()) {
      const x = (i - 1) * 0.23
      for (const z of [-0.1, 0.1]) {
        f.cyl('#54824e', 0.015, 0.16, [x, 0.135, z], 7)
        f.ball(color, 0.059, [x, 0.315, z], 1)
        for (const dx of [-0.033, 0.033]) f.cone(color, 0.031, 0.054, [x + dx, 0.34, z], 7)
      }
    }
  },
  'flower-arch': (f) => {
    for (const x of [-0.3, 0.3]) f.cyl('#59845b', 0.036, 0.44, [x, 0, 0], 8)
    for (let i = 0; i <= 12; i++) {
      const angle = Math.PI * i / 12
      const x = 0.3 * Math.cos(angle)
      const y = 0.44 + 0.3 * Math.sin(angle)
      f.ball('#59845b', 0.048, [x, y, 0], 1)
      if (i % 2 === 0) {
        const color = i % 4 === 0 ? '#ea92b2' : '#fff2ce'
        for (const [dx, dy] of [[-0.028, 0], [0.028, 0], [0, 0.028], [0, -0.028]]) {
          f.ball(color, 0.034, [x + dx, y + dy, 0.035], 1)
        }
        f.ball('#f2bf5e', 0.021, [x, y, 0.065], 1)
      }
    }
  },
  'parasol-table': (f) => {
    for (const x of [-0.13, 0.13]) for (const z of [-0.08, 0.08]) {
      f.cyl('#775741', 0.022, 0.21, [x, 0, z], 8)
    }
    f.cyl('#d4a876', 0.23, 0.035, [0, 0.21, 0], 16)
    f.cyl('#775741', 0.019, 0.31, [0, 0.245, 0], 8)
    f.cone('#ed9965', 0.4, 0.19, [0, 0.54, 0], 12)
    f.cone('#fff0c3', 0.19, 0.095, [0, 0.645, 0], 12)
  },
  'apple-basket': (f) => {
    f.cyl('#cc975b', 0.22, 0.21, [0, 0, 0], 12, 1.25)
    f.cyl('#a67648', 0.28, 0.035, [0, 0.20, 0], 12)
    for (const x of [-0.13, 0.13]) for (const z of [-0.08, 0.08]) {
      f.ball('#da594d', 0.085, [x, 0.24, z], 1)
      f.cyl('#597d40', 0.012, 0.035, [x, 0.312, z], 6)
    }
    for (let i = 0; i <= 12; i++) {
      const angle = Math.PI * i / 12
      f.ball('#986541', 0.036, [0.24 * Math.cos(angle), 0.22 + 0.26 * Math.sin(angle), 0], 1)
    }
  },
  scarecrow: (f) => {
    f.cyl('#855d40', 0.028, 0.52, [0, 0, 0], 8)
    f.box('#855d40', [0.72, 0.04, 0.04], [0, 0.43, 0])
    f.box('#5a9eaa', [0.57, 0.09, 0.12], [0, 0.4, 0])
    f.box('#5a9eaa', [0.21, 0.22, 0.15], [0, 0.25, 0])
    f.box('#d66e53', [0.12, 0.06, 0.025], [0, 0.43, 0.075])
    f.ball('#f3ce93', 0.107, [0, 0.57, 0], 1)
    for (const x of [-0.04, 0.04]) f.ball('#654630', 0.012, [x, 0.58, 0.094], 1)
    f.cyl('#dfb457', 0.185, 0.025, [0, 0.64, 0], 12)
    f.cyl('#dfb457', 0.11, 0.09, [0, 0.665, 0], 12, 0.72)
  },
  wheelbarrow: (f) => {
    f.cyl('#404d4c', 0.13, 0.08, [-0.26, 0.13, -0.04], 12, 1, [Math.PI / 2, 0, 0])
    f.cyl('#c5c7b7', 0.05, 0.09, [-0.26, 0.13, -0.045], 10, 1, [Math.PI / 2, 0, 0])
    for (const z of [-0.12, 0.12]) {
      f.box('#855e43', [0.69, 0.037, 0.037], [0.08, 0.22, z], [0, 0, 0.24])
      f.box('#855e43', [0.035, 0.24, 0.035], [0.15, 0, z])
      f.box('#539b84', [0.49, 0.12, 0.035], [-0.055, 0.27, z])
    }
    f.box('#539b84', [0.49, 0.04, 0.26], [-0.055, 0.25, 0])
    for (const x of [-0.3, 0.19]) f.box('#539b84', [0.035, 0.12, 0.27], [x, 0.27, 0])
  },
  'watering-can': (f) => {
    f.cyl('#5cadd1', 0.19, 0.29, [-0.04, 0, 0], 12, 0.82)
    f.cyl('#397896', 0.125, 0.008, [-0.04, 0.29, 0], 12)
    f.cyl('#5cadd1', 0.05, 0.31, [0.10, 0.11, 0], 10, 0.65, [0, 0, -0.72])
    f.cyl('#a8d5dd', 0.075, 0.034, [0.30, 0.34, 0], 10, 1, [0, 0, -0.72])
    for (let i = 0; i <= 10; i++) {
      const angle = Math.PI * i / 10
      f.ball('#448bb0', 0.028, [-0.18 - 0.14 * Math.sin(angle), 0.17 + 0.10 * Math.cos(angle), 0], 1)
    }
  },
  'hay-bale': (f) => {
    f.cyl('#d9ae54', 0.23, 0.56, [0, 0.234, -0.28], 16, 1, [Math.PI / 2, 0, 0])
    for (const z of [-0.18, 0.15]) f.cyl('#a47b41', 0.234, 0.027, [0, 0.234, z], 16, 1, [Math.PI / 2, 0, 0])
    f.cyl('#f0cb73', 0.22, 0.008, [0, 0.234, 0.28], 16, 1, [Math.PI / 2, 0, 0])
    f.cyl('#b58b40', 0.13, 0.006, [0, 0.234, 0.288], 16, 1, [Math.PI / 2, 0, 0])
    f.cyl('#f0cb73', 0.11, 0.004, [0, 0.234, 0.294], 16, 1, [Math.PI / 2, 0, 0])
  },
  'tool-shed': (f) => {
    f.box('#c99869', [0.66, 0.42, 0.52], [0, 0, 0])
    f.gable('#648a76', [0.78, 0.24, 0.64], [0, 0.42, 0])
    f.box('#966e50', [0.29, 0.33, 0.024], [-0.1, 0, 0.266])
    for (const tilt of [-0.7, 0.7]) {
      f.box('#dcb48b', [0.024, 0.37, 0.015], [-0.1, 0, 0.286], [0, 0, tilt])
    }
    f.cyl('#78563f', 0.014, 0.25, [0.19, 0.10, 0.286], 8)
    f.box('#849899', [0.09, 0.09, 0.025], [0.19, 0.025, 0.29])
  },
  'hand-pump': (f, c) => {
    f.cyl('#a9a999', 0.25, 0.05, [0, 0, 0], 12)
    f.cyl('#4887a1', 0.09, 0.46, [0, 0.05, 0], 12, 0.78)
    f.box('#65a4bc', [0.23, 0.07, 0.08], [-0.14, 0.33, 0])
    f.cyl('#65a4bc', 0.047, 0.1, [-0.23, 0.27, 0], 8)
    f.ball('#76acba', 0.075, [0, 0.51, 0], 1)
    const pivot = f.group([0, 0.51, 0])
    const { frame, cluster } = f.kit.moving()
    frame.cyl('#405c69', 0.024, 0.31, [0, 0, 0], 8, 1, [0, 0, -Math.PI / 2])
    const handle = cluster.build()
    pivot.add(handle)
    const phase = c.noise(1) * Math.PI * 2
    const water = f.kit.moving()
    water.frame.cyl('#73cae6', 0.025, 0.22, [0, -0.22, 0], 8)
    const stream = water.cluster.build()
    stream.position.set(-0.23, -0.24, 0)
    stream.visible = false
    pivot.add(stream)
    c.animate(pivot, (seconds) => {
      const stroke = seconds * 1.8 + phase
      handle.rotation.z = -0.24 + 0.32 * Math.sin(stroke)
      const flow = Math.max(0, -Math.cos(stroke))
      stream.visible = flow > 0.01
      stream.scale.y = flow
    })
  },
  'lifeguard-chair': (f) => {
    for (const x of [-0.18, 0.18]) for (const z of [-0.14, 0.14]) {
      f.box('#926c4c', [0.04, 0.73, 0.04], [x, 0, z])
    }
    f.box('#f7e9cc', [0.44, 0.05, 0.36], [0, 0.42, 0])
    f.box('#f7e9cc', [0.41, 0.16, 0.035], [0, 0.47, -0.16])
    f.gable('#e67d69', [0.59, 0.16, 0.48], [0, 0.72, 0])
    for (const x of [-0.08, 0.08]) f.box('#a07c55', [0.023, 0.45, 0.024], [x, 0, 0.20])
    for (const y of [0.09, 0.19, 0.29, 0.39]) f.box('#a07c55', [0.17, 0.022, 0.025], [0, y, 0.20])
  },
  'path-light': (f) => {
    f.cyl('#536562', 0.15, 0.035, [0, 0, 0], 12)
    f.cyl('#506361', 0.095, 0.19, [0, 0.035, 0], 12)
    f.cyl(f.kit.glow('bulb'), 0.095, 0.095, [0, 0.225, 0], 12)
    f.cyl('#637774', 0.12, 0.045, [0, 0.32, 0], 12, 0.8)
  },
  'star-chart': (f) => {
    for (const x of [-0.22, 0.22]) f.box('#8d7055', [0.045, 0.43, 0.045], [x, 0, 0])
    f.box('#36486d', [0.72, 0.36, 0.065], [0, 0.32, 0])
    const stars = [[-0.27, 0.57], [-0.16, 0.43], [-0.03, 0.60], [0.10, 0.46], [0.24, 0.61]]
    const starlight = f.kit.glow('bulb')
    stars.forEach(([x, y], i) => {
      f.ball(starlight, 0.024, [x, y, 0.043], 1)
      if (i === 0) return
      const [px, py] = stars[i - 1]
      f.box('#a2bad6', [0.011, Math.hypot(x - px, y - py), 0.008], [px, py, 0.038], [0, 0, Math.atan2(px - x, y - py)])
    })
  },
  'trail-marker': (f) => {
    f.box('#976d49', [0.075, 0.69, 0.08], [0, 0, 0])
    f.box('#487f68', [0.48, 0.20, 0.055], [0, 0.43, 0.045])
    f.box('#487f68', [0.14, 0.14, 0.052], [0.24, 0.43, 0.045], [0, 0, Math.PI / 4])
    f.gable('#fff3d9', [0.19, 0.11, 0.015], [-0.079, 0.47, 0.081])
    f.gable('#fff3d9', [0.13, 0.077, 0.015], [0.043, 0.47, 0.081])
  },
  'hiking-pack': (f) => {
    f.box('#b8654d', [0.36, 0.39, 0.24], [0, 0, 0])
    f.box('#dc9270', [0.38, 0.10, 0.27], [0, 0.35, 0])
    f.box('#d58461', [0.27, 0.15, 0.07], [0, 0.06, 0.145])
    f.box('#f1c672', [0.055, 0.064, 0.019], [0, 0.31, 0.14])
    for (const x of [-0.09, 0.09]) {
      f.box('#514d49', [0.035, 0.29, 0.045], [x, 0.045, -0.14])
      f.box('#514d49', [0.025, 0.065, 0.028], [x, 0.45, 0])
    }
    f.box('#514d49', [0.20, 0.028, 0.028], [0, 0.51, 0])
  },
  bedroll: (f) => {
    const axis: [number, number, number] = [0, 0, -Math.PI / 2]
    f.cyl('#89996d', 0.16, 0.58, [-0.29, 0.165, 0], 16, 1, axis)
    for (const x of [-0.17, 0.12]) f.cyl('#665645', 0.165, 0.045, [x, 0.165, 0], 16, 1, axis)
    f.cyl('#b3bf8a', 0.15, 0.009, [0.29, 0.165, 0], 16, 1, axis)
    f.cyl('#70825a', 0.095, 0.008, [0.299, 0.165, 0], 16, 1, axis)
    f.cyl('#b3bf8a', 0.066, 0.008, [0.307, 0.17, 0], 16, 1, axis)
  },
  'water-jug': (f) => {
    for (const x of [-0.22, 0.08]) f.box('#8a694e', [0.055, 0.12, 0.25], [x, 0, 0])
    f.box('#8a694e', [0.41, 0.035, 0.33], [-0.07, 0.12, 0])
    f.cyl('#75aaa2', 0.17, 0.32, [-0.07, 0.155, 0], 16)
    f.cyl('#efe8cc', 0.18, 0.045, [-0.07, 0.475, 0], 16)
    for (const x of [-0.14, 0]) f.box('#546767', [0.022, 0.06, 0.024], [x, 0.52, 0])
    f.box('#546767', [0.16, 0.022, 0.024], [-0.07, 0.57, 0])
    f.box('#4f6266', [0.14, 0.028, 0.035], [0.16, 0.23, 0])
    f.box('#4f6266', [0.028, 0.05, 0.035], [0.22, 0.20, 0])
    f.cyl('#fff4d4', 0.045, 0.10, [0.22, 0, 0], 12, 1.3)
  },
  'camp-chair': (f) => {
    for (const x of [-0.18, 0.18]) {
      f.box('#51616a', [0.03, 0.40, 0.03], [x, 0, -0.14], [0.77, 0, 0])
      f.box('#51616a', [0.03, 0.40, 0.03], [x, 0, 0.14], [-0.77, 0, 0])
      f.box('#51616a', [0.032, 0.27, 0.032], [x, 0.28, -0.14], [-0.16, 0, 0])
    }
    f.box('#efac76', [0.39, 0.028, 0.32], [0, 0.275, 0])
    f.box('#d28352', [0.36, 0.24, 0.026], [0, 0.30, -0.144], [-0.16, 0, 0])
  },
  'camp-cooler': (f) => {
    f.box('#67a6b9', [0.56, 0.29, 0.37], [0, 0, 0])
    f.box('#f6f3df', [0.59, 0.065, 0.40], [0, 0.29, 0])
    for (const x of [-0.27, 0.27]) f.box('#486471', [0.03, 0.17, 0.03], [x, 0.35, 0])
    f.box('#486471', [0.57, 0.03, 0.03], [0, 0.50, 0])
    f.box('#efc776', [0.065, 0.07, 0.018], [0, 0.245, 0.20])
  },
  'orchard-sign': (f) => {
    f.box('#986e49', [0.075, 0.47, 0.08], [0, 0, 0])
    f.box('#e7c28c', [0.63, 0.34, 0.065], [0, 0.33, 0])
    for (const x of [-0.044, 0.044]) {
      f.cyl('#cd5547', 0.085, 0.012, [x, 0.48, 0.037], 14, 1, [Math.PI / 2, 0, 0])
    }
    f.box('#548650', [0.085, 0.03, 0.012], [0.027, 0.565, 0.043], [0, 0, 0.4])
  },
  'orchard-ladder': (f) => {
    const tilt = 0.29
    const depth = Math.sin(tilt) * 0.72
    for (const x of [-0.14, 0.14]) {
      f.box('#b58551', [0.043, 0.72, 0.045], [x, 0, depth], [-tilt, 0, 0])
      f.box('#8f6944', [0.043, 0.72, 0.045], [x, 0, -depth], [tilt, 0, 0])
    }
    for (const y of [0.16, 0.33, 0.50]) {
      f.box('#dfb777', [0.29, 0.032, 0.07], [0, y, depth - y * Math.tan(tilt)])
    }
    f.box('#dfb777', [0.36, 0.04, 0.14], [0, 0.68, 0])
  },
  'apple-wagon': (f) => {
    for (const x of [-0.22, 0.13]) {
      for (const z of [-0.18, 0.18]) {
        f.cyl('#4f5551', 0.09, 0.04, [x, 0.09, z], 12, 1, [Math.PI / 2, 0, 0])
      }
    }
    f.box('#c98b5e', [0.58, 0.14, 0.35], [-0.05, 0.15, 0])
    for (const z of [-0.12, 0.12]) f.box('#886646', [0.23, 0.035, 0.035], [0.335, 0.24, z])
    for (const x of [-0.23, -0.05, 0.13]) {
      for (const z of [-0.08, 0.08]) {
        f.ball('#d95245', 0.085, [x, 0.32, z], 1)
        f.box('#628849', [0.028, 0.034, 0.014], [x, 0.39, z])
      }
    }
  },
  beehive: (f, c) => {
    for (const x of [-0.18, 0.18]) {
      f.box('#846647', [0.055, 0.10, 0.30], [x, 0, 0])
    }
    for (const y of [0.10, 0.23, 0.36]) {
      f.box('#a77944', [0.50, 0.13, 0.38], [0, y, 0])
      f.box('#e5b45e', [0.52, 0.115, 0.40], [0, y + 0.01, 0])
    }
    f.box('#879b8c', [0.59, 0.05, 0.47], [0, 0.49, 0])
    f.box('#594731', [0.20, 0.03, 0.014], [0, 0.15, 0.205])
    f.box('#b58146', [0.32, 0.027, 0.14], [0, 0.12, 0.24])

    const pivot = f.group([0, 0.65, 0])
    const { frame, cluster } = f.kit.moving()
    frame.ball('#edba43', 0.046, [0, 0, 0], 1)
    frame.ball('#58452e', 0.034, [0, 0, 0.038], 1)
    for (const x of [-0.035, 0.035]) {
      frame.ball('#d8ede9', 0.032, [x, 0.029, 0], 1, 0.5)
    }
    const bee = cluster.build()
    pivot.add(bee)
    const phase = c.noise(1) * Math.PI * 2
    const fly = (seconds: number) => {
      const angle = seconds * 2 + phase
      bee.position.set(0.33 * Math.cos(angle), 0.045 * Math.sin(2 * angle), 0.33 * Math.sin(angle))
      bee.rotation.y = -angle
    }
    fly(0)
    c.animate(pivot, fly)
  },
  birdhouse: (f) => {
    f.box('#997351', [0.075, 0.42, 0.075], [0, 0, 0])
    f.box('#deb57c', [0.34, 0.31, 0.29], [0, 0.42, 0])
    f.gable('#c46551', [0.44, 0.16, 0.39], [0, 0.73, 0])
    f.cyl('#514334', 0.066, 0.015, [0, 0.62, 0.148], 14, 1, [Math.PI / 2, 0, 0])
    f.box('#936746', [0.032, 0.03, 0.11], [0, 0.49, 0.19])
  },
  birdbath: (f) => {
    f.cyl('#adb6a7', 0.21, 0.06, [0, 0, 0], 16, 0.75)
    f.cyl('#adb6a7', 0.075, 0.27, [0, 0.06, 0], 12)
    f.cyl('#bfc8b6', 0.17, 0.10, [0, 0.33, 0], 20, 1.8)
    f.cyl('#85cbd3', 0.275, 0.009, [0, 0.43, 0], 20)
    f.ball('#b38359', 0.064, [0.23, 0.48, 0], 1, 0.83)
    f.ball('#d1a474', 0.046, [0.19, 0.54, 0], 1)
    f.box('#d68c42', [0.04, 0.017, 0.024], [0.14, 0.53, 0])
  },
  'garden-hedge': (f) => {
    f.box('#497746', [0.87, 0.23, 0.28], [0, 0.045, 0])
    for (const x of [-0.32, -0.16, 0, 0.16, 0.32]) {
      f.ball('#598b52', 0.18, [x, 0.24, 0], 1, 0.82)
    }
    for (const x of [-0.26, 0.04, 0.29]) {
      f.ball('#94b970', 0.051, [x, 0.32, 0.093], 1, 0.56)
    }
  },
  'brick-gateposts': (f) => {
    for (const x of [-0.26, 0.26]) {
      f.box('#9f715c', [0.24, 0.045, 0.24], [x, 0, 0])
      f.box('#f0c9a5', [0.19, 0.4, 0.19], [x, 0.045, 0])
      for (let row = 0; row < 4; row++) {
        const seam = row % 2 ? 0.027 : -0.027
        const y = 0.045 + row * 0.10
        f.box('#bd7963', [0.095 + seam, 0.09, 0.20], [x - 0.0525 + seam / 2, y, 0])
        f.box('#bd7963', [0.095 - seam, 0.09, 0.20], [x + 0.0525 + seam / 2, y, 0])
      }
      f.box('#e7d4b1', [0.25, 0.055, 0.25], [x, 0.445, 0])
    }
  },
  'flower-planter': (f) => {
    f.box('#c17d63', [0.67, 0.18, 0.27], [0, 0, 0])
    f.box('#e2a282', [0.72, 0.045, 0.32], [0, 0.18, 0])
    f.box('#715443', [0.65, 0.01, 0.24], [0, 0.225, 0])
    for (const [i, color] of ['#ea8cb0', '#ffcd67', '#aa93d5'].entries()) {
      const x = (i - 1) * 0.22
      const height = i === 1 ? 0.20 : 0.15
      f.cyl('#518951', 0.013, height, [x, 0.23, 0], 6)
      for (let petal = 0; petal < 5; petal++) {
        const angle = petal * Math.PI * 2 / 5
        f.ball(color, 0.044, [x + Math.cos(angle) * 0.043, 0.23 + height + Math.sin(angle) * 0.043, 0], 1)
      }
      f.ball('#fff1ae', 0.032, [x, 0.23 + height, 0.032], 1)
    }
  },
  'platform-shelter': (f) => {
    for (const x of [-0.28, 0.28]) {
      f.box('#697e82', [0.045, 0.59, 0.045], [x, 0, -0.12])
      f.box('#695948', [0.05, 0.15, 0.14], [x, 0, 0.06])
    }
    f.box('#d59760', [0.66, 0.045, 0.22], [0, 0.15, 0.05])
    f.box('#d59760', [0.66, 0.12, 0.035], [0, 0.21, -0.10])
    f.box('#b4d2dc', [0.81, 0.035, 0.48], [0, 0.59, 0])
    f.gable('#638eae', [0.81, 0.12, 0.48], [0, 0.625, 0])
  },
  'departure-board': (f) => {
    for (const x of [-0.21, 0.21]) f.box('#536571', [0.04, 0.36, 0.05], [x, 0.18, 0])
    f.box('#263b44', [0.66, 0.28, 0.09], [0, 0.43, 0])
    for (const [height, direction] of [[0.49, 1], [0.38, -1]]) {
      for (const x of [-0.24, -0.16, -0.08]) f.box(f.kit.glow('displayAmber'), [0.054, 0.026, 0.014], [x, height, 0.05])
      f.box(f.kit.glow('displayGreen'), [0.16, 0.02, 0.014], [0.15, height, 0.05])
      for (const sign of [-1, 1]) {
        f.box(f.kit.glow('displayGreen'), [0.06, 0.02, 0.014], [0.15 + direction * 0.056, height + sign * 0.017, 0.05], [0, 0, -sign * direction * 0.6])
      }
    }
  },
  'route-board': (f) => {
    for (const x of [-0.24, 0.24]) f.box('#586e73', [0.045, 0.44, 0.05], [x, 0, 0])
    f.box('#6a9099', [0.73, 0.37, 0.065], [0, 0.31, 0])
    f.box('#fff4d9', [0.68, 0.32, 0.012], [0, 0.335, 0.036])
    f.box('#dc775e', [0.55, 0.024, 0.01], [0, 0.53, 0.049])
    f.box('#5387ad', [0.023, 0.10, 0.01], [0, 0.43, 0.049])
    f.box('#5387ad', [0.25, 0.024, 0.01], [0.12, 0.42, 0.049])
    for (const x of [-0.24, 0, 0.24]) f.ball('#ffffff', 0.024, [x, 0.54, 0.057], 1)
    f.ball('#ffffff', 0.024, [0.24, 0.43, 0.057], 1)
  },
  'stamp-board': (f) => {
    for (const x of [-0.28, 0.28]) f.box('#835d3b', [0.055, 0.6, 0.07], [x, 0, 0])
    f.box('#aa7941', [0.76, 0.48, 0.08], [0, 0.36, 0])
    f.box('#fff3cf', [0.69, 0.41, 0.02], [0, 0.395, 0.045])
    for (const [x, y, color] of [[-0.16, 0.68, '#677785'], [0.16, 0.68, '#dd947b'], [-0.16, 0.49, '#bc6580'], [0.16, 0.49, '#659275']] as const) {
      f.ball(color, 0.065, [x, y, 0.06])
    }
  },
  'station-stamp': (f) => {
    f.box('#a75c52', [0.59, 0.4, 0.36], [0, 0, 0])
    f.box('#e5bb88', [0.7, 0.055, 0.46], [0, 0.4, 0])
    f.box('#454760', [0.23, 0.035, 0.17], [-0.15, 0.455, 0])
    f.cyl('#915044', 0.085, 0.05, [0.16, 0.455, 0], 12)
    f.cyl('#915044', 0.031, 0.10, [0.16, 0.505, 0], 10)
    f.ball('#db876b', 0.066, [0.16, 0.61, 0])
  },
  'lost-property-box': (f) => {
    f.box('#598d91', [0.68, 0.32, 0.40], [0, 0, 0])
    f.box('#385e65', [0.61, 0.015, 0.33], [0, 0.32, 0])
    f.box('#fff0cb', [0.26, 0.12, 0.02], [0, 0.13, 0.20])
    f.cyl('#be854c', 0.14, 0.035, [-0.12, 0.335, 0], 12)
    f.ball('#e9b960', 0.11, [-0.12, 0.37, 0])
    f.cyl('#9d6755', 0.026, 0.30, [0.17, 0.33, -0.04], 8)
    f.box('#9d6755', [0.11, 0.04, 0.05], [0.20, 0.61, -0.04])
    f.cyl('#9d6755', 0.022, 0.065, [0.24, 0.56, -0.04], 8)
  },
  'coin-locker': (f) => {
    f.box('#48677d', [0.72, 0.60, 0.31], [0, 0, 0])
    for (const x of [-0.225, 0, 0.225]) {
      for (const y of [0.035, 0.31]) {
        f.box('#a2cad9', [0.205, 0.25, 0.02], [x, y, 0.16])
        f.box('#eff4ed', [0.09, 0.021, 0.009], [x, y + 0.19, 0.175])
        f.box('#a37738', [0.028, 0.038, 0.014], [x + 0.068, y + 0.08, 0.175])
      }
    }
  },
  'ticket-gate': (f) => {
    for (const side of [-1, 1]) {
      const x = side * 0.23
      f.box('#a8b8b9', [0.17, 0.34, 0.53], [x, 0, 0])
      f.box('#439d94', [0.18, 0.045, 0.54], [x, 0.34, 0])
      f.box('#294754', [0.11, 0.08, 0.018], [x, 0.22, 0.27])
      f.box('#9dea97', [0.06, 0.022, 0.012], [x, 0.25, 0.283])
      f.box('#ed997e', [0.10, 0.15, 0.035], [side * 0.10, 0.09, 0])
    }
  },
  'ticket-machine': (f) => {
    f.box('#65a28d', [0.50, 0.72, 0.31], [0, 0, 0])
    f.box('#d6f3ea', [0.37, 0.22, 0.018], [0, 0.42, 0.16])
    f.box('#5387ac', [0.23, 0.018, 0.012], [0, 0.52, 0.175])
    f.box('#f8cc69', [0.065, 0.05, 0.018], [0.14, 0.32, 0.16])
    f.box('#344953', [0.29, 0.06, 0.024], [0, 0.17, 0.16])
    f.box('#ffe9ae', [0.16, 0.013, 0.10], [0, 0.18, 0.20])
  },
  'station-clock': (f) => {
    f.cyl('#40645f', 0.14, 0.05, [0, 0, 0], 12)
    f.cyl('#517d79', 0.036, 0.56, [0, 0.05, 0], 10)
    f.cyl('#517d79', 0.2, 0.08, [0, 0.66, 0], 20, 1, [Math.PI / 2, 0, 0])
    clock(f, 0, 0.66, 0.085, 0.17)
  },
  'carrot-crate': (f) => {
    f.box('#a26b44', [0.57, 0.04, 0.38], [0, 0, 0])
    for (const x of [-0.27, 0.27]) f.box('#bb8559', [0.03, 0.18, 0.38], [x, 0.04, 0])
    for (const z of [-0.18, 0.18]) {
      for (const y of [0.04, 0.14]) f.box('#d6a16b', [0.55, 0.08, 0.03], [0, y, z])
    }
    for (const x of [-0.16, 0, 0.16]) {
      f.cyl('#f29342', 0.02, 0.25, [x, 0.04, 0], 8, 3.5)
      f.ball('#51854c', 0.033, [x, 0.32, 0], 1, 1.7)
    }
  },
  'milk-can': (f) => {
    f.cyl('#afc8d0', 0.19, 0.28, [0, 0, 0], 16)
    f.cyl('#afc8d0', 0.19, 0.08, [0, 0.28, 0], 16, 0.7)
    f.cyl('#8cabb7', 0.133, 0.055, [0, 0.36, 0], 16)
    f.cyl('#dce7e9', 0.15, 0.026, [0, 0.415, 0], 16)
    for (const x of [-0.18, 0.18]) {
      f.put(f.kit.torus(0.07, 0.012), '#698491', [x, 0.29, 0], [1, 1, 1])
    }
    for (const y of [0.045, 0.09]) f.cyl('#7394a2', 0.194, 0.012, [0, y, 0], 16)
  },
  'beach-kite': (f) => {
    f.cyl('#866142', 0.035, 0.12, [-0.17, 0, 0], 8)
    f.box('#71624f', [0.012, 0.88, 0.012], [-0.05, 0.08, 0], [0, 0, -0.28])
    f.box('#f39d49', [0.32, 0.32, 0.026], [0.08, 0.80, 0], [0, 0, Math.PI / 4])
    f.box('#3c9faa', [0.14, 0.14, 0.032], [0.08, 0.89, 0], [0, 0, Math.PI / 4])
    f.box('#bf584c', [0.021, 0.16, 0.024], [0.12, 0.67, 0], [0, 0, 0.32])
  },
  windsock: (f) => {
    f.cyl('#69787e', 0.024, 0.86, [-0.26, 0, 0], 8)
    f.box('#69787e', [0.15, 0.022, 0.025], [-0.20, 0.81, 0])
    for (let stripe = 0; stripe < 5; stripe++) {
      const radius = 0.108 - stripe * 0.013
      f.cyl(stripe % 2 === 0 ? '#ed7947' : '#fff4db', radius, 0.10,
        [-0.11 + stripe * 0.098, 0.76 - stripe * 0.014, 0], 12, (radius - 0.013) / radius, [0, 0, -1.71])
    }
  },
  'sand-flag': (f) => {
    f.cyl('#edc885', 0.35, 0.22, [0, 0, 0], 12, 0.27)
    f.cyl('#926f50', 0.013, 0.34, [0, 0.21, 0], 8)
    f.box('#ee735c', [0.16, 0.1, 0.012], [0.085, 0.43, 0])
    for (const y of [0.43, 0.505]) {
      f.box('#ee735c', [0.04, 0.025, 0.012], [0.184, y, 0])
    }
  },
  'changing-hut': (f) => {
    f.box('#fff1d5', [0.56, 0.59, 0.52], [0, 0, 0])
    f.gable('#9e88c4', [0.68, 0.25, 0.62], [0, 0.59, 0])
    f.box('#74bbc1', [0.32, 0.5, 0.025], [0, 0.012, 0.27])
    for (const x of [-0.10, 0, 0.10]) {
      f.box('#55999e', [0.016, 0.47, 0.012], [x, 0.025, 0.285])
    }
    f.box('#785e55', [0.39, 0.028, 0.04], [0, 0.51, 0.27])
  },
  'beach-towel': (f) => {
    f.box('#ee9478', [0.48, 0.018, 0.78], [0, 0, 0])
    for (const z of [-0.31, -0.23, 0.23, 0.31]) {
      f.box('#fff0c9', [0.475, 0.005, 0.035], [0, 0.018, z])
    }
  },
  'beach-shower': (f, c) => {
    f.box('#b7cfca', [0.58, 0.045, 0.45], [0, 0, 0])
    f.cyl('#5394ac', 0.032, 0.63, [-0.2, 0.045, 0], 10)
    f.box('#5394ac', [0.32, 0.045, 0.055], [-0.06, 0.64, 0])
    f.cyl('#87b9c4', 0.09, 0.05, [0.08, 0.6, 0], 12, 0.5)
    f.ball('#ec9874', 0.04, [-0.2, 0.34, 0.04], 1)
    const spray = f.group([0.08, 0, 0])
    const drops = f.kit.instanced(f.kit.ball(1), f.kit.mat('#72cce5'), 9, false)
    spray.add(drops)
    const phase = c.noise(1)
    const updateSpray = (seconds: number) => {
      for (let i = 0; i < drops.count; i++) {
        const fall = (seconds * 1.5 + phase + i / drops.count) % 1
        const x = (i % 3 - 1) * (0.035 + fall * 0.045)
        setInstance(drops, i, x, 0.58 - 0.51 * fall, 0, 0.016)
      }
      drops.instanceMatrix.needsUpdate = true
    }
    updateSpray(0)
    c.animate(spray, updateSpray)
  },
  silo: (f) => {
    f.cyl('#e2d5b9', 0.27, 0.78, [0, 0, 0], 16)
    for (const y of [0.22, 0.48, 0.73]) f.cyl('#b2a68d', 0.276, 0.024, [0, y, 0], 16)
    f.cone('#bf6553', 0.32, 0.24, [0, 0.78, 0], 16)
    for (const x of [-0.05, 0.05]) f.cyl('#646d69', 0.012, 0.73, [x, 0.04, 0.28], 6)
    for (let rung = 0; rung < 7; rung++) f.box('#646d69', [0.11, 0.016, 0.02], [0, 0.11 + rung * 0.095, 0.28])
  },
  'water-tub': (f) => {
    f.cyl('#c49265', 0.24, 0.23, [0, 0, 0], 14, 1.2)
    for (const [radius, height] of [[0.257, 0.06], [0.277, 0.16]]) {
      f.cyl('#716d60', radius, 0.015, [0, height, 0], 14)
    }
    f.cyl('#d8af7c', 0.29, 0.025, [0, 0.23, 0], 14)
    f.cyl('#75bed1', 0.25, 0.004, [0, 0.255, 0], 14)
  },
  seashell: (f) => {
    for (let rib = -3; rib <= 3; rib++) {
      const angle = rib * 0.28
      const length = 0.49 - Math.abs(rib) * 0.014
      f.cyl(rib % 2 === 0 ? '#e9b2a9' : '#e0a19d', 0.034, length, [0, 0.074, 0.2], 10, 2.1, [-Math.PI / 2, 0, angle])
    }
    f.ball('#f4cbba', 0.075, [0, 0.065, 0.20], 1, 0.55)
  },
  'beach-crab': (base, c) => {
    const pivot = base.group([0, 0, 0])
    const { frame: f, cluster } = base.kit.moving()
    f.ball('#dc7155', 0.185, [0, 0.105, 0], 1, 0.6)
    for (const side of [-1, 1]) {
      f.ball('#463a34', 0.025, [side * 0.072, 0.18, 0.1], 1)
      for (const z of [-0.12, -0.05, 0.02, 0.09]) {
        f.box('#ab5842', [0.17, 0.025, 0.028], [side * 0.21, 0.055, z], [0, side * z * 2, -side * 0.25])
      }
      f.ball('#ec8564', 0.082, [side * 0.225, 0.13, 0.15], 1)
      for (const offset of [-0.037, 0.037]) {
        f.cone('#ec8564', 0.034, 0.09, [side * 0.225 + offset, 0.18, 0.15], 8)
      }
    }
    const crab = cluster.build()
    pivot.add(crab)
    const phase = c.noise(1) * Math.PI * 2
    c.animate(pivot, (seconds) => {
      const stride = seconds * 1.2 + phase
      crab.position.x = 0.12 * Math.sin(stride)
      crab.rotation.z = 0.035 * Math.sin(8 * stride) * Math.cos(stride)
    })
  },
  seagull: (f, c) => {
    for (const z of [-0.075, 0.075]) {
      f.cyl('#ce973e', 0.014, 0.14, [0, 0, z], 6)
      f.box('#ce973e', [0.08, 0.018, 0.032], [0.025, 0, z])
    }
    f.ball('#fffaf0', 0.16, [0, 0.21, 0], 1, 0.75)
    for (const z of [-0.11, 0.11]) f.ball('#c3d0d6', 0.102, [-0.065, 0.22, z], 1, 0.5)
    const neck = f.group([0.13, 0.34, 0])
    const { frame, cluster } = f.kit.moving()
    frame.ball('#fffaf0', 0.095, [0, 0, 0], 1)
    frame.cone('#e8af48', 0.041, 0.12, [0.07, -0.005, 0], 8, [0, 0, -Math.PI / 2])
    for (const z of [-0.074, 0.074]) frame.ball('#39444a', 0.012, [0.035, 0.02, z], 1)
    const head = cluster.build()
    neck.add(head)
    const phase = c.noise(1) * Math.PI * 2
    c.animate(neck, (seconds) => {
      const glance = seconds * 0.9 + phase
      head.rotation.y = 0.6 * Math.sin(glance) ** 3
    })
  },
  starfish: (f) => {
    f.ball('#f4ae87', 0.12, [0, 0.065, 0], 1, 0.55)
    for (let arm = 0; arm < 5; arm++) {
      const angle = arm * 2 * Math.PI / 5
      const x = Math.sin(angle)
      const z = Math.cos(angle)
      f.cone('#f4ae87', 0.075, 0.28, [0.06 * x, 0.067, 0.06 * z], 8, [Math.PI / 2, 0, -angle])
      for (const distance of [0.11, 0.17]) {
        f.ball('#db794c', 0.017, [distance * x, 0.135 - distance * 0.2, distance * z], 1)
      }
    }
  },
  woodpile: (f) => {
    for (let row = 0; row < 3; row++) {
      for (let log = 0; log < 3 - row; log++) {
        const x = (log - 1 + row * 0.5) * 0.21
        const y = 0.106 + row * 0.18
        f.cyl('#946545', 0.106, 0.46, [x, y, -0.23], 10, 1, [Math.PI / 2, 0, 0])
        f.cyl('#e3b47c', 0.088, 0.006, [x, y, 0.23], 10, 1, [Math.PI / 2, 0, 0])
        f.cyl('#b18355', 0.035, 0.004, [x, y, 0.236], 10, 1, [Math.PI / 2, 0, 0])
      }
    }
  },
  'flower-bench': (f) => {
    f.box('#e7ac6e', [0.48, 0.05, 0.24], [0, 0.19, 0])
    f.box('#d99755', [0.48, 0.11, 0.045], [0, 0.32, -0.10])
    for (const side of [-1, 1]) {
      f.box('#65574a', [0.05, 0.32, 0.07], [side * 0.18, 0.16, -0.09])
      f.cyl('#bf7557', 0.105, 0.16, [side * 0.34, 0.09, 0], 8)
      f.ball('#60945b', 0.11, [side * 0.34, 0.18, 0], 1, 0.55)
      f.ball('#f17e9e', 0.045, [side * 0.31, 0.235, 0.02], 1)
      f.ball('#ffcf67', 0.038, [side * 0.38, 0.225, -0.025], 1)
    }
  },
  bench: (f) => {
    for (const x of [-0.24, 0.24]) {
      f.box('#495a52', [0.045, 0.4, 0.045], [x, 0, -0.11])
      f.box('#495a52', [0.045, 0.18, 0.045], [x, 0, 0.11])
    }
    f.box('#e7ac6e', [0.7, 0.045, 0.3], [0, 0.18, 0])
    f.box('#d99755', [0.7, 0.11, 0.045], [0, 0.29, -0.13])
  },
  pine: (f, c) => {
    const size = 0.85 + c.noise(1) * 0.35
    const x = (c.noise(2) - 0.5) * 0.2
    const z = (c.noise(3) - 0.5) * 0.2
    f.cyl('#7b4a2c', 0.04 * size, 0.16 * size, [x, 0, z], 7)
    f.cone('#2f8f5b', 0.26 * size, 0.3 * size, [x, 0.12 * size, z], 8)
    f.cone('#37a268', 0.2 * size, 0.28 * size, [x, 0.28 * size, z], 8)
    f.cone('#2f8f5b', 0.13 * size, 0.24 * size, [x, 0.44 * size, z], 8)
    f.cone('#ffffff', 0.05 * size, 0.09 * size, [x, 0.6 * size, z], 8)
  },
  palm: (f, c) => {
    const size = 0.9 + c.noise(1) * 0.3
    const turn = c.noise(2) * Math.PI * 2
    f.cyl('#b9864a', 0.04, 0.56 * size, [0, 0, 0], 7, 0.7, [0.08, turn, 0.1])
    const top: [number, number, number] = [-0.05, 0.55 * size, 0.04]
    for (let n = 0; n < 6; n += 1) {
      const angle = turn + (n / 6) * Math.PI * 2
      const x = top[0] + Math.cos(angle) * 0.14
      const z = top[2] - Math.sin(angle) * 0.14
      f.put(f.kit.ball(0), n % 2 ? '#4fae5b' : '#5fbf6a', [x, top[1] - 0.03, z], [0.17, 0.025, 0.06], [0, angle, -0.35])
    }
    f.ball('#7b4a2c', 0.035, [top[0] + 0.03, top[1] - 0.05, top[2]], 0)
    f.ball('#7b4a2c', 0.035, [top[0] - 0.03, top[1] - 0.05, top[2] + 0.03], 0)
  },
  cactus: (f, c) => {
    const size = 0.8 + c.noise(1) * 0.4
    f.cyl('#6dbb63', 0.085 * size, 0.46 * size, [0, 0, 0], 10)
    f.ball('#6dbb63', 0.085 * size, [0, 0.46 * size, 0], 1)
    for (const side of [-1, 1]) {
      const y = (side < 0 ? 0.16 : 0.24) * size
      f.box('#5fa55a', [0.12 * size, 0.06 * size, 0.06 * size], [side * 0.12 * size, y, 0])
      f.cyl('#5fa55a', 0.035 * size, 0.14 * size, [side * 0.17 * size, y, 0], 8)
      f.ball('#5fa55a', 0.035 * size, [side * 0.17 * size, y + 0.14 * size, 0], 0)
    }
    f.ball('#ff8cc6', 0.035 * size, [0, 0.55 * size, 0], 0, 0.6)
  },
  snowman: (f) => {
    f.ball('#ffffff', 0.2, [0, 0.17, 0], 1)
    f.ball('#ffffff', 0.14, [0, 0.44, 0], 1)
    f.cyl('#e5484d', 0.115, 0.04, [0, 0.31, 0], 8)
    f.cyl('#46404f', 0.13, 0.015, [0, 0.55, 0], 8)
    f.cyl('#46404f', 0.085, 0.11, [0, 0.56, 0], 8)
    f.cone('#ff922b', 0.025, 0.1, [0, 0.44, 0.13], 6, [Math.PI / 2, 0, 0])
    f.box('#e5484d', [0.045, 0.125, 0.03], [0.065, 0.21, 0.16], [-0.4, 0, 0])
    for (const side of [-1, 1]) f.cyl('#8d5a2b', 0.013, 0.18, [side * 0.14, 0.22, 0], 5, 0.7, [0, 0, -side])
    for (const x of [-0.05, 0.05]) f.ball('#46404f', 0.018, [x, 0.49, 0.125], 0)
  },
  pyramid: (f) => {
    f.box('#d4a548', [0.92, 0.03, 0.92], [0, 0, 0])
    f.pyramid('#e9c46a', [0.86, 0.62, 0.86], [0, 0.03, 0])
    f.pyramid('#f4d98a', [0.16, 0.115, 0.16], [0, 0.535, 0])
    door(f, '#7b5a2c', 0.1, 0.1, 0, 0.84)
  },
  tent: (f) => {
    f.gable('#ff922b', [0.5, 0.36, 0.62], [-0.08, 0, -0.04], [0, Math.PI / 2, 0])
    f.box('#7b4a2c', [0.14, 0.2, 0.01], [-0.08, 0, 0.275])
    f.cyl('#8d5a2b', 0.012, 0.42, [-0.08, 0, -0.04], 6)
    for (const turn of [0, Math.PI / 2]) f.box('#8d5a2b', [0.14, 0.03, 0.03], [0.3, 0, 0.28], [0, turn, 0])
    f.cone(f.kit.glow('bulb'), 0.04, 0.1, [0.3, 0.03, 0.28], 6)
  },
}

export function buildBuilding(part: BuildingId, f: Frame, context: BuildContext): void {
  BUILDERS[part](f, context)
}
