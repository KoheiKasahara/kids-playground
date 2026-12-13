import * as THREE from 'three'
import type { Fish } from './fishing'
import { BLOCK_WIDTH } from './raycast'
import { blockPixels, TEXTURE_SIZE } from './textures'

/** 魚のドット絵の輪郭だけを押し出し、横からも上からも一匹の魚に見えるようにする。 */
export function fishMesh(fish: Fish) {
  const pixels = blockPixels(fish), size = TEXTURE_SIZE
  const depth = fish === 'cooked_cod' || fish === 'cooked_salmon' ? 0.055 : 0.13
  const positions: number[] = [], uvs: number[] = [], indices: number[] = []
  type Vertex = [number, number, number]
  function face(corners: Vertex[], colorAt?: [number, number]) {
    const first = positions.length / 3
    for (const [x, y, z] of corners) {
      positions.push((x / size - 0.5) * BLOCK_WIDTH, (y / size - 0.5) * BLOCK_WIDTH, z)
      uvs.push((colorAt?.[0] ?? x) / size, (colorAt?.[1] ?? y) / size)
    }
    indices.push(first, first + 1, first + 2, first, first + 2, first + 3)
  }
  face([[0, 0, depth], [size, 0, depth], [size, size, depth], [0, size, depth]])
  face([[size, 0, -depth], [0, 0, -depth], [0, size, -depth], [size, size, -depth]])
  const filled = (x: number, y: number) => x >= 0 && y >= 0 && x < size && y < size && pixels[(x + y * size) * 4 + 3] !== 0
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    if (!filled(x, y)) continue
    const edge = (ax: number, ay: number, bx: number, by: number) =>
      face([[ax, ay, -depth], [bx, by, -depth], [bx, by, depth], [ax, ay, depth]], [x + 0.5, y + 0.5])
    if (!filled(x, y - 1)) edge(x, y, x + 1, y)
    if (!filled(x + 1, y)) edge(x + 1, y, x + 1, y + 1)
    if (!filled(x, y + 1)) edge(x + 1, y + 1, x, y + 1)
    if (!filled(x - 1, y)) edge(x, y + 1, x, y)
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}
