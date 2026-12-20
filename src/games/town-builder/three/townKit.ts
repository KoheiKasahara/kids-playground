import * as THREE from 'three'
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

// 3D の まちを くみたてる どうぐ。
// うごかない ものは ざいりょうごとに 1つの かたちへ まとめ（えがく かいすうを へらす）、
// うごく ものだけ べつの Mesh に する。つくった かたち・ざいりょうは さいごに まとめて すてる。
// いろ だけが ちがう ふつうの ざいりょう（mat(いろ)）は、ちょうてんに いろを もたせた 1つの ざいりょう（paint）に まとめる。
// これで まちが にぎやかに なっても、えがく かいすうは いろの かずに よらず ほとんど ふえない。

export const GLASS_RATIO = 0.84

export type V3 = readonly [number, number, number]
export type Mat = string | THREE.Material

/** よるに ひかる ざいりょう。 */
export type GlowKind = 'window' | 'windowOff' | 'bulb' | 'red' | 'headlight' | 'tail' | 'fire' | 'displayAmber' | 'displayGreen'

type GlowSpec = { day: string; night: string; emissive: string; dayGlow: number; nightGlow: number }

const GLOWS: Record<GlowKind, GlowSpec> = {
  displayAmber: { day: '#ffbd61', night: '#ffbd61', emissive: '#ffab41', dayGlow: 0, nightGlow: 1.4 },
  displayGreen: { day: '#99dbac', night: '#99dbac', emissive: '#89dc9e', dayGlow: 0, nightGlow: 1.4 },
  window: { day: '#cfeefe', night: '#3d4770', emissive: '#ffd76a', dayGlow: 0, nightGlow: 1.35 },
  windowOff: { day: '#cfeefe', night: '#262d48', emissive: '#000000', dayGlow: 0, nightGlow: 0 },
  bulb: { day: '#fff3b0', night: '#fff3b0', emissive: '#ffe680', dayGlow: 0.15, nightGlow: 2.2 },
  red: { day: '#ff6b6b', night: '#ff6b6b', emissive: '#ff2d2d', dayGlow: 0.35, nightGlow: 2.2 },
  headlight: { day: '#fffbe6', night: '#fffbe6', emissive: '#fff4c2', dayGlow: 0, nightGlow: 2.6 },
  tail: { day: '#e03131', night: '#e03131', emissive: '#ff3b3b', dayGlow: 0, nightGlow: 1.6 },
  fire: { day: '#ff922b', night: '#ff922b', emissive: '#ff7b00', dayGlow: 0.7, nightGlow: 2.4 },
}

const ZERO: V3 = [0, 0, 0]
const ONE: V3 = [1, 1, 1]
/** せいてき メッシュを くぎり わける はば（16×16 マス = 48×48 を 3×3 に わける）。がめんの そとの くぎりを えがかずに すむ。 */
const CHUNK_SIZE = 16
const CHUNK_ORIGIN = -24
const CHUNK_GRID = 3
const scratch = {
  position: new THREE.Vector3(),
  quaternion: new THREE.Quaternion(),
  euler: new THREE.Euler(),
  scale: new THREE.Vector3(),
  day: new THREE.Color(),
  night: new THREE.Color(),
}

export function matrixOf(at: V3 = ZERO, rot: V3 = ZERO, scale: V3 = ONE): THREE.Matrix4 {
  return new THREE.Matrix4().compose(
    scratch.position.set(at[0], at[1], at[2]),
    scratch.quaternion.setFromEuler(scratch.euler.set(rot[0], rot[1], rot[2])),
    scratch.scale.set(scale[0], scale[1], scale[2]),
  )
}

/** もとの かたちごとに 1かいだけ、いちと むきが おなじ ちょうてんを まとめる。 */
function normalize(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  for (const name of Object.keys(geometry.attributes)) if (name !== 'position' && name !== 'normal') geometry.deleteAttribute(name)
  if (!geometry.attributes.normal) geometry.computeVertexNormals()
  geometry.clearGroups()
  const indexed = mergeVertices(geometry)
  geometry.dispose()
  return indexed
}

/** そこが y=0 の さんかくの やね（むねは x じく、はば・たかさ・おくゆき 1）。 */
function gableGeometry(): THREE.BufferGeometry {
  const l = -0.5
  const r = 0.5
  const positions = [
    // まえの やねめん
    l, 0, 0.5, r, 0, 0.5, r, 1, 0, l, 0, 0.5, r, 1, 0, l, 1, 0,
    // うしろの やねめん
    r, 0, -0.5, l, 0, -0.5, l, 1, 0, r, 0, -0.5, l, 1, 0, r, 1, 0,
    // よこの さんかく
    r, 0, 0.5, r, 0, -0.5, r, 1, 0,
    l, 0, -0.5, l, 0, 0.5, l, 1, 0,
    // そこ
    l, 0, -0.5, r, 0, -0.5, r, 0, 0.5, l, 0, -0.5, r, 0, 0.5, l, 0, 0.5,
  ]
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.computeVertexNormals()
  return geometry
}

/** (cx, cz) を まんなかに した、a0〜a1 ラジアンの わの いた（カーブの みち・せんろ）。 */
function arcGeometry(cx: number, cz: number, inner: number, outer: number, a0: number, a1: number, y0: number, y1: number): THREE.BufferGeometry {
  const steps = 10
  const positions: number[] = []
  const at = (radius: number, angle: number, y: number) => [cx + Math.cos(angle) * radius, y, cz + Math.sin(angle) * radius]
  // かくどが ふえる むきなら 0→3→2→1 の じゅんで おもてが そと（うえ）を むく。へる むきなら ぎゃく。
  const flip = a1 < a0
  const quad = ([a, b, c, d]: number[][]) => {
    const [p, q, r, s] = flip ? [a, b, c, d] : [a, d, c, b]
    positions.push(...p, ...q, ...r, ...p, ...r, ...s)
  }
  for (let step = 0; step < steps; step += 1) {
    const s = a0 + ((a1 - a0) * step) / steps
    const e = a0 + ((a1 - a0) * (step + 1)) / steps
    quad([at(inner, s, y1), at(outer, s, y1), at(outer, e, y1), at(inner, e, y1)])
    quad([at(outer, s, y0), at(outer, e, y0), at(outer, e, y1), at(outer, s, y1)])
    quad([at(inner, s, y0), at(inner, s, y1), at(inner, e, y1), at(inner, e, y0)])
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.computeVertexNormals()
  return geometry
}

type Part = { geometry: THREE.BufferGeometry; matrix: THREE.Matrix4; color?: THREE.Color }
type Batch = { material: THREE.Material; cast: boolean; parts: Part[] }

/** ぶひんを コピーしてから つなぐと まちを ひらく ときに おもいので、さいごの バッファへ ちょくせつ かく。 */
function mergeParts(parts: readonly Part[]): THREE.BufferGeometry {
  let vertexCount = 0
  let indexCount = 0
  for (const { geometry } of parts) {
    vertexCount += geometry.attributes.position.count
    indexCount += geometry.index?.count ?? geometry.attributes.position.count
  }
  const positions = new Float32Array(vertexCount * 3)
  const normals = new Float32Array(vertexCount * 3)
  const colors = parts[0]?.color ? new Float32Array(vertexCount * 3) : null
  const indices = vertexCount > 65535 ? new Uint32Array(indexCount) : new Uint16Array(indexCount)
  const normalMatrix = new THREE.Matrix3()
  let vertexOffset = 0
  let indexOffset = 0
  for (const { geometry, matrix, color } of parts) {
    const posAttr = geometry.attributes.position
    const normAttr = geometry.attributes.normal
    const posArr = posAttr.array as Float32Array
    const normArr = normAttr.array as Float32Array
    const vCount = posAttr.count
    const me = matrix.elements
    const m0 = me[0], m1 = me[1], m2 = me[2]
    const m4 = me[4], m5 = me[5], m6 = me[6]
    const m8 = me[8], m9 = me[9], m10 = me[10]
    const m12 = me[12], m13 = me[13], m14 = me[14]
    normalMatrix.getNormalMatrix(matrix)
    const ne = normalMatrix.elements
    const n0 = ne[0], n1 = ne[1], n2 = ne[2]
    const n3 = ne[3], n4 = ne[4], n5 = ne[5]
    const n6 = ne[6], n7 = ne[7], n8 = ne[8]
    const cr = color ? color.r : 0
    const cg = color ? color.g : 0
    const cb = color ? color.b : 0
    let dst = vertexOffset * 3
    for (let i = 0, src = 0; i < vCount; i += 1, src += 3, dst += 3) {
      const px = posArr[src]
      const py = posArr[src + 1]
      const pz = posArr[src + 2]
      positions[dst] = m0 * px + m4 * py + m8 * pz + m12
      positions[dst + 1] = m1 * px + m5 * py + m9 * pz + m13
      positions[dst + 2] = m2 * px + m6 * py + m10 * pz + m14
      const nx = normArr[src]
      const ny = normArr[src + 1]
      const nz = normArr[src + 2]
      const rnx = n0 * nx + n3 * ny + n6 * nz
      const rny = n1 * nx + n4 * ny + n7 * nz
      const rnz = n2 * nx + n5 * ny + n8 * nz
      const length = Math.hypot(rnx, rny, rnz) || 1
      normals[dst] = rnx / length
      normals[dst + 1] = rny / length
      normals[dst + 2] = rnz / length
      if (colors && color) {
        colors[dst] = cr
        colors[dst + 1] = cg
        colors[dst + 2] = cb
      }
    }
    const index = geometry.index
    if (index) {
      const idxArr = index.array
      const count = index.count
      for (let i = 0; i < count; i += 1) indices[indexOffset++] = vertexOffset + idxArr[i]
    } else {
      for (let i = 0; i < vCount; i += 1) indices[indexOffset++] = vertexOffset + i
    }
    vertexOffset += vCount
  }
  const merged = new THREE.BufferGeometry()
  merged.setIndex(new THREE.BufferAttribute(indices, 1))
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3))
  if (colors) merged.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  merged.computeBoundingSphere()
  merged.computeBoundingBox()
  return merged
}

/** かたちを おく さき（まちの うごかない もの・いっしょに うごく もの）。 */
export type Sink = { place(geometry: THREE.BufferGeometry, material: Mat, matrix: THREE.Matrix4, cast?: boolean): void }

/** いちから 3×3 の くぎり ばんごうを きめる。ちず ぜんたいを おおう どだい などは べつあつかい（-1）。 */
function chunkOf(matrix: THREE.Matrix4): number {
  const me = matrix.elements
  if (Math.hypot(me[0], me[1], me[2]) > CHUNK_SIZE || Math.hypot(me[8], me[9], me[10]) > CHUNK_SIZE) return -1
  const cx = Math.max(0, Math.min(CHUNK_GRID - 1, Math.floor((me[12] - CHUNK_ORIGIN) / CHUNK_SIZE)))
  const cz = Math.max(0, Math.min(CHUNK_GRID - 1, Math.floor((me[14] - CHUNK_ORIGIN) / CHUNK_SIZE)))
  return cz * CHUNK_GRID + cx
}

/** おいた かたちを ざいりょうごとに あつめ、merge で 1つの Mesh ずつに する。 */
class Batcher implements Sink {
  private readonly batches = new Map<string, Batch>()
  constructor(private readonly kit: TownKit, private readonly chunked = false) {}

  place(geometry: THREE.BufferGeometry, material: Mat, matrix: THREE.Matrix4, cast = true): void {
    const resolved = this.kit.resolve(material)
    const color = this.kit.paintColor(resolved)
    const target = color ? this.kit.paint() : resolved
    const chunk = this.chunked && this.kit.shouldChunk(target) ? chunkOf(matrix) : -1
    const key = `${target.uuid}|${cast}|${chunk}`
    let batch = this.batches.get(key)
    if (!batch) {
      batch = { material: target, cast, parts: [] }
      this.batches.set(key, batch)
    }
    batch.parts.push({ geometry, matrix, color })
  }

  merge(): THREE.Mesh[] {
    const meshes: THREE.Mesh[] = []
    for (const batch of this.batches.values()) {
      const merged = this.kit.own(mergeParts(batch.parts))
      const mesh = new THREE.Mesh(merged, batch.material)
      mesh.castShadow = batch.cast
      mesh.receiveShadow = true
      mesh.matrixAutoUpdate = false
      meshes.push(mesh)
    }
    this.batches.clear()
    return meshes
  }

  clear(): void {
    this.batches.clear()
  }
}

/** いっしょに うごく もの（まわる わ・はしる くるま）を ざいりょうごとに まとめて 1つの Group に する。 */
export class Cluster implements Sink {
  private readonly batcher: Batcher
  constructor(kit: TownKit) {
    this.batcher = new Batcher(kit)
  }

  place(geometry: THREE.BufferGeometry, material: Mat, matrix: THREE.Matrix4, cast = true): void {
    this.batcher.place(geometry, material, matrix, cast)
  }

  /** まとめた Mesh を group に いれて かえす。 */
  build(group: THREE.Group = new THREE.Group()): THREE.Group {
    for (const mesh of this.batcher.merge()) {
      mesh.updateMatrix()
      group.add(mesh)
    }
    return group
  }
}

export class TownKit implements Sink {
  private readonly geos = new Map<string, THREE.BufferGeometry>()
  private readonly mats = new Map<string, THREE.Material>()
  private readonly plain = new Map<THREE.Material, THREE.Color>()
  private readonly statics: Batcher = new Batcher(this, true)
  private readonly glows: { material: THREE.MeshLambertMaterial; spec: GlowSpec }[] = []
  private readonly owned: { dispose(): void }[] = []

  // ---------------- ざいりょう ----------------

  mat(color: string, options: { rough?: number; metal?: number; opacity?: number } = {}): THREE.Material {
    const key = `${color}|${options.rough ?? ''}|${options.metal ?? ''}|${options.opacity ?? ''}`
    let material = this.mats.get(key)
    if (!material) {
      const transparent = options.opacity !== undefined && options.opacity < 1
      const shiny = (options.rough !== undefined && options.rough < 0.8) || (options.metal !== undefined && options.metal > 0)
      material = shiny
        ? new THREE.MeshStandardMaterial({
          color,
          roughness: options.rough ?? 0.82,
          metalness: options.metal ?? 0,
          transparent,
          opacity: options.opacity ?? 1,
          depthWrite: !transparent,
        })
        : new THREE.MeshLambertMaterial({
          color,
          transparent,
          opacity: options.opacity ?? 1,
          depthWrite: !transparent,
        })
      this.mats.set(key, material)
      if (options.rough === undefined && options.metal === undefined && options.opacity === undefined) this.plain.set(material, new THREE.Color(color))
    }
    return material
  }

  /** ちょうてんの いろで ぬる ざいりょう。mat(いろ) で つくった ふつうの ものは まとめる ときに これに なる。 */
  paint(): THREE.Material {
    let material = this.mats.get('paint')
    if (!material) {
      material = new THREE.MeshLambertMaterial({ color: '#ffffff', vertexColors: true })
      this.mats.set('paint', material)
    }
    return material
  }

  /** おおい ざいりょう（paint・まど）は くぎりごとに わけて がめんの そとを えがかない ように する。 */
  shouldChunk(material: THREE.Material): boolean {
    return material === this.mats.get('paint') || material === this.mats.get('glow:window')
  }

  /** paint に まとめられる ざいりょうなら その いろ。 */
  paintColor(material: THREE.Material): THREE.Color | undefined {
    return this.plain.get(material)
  }

  glow(kind: GlowKind): THREE.Material {
    const key = `glow:${kind}`
    let material = this.mats.get(key)
    if (!material) {
      const spec = GLOWS[kind]
      const lambert = new THREE.MeshLambertMaterial({ color: spec.day, emissive: spec.emissive, emissiveIntensity: spec.dayGlow })
      this.glows.push({ material: lambert, spec })
      material = lambert
      this.mats.set(key, material)
    }
    return material
  }

  /** ひるの えがきかた（0）から よるの えがきかた（1）へ。 */
  setNight(amount: number): void {
    const { day, night } = scratch
    for (const { material, spec } of this.glows) {
      material.color.copy(day.set(spec.day).lerp(night.set(spec.night), amount))
      material.emissiveIntensity = spec.dayGlow + (spec.nightGlow - spec.dayGlow) * amount
    }
  }

  resolve(material: Mat): THREE.Material {
    return typeof material === 'string' ? this.mat(material) : material
  }

  /** この どうぐの そとで つくって、いっしょに すてて ほしい もの。 */
  own<T extends { dispose(): void }>(item: T): T {
    this.owned.push(item)
    return item
  }

  // ---------------- かたち（どれも そこが y=0） ----------------

  private geo(key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry {
    let geometry = this.geos.get(key)
    if (!geometry) {
      geometry = normalize(make())
      this.geos.set(key, geometry)
    }
    return geometry
  }

  /** 花びらのくびれを輪郭だけで表す。 */
  bloom(): THREE.BufferGeometry {
    return this.geo('bloom', () => {
      const geometry = new THREE.CircleGeometry(1, 12)
      const positions = geometry.attributes.position
      for (let i = 2; i < positions.count; i += 2) {
        positions.setXYZ(i, positions.getX(i) * 0.55, positions.getY(i) * 0.55, 0.18)
      }
      positions.setZ(0, 0.32)
      geometry.computeVertexNormals()
      return geometry.rotateX(-Math.PI / 2)
    })
  }

  /** 同じ稜線を共有する岩肌と雪。境目で面を重ねない。 */
  mountain(snow: boolean): THREE.BufferGeometry {
    return this.geo(snow ? 'snowcap' : 'rock', () => {
      const base: V3[] = []
      const ridge: V3[] = []
      const count = 10
      for (let i = 0; i < count; i++) {
        const angle = i * Math.PI * 2 / count
        const radius = i % 2 ? 0.8 : 1
        const x = radius * Math.cos(angle)
        const z = radius * Math.sin(angle)
        const height = i % 2 ? 0.74 : 0.57 + i * 0.013
        base.push([x, 0, z])
        ridge.push([x * 0.38 + 0.08, height, z * 0.38])
      }
      const positions: number[] = []
      for (let i = 0; i < count; i++) {
        const j = (i + 1) % count
        if (snow) positions.push(...ridge[i], 0.15, 1, -0.04, ...ridge[j])
        else positions.push(...base[i], ...ridge[i], ...base[j], ...base[j], ...ridge[i], ...ridge[j])
      }
      return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    })
  }

  /** ゴンドラの屋根と腰板は同色で一緒に動かす。 */
  gondola(): THREE.BufferGeometry {
    return this.geo('gondola', () => mergeParts([
      { geometry: this.box(), matrix: matrixOf([0, 0, 0], ZERO, [0.094, 0.035, 0.094]) },
      { geometry: this.pyramid(), matrix: matrixOf([0, 0.078, 0], ZERO, [0.114, 0.025, 0.114]) },
    ]))
  }

  foliage(rows: 2 | 3): THREE.BufferGeometry {
    return this.geo(`foliage${rows}`, () => new THREE.SphereGeometry(1, 5, rows))
  }

  cabin(): THREE.BufferGeometry {
    return this.geo('cabin', () => {
      const geometry = new THREE.BoxGeometry().translate(0, 0.5, 0)
      const positions = geometry.attributes.position
      for (let i = 0; i < positions.count; i++) {
        if (positions.getY(i) > 0) positions.setZ(i, positions.getZ(i) * 0.68 + 0.04)
      }
      geometry.computeVertexNormals()
      return geometry
    })
  }

  plane(): THREE.BufferGeometry {
    return this.geo('plane', () => new THREE.PlaneGeometry())
  }

  /** 外周からガラスまで傾斜する窓枠。壁に埋まる裏面とガラスの裏は作らない。 */
  windowFrame(): THREE.BufferGeometry {
    return this.geo('window-frame', () => {
      const geometry = new THREE.BufferGeometry()
      const positions: number[] = []
      const indices: number[] = []
      for (const [radius, z] of [[0.5, 0], [GLASS_RATIO / 2, 1]]) {
        positions.push(-radius, -radius, z, radius, -radius, z, radius, radius, z, -radius, radius, z)
      }
      for (let i = 0; i < 4; i++) {
        const next = (i + 1) % 4
        indices.push(i, next, next + 4, i, next + 4, i + 4)
      }
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
      geometry.setIndex(indices)
      return geometry
    })
  }

  box(): THREE.BufferGeometry {
    return this.geo('box', () => new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0))
  }

  /** はんけい 1・たかさ 1 の つつ。top は うえの はんけいの わりあい。 */
  cyl(segments = 12, top = 1): THREE.BufferGeometry {
    return this.geo(`cyl${segments}/${top.toFixed(3)}`, () => new THREE.CylinderGeometry(top, 1, 1, segments).translate(0, 0.5, 0))
  }

  cone(segments = 12): THREE.BufferGeometry {
    return this.geo(`cone${segments}`, () => new THREE.ConeGeometry(1, 1, segments).translate(0, 0.5, 0))
  }

  /** そこが 1×1 の しかくい ピラミッド。 */
  pyramid(): THREE.BufferGeometry {
    return this.geo('pyramid', () => new THREE.ConeGeometry(Math.SQRT1_2, 1, 4).rotateY(Math.PI / 4).translate(0, 0.5, 0))
  }

  /** まんなかが 0 の たま。 */
  ball(detail = 0): THREE.BufferGeometry {
    return this.geo(`ball${detail}`, () => new THREE.IcosahedronGeometry(1, detail))
  }

  /** そこが ない 5かくすい（くさの ふさ など、たくさん ならべる ちいさな もの）。 */
  tuft(): THREE.BufferGeometry {
    return this.geo('tuft', () => new THREE.ConeGeometry(1, 1, 5, 1, true).translate(0, 0.5, 0))
  }

  /** じめんに ねかせた まるい いた（がいとうの あかりの わ など）。 */
  disc(segments = 12): THREE.BufferGeometry {
    return this.geo(`disc${segments}`, () => new THREE.CircleGeometry(1, segments).rotateX(-Math.PI / 2))
  }

  /** ねかせた わ（かんらんしゃの わ など）。まんなかが 0、z じくの まわり。 */
  torus(radius: number, tube: number): THREE.BufferGeometry {
    return this.geo(`torus${radius}/${tube}`, () => new THREE.TorusGeometry(radius, tube, 6, 22))
  }

  gable(): THREE.BufferGeometry {
    return this.geo('gable', gableGeometry)
  }

  arc(cx: number, cz: number, inner: number, outer: number, a0: number, a1: number, y0: number, y1: number): THREE.BufferGeometry {
    const key = ['arc', cx, cz, inner, outer, a0, a1, y0, y1].map((value) => (typeof value === 'number' ? value.toFixed(3) : value)).join('/')
    return this.geo(key, () => arcGeometry(cx, cz, inner, outer, a0, a1, y0, y1))
  }

  // ---------------- おく ----------------

  /** うごかない ものとして おく（あとで まとめる）。 */
  place(geometry: THREE.BufferGeometry, material: Mat, matrix: THREE.Matrix4, cast = true): void {
    this.statics.place(geometry, material, matrix, cast)
  }

  /** いっしょに うごく ものを まとめる はこ。 */
  cluster(): Cluster {
    return new Cluster(this)
  }

  /** いっしょに うごく ものを おく わく。frame は かげを おとし、flat は おとさない。さいごに cluster.build() する。 */
  moving(): { frame: Frame; flat: Frame; cluster: Cluster } {
    const cluster = this.cluster()
    const origin = new THREE.Matrix4()
    return { frame: new Frame(this, origin, true, cluster), flat: new Frame(this, origin, false, cluster), cluster }
  }

  /** いくつかの かたちを 1つの Mesh に する（あとで ざいりょうを とりかえる もの。ふみきりの ランプ など）。 */
  joined(parts: readonly { geometry: THREE.BufferGeometry; matrix: THREE.Matrix4 }[], material: Mat, cast = false): THREE.Mesh {
    const merged = this.own(mergeParts(parts))
    const mesh = new THREE.Mesh(merged, this.resolve(material))
    mesh.castShadow = cast
    mesh.receiveShadow = true
    return mesh
  }

  /** おなじ かたちを たくさん ならべて うごかす もの（ゴンドラ・しずく など）。1かいで えがく。 */
  instanced(geometry: THREE.BufferGeometry, material: Mat, count: number, cast = true): THREE.InstancedMesh {
    const mesh = this.own(new THREE.InstancedMesh(geometry, this.resolve(material), count))
    mesh.castShadow = cast
    mesh.receiveShadow = true
    mesh.frustumCulled = false
    return mesh
  }

  /** うごく もの。かたちと ざいりょうは つかいまわす。 */
  mesh(geometry: THREE.BufferGeometry, material: Mat, at: V3 = ZERO, scale: V3 = ONE, rot: V3 = ZERO, cast = true): THREE.Mesh {
    const mesh = new THREE.Mesh(geometry, this.resolve(material))
    mesh.position.set(at[0], at[1], at[2])
    mesh.rotation.set(rot[0], rot[1], rot[2])
    mesh.scale.set(scale[0], scale[1], scale[2])
    mesh.castShadow = cast
    mesh.receiveShadow = true
    return mesh
  }

  /** おいた ものを ざいりょうごとに 1つの Mesh に まとめる。 */
  merge(): THREE.Mesh[] {
    return this.statics.merge()
  }

  dispose(): void {
    this.geos.forEach((geometry) => geometry.dispose())
    this.mats.forEach((material) => material.dispose())
    this.owned.forEach((item) => item.dispose())
    this.geos.clear()
    this.mats.clear()
    this.plain.clear()
    this.owned.length = 0
    this.glows.length = 0
    this.statics.clear()
  }
}

/**
 * ひとつの マスの なかに おく ための わく。base は マスの まんなか・むきを あらわし、
 * at の y は そこの たかさ。しょうめんは ローカルの +z。
 */
export class Frame {
  constructor(readonly kit: TownKit, readonly base: THREE.Matrix4, private readonly cast = true, private readonly sink: Sink = kit) {}

  put(geometry: THREE.BufferGeometry, material: Mat, at: V3, scale: V3, rot: V3 = ZERO): void {
    this.sink.place(geometry, material, matrixOf(at, rot, scale).premultiply(this.base), this.cast)
  }

  /** かげを おとさずに おく（まど・ドア・ちいさな でんきゅう など）。 */
  flatPut(geometry: THREE.BufferGeometry, material: Mat, at: V3, scale: V3, rot: V3 = ZERO): void {
    this.sink.place(geometry, material, matrixOf(at, rot, scale).premultiply(this.base), false)
  }

  flatBox(material: Mat, size: V3, at: V3, rot?: V3): void {
    this.flatPut(this.kit.box(), material, at, size, rot)
  }

  flatBall(material: Mat, radius: number, at: V3, detail = 0, squash = 1): void {
    this.flatPut(this.kit.ball(detail), material, at, [radius, radius * squash, radius])
  }

  box(material: Mat, size: V3, at: V3, rot?: V3): void {
    this.put(this.kit.box(), material, at, size, rot)
  }

  cyl(material: Mat, radius: number, height: number, at: V3, segments = 12, topRatio = 1, rot?: V3): void {
    this.put(this.kit.cyl(segments, topRatio), material, at, [radius, height, radius], rot)
  }

  cone(material: Mat, radius: number, height: number, at: V3, segments = 12, rot?: V3): void {
    this.put(this.kit.cone(segments), material, at, [radius, height, radius], rot)
  }

  pyramid(material: Mat, size: V3, at: V3, rot?: V3): void {
    this.put(this.kit.pyramid(), material, at, size, rot)
  }

  gable(material: Mat, size: V3, at: V3, rot?: V3): void {
    this.put(this.kit.gable(), material, at, size, rot)
  }

  ball(material: Mat, radius: number, at: V3, detail = 0, squash = 1): void {
    this.put(this.kit.ball(detail), material, at, [radius, radius * squash, radius])
  }

  /** このマスの なかで うごく もの を いれる はこ（じぶんで せかいに たす）。 */
  group(at: V3 = ZERO, rot: V3 = ZERO): THREE.Group {
    const group = new THREE.Group()
    group.matrixAutoUpdate = true
    this.base.clone().multiply(matrixOf(at, rot)).decompose(group.position, group.quaternion, group.scale)
    return group
  }
}
