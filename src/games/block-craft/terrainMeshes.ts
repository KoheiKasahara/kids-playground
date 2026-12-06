import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { BLOCK_WIDTH, LADDER_DEPTH, LADDER_OFFSET, LADDER_WIDTH, blockShape, plantCenterY } from './raycast'
import { definitionAt, materialCode, MATERIAL_DEFS, type Changes, type World } from './world'

export const CHUNK_SIZE = 16
export const WALK_DRAW_DISTANCE = 48
/** Matches the view-space depth used by Three's fog shader. */
export function viewDepth(camera: THREE.Camera, x: number, y: number, z: number) {
  const m = camera.matrixWorldInverse.elements
  return -(m[2] * x + m[6] * y + m[10] * z + m[14])
}
const water = materialCode('water') - 1
const lava = materialCode('lava') - 1
const portal = materialCode('portal') - 1
/** よるに ゆらめく あかり。 */
const lights = (['lamp', 'torch', 'jack', 'candle'] as const).map(id => materialCode(id) - 1)

/** まわりを すきまなく かくす ブロック（くさばな・すける ブロック・すきまの ある ブロック・ちいさな ブロックは かくさない）。 */
const SOLID = Uint8Array.from([0, ...MATERIAL_DEFS.map(m => Number(!m.plant && !m.passable && !m.cutout
  && m.opacity === undefined && m.width === undefined && m.height === undefined && m.stairs === undefined))])
const SHAPES = MATERIAL_DEFS.map(def => {
  const { width, height } = blockShape(def)
  // おおきさと かいだんの むき（いちは あとで きめる）
  const local = new THREE.Matrix4().compose(new THREE.Vector3(),
    new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), (def.stairs ?? def.ladder ?? 0) * Math.PI / 2),
    new THREE.Vector3(width, height, width))
  return { height, local }
})
/** ばってんの いたは ブロックの かどに とどくくらいの はば。 */
const CROSS_PLANE = 1.2

/** めんの むきに あわせて、ブロック 1つぶんの えの うち その ばしょの ぶぶんを はる。 */
function projectUv(geometry: THREE.BufferGeometry) {
  const position = geometry.getAttribute('position'), normal = geometry.getAttribute('normal'), uv = geometry.getAttribute('uv')
  const at = (value: number) => value / BLOCK_WIDTH + 0.5
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), y = position.getY(i), z = position.getZ(i)
    if (Math.abs(normal.getY(i)) > 0.5) uv.setXY(i, at(x), at(-z))
    else if (Math.abs(normal.getX(i)) > 0.5) uv.setXY(i, at(normal.getX(i) > 0 ? -z : z), at(y))
    else uv.setXY(i, at(normal.getZ(i) > 0 ? x : -x), at(y))
  }
  return geometry
}

/** ブロックの かたち：はこ・ばってんの くさばな・かいだん（ざいりょうの じゅんに ならべた forMaterial を つかう）。 */
export function createBlockGeometries() {
  const box = new THREE.BoxGeometry(BLOCK_WIDTH, BLOCK_WIDTH, BLOCK_WIDTH)
  const planes = [Math.PI / 4, -Math.PI / 4].map(angle => new THREE.PlaneGeometry(BLOCK_WIDTH * CROSS_PLANE, BLOCK_WIDTH).rotateY(angle))
  const cross = mergeGeometries(planes)
  const half = BLOCK_WIDTH / 2
  // したは まるごと、うえは おく（+z）の はんぶんだけ
  const steps = [
    new THREE.BoxGeometry(BLOCK_WIDTH, half, BLOCK_WIDTH).translate(0, -half / 2, 0),
    new THREE.BoxGeometry(BLOCK_WIDTH, half, half).translate(0, half / 2, half / 2),
  ].map(projectUv)
  const stairs = mergeGeometries(steps)
  const rail = 0.09
  const ladderParts = [
    ...[-1, 1].map(side => new THREE.BoxGeometry(rail, 1, LADDER_DEPTH)
      .translate(side * (LADDER_WIDTH - rail) / 2, 0, LADDER_OFFSET)),
    ...[-1, 0, 1].map(row => new THREE.BoxGeometry(LADDER_WIDTH - 2 * rail, rail, LADDER_DEPTH * 0.75)
      .translate(0, row / 3, LADDER_OFFSET)),
  ]
  const ladder = mergeGeometries(ladderParts)
  for (const part of [...planes, ...steps, ...ladderParts]) part.dispose()
  return {
    box, cross, stairs,
    forMaterial: MATERIAL_DEFS.map(m => m.ladder !== undefined ? ladder : m.cross ? cross : m.stairs !== undefined ? stairs : box) as readonly THREE.BufferGeometry[],
    dispose() { box.dispose(); cross.dispose(); stairs.dispose(); ladder.dispose() },
  }
}
const SIDES = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, -1]] as const
/** 6めんとも ブロックに かこまれて、どこからも みえない。せかいの そこは みえない ものと する。 */
export function isBuried(world: World, x: number, y: number, z: number) {
  if (y > 0 && !SOLID[world.codeAt(x, y - 1, z)]) return false
  return SIDES.every(([dx, dy, dz]) => SOLID[world.codeAt(x + dx, y + dy, z + dz)])
}

type Chunk = {
  group: THREE.Group
  meshes: (THREE.InstancedMesh | undefined)[]
  bounds: THREE.Box3
}

/** Draws every cell with an exposed face. Buried cells get their geometry back when a neighbour is dug out. */
export function createTerrainMeshes(scene: THREE.Scene, geometries: readonly THREE.BufferGeometry[], materials: readonly (THREE.Material | THREE.Material[])[]) {
  const chunks = new Map<number, Chunk>()
  const dirty = new Set<number>()
  const counts = new Uint32Array(materials.length)
  const matrix = new THREE.Matrix4()
  let world: World | undefined
  let span = 0
  let unsubscribe: (() => void) | undefined
  const markCell = (x: number, z: number) => {
    if (x >= 0 && z >= 0 && x < span * CHUNK_SIZE && z < span * CHUNK_SIZE) dirty.add(Math.floor(x / CHUNK_SIZE) + Math.floor(z / CHUNK_SIZE) * span)
  }
  const mark = (changes: Changes) => {
    for (const { x, z } of changes) {
      // となりの チャンクの ブロックが みえるように なることが ある
      markCell(x, z); markCell(x + 1, z); markCell(x - 1, z); markCell(x, z + 1); markCell(x, z - 1)
    }
  }

  const dispose = () => {
    unsubscribe?.()
    unsubscribe = undefined
    for (const chunk of chunks.values()) {
      for (const mesh of chunk.meshes) mesh?.dispose()
      scene.remove(chunk.group)
    }
    chunks.clear()
    dirty.clear()
    world = undefined
  }

  const rebuild = (grid: World, key: number) => {
    const x0 = key % span * CHUNK_SIZE, z0 = Math.floor(key / span) * CHUNK_SIZE
    const x1 = Math.min(grid.size, x0 + CHUNK_SIZE), z1 = Math.min(grid.size, z0 + CHUNK_SIZE)
    const visit = (block: (x: number, y: number, z: number, code: number) => void) => {
      for (let z = z0; z < z1; z++) for (let x = x0; x < x1; x++) {
        const top = grid.topY(x, z)
        for (let y = 0; y <= top; y++) {
          const code = grid.codeAt(x, y, z)
          if (code && !(SOLID[code] && isBuried(grid, x, y, z))) block(x, y, z, code)
        }
      }
    }
    let top = 0
    counts.fill(0)
    visit((_x, y, _z, code) => { counts[code - 1]++; top = Math.max(top, y) })
    let chunk = chunks.get(key)
    if (!chunk) {
      chunk = { group: new THREE.Group(), meshes: [], bounds: new THREE.Box3() }
      chunks.set(key, chunk)
      scene.add(chunk.group)
    }
    const { group, meshes, bounds } = chunk
    bounds.min.set(x0 - 0.5, -0.5, z0 - 0.5)
    bounds.max.set(x1 - 0.5, top + 0.5, z1 - 0.5)
    for (let i = 0; i < materials.length; i++) {
      const mesh = meshes[i]
      if (mesh && (!counts[i] || counts[i] > mesh.instanceMatrix.count)) {
        group.remove(mesh)
        mesh.dispose()
        meshes[i] = undefined
      }
      if (!counts[i]) continue
      if (!meshes[i]) {
        const capacity = 2 ** Math.ceil(Math.log2(counts[i]))
        const added = new THREE.InstancedMesh(geometries[i], materials[i], capacity)
        added.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
        if (definitionAt(i + 1).opacity !== undefined) added.renderOrder = 1
        meshes[i] = added
        group.add(added)
      }
      meshes[i]!.count = 0
    }
    visit((x, y, z, code) => {
      const mesh = meshes[code - 1]!
      const { height, local } = SHAPES[code - 1]
      matrix.copy(local).setPosition(x, plantCenterY(y, height), z)
      mesh.setMatrixAt(mesh.count++, matrix)
    })
    for (const mesh of meshes) {
      if (!mesh) continue
      mesh.instanceMatrix.clearUpdateRanges()
      mesh.instanceMatrix.addUpdateRange(0, mesh.count * 16)
      mesh.instanceMatrix.needsUpdate = true
      mesh.computeBoundingSphere()
    }
  }

  return {
    update(grid: World) {
      if (world !== grid) {
        dispose()
        world = grid
        span = Math.ceil(grid.size / CHUNK_SIZE)
        for (let key = 0; key < span ** 2; key++) dirty.add(key)
        unsubscribe = grid.subscribe(mark)
      }
      for (const key of dirty) rebuild(grid, key)
      const changed = dirty.size > 0
      dirty.clear()
      return changed
    },
    /** Uses a shared box for chunk culling; Three also culls each material mesh. */
    setVisibility(camera: THREE.Camera, frustum: THREE.Frustum, walking: boolean, night: boolean) {
      let animated = false
      const m = camera.matrixWorldInverse.elements
      for (const { group, meshes, bounds } of chunks.values()) {
        const { min, max } = bounds
        // Cull only when even the nearest corner is fully fogged.
        const near = viewDepth(camera, m[2] > 0 ? max.x : min.x, m[6] > 0 ? max.y : min.y, m[10] > 0 ? max.z : min.z)
        group.visible = (!walking || near <= WALK_DRAW_DISTANCE) && frustum.intersectsBox(bounds)
        if (group.visible && (meshes[water] || meshes[lava] || meshes[portal] || (night && lights.some(i => meshes[i])))) animated = true
      }
      return animated
    },
    dispose,
  }
}
