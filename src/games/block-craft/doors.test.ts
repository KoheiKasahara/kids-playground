import * as THREE from 'three'
import { expect, it } from 'vitest'
import { doorCells, doorPanel } from './doors'
import { BLOCK_WIDTH, hitBlock } from './raycast'
import { createBlockGeometries, createTerrainMeshes } from './terrainMeshes'
import { touchHint } from './touchables'
import { createWorld, DEFAULT_WORLD, editWorld, materialCode, MATERIALS, toggleDoor, toggleLever, undoChanges, walk, World, type Material, type Position } from './world'

const wall = (xs: readonly number[], ys: readonly number[], zs: readonly number[]) =>
  xs.flatMap(x => ys.flatMap(y => zs.map(z => ({ x, y, z }))))
function build(cells: readonly Position[], material: Material, dims = DEFAULT_WORLD) {
  const world = createWorld(dims)
  world.change(write => { for (const cell of cells) write(cell, materialCode(material)) })
  return world
}
/** えがいた ドアの はこ（ちゅうしんと おおきさ）。 */
function drawn(world: World) {
  const scene = new THREE.Scene(), geometries = createBlockGeometries()
  const materials = MATERIALS.map(() => new THREE.MeshBasicMaterial())
  const terrain = createTerrainMeshes(scene, geometries.forMaterial, materials)
  const boxes = () => {
    terrain.update(world)
    return scene.children.flatMap(group => (group.children as THREE.InstancedMesh[]).filter(mesh => MATERIALS[materials.indexOf(mesh.material as THREE.MeshBasicMaterial)].id.includes('door')).flatMap(mesh =>
      Array.from({ length: mesh.count }, (_, i) => {
        const matrix = new THREE.Matrix4(), at = new THREE.Vector3(), size = new THREE.Vector3()
        mesh.getMatrixAt(i, matrix)
        matrix.decompose(at, new THREE.Quaternion(), size)
        return [...at.toArray(), ...size.multiplyScalar(BLOCK_WIDTH).toArray()].map(value => Math.round(value * 100) / 100)
      })))
  }
  return { boxes, dispose() { terrain.dispose(); geometries.dispose(); materials.forEach(m => m.dispose()) } }
}

it('opens an iron door by touch as well as by a lever, and keeps the hand-made state until the signal changes', () => {
  const door = { x: 5, y: 3, z: 5 }, lever = { x: 4, y: 3, z: 5 }
  const world = build([door], 'iron_door')
  expect(touchHint('iron_door', 'stone')).toBe('🚪 あける・しめる')
  toggleDoor(world, door)
  expect(world.materialAt(door)).toBe('iron_door_open')
  expect(walk(world, { ...door, z: 4 }, { x: 0, z: 1 })).toEqual(door)
  // ひらいた まま ほぞんしても、よみなおしで しまらない
  expect(new World(DEFAULT_WORLD, world.blocks()).materialAt(door)).toBe('iron_door_open')
  toggleDoor(world, door)
  expect(world.materialAt(door)).toBe('iron_door')
  editWorld(world, lever, 'lever', 'place')
  toggleLever(world, lever)
  expect(world.materialAt(door)).toBe('iron_door_open_powered')
  toggleDoor(world, door)
  expect(world.materialAt(door)).toBe('iron_door_powered')
  toggleLever(world, lever)
  expect(world.materialAt(door)).toBe('iron_door')
})

it('closes an iron door saved open by a circuit before touch support when its lever is turned off', () => {
  const door = { x: 5, y: 3, z: 5 }, lever = { x: 4, y: 3, z: 5 }
  const blocks = [...createWorld().blocks(), { ...door, material: 'iron_door_open' as const }, { ...lever, material: 'lever_on' as const }]
  const world = new World(DEFAULT_WORLD, blocks)
  toggleLever(world, lever)
  expect(world.materialAt(door)).toBe('iron_door')
})

it.each(['door', 'iron_door', 'copper_door'] as const)('moves joined %s blocks as one big door in either direction, and undoes it at once', kind => {
  for (const cells of [wall([4, 5, 6], [3, 4], [8]), wall([8], [3, 4], [4, 5, 6])]) {
    const world = build(cells, kind)
    const other = { x: 1, y: 3, z: 1 }
    editWorld(world, other, kind, 'place')
    const states = () => new Set(cells.map(cell => world.materialAt(cell)))
    const changes = toggleDoor(world, cells[3])
    expect(changes).toHaveLength(6)
    expect(states()).toEqual(new Set([`${kind}_open`]))
    expect(world.materialAt(other)).toBe(kind)
    undoChanges(world, changes)
    expect(states()).toEqual(new Set([kind]))
  }
})

it('opens the whole big door when a signal reaches only one of its blocks', () => {
  const cells = wall([5, 6, 7], [3, 4], [8]), lever = { x: 4, y: 3, z: 8 }
  const world = build(cells, 'iron_door')
  editWorld(world, lever, 'lever', 'place')
  toggleLever(world, lever)
  expect(new Set(cells.map(cell => world.materialAt(cell)))).toEqual(new Set(['iron_door_open_powered']))
  toggleLever(world, lever)
  expect(new Set(cells.map(cell => world.materialAt(cell)))).toEqual(new Set(['iron_door']))
})

it('keeps different kinds, parallel rows and uneven steps as separate doors', () => {
  const world = build(wall([4, 5], [3, 4], [8, 9]), 'door')
  editWorld(world, { x: 6, y: 3, z: 8 }, 'copper_door', 'place')
  expect(doorCells(world, { x: 4, y: 3, z: 8 })).toHaveLength(4)
  expect(doorPanel(world, { x: 5, y: 4, z: 8 })).toEqual({ x: 4, y: 3, z: 8, width: 2, height: 2, axis: 'x', open: false })
  editWorld(world, { x: 4, y: 5, z: 8 }, 'door', 'place')
  expect(doorPanel(world, { x: 4, y: 5, z: 8 })).toMatchObject({ x: 4, y: 5, width: 1, height: 1 })
  expect(doorPanel(world, { x: 4, y: 3, z: 8 })).toMatchObject({ y: 3, width: 2, height: 2 })
  expect(doorCells(world, { x: 4, y: 5, z: 8 })).toHaveLength(5)
})

it('draws joined doors as one box across chunks, and redraws it when a far block is removed', () => {
  const cells = wall([14, 15, 16, 17], [3, 4], [8])
  const world = build(cells, 'door', { size: 64, height: 12 })
  const view = drawn(world)
  try {
    expect(view.boxes()).toEqual([[15.5, 3.5, 8, 3.97, 1.97, 0.97]])
    toggleDoor(world, cells[0])
    expect(view.boxes()).toEqual([[15.5, 3.5, 8, 3.97, 1.97, 0.97]])
    editWorld(world, [{ x: 17, y: 3, z: 8 }, { x: 17, y: 4, z: 8 }], 'door', 'remove')
    expect(view.boxes()).toEqual([[15, 3.5, 8, 2.97, 1.97, 0.97]])
  } finally { view.dispose() }
})

it('swings the leaves of a wide iron door to both ends, where a touch can close it again', () => {
  const cells = wall([8], [3, 4], [4, 5, 6])
  const world = build(cells, 'iron_door')
  toggleDoor(world, cells[0])
  const view = drawn(world)
  try {
    expect(view.boxes()).toEqual([[8, 3.5, 3.58, 0.97, 1.97, 0.15], [8, 3.5, 6.42, 0.97, 1.97, 0.15]])
  } finally { view.dispose() }
  const down = { x: 0, y: -1, z: 0 }
  expect(hitBlock(world, { x: 8, y: 9, z: 3.58 }, down)?.position).toEqual({ x: 8, y: 4, z: 4 })
  expect(hitBlock(world, { x: 8, y: 9, z: 6.42 }, down)?.position).toEqual({ x: 8, y: 4, z: 6 })
  expect(hitBlock(world, { x: 8, y: 9, z: 5 }, down)?.position.y).toBe(2)
})

it('turns a single open iron door to stand beside the wall it is set in', () => {
  const door = { x: 8, y: 3, z: 5 }
  const world = build([door], 'iron_door')
  expect(doorPanel(world, door)?.axis).toBe('x')
  for (const z of [4, 6]) editWorld(world, { ...door, z }, 'stone', 'place')
  expect(doorPanel(world, door)?.axis).toBe('z')
})
