import * as T from 'three'
import type { Weapon } from './match'

// 中心、刃の半幅、厚み。進行方向に沿って断面を回し、稜線を残してつなぐ。
type Section = [x: number, y: number, z: number, width: number, depth: number]
const profile = [
  [1, 0, 0.95],
  [0.64, 0.64, 0.46],
  [0, 1, 0.46],
  [-0.64, 0.64, 0.95],
  [-1, 0, 0.65],
  [-0.6, -0.62, 0.28],
  [0, -1, 0.28],
  [0.6, -0.62, 0.65],
]

function blade(sections: Section[], horizontal = false) {
  const centers = sections.map(([x, y, z]) => new T.Vector3(x, y, z))
  const positions: number[] = []
  const colors: number[] = []
  const indices: number[] = []
  const stride = profile.length * 2
  sections.forEach(([, , , width, depth], i) => {
    const center = centers[i]
    const axis = (centers[i + 1] ?? center)
      .clone()
      .sub(centers[i - 1] ?? center)
      .normalize()
    const across = horizontal ? axis.clone().cross(new T.Vector3(0, 1, 0)) : new T.Vector3(1, 0, 0)
    const up = across.clone().cross(axis).normalize()
    across.crossVectors(axis, up).normalize()
    // 隣り合う面で頂点を分け、刃先方向だけ法線を滑らかにする。
    profile.forEach((edge, j) => {
      const k = positions.length / 3
      for (const [u, v] of [edge, profile[(j + 1) % profile.length]]) {
        const point = center
          .clone()
          .addScaledVector(across, u * width)
          .addScaledVector(up, v * depth)
        positions.push(...point.toArray())
        colors.push(edge[2], edge[2], edge[2])
      }
      if (i) indices.push(k - stride, k, k - stride + 1, k - stride + 1, k, k + 1)
    })
  })
  // 根元と先端も閉じ、裏側から見たときに穴が開かないようにする。
  const end = (sections.length - 1) * stride
  for (let j = 2; j < stride - 2; j += 2) {
    indices.push(0, j, j + 2, end, end + j + 2, end + j)
  }
  const shape = new T.BufferGeometry()
  shape.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  shape.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  shape.setIndex(indices)
  shape.computeVertexNormals()
  return shape
}

export function blades(weapon: Weapon) {
  const parts: T.BufferGeometry[] = []
  if (weapon === 'jaws') {
    for (const s of [-1, 1]) {
      parts.push(
        blade(
          [
            [0.42 * s, 0.52, -0.68, 0.13, 0.12],
            [0.57 * s, 0.51, -0.98, 0.19, 0.14],
            [0.63 * s, 0.53, -1.26, 0.16, 0.11],
            [0.59 * s, 0.58, -1.53, 0.13, 0.09],
            [0.4 * s, 0.65, -1.73, 0.09, 0.065],
            [0.13 * s, 0.76, -1.81, 0.004, 0.004],
          ],
          true,
        ),
      )
      for (const [z, y, length] of [
        [-1.14, 0.52, 0.36],
        [-1.38, 0.56, 0.28],
      ]) {
        parts.push(
          blade(
            [
              [0.6 * s, y, z, 0.1, 0.08],
              [0.43 * s, y, z - 0.02, 0.085, 0.055],
              [(0.6 - length) * s, y + 0.045, z - 0.12, 0.004, 0.004],
            ],
            true,
          ),
        )
      }
    }
  } else if (weapon === 'pincer') {
    parts.push(
      blade([
        [0, 0.78, -0.25, 0.22, 0.18],
        [0, 1.17, -0.57, 0.22, 0.21],
        [0, 1.39, -0.96, 0.16, 0.17],
        [0, 1.41, -1.31, 0.12, 0.13],
        [0, 1.28, -1.62, 0.08, 0.09],
        [0, 0.98, -1.85, 0.004, 0.004],
      ]),
      blade([
        [0, 0.41, -0.78, 0.17, 0.13],
        [0, 0.33, -1.2, 0.15, 0.13],
        [0, 0.39, -1.56, 0.1, 0.11],
        [0, 0.73, -1.86, 0.004, 0.004],
      ]),
    )
    for (const z of [-1, -1.32]) {
      parts.push(
        blade([
          [0, 1.36, z, 0.08, 0.1],
          [0, 1.1, z + 0.07, 0.004, 0.004],
        ]),
      )
    }
  } else if (weapon === 'scythes') {
    // 両腕を外へ振り上げ、幅広の鎌を内側へ折り返す。
    for (const s of [-1, 1]) {
      parts.push(
        blade([
          [0.53 * s, 0.55, -0.84, 0.12, 0.11],
          [0.77 * s, 0.9, -0.93, 0.1, 0.1],
          [0.94 * s, 1.28, -1.04, 0.16, 0.15],
          [0.91 * s, 1.36, -1.27, 0.13, 0.17],
          [0.75 * s, 1.16, -1.51, 0.1, 0.21],
          [0.52 * s, 0.82, -1.68, 0.07, 0.12],
          [0.24 * s, 0.55, -1.74, 0.004, 0.004],
        ]),
      )
    }
  } else if (weapon === 'trident') {
    // 低い中央の角と、肩から前へ張り出す左右の角。
    parts.push(
      blade([
        [0, 0.77, -0.76, 0.19, 0.15],
        [0, 0.82, -1.2, 0.16, 0.12],
        [0, 0.92, -1.58, 0.11, 0.1],
        [0, 1.15, -1.9, 0.004, 0.004],
      ]),
    )
    for (const s of [-1, 1]) {
      parts.push(
        blade([
          [0.38 * s, 0.67, -0.39, 0.17, 0.16],
          [0.62 * s, 1.03, -0.67, 0.18, 0.18],
          [0.68 * s, 1.22, -1.08, 0.135, 0.14],
          [0.57 * s, 1.28, -1.43, 0.09, 0.09],
          [0.36 * s, 1.45, -1.72, 0.004, 0.004],
        ]),
      )
    }
  } else {
    parts.push(
      blade([
        [0, 0.62, -0.69, 0.21, 0.17],
        [0, 0.84, -1.06, 0.18, 0.16],
        [0, 1.11, -1.27, 0.135, 0.12],
        [0, 1.26, -1.34, 0.16, 0.09],
        [0, 1.35, -1.37, 0.004, 0.004],
      ]),
    )
    for (const s of [-1, 1]) {
      parts.push(
        blade([
          [0.035 * s, 1.16, -1.29, 0.09, 0.09],
          [0.18 * s, 1.32, -1.37, 0.14, 0.105],
          [0.35 * s, 1.45, -1.44, 0.105, 0.085],
          [0.46 * s, 1.71, -1.52, 0.004, 0.004],
        ]),
      )
    }
  }
  return parts
}
