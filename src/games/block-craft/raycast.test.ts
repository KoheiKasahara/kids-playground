import * as THREE from 'three'
import { expect, it, vi } from 'vitest'
import { blockShape, hitBlock } from './raycast'
import { undoChanges, createWorld, materialDef, World, type Block, type Position } from './world'

function legacyRaycast(blocks: readonly Block[]) {
  const geometry = new THREE.BoxGeometry(0.97, 0.97, 0.97)
  const material = new THREE.MeshBasicMaterial()
  const mesh = new THREE.InstancedMesh(geometry, material, blocks.length)
  const matrix = new THREE.Matrix4()
  blocks.forEach(({ x, y, z, material }, index) => {
    const { width, depth, height, offsetX, offsetZ } = blockShape(materialDef(material))
    if (width !== 1 || depth !== 1 || height !== 1) matrix.makeScale(width, height, depth).setPosition(x + offsetX, y - 0.485 * (1 - height), z + offsetZ)
    else matrix.makeTranslation(x, y, z)
    mesh.setMatrixAt(index, matrix)
  })
  return {
    cast(origin: THREE.Vector3, direction: THREE.Vector3, far = Infinity) {
      const hit = new THREE.Raycaster(origin, direction, 0, far).intersectObject(mesh)[0]
      if (!hit) return null
      const { x, y, z } = blocks[hit.instanceId!]
      const normal = hit.face!.normal
      return { position: { x, y, z }, distance: hit.distance, normal: { x: normal.x || 0, y: normal.y || 0, z: normal.z || 0 } }
    },
    dispose() { mesh.dispose(); material.dispose(); geometry.dispose() },
  }
}

it('matches Three front faces, angles, plants, low and thin blocks, translucent boxes, gaps and the reach limit', () => {
  const world = createWorld()
  const blocks = [...world.blocks(), { x: 8, y: 7, z: 8, material: 'glass' } as const, { x: 9, y: 7, z: 8, material: 'ice' } as const,
    { x: 12, y: 7, z: 12, material: 'ladder_east' } as const, { x: 13, y: 7, z: 12, material: 'ladder_south' } as const,
    { x: 4, y: 3, z: 4, material: 'bed' } as const, { x: 5, y: 3, z: 4, material: 'torch' } as const, { x: 6, y: 3, z: 4, material: 'cake' } as const]
  const grid = new World(world, blocks)
  const legacy = legacyRaycast(blocks)
  const compare = (from: Position, toward: Position, far = Infinity) => {
    const origin = new THREE.Vector3(from.x, from.y, from.z)
    const direction = new THREE.Vector3(toward.x, toward.y, toward.z).normalize()
    const expected = legacy.cast(origin, direction, far)
    const actual = hitBlock(grid, origin, direction, far)
    if (!expected) expect(actual).toBeNull()
    else {
      expect(actual?.position).toEqual(expected.position)
      expect(actual?.normal).toEqual(expected.normal)
      expect(actual?.distance).toBeCloseTo(expected.distance, 6)
    }
  }
  try {
    compare({ x: 8.49, y: 10, z: 8 }, { x: 0, y: -1, z: 0 })
    compare({ x: 8, y: 10, z: 8 }, { x: 0, y: -1, z: 0 }) // top, glass
    compare({ x: 8, y: 4, z: 8 }, { x: 0, y: 1, z: 0 }) // underside
    compare({ x: 8, y: 7, z: 8 }, { x: 0, y: 1, z: 0 }) // inside, front faces only
    compare({ x: 15, y: 7, z: 8 }, { x: -1, y: 0, z: 0 }) // side, ice
    compare({ x: 9, y: 7, z: 10 }, { x: -1, y: 0, z: -2 }) // diagonal
    compare({ x: 7, y: 8, z: 7 }, { x: 1, y: -1, z: 1 }) // corner
    compare({ x: 6, y: 10, z: 9 }, { x: 0, y: -1, z: 0 }) // flower
    compare({ x: 6.35, y: 10, z: 9 }, { x: 0, y: -1, z: 0 }) // beside flower
    compare({ x: 4, y: 10, z: 4 }, { x: 0, y: -1, z: 0 }) // top of the low bed
    compare({ x: 11.58, y: 11, z: 12 }, { x: 0, y: -1, z: 0 }) // on a wall-mounted ladder
    compare({ x: 12.28, y: 11, z: 12 }, { x: 0, y: -1, z: 0 }) // beside the turned ladder
    compare({ x: 13.28, y: 11, z: 12 }, { x: 0, y: -1, z: 0 }) // on the wide face
    compare({ x: 0, y: 3.1, z: 4 }, { x: 1, y: 0, z: 0 }) // over the bed, into the thin torch
    compare({ x: 0, y: 2.8, z: 4 }, { x: 1, y: 0, z: 0 }) // side of the bed
    compare({ x: 6.45, y: 10, z: 4 }, { x: 0, y: -1, z: 0 }) // beside the narrow cake
    compare({ x: 8, y: 16, z: 8 }, { x: 0, y: -1, z: 0 }, 7)
    compare({ x: 8, y: 14, z: 8 }, { x: 0, y: -1, z: 0 }, 7)
    let seed = 321
    const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32
    for (let i = 0; i < 128; i++) {
      compare({ x: random() * 30 - 7, y: 8 + random() * 12, z: random() * 30 - 7 },
        { x: random() - 0.5, y: -0.5, z: random() - 0.5 })
    }
  } finally { legacy.dispose() }
})

it('visits the same cells for a fixed local ray even with more terrain outside its reach', () => {
  const counts = [16, 64, 128].map(size => {
    const world = createWorld({ size, height: 24 })
    const visits = vi.spyOn(world, 'codeAt')
    const hit = hitBlock(world, { x: 5, y: 8, z: size - 1 }, { x: 0, y: -1, z: 0 }, 7)
    expect(hit?.position.y).toBe(2)
    return visits.mock.calls.length
  })
  expect(counts).toEqual([7, 7, 7])
})

it('can see a block through diagonal gaps even when all six neighbors are opaque', () => {
  const center = { x: 8, y: 5, z: 8 }
  const blocks: Block[] = [{ ...center, material: 'gold' }]
  for (const axis of ['x', 'y', 'z'] as const) for (const side of [-1, 1]) {
    blocks.push({ ...center, [axis]: center[axis] + side, material: 'stone' })
  }
  const world = new World({ size: 64, height: 12 }, blocks)
  const origin = new THREE.Vector3(10, 7, 8)
  const direction = new THREE.Vector3(-1, -1, 0).normalize()
  const legacy = legacyRaycast(blocks)
  try {
    expect(legacy.cast(origin, direction)?.position).toEqual(center)
    expect(hitBlock(world, origin, direction)?.position).toEqual(center)
  } finally { legacy.dispose() }
})

it('picks the ladder close to its wall and leaves space in front of it clear', () => {
  const world = new World({ size: 16, height: 12 }, [
    { x: 4, y: 2, z: 4, material: 'ladder_1' }, { x: 5, y: 2, z: 4, material: 'stone' },
  ])
  const front = hitBlock(world, { x: 2, y: 2, z: 4 }, { x: 1, y: 0, z: 0 })
  expect(front?.position).toEqual({ x: 4, y: 2, z: 4 })
  expect(front?.distance).toBeCloseTo(2.38)
  expect(hitBlock(world, { x: 4, y: 5, z: 4 }, { x: 0, y: -1, z: 0 })).toBeNull()
})

it('picks the upright wire from the side and can reach the floor through an unwired corner', () => {
  const grid = new World({ size: 16, height: 12 }, [
    { x: 4, y: 1, z: 4, material: 'stone' },
    { x: 4, y: 2, z: 4, material: 'redstone_wire' },
    { x: 4, y: 3, z: 4, material: 'redstone_wire' },
  ])
  expect(hitBlock(grid, { x: 2, y: 2, z: 4 }, { x: 1, y: 0, z: 0 })?.position).toEqual({ x: 4, y: 2, z: 4 })
  expect(hitBlock(grid, { x: 4.35, y: 5, z: 4.35 }, { x: 0, y: -1, z: 0 })?.position).toEqual({ x: 4, y: 1, z: 4 })
})

it('picks only connected glass, including corners, and follows wall removal and undo', () => {
  const at = { x: 8, y: 5, z: 8 }
  const grid = new World({ size: 32, height: 12 }, [
    { ...at, material: 'blue_glass_pane' }, { ...at, x: 9, material: 'red_glass_pane' },
    { ...at, z: 9, material: 'plank' }, { ...at, z: 7, material: 'water' },
  ])
  const fromAbove = (dx: number, dz: number) => hitBlock(grid,
    { x: at.x + dx, y: 7, z: at.z + dz }, { x: 0, y: -1, z: 0 }, 2)?.position
  expect(fromAbove(0.43, 0)).toEqual(at)
  expect(fromAbove(0, 0.43)).toEqual(at)
  expect(fromAbove(0.3, 0.3)).toBeUndefined()
  expect(fromAbove(0, -0.42)).toBeUndefined()
  expect(fromAbove(-0.43, 0)).toBeUndefined()
  const changes = grid.change(write => write({ ...at, z: 9 }, 0))
  expect(fromAbove(0, 0.43)).toBeUndefined()
  expect(fromAbove(0, 0)).toEqual(at)
  undoChanges(grid, changes)
  expect(fromAbove(0, 0.43)).toEqual(at)
})

it('picks a potted blossom above its clay rim while allowing a ray over an empty pot', () => {
  const at = { x: 8, y: 5, z: 8 }, ray = { x: 0, y: 0, z: -1 }
  const world = new World({ size: 16, height: 12 }, [
    { ...at, material: 'potted_poppy' }, { ...at, x: 9, material: 'flower_pot' },
  ])
  const cast = (x: number, y: number) => hitBlock(world, { x, y, z: 10 }, ray, 3)?.position
  expect(cast(8, 5.25)).toEqual(at)
  expect(cast(9, 5.25)).toBeUndefined()
  expect(cast(9, 4.7)).toEqual({ ...at, x: 9 })
})
