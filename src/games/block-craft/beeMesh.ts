import * as THREE from 'three'
import { beePose, type BeeFlight } from './bees'

/** 胴・しま・目・羽・花粉を一つのインスタンスメッシュで描く。 */
export function createBeeMesh(unit: THREE.BufferGeometry, material: THREE.Material) {
  const colors = { gold: new THREE.Color('#f5ba43'), dark: new THREE.Color('#49372b'), wing: new THREE.Color('#cff6ff'), pollen: new THREE.Color('#ffcf29') }
  const mesh = new THREE.InstancedMesh(unit, material, 9)
  mesh.name = 'foragingBee'
  mesh.count = 0
  mesh.visible = false
  mesh.frustumCulled = false
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  const bee = new THREE.Object3D(), part = new THREE.Object3D()
  function box(color: keyof typeof colors, x: number, y: number, z: number, w: number, h: number, d: number, tilt = 0) {
    part.position.set(x, y, z)
    part.scale.set(w, h, d)
    part.rotation.z = tilt
    part.updateMatrix()
    part.matrix.premultiply(bee.matrix)
    mesh.setMatrixAt(mesh.count, part.matrix)
    mesh.setColorAt(mesh.count++, colors[color])
  }
  return { mesh, update(flight: BeeFlight | null | undefined, time: number) {
    mesh.visible = !!flight
    if (!flight) return
    const pose = beePose(flight, time)
    bee.position.set(pose.x, pose.y, pose.z)
    bee.rotation.y = pose.yaw
    bee.updateMatrix()
    mesh.count = 0
    box('gold', 0, 0, 0, 0.42, 0.36, 0.57)
    for (const z of [-0.17, 0.035]) box('dark', 0, 0, z, 0.43, 0.37, 0.07)
    for (const sign of [-1, 1]) {
      box('dark', sign * 0.12, 0.05, 0.29, 0.075, 0.09, 0.035)
      box('wing', sign * 0.26, 0.22, -0.02, 0.32, 0.035, 0.22, sign * Math.sin(time / 36) * 0.64)
      if (pose.returning) box('pollen', sign * 0.17, -0.18, -0.09, 0.11, 0.12, 0.12)
    }
    mesh.instanceMatrix.needsUpdate = true
    mesh.instanceColor!.needsUpdate = true
  } }
}
