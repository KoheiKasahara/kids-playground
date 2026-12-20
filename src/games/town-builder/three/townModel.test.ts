import * as THREE from 'three'
import { afterEach, expect, it, vi } from 'vitest'
import { isBuildingTool, isLarge, PARTS, type BuildingId } from '../parts'
import { createMapTown, MAPS } from '../maps'
import { applyTool, COLS, createEmptyTown, ROWS, type Town } from '../town'
import { TownKit } from './townKit'
import { buildTownModel } from './townModel'
import { vehicleModel } from './vehicleModels'

afterEach(() => vi.restoreAllMocks())

const BUILDINGS = PARTS.map((part) => part.id).filter((id): id is BuildingId => isBuildingTool(id))

const at = (col: number, row: number) => row * COLS + col

/** ぜんぶの たてものを ならべ、はし・ふみきり・つながって いない いえ も ある まち。 */
function everythingTown(): Town {
  let town = createEmptyTown()
  const small = BUILDINGS.filter((id) => !isLarge(id))
  const squares = BUILDINGS.filter((id) => isLarge(id) && PARTS.find((part) => part.id === id)?.size?.[1] === 2)
  const wides = BUILDINGS.filter((id) => isLarge(id) && PARTS.find((part) => part.id === id)?.size?.[1] === 1)
  // 1マスの ものは、はしや ふみきりより したに みちと こうごに ならべる。
  small.forEach((id, n) => { town = applyTool(town, at(n % COLS, 14 + Math.floor(n / COLS) * 2), id) })
  for (let n = 0; n < small.length; n++) {
    town = applyTool(town, at(n % COLS, 15 + Math.floor(n / COLS) * 2), 'road')
  }
  squares.forEach((id, n) => { town = applyTool(town, at(n * 2, 4), id) })
  wides.forEach((id, n) => { town = applyTool(town, at(n * 2, 6), id) })
  for (const row of [1, 3, 7]) for (let col = 0; col < COLS; col += 1) town = applyTool(town, at(col, row), 'road')
  for (let col = 0; col < COLS; col += 1) town = applyTool(town, at(col, 8), 'water')
  for (let col = 0; col < COLS; col += 1) town = applyTool(town, at(col, 10), 'rail')
  for (let row = 7; row < 13; row += 1) town = applyTool(town, at(12, row), 'road')
  for (let row = 8; row < 13; row += 1) town = applyTool(town, at(6, row), 'rail')
  for (let row = 9; row < 12; row += 1) town = applyTool(town, at(2, row), 'road')
  // ちずの すみの いえは みちに つながって いない（よるも まどが くらい）。
  return applyTool(town, ROWS * COLS - 1, 'house')
}

function meshCount(root: THREE.Object3D): number {
  let count = 0
  root.traverse((object) => { if ((object as THREE.Mesh).isMesh) count += 1 })
  return count
}

function meshes(root: THREE.Object3D): THREE.Mesh[] {
  const found: THREE.Mesh[] = []
  root.traverse((object) => { if ((object as THREE.Mesh).isMesh) found.push(object as THREE.Mesh) })
  return found
}

it('builds every kind of part on the board, with bridges, crossings and moving parts', () => {
  const town = everythingTown()
  for (const id of BUILDINGS) expect(town.some((tile) => tile.part === id), id).toBe(true)
  const model = buildTownModel(town)
  const statics = model.root.getObjectByName('town-static')!
  // うごかない ものは いろが ちがっても 3×3 の くぎり・ざいりょうごとに まとめるので、えがく かいすうは すくない。
  expect(statics.children.length).toBeGreaterThan(3)
  expect(statics.children.length).toBeLessThan(40)
  for (const mesh of statics.children as THREE.Mesh[]) {
    expect(mesh.geometry.getAttribute('position').count).toBeGreaterThan(0)
    expect(mesh.geometry.getAttribute('normal')).toBeDefined()
  }

  // ちずの はばに おさまり、いちばん たかい タワーマンションが そびえる。
  const box = new THREE.Box3().setFromObject(model.root)
  expect(box.min.x).toBeGreaterThanOrEqual(-COLS / 2 - 0.01)
  expect(box.max.z).toBeLessThanOrEqual(ROWS / 2 + 0.01)
  expect(box.max.y).toBeGreaterThan(2.2)
  expect(box.max.y).toBeLessThan(3)

  const crossings = town.filter((tile) => tile.part === 'crossing').length
  expect(crossings).toBeGreaterThan(1)
  expect(model.crossings).toHaveLength(crossings)
  // ランプは ひだり・みぎの くみごとに 1つ（こうごに ひかる）。
  expect(model.crossings.every((crossing) => crossing.lamps.length === 2)).toBe(true)

  // かんらんしゃ・ふうしゃ・ふんすい・けむり・プロペラ・とうだい・メリーゴーランド・ロケット・ジェットコースター・すいぞくかんの さかな・ようちえんの ぶらんこ・
  // おんせんの ゆげ・コーヒーカップ・シーソーが うごく。
  expect(model.ticks).toHaveLength(25)
  for (const id of ['ferris', 'windmill', 'fountain', 'factory', 'heliport', 'lighthouse', 'merry', 'rocket', 'coaster', 'aquarium', 'kindergarten', 'onsen', 'teacup', 'seesaw', 'watermill', 'turtle', 'duck', 'sailboat', 'buoy', 'hand-pump', 'beach-crab', 'seagull', 'beach-shower', 'beehive', 'barbershop']) {
    expect(model.root.getObjectByName(`${id}-motion`), id).toBeDefined()
  }
  const beam = model.root.getObjectByName('seesaw-motion')!.children[0]
  const wheel = model.root.getObjectByName('ferris-motion')!.children[0]
  const blades = model.root.getObjectByName('windmill-motion')!.children[0]
  model.ticks.forEach((tick) => tick(0))
  const millWheel = model.root.getObjectByName('watermill-motion')!.children[0]
  const initialRotation = millWheel.rotation.z
  const duck = model.root.getObjectByName('duck-motion')!.children[0]
  const sailboat = model.root.getObjectByName('sailboat-motion')!.children[0]
  const buoy = model.root.getObjectByName('buoy-motion')!.children[0]
  const pumpPivot = model.root.getObjectByName('hand-pump-motion')!
  const pumpPosition = pumpPivot.position.clone()
  const crab = model.root.getObjectByName('beach-crab-motion')!.children[0]
  const gullHead = model.root.getObjectByName('seagull-motion')!.children[0]
  const bee = model.root.getObjectByName('beehive-motion')!.children[0]
  const initialBeePosition = bee.position.clone()
  const drops = model.root.getObjectByName('beach-shower-motion')!.children[0] as THREE.InstancedMesh
  const dropMatrix = new THREE.Matrix4()
  drops.getMatrixAt(0, dropMatrix)
  const initialDropHeight = dropMatrix.elements[13]
  const initialGullAngle = gullHead.rotation.y
  const initialCrabX = crab.position.x
  const initialHandleAngle = pumpPivot.children[0].rotation.z
  const initialBuoyHeight = buoy.position.y
  const initialRoll = sailboat.rotation.z
  const initialHeight = duck.position.y
  const initialTilt = beam.rotation.z
  const before = [wheel.rotation.z, blades.rotation.z]
  const pole = model.root.getObjectByName('barbershop-motion')!.children[0]
  const initialPoleAngle = pole.rotation.y
  model.ticks.forEach((tick) => tick(2.5))
  expect(pole.rotation.y).not.toBe(initialPoleAngle)
  expect(bee.position.distanceTo(initialBeePosition)).toBeGreaterThan(0.01)
  expect(Math.hypot(bee.position.x, bee.position.z)).toBeCloseTo(0.33)
  expect(millWheel.rotation.z).not.toBeCloseTo(initialRotation, 6)
  drops.getMatrixAt(0, dropMatrix)
  expect(dropMatrix.elements[13]).not.toBeCloseTo(initialDropHeight, 6)
  for (let i = 0; i < drops.count; i++) {
    drops.getMatrixAt(i, dropMatrix)
    expect(dropMatrix.elements[13]).toBeGreaterThan(0.045)
    expect(dropMatrix.elements[13]).toBeLessThan(0.6)
  }
  expect(gullHead.rotation.y).not.toBeCloseTo(initialGullAngle, 6)
  expect(crab.position.x).not.toBeCloseTo(initialCrabX, 6)
  expect(Math.abs(crab.position.x)).toBeLessThanOrEqual(0.12)
  expect(pumpPivot.position).toEqual(pumpPosition)
  expect(pumpPivot.children[0].rotation.z).not.toBeCloseTo(initialHandleAngle, 6)
  expect(buoy.position.y).not.toBeCloseTo(initialBuoyHeight, 6)
  expect(sailboat.rotation.z).not.toBeCloseTo(initialRoll, 6)
  expect(duck.position.y).not.toBeCloseTo(initialHeight, 6)
  expect(beam.rotation.z).not.toBeCloseTo(initialTilt, 6)
  expect([wheel.rotation.z, blades.rotation.z]).not.toEqual(before)
  const [handle, stream] = pumpPivot.children
  const flowing = new Set<boolean>()
  for (let step = 0; step < 12; step++) {
    const seconds = step / 3
    model.ticks.forEach((tick) => tick(seconds - 0.001))
    const previousAngle = handle.rotation.z
    model.ticks.forEach((tick) => tick(seconds))
    if (Math.abs(handle.rotation.z - previousAngle) < 0.00001) continue
    expect(stream.visible).toBe(handle.rotation.z < previousAngle)
    flowing.add(stream.visible)
  }
  expect(flowing.size).toBe(2)
  model.dispose()
})

it.each(['sand', 'water'] as const)('animates a swim ring only when floating on water (%s)', (ground) => {
  const index = at(5, 5)
  const surface = applyTool(createEmptyTown(), index, ground)
  const model = buildTownModel(applyTool(surface, index, 'swim-ring'))
  const motion = model.root.getObjectByName('swim-ring-motion')
  if (ground === 'water') {
    const ring = motion!.children[0]
    model.ticks.forEach((tick) => tick(0))
    const height = ring.position.y
    model.ticks.forEach((tick) => tick(1))
    expect(ring.position.y).not.toBeCloseTo(height, 6)
  } else {
    expect(motion).toBeUndefined()
  }
  model.dispose()
})

it('lights both rows of the departure display at night', () => {
  const model = buildTownModel(applyTool(createEmptyTown(), at(5, 5), 'departure-board'))
  for (const kind of ['displayAmber', 'displayGreen'] as const) {
    const display = model.kit.glow(kind) as THREE.MeshStandardMaterial
    expect(meshes(model.root).some((mesh) => mesh.material === display)).toBe(true)
    model.setNight(1)
    expect(display.emissiveIntensity).toBeGreaterThan(0)
    model.setNight(0)
    expect(display.emissiveIntensity).toBe(0)
  }
  model.dispose()
})

it.each(['star-chart', 'phone-booth', 'shopping-arch'] as const)('brightens the light on a standalone %s at night', (part) => {
  const model = buildTownModel(applyTool(createEmptyTown(), at(5, 5), part))
  const light = model.kit.glow('bulb') as THREE.MeshStandardMaterial
  expect(meshes(model.root).some((mesh) => mesh.material === light)).toBe(true)
  model.setNight(0)
  const daylight = light.emissiveIntensity
  model.setNight(1)
  expect(light.emissiveIntensity).toBeGreaterThan(daylight)
  model.setNight(0)
  expect(light.emissiveIntensity).toBe(daylight)
  model.dispose()
})

it('lights windows and street lamps at night, but not in houses without a road', () => {
  const model = buildTownModel(everythingTown())
  const materials = new Set(meshes(model.root).map((mesh) => mesh.material as THREE.Material))
  const lit = model.kit.glow('window') as THREE.MeshLambertMaterial
  const dark = model.kit.glow('windowOff') as THREE.MeshLambertMaterial
  expect(materials.has(lit)).toBe(true)
  expect(materials.has(dark)).toBe(true)
  expect(materials.has(model.pool)).toBe(true)

  model.setNight(0)
  expect(lit.emissiveIntensity).toBe(0)
  expect(model.pool.visible).toBe(false)
  model.setNight(1)
  expect(lit.emissiveIntensity).toBeGreaterThan(1)
  expect(dark.emissiveIntensity).toBe(0)
  expect(model.pool.visible).toBe(true)
  expect(model.pool.opacity).toBeGreaterThan(0.3)
  model.dispose()
})

it('frees every geometry and material when it is thrown away', () => {
  const geometryDispose = vi.spyOn(THREE.BufferGeometry.prototype, 'dispose')
  const materialDispose = vi.spyOn(THREE.Material.prototype, 'dispose')
  const instancedDispose = vi.spyOn(THREE.InstancedMesh.prototype, 'dispose')
  const model = buildTownModel(everythingTown())
  const used = meshes(model.root)
  const geometries = new Set(used.map((mesh) => mesh.geometry))
  const materials = new Set(used.map((mesh) => mesh.material as THREE.Material))
  const instanced = used.filter((mesh) => (mesh as THREE.InstancedMesh).isInstancedMesh)
  expect(instanced.length).toBeGreaterThan(0)
  geometryDispose.mockClear()
  materialDispose.mockClear()
  instancedDispose.mockClear()

  model.dispose()
  const freedGeometries = new Set(geometryDispose.mock.contexts)
  const freedMaterials = new Set(materialDispose.mock.contexts)
  const freedInstanced = new Set(instancedDispose.mock.contexts)
  for (const geometry of geometries) expect(freedGeometries.has(geometry)).toBe(true)
  for (const material of materials) expect(freedMaterials.has(material)).toBe(true)
  for (const mesh of instanced) expect(freedInstanced.has(mesh)).toBe(true)
  expect(model.root.children).toHaveLength(0)
})

it('draws buildings placed bigger at the bigger size, centred on their cells', () => {
  const small = buildTownModel(applyTool(createEmptyTown(), at(4, 4), 'house'))
  const big = buildTownModel(applyTool(createEmptyTown(), at(4, 4), 'house', 3))
  const height = (model: ReturnType<typeof buildTownModel>) => new THREE.Box3().setFromObject(model.root.getObjectByName('town-static')!).max.y
  expect(height(big)).toBeGreaterThan(height(small) * 2.5)
  small.dispose()
  big.dispose()
})

it('shares vertices in large static meshes and can address vertices past the 16-bit limit', () => {
  const kit = new TownKit()
  // 1まい 33,124 ちょうてん。2まいめの おわりは 16 ビットでは あらわせない。
  const plane = kit.own(new THREE.PlaneGeometry(1, 1, 181, 181))
  kit.place(plane, '#ff0000', new THREE.Matrix4())
  kit.place(plane, '#0000ff', new THREE.Matrix4().makeTranslation(2, 0, 0))
  const [mesh] = kit.merge()
  const vertices = plane.attributes.position.count
  const { position, color } = mesh.geometry.attributes
  expect(position.count).toBe(2 * vertices)
  expect(mesh.geometry.index!.array.at(-1)).toBe(vertices + plane.index!.array.at(-1)!)
  expect(position.getX(vertices)).toBeCloseTo(position.getX(0) + 2)
  expect([color.getX(0), color.getZ(vertices)]).toEqual([1, 1])
  kit.dispose()
})

it('keeps the water surface, riverbanks and outside edges pickable with the ground batched', () => {
  const sand: Town = createEmptyTown().map(() => ({ ground: 'sand', part: null }))
  const model = buildTownModel(applyTool(sand, at(COLS / 2, ROWS / 2), 'water'))
  const hit = (from: THREE.Vector3, direction: THREE.Vector3) =>
    new THREE.Raycaster(from, direction).intersectObject(model.root)[0]?.point
  const down = new THREE.Vector3(0, -1, 0)
  expect(hit(new THREE.Vector3(0.5, 1, 0.5), down)?.y).toBeCloseTo(-0.04)
  expect(hit(new THREE.Vector3(2.5, 1, 0.5), down)?.y).toBeCloseTo(0)
  expect(hit(new THREE.Vector3(0.5, -0.02, 0.5), new THREE.Vector3(1, 0, 0))?.x).toBeCloseTo(1)
  expect(hit(new THREE.Vector3(-COLS / 2 - 1, -0.05, 0.5), new THREE.Vector3(1, 0, 0))?.x).toBeCloseTo(-COLS / 2)
  model.dispose()
})

it('splits large static paint meshes into spatial chunks so off-screen areas can be frustum-culled', () => {
  const model = buildTownModel(createMapTown('city'))
  const statics = model.root.getObjectByName('town-static')!
  const paintMeshes = (statics.children as THREE.Mesh[]).filter(
    (mesh) => (mesh.material as THREE.MeshLambertMaterial).vertexColors && mesh.castShadow,
  )
  // 48×48 を 3×3 の くぎりに わけるので、くぎりごとの ばうんじんぐきゅうは ちず ぜんたい（はんけい ~34）より ちいさい。
  expect(paintMeshes.length).toBeGreaterThan(1)
  expect(paintMeshes.length).toBeLessThanOrEqual(9)
  for (const mesh of paintMeshes) {
    expect(mesh.frustumCulled).toBe(true)
    expect(mesh.geometry.boundingSphere).not.toBeNull()
    expect(mesh.geometry.boundingSphere!.radius).toBeLessThan(20)
  }
  model.dispose()
})

it.each(MAPS.map((map) => [map.id]))('keeps the %s map light to draw: few meshes for the whole town', (id) => {
  const model = buildTownModel(createMapTown(id))
  // まち ぜんぶ（3×3 くぎり・うごく もの・ふみきりの ランプ を ふくむ）でも Mesh は すくない。
  expect(meshCount(model.root)).toBeLessThan(80)
  model.dispose()
})

it('keeps framed windows visible on all four sides with a smaller vertex budget than solid boxes', () => {
  const kit = new TownKit()
  const frame = kit.windowFrame()
  const glass = kit.plane()
  expect(frame.attributes.position.count + glass.attributes.position.count).toBeLessThan(kit.box().attributes.position.count)
  expect(frame.index!.count + glass.index!.count).toBeLessThan(kit.box().index!.count)
  kit.dispose()

  const model = buildTownModel(applyTool(createEmptyTown(), at(COLS / 2, ROWS / 2), 'tower'))
  const windows = meshes(model.root).find((mesh) => mesh.material === model.kit.glow('windowOff'))!
  for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const origin = new THREE.Vector3(0.5 + x + z * 0.1, 0.32, 0.5 + z + x * 0.1)
    const ray = new THREE.Raycaster(origin, new THREE.Vector3(-x, 0, -z))
    expect(ray.intersectObject(windows)[0].distance).toBeCloseTo(0.76)
  }
  model.dispose()
})

it.each(['car', 'train'] as const)('batches the detailed %s without extra draw calls', (kind) => {
  const kit = new TownKit()
  const vehicle = vehicleModel(kit, kind, 0)
  expect(meshCount(vehicle)).toBeLessThanOrEqual(kind === 'car' ? 5 : 4)
  const bounds = new THREE.Box3().setFromObject(vehicle)
  expect(bounds.min.y).toBeCloseTo(0)
  expect(bounds.max.y).toBeCloseTo(kind === 'car' ? 0.161 : 0.332)
  kit.dispose()
})

it('joins the snow and rock along the same uneven ridge', () => {
  const kit = new TownKit()
  const ridge = (snow: boolean) => {
    const points = kit.mountain(snow).attributes.position
    const heights = new Set<number>()
    const vertices = new Set<string>()
    for (let i = 0; i < points.count; i++) {
      const y = points.getY(i)
      if (y > 0 && y < 1) {
        heights.add(y)
        vertices.add([points.getX(i), y, points.getZ(i)].join(','))
      }
    }
    expect(heights.size).toBeGreaterThan(1)
    return vertices
  }
  expect(ridge(true)).toEqual(ridge(false))
  kit.dispose()
})
