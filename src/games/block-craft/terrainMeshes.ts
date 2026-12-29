import { crateId } from './freight'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { doorPanel, isDoor, type DoorPanel } from './doors'
import { CATCHES, FISH_MATERIALS } from './fishing'
import { COMPOST } from './compost'
import { potteryMesh } from './potteryMesh'
import { fishMesh } from './fishMesh'
import { isRailCode, trackMask } from './rails'
import { piecesForTrack } from './railMeshes'
import { BLOCK_WIDTH, LADDER_DEPTH, LADDER_OFFSET, LADDER_WIDTH, blockShape, connectedBoxes, doorLeaves, plantCenterY } from './raycast'
import { definitionAt, materialCode, MATERIAL_DEFS, MATERIALS, type Changes, type Position, type World } from './world'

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
const liveFish = CATCHES.map(fish => materialCode(fish) - 1)
const tankFish = [0, ...MATERIAL_DEFS.map(def => def.aquarium && def.aquarium !== 'empty' ? materialCode(def.aquarium) : 0)]
const cartCrate = [0, ...MATERIAL_DEFS.map(def => def.stock?.carrier === 'cart' ? materialCode(crateId(def.stock.crop ?? 'wheat')) : 0)]
const greenery = materialCode('kelp')
const pottedFlower = [0, ...MATERIAL_DEFS.map(def => def.pot && def.pot !== 'empty' ? materialCode(def.pot) : 0)]
const doors = [false, ...MATERIALS.map(def => isDoor(def.id))]
/** くっつけた ドアは、はこを のばして 1まいの おおきな ドアに みせる。 */
function drawDoor(panel: DoorPanel, code: number, draw: (x: number, y: number, z: number, width: number, height: number, depth: number) => void) {
  if (panel.open && definitionAt(code).width !== undefined) { doorLeaves(panel, draw); return }
  const { x, y, z, width, height, axis } = panel
  const long = width - 1 + BLOCK_WIDTH, tall = height - 1 + BLOCK_WIDTH, half = (width - 1) / 2, middle = y + (height - 1) / 2
  if (axis === 'x') draw(x + half, middle, z, long, tall, BLOCK_WIDTH)
  else draw(x, middle, z + half, BLOCK_WIDTH, tall, long)
}
/** よるに ゆらめく あかり。 */
const lights = (['lamp', 'torch', 'jack', 'candle', 'redstone_lamp_on', 'copper_bulb_lit', 'copper_bulb_lit_powered'] as const).map(id => materialCode(id) - 1)

/** まわりを すきまなく かくす ブロック（くさばな・すける ブロック・すきまの ある ブロック・ちいさな ブロックは かくさない）。 */
const SOLID = Uint8Array.from([0, ...MATERIAL_DEFS.map(m => Number(!m.plant && !m.passable && !m.cutout
  && m.opacity === undefined && m.width === undefined && m.height === undefined && m.stairs === undefined))])
const SHAPES = MATERIAL_DEFS.map(def => {
  const { width, depth, height, offsetX, offsetZ } = blockShape(def)
  // おおきさと かいだんの むき（いちは あとで きめる）
  const local = new THREE.Matrix4().compose(new THREE.Vector3(),
    new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), (def.stairs ?? def.ladder ?? 0) * Math.PI / 2),
    new THREE.Vector3(width, height, depth))
  if (def.id === 'wood_x') local.premultiply(new THREE.Matrix4().makeRotationZ(-Math.PI / 2))
  if (def.id === 'wood_z') local.premultiply(new THREE.Matrix4().makeRotationX(Math.PI / 2))
  return { height, local, offsetX, offsetZ }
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

/** 木箱の四方と底を組み、堆肥の面だけテクスチャ上端の土模様を使う。 */
function compostGeometry(level: number) {
  const board = (w: number, h: number, d: number, x: number, y: number, z: number, soil = false) => {
    const geometry = new THREE.BoxGeometry(w * BLOCK_WIDTH, h * BLOCK_WIDTH, d * BLOCK_WIDTH)
    geometry.translate(x * BLOCK_WIDTH, y * BLOCK_WIDTH, z * BLOCK_WIDTH)
    projectUv(geometry)
    const uv = geometry.getAttribute('uv')
    for (let i = 0; i < uv.count; i++) uv.setY(i, soil ? 0.78 + uv.getY(i) * 0.2 : uv.getY(i) * 0.74)
    return geometry
  }
  const parts = [board(1, 0.12, 1, 0, -0.44, 0)]
  for (const sign of [-1, 1]) {
    parts.push(board(0.11, 0.88, 1, sign * 0.445, 0.06, 0), board(0.78, 0.88, 0.11, 0, 0.06, sign * 0.445))
  }
  if (level) parts.push(board(0.78, 0.06, 0.78, 0, -0.35 + level * 0.24, 0, true))
  const geometry = mergeGeometries(parts)
  parts.forEach(part => part.dispose())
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
  const bin = [
    new THREE.BoxGeometry(0.91, 0.16, 0.91).translate(0, -0.28, 0),
    ...[-1, 1].flatMap(sign => [
      new THREE.BoxGeometry(0.09, 0.67, 0.91).translate(sign * 0.41, 0.15, 0),
      new THREE.BoxGeometry(0.74, 0.67, 0.09).translate(0, 0.15, sign * 0.41),
      ...[-1, 1].map(end => new THREE.BoxGeometry(0.15, 0.21, 0.22).translate(sign * 0.36, -0.38, end * 0.29)),
    ]),
  ].map(projectUv)
  const cart = mergeGeometries(bin)
  for (const part of bin) part.dispose()
  // でんしゃ：まどの ある しゃたい、すこし はみだす やね、4つの しゃりん
  const carriage = [
    new THREE.BoxGeometry(0.9, 0.78, 0.94).translate(0, 0.01, 0),
    new THREE.BoxGeometry(0.97, 0.09, 0.97).translate(0, 0.44, 0),
    ...[-1, 1].flatMap(sign => [-1, 1].map(end => new THREE.BoxGeometry(0.1, 0.18, 0.24).translate(sign * 0.4, -0.4, end * 0.27))),
  ].map(projectUv)
  // やねと ゆかに べつの もようを はれるよう、はこの めんの じゅん（+x・-x・+y・-y・+z・-z）を のこす。
  const train = mergeGeometries(carriage)
  carriage.forEach((part, i) => part.groups.forEach(group => train.addGroup(i * 36 + group.start, group.count, group.materialIndex)))
  for (const part of carriage) part.dispose()
  for (const part of [...planes, ...steps, ...ladderParts]) part.dispose()
  const compost = COMPOST.map((_, level) => compostGeometry(level))
  const urn = potteryMesh()
  const fishShapes = new Map<string, THREE.BufferGeometry>(FISH_MATERIALS.map(fish => [fish, fishMesh(fish)]))
  return {
    box, cross, stairs,
    forMaterial: MATERIAL_DEFS.map(m => fishShapes.get(m.id) ?? (m.ladder !== undefined ? ladder : m.compost !== undefined ? compost[m.compost] : m.id.endsWith('_urn') ? urn : m.id === 'train' ? train : m.cart ? cart : m.cross ? cross : m.stairs !== undefined ? stairs : box)) as readonly THREE.BufferGeometry[],
    dispose() { box.dispose(); cross.dispose(); stairs.dispose(); ladder.dispose(); cart.dispose(); train.dispose(); urn.dispose(); compost.forEach(shape => shape.dispose()); fishShapes.forEach(shape => shape.dispose()) },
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
  const scale = new THREE.Vector3()
  let world: World | undefined
  let span = 0
  let unsubscribe: (() => void) | undefined
  const markCell = (x: number, z: number) => {
    if (x >= 0 && z >= 0 && x < span * CHUNK_SIZE && z < span * CHUNK_SIZE) dirty.add(Math.floor(x / CHUNK_SIZE) + Math.floor(z / CHUNK_SIZE) * span)
  }
  /** おおきな ドアは チャンクを またぐので、つながった ドアの ある ところを ぜんぶ かきなおす。 */
  const markDoors = (changes: Changes) => {
    const grid = world!
    const seen = new Set<number>()
    const queue: Position[] = changes.filter(({ before, after }) => doors[before] || doors[after]).map(({ x, y, z }) => ({ x, y, z }))
    const started = queue.length
    for (let i = 0; i < queue.length; i++) {
      const { x, y, z } = queue[i]
      if (i >= started) markCell(x, z)
      for (const next of [{ x: x + 1, y, z }, { x: x - 1, y, z }, { x, y: y + 1, z }, { x, y: y - 1, z }, { x, y, z: z + 1 }, { x, y, z: z - 1 }]) {
        const index = grid.index(next)
        if (index < 0 || seen.has(index) || !doors[grid.codeAtIndex(index)]) continue
        seen.add(index)
        queue.push(next)
      }
    }
  }
  const mark = (changes: Changes) => {
    markDoors(changes)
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
          if (code && (doors[code] || !(SOLID[code] && isBuried(grid, x, y, z)))) block(x, y, z, code)
        }
      }
    }
    let top = 0, right = x1 - 1, front = z1 - 1
    counts.fill(0)
    // いちばん ちいさい かどの ある チャンクが、おおきな ドアを まるごと えがく
    const panels: { panel: DoorPanel; code: number }[] = []
    const seen = new Set<number>()
    const addDoor = (x: number, y: number, z: number, code: number) => {
      if (seen.has(grid.index({ x, y, z }))) return
      const panel = doorPanel(grid, { x, y, z })!
      const alongX = panel.axis === 'x'
      for (let level = 0; level < panel.height; level++) for (let i = 0; i < panel.width; i++) {
        seen.add(grid.index({ x: panel.x + (alongX ? i : 0), y: panel.y + level, z: panel.z + (alongX ? 0 : i) }))
      }
      if (panel.x < x0 || panel.z < z0) return
      panels.push({ panel, code })
      drawDoor(panel, code, () => { counts[code - 1]++ })
      right = Math.max(right, panel.x + (alongX ? panel.width - 1 : 0))
      front = Math.max(front, panel.z + (alongX ? 0 : panel.width - 1))
    }
    visit((x, y, z, code) => {
      const pieces = connectedBoxes[code]
      if (doors[code]) addDoor(x, y, z, code)
      else if (pieces) pieces(grid, x, y, z, () => { counts[code - 1]++ })
      else counts[code - 1]++
      if (isRailCode(code)) {
        for (const part of piecesForTrack(code, trackMask(grid, x, y, z))) counts[part.code - 1]++
      }
      if (cartCrate[code]) counts[cartCrate[code] - 1]++
      if (pottedFlower[code]) counts[pottedFlower[code] - 1]++
      if (tankFish[code]) {
        counts[tankFish[code] - 1]++
        counts[greenery - 1]++
      }
      top = Math.max(top, y)
    })
    let chunk = chunks.get(key)
    if (!chunk) {
      chunk = { group: new THREE.Group(), meshes: [], bounds: new THREE.Box3() }
      chunks.set(key, chunk)
      scene.add(chunk.group)
    }
    const { group, meshes, bounds } = chunk
    bounds.min.set(x0 - 0.5, -0.5, z0 - 0.5)
    bounds.max.set(right + 0.5, top + 0.5, front + 0.5)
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
    const drawBox = (mesh: THREE.InstancedMesh) => (cx: number, cy: number, cz: number, width: number, height: number, depth: number) => {
      matrix.makeScale(width / BLOCK_WIDTH, height / BLOCK_WIDTH, depth / BLOCK_WIDTH).setPosition(cx, cy, cz)
      mesh.setMatrixAt(mesh.count++, matrix)
    }
    for (const { panel, code } of panels) drawDoor(panel, code, drawBox(meshes[code - 1]!))
    visit((x, y, z, code) => {
      if (doors[code]) return
      const mesh = meshes[code - 1]!
      const pieces = connectedBoxes[code]
      if (pieces) {
        pieces(grid, x, y, z, drawBox(mesh))
        return
      }
      const { height, local, offsetX, offsetZ } = SHAPES[code - 1]
      matrix.copy(local).setPosition(x + offsetX, plantCenterY(y, height), z + offsetZ)
      mesh.setMatrixAt(mesh.count++, matrix)
      if (cartCrate[code]) {
        const crate = meshes[cartCrate[code] - 1]!
        matrix.makeScale(0.63, 0.42, 0.63).setPosition(x, y + 0.03, z)
        crate.setMatrixAt(crate.count++, matrix)
      }
      if (pottedFlower[code]) {
        const blossom = meshes[pottedFlower[code] - 1]!
        matrix.makeScale(0.52, 0.5, 0.52).setPosition(x, y + 0.12, z)
        blossom.setMatrixAt(blossom.count++, matrix)
      }
      if (tankFish[code]) {
        const fish = meshes[tankFish[code] - 1]!, plant = meshes[greenery - 1]!
        matrix.makeScale(0.64, 0.53, 0.64).setPosition(x + 0.04, y + 0.02, z)
        fish.setMatrixAt(fish.count++, matrix)
        matrix.makeScale(0.3, 0.45, 0.3).setPosition(x - 0.24, y - 0.25, z - 0.22)
        plant.setMatrixAt(plant.count++, matrix)
      }
      if (isRailCode(code)) {
        for (const part of piecesForTrack(code, trackMask(grid, x, y, z))) {
          const pieces = meshes[part.code - 1]!
          matrix.makeRotationY(part.angle).scale(scale.set(part.width / BLOCK_WIDTH, part.height / BLOCK_WIDTH, part.depth / BLOCK_WIDTH))
          matrix.setPosition(x + part.x, y + part.y, z + part.z)
          pieces.setMatrixAt(pieces.count++, matrix)
        }
      }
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
        if (group.visible && (meshes[water] || meshes[lava] || meshes[portal] || liveFish.some(i => meshes[i]) || (night && lights.some(i => meshes[i])))) animated = true
      }
      return animated
    },
    dispose,
  }
}
