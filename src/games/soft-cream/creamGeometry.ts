import * as THREE from 'three'
import type { FlavorDef } from './data'
import type { CreamNode } from './creamSim'

/** 星型口金（スターチップ）のひだの数。 */
export const STAR_FLUTES = 7
/** 断面1周あたりの分割数（ひだの谷と山を滑らかに描く）。 */
export const RADIAL_SEGMENTS = STAR_FLUTES * 4
/** ひだの凹凸の強さ。 */
const FLUTE_DEPTH = 0.145

/**
 * クリームノード列から、星型断面の押し出し BufferGeometry を生成する。
 * 頂点カラーを使って単色のひだ陰影や、2色ミックスのねじれ模様を表現する。
 */
export function buildCreamGeometry(nodes: readonly CreamNode[], flavor: FlavorDef): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry()
  if (nodes.length < 2) {
    return geometry
  }

  const ringStride = RADIAL_SEGMENTS + 1
  const ringCount = nodes.length
  // 本体リング + 始端キャップ中心(1) + 終端キャップ中心(1)
  const vertexCount = ringCount * ringStride + 2
  const positions = new Float32Array(vertexCount * 3)
  const colors = new Float32Array(vertexCount * 3)

  const colorA = new THREE.Color(flavor.colorA)
  const colorB = new THREE.Color(flavor.colorB)
  const shadeA = new THREE.Color(flavor.shadeA)
  const shadeB = new THREE.Color(flavor.shadeB)
  const tmpColor = new THREE.Color()

  const pPrev = new THREE.Vector3()
  const pCurr = new THREE.Vector3()
  const pNext = new THREE.Vector3()
  const tangent = new THREE.Vector3()
  const normal = new THREE.Vector3(1, 0, 0)
  const binormal = new THREE.Vector3(0, 0, 1)
  const up = new THREE.Vector3(0, 1, 0)
  const fallbackUp = new THREE.Vector3(1, 0, 0)

  for (let i = 0; i < ringCount; i++) {
    const curr = nodes[i]
    pCurr.set(curr.x, curr.y, curr.z)

    if (i === 0) {
      pNext.set(nodes[1].x, nodes[1].y, nodes[1].z)
      tangent.subVectors(pNext, pCurr)
    } else if (i === ringCount - 1) {
      pPrev.set(nodes[i - 1].x, nodes[i - 1].y, nodes[i - 1].z)
      tangent.subVectors(pCurr, pPrev)
    } else {
      pPrev.set(nodes[i - 1].x, nodes[i - 1].y, nodes[i - 1].z)
      pNext.set(nodes[i + 1].x, nodes[i + 1].y, nodes[i + 1].z)
      tangent.subVectors(pNext, pPrev)
    }

    if (tangent.lengthSq() < 1e-6) {
      tangent.set(0, 1, 0)
    } else {
      tangent.normalize()
    }

    // Parallel transport 風に安定した直交基底を維持し、ひだのねじれを自然に保つ
    if (i === 0) {
      const ref = Math.abs(tangent.dot(up)) > 0.9 ? fallbackUp : up
      normal.crossVectors(ref, tangent).normalize()
    } else {
      const proj = normal.dot(tangent)
      normal.addScaledVector(tangent, -proj)
      if (normal.lengthSq() < 1e-6) {
        const ref = Math.abs(tangent.dot(up)) > 0.9 ? fallbackUp : up
        normal.crossVectors(ref, tangent)
      }
      normal.normalize()
    }
    binormal.crossVectors(tangent, normal).normalize()

    // 始端は少し丸めてコーンに馴染ませる
    const endCapScale = i === 0 ? 0.85 : 1
    // 先端のツノはひだを少しずつ滑らかにする
    const fluteStrength = curr.isTip ? FLUTE_DEPTH * 0.45 : FLUTE_DEPTH

    for (let j = 0; j <= RADIAL_SEGMENTS; j++) {
      const u = j / RADIAL_SEGMENTS
      const theta = u * Math.PI * 2
      const fluteAngle = theta * STAR_FLUTES + curr.twist * 0.35
      const fluteWave = Math.cos(fluteAngle) // -1(谷) .. +1(山)
      const r = curr.radius * endCapScale * (1 + fluteStrength * fluteWave)

      const cosT = Math.cos(theta)
      const sinT = Math.sin(theta)
      const vx = curr.x + (normal.x * cosT + binormal.x * sinT) * r
      const vy = curr.y + (normal.y * cosT + binormal.y * sinT) * r
      const vz = curr.z + (normal.z * cosT + binormal.z * sinT) * r

      const vIdx = (i * ringStride + j) * 3
      positions[vIdx] = vx
      positions[vIdx + 1] = vy
      positions[vIdx + 2] = vz

      // ひだの谷間をわずかに濃くして、ソフトクリームらしい立体的な筋を強調
      const valleyMix = (1 - fluteWave) * 0.28
      if (flavor.mix) {
        const stripe = Math.sin(theta + curr.twist * 0.65)
        // 境界をほんのり滑らかにブレンド
        const sideB = THREE.MathUtils.smoothstep(stripe, -0.18, 0.18)
        const baseR = THREE.MathUtils.lerp(colorA.r, colorB.r, sideB)
        const baseG = THREE.MathUtils.lerp(colorA.g, colorB.g, sideB)
        const baseB = THREE.MathUtils.lerp(colorA.b, colorB.b, sideB)
        const shR = THREE.MathUtils.lerp(shadeA.r, shadeB.r, sideB)
        const shG = THREE.MathUtils.lerp(shadeA.g, shadeB.g, sideB)
        const shB = THREE.MathUtils.lerp(shadeA.b, shadeB.b, sideB)
        colors[vIdx] = THREE.MathUtils.lerp(baseR, shR, valleyMix)
        colors[vIdx + 1] = THREE.MathUtils.lerp(baseG, shG, valleyMix)
        colors[vIdx + 2] = THREE.MathUtils.lerp(baseB, shB, valleyMix)
      } else {
        tmpColor.copy(colorA).lerp(shadeA, valleyMix)
        colors[vIdx] = tmpColor.r
        colors[vIdx + 1] = tmpColor.g
        colors[vIdx + 2] = tmpColor.b
      }
    }
  }

  // 始端・終端のキャップ中心頂点
  const startCenterIdx = ringCount * ringStride
  const endCenterIdx = startCenterIdx + 1
  const first = nodes[0]
  const last = nodes[ringCount - 1]
  positions[startCenterIdx * 3] = first.x
  positions[startCenterIdx * 3 + 1] = first.y - first.radius * 0.25
  positions[startCenterIdx * 3 + 2] = first.z
  colors[startCenterIdx * 3] = colorA.r
  colors[startCenterIdx * 3 + 1] = colorA.g
  colors[startCenterIdx * 3 + 2] = colorA.b

  positions[endCenterIdx * 3] = last.x
  positions[endCenterIdx * 3 + 1] = last.y + last.radius * 0.35
  positions[endCenterIdx * 3 + 2] = last.z
  colors[endCenterIdx * 3] = flavor.mix ? (colorA.r + colorB.r) * 0.5 : colorA.r
  colors[endCenterIdx * 3 + 1] = flavor.mix ? (colorA.g + colorB.g) * 0.5 : colorA.g
  colors[endCenterIdx * 3 + 2] = flavor.mix ? (colorA.b + colorB.b) * 0.5 : colorA.b

  const indices: number[] = []
  for (let i = 0; i < ringCount - 1; i++) {
    const rowA = i * ringStride
    const rowB = (i + 1) * ringStride
    for (let j = 0; j < RADIAL_SEGMENTS; j++) {
      const a = rowA + j
      const b = rowB + j
      const c = rowB + j + 1
      const d = rowA + j + 1
      indices.push(a, b, d)
      indices.push(b, c, d)
    }
  }

  // 始端キャップ
  for (let j = 0; j < RADIAL_SEGMENTS; j++) {
    indices.push(startCenterIdx, j + 1, j)
  }
  // 終端キャップ
  const lastRow = (ringCount - 1) * ringStride
  for (let j = 0; j < RADIAL_SEGMENTS; j++) {
    indices.push(endCenterIdx, lastRow + j, lastRow + j + 1)
  }

  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}
