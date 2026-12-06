import * as THREE from 'three'

const COLORS = ['#ff839e', '#ffe779', '#87e8ff']
const PARTICLES = 64
const DURATION = 2.2
const ASCENT = 0.55

/** Three small bursts stay at their launch sites while the camera moves. */
export function createTownFireworks(reducedMotion: boolean) {
  const root = new THREE.Group()
  root.name = 'town-fireworks'
  let start = -Infinity
  let distance = 8
  const bursts = COLORS.map((color) => {
    const positions = new THREE.BufferAttribute(new Float32Array(PARTICLES * 3), 3)
    positions.setUsage(THREE.DynamicDrawUsage)
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', positions)
    const material = new THREE.PointsMaterial({ color, size: 4, sizeAttenuation: false, transparent: true, depthWrite: false })
    const points = new THREE.Points(geometry, material)
    points.visible = false
    points.frustumCulled = false
    root.add(points)
    return { points, positions }
  })
  const directions = Array.from({ length: PARTICLES }, (_, index) => {
    const y = (index / (PARTICLES - 1)) * 2 - 1
    const angle = index * 2.399963
    const horizontal = Math.sqrt(1 - y * y)
    return new THREE.Vector3(Math.cos(angle) * horizontal, y, Math.sin(angle) * horizontal)
      .multiplyScalar(index % 2 ? 1 : 0.62)
  })

  function stop() {
    start = -Infinity
    for (const { points } of bursts) points.visible = false
  }

  return {
    root,
    launch(camera: THREE.PerspectiveCamera, seconds: number) {
      if (seconds - start < DURATION + 0.65) return false
      start = seconds
      distance = THREE.MathUtils.clamp(camera.position.y * 1.3, 6, 18)
      camera.updateMatrixWorld()
      bursts.forEach(({ points }, index) => {
        points.position.set([-0.45, 0.46, 0][index], [0.41, 0.33, 0.59][index], 0.9)
          .unproject(camera).sub(camera.position).normalize().multiplyScalar(distance).add(camera.position)
        points.position.y = Math.max(0.65, points.position.y)
      })
      return true
    },
    update(seconds: number) {
      if (!Number.isFinite(start)) return
      if (seconds - start >= DURATION + 0.65) {
        stop()
        return
      }
      bursts.forEach(({ points, positions }, index) => {
        const age = seconds - start - (reducedMotion ? 0 : index * 0.32)
        points.visible = age >= 0 && age < DURATION
        if (!points.visible) return
        if (!reducedMotion && age < ASCENT) {
          positions.setXYZ(0, 0, -distance * 0.18 * (1 - age / ASCENT), 0)
          points.geometry.setDrawRange(0, 1)
          points.material.opacity = 0.85
        } else {
          const t = reducedMotion ? 0.5 : (age - ASCENT) / (DURATION - ASCENT)
          const radius = distance * 0.095 * (1 - Math.exp(-t * 5))
          const fall = distance * 0.043 * t * t
          directions.forEach(({ x, y, z }, i) => positions.setXYZ(i, x * radius, y * radius - fall, z * radius))
          points.geometry.setDrawRange(0, PARTICLES)
          points.material.opacity = reducedMotion ? 0.72 : 0.93 * (1 - t)
        }
        positions.needsUpdate = true
      })
    },
    stop,
    dispose() {
      root.removeFromParent()
      for (const { points } of bursts) {
        points.geometry.dispose()
        points.material.dispose()
      }
      root.clear()
    },
  }
}
