import * as THREE from 'three'
import { BLOCK_WIDTH } from './raycast'

/** 四角い胴・肩・口縁と内側を一枚のメッシュにする。模様は四面に一つずつ。 */
export function potteryMesh() {
  const rings = [
    [-0.5, 0.39], [-0.41, 0.49], [0.21, 0.49], [0.33, 0.24], [0.39, 0.24],
    [0.39, 0.3], [0.5, 0.3], [0.5, 0.19], [0.32, 0.19], [0.32, 0],
  ]
  const corners = [[-1, -1], [-1, 1], [1, 1], [1, -1]]
  const positions: number[] = [], uv: number[] = []
  for (let i = 1; i < rings.length; i++) {
    for (let side = 0; side < 4; side++) {
      for (const [upper, right] of [[0, 0], [0, 1], [1, 1], [0, 0], [1, 1], [1, 0]]) {
        const [y, radius] = rings[i - 1 + upper]
        const [dx, dz] = corners[(side + right) % 4]
        positions.push(dx * radius * BLOCK_WIDTH, y * BLOCK_WIDTH, dz * radius * BLOCK_WIDTH)
        uv.push(0.5 + (right ? radius : -radius), y + 0.5)
      }
    }
  }
  for (const index of [0, 2, 1, 0, 3, 2]) {
    const [dx, dz] = corners[index]
    positions.push(dx * 0.39 * BLOCK_WIDTH, -0.5 * BLOCK_WIDTH, dz * 0.39 * BLOCK_WIDTH)
    uv.push(0.5 + dx * 0.39, 0.04)
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  geometry.computeVertexNormals()
  return geometry
}
