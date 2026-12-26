import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { bloomSteps, rotate, size, type Tile } from './world'
import styles from './Play.module.css'

// Match the SVG's diamond projection so a change of view keeps the same brush position.
const unit = 16 * Math.SQRT2
const pitch = Math.asin(10 / 16)
const layer = 10 / (unit * Math.cos(pitch))
const resolution = size * 8

function createScene(canvas: HTMLCanvasElement) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true })
  renderer.setSize(1012, 904, false)
  const scene = new THREE.Scene()
  const camera = new THREE.OrthographicCamera(-253 / unit, 253 / unit, 256 / unit, -196 / unit, 1, 100)
  camera.position.set(25, 25 * Math.SQRT2 * Math.tan(pitch), 25)
  camera.lookAt(0, 0, 0)
  const light = new THREE.DirectionalLight(0xfff7dc, 2.15)
  light.position.set(-6, 6, 3)
  scene.add(light, new THREE.HemisphereLight(0xfffaff, 0xc39080, 1.56))

  const plane = new THREE.PlaneGeometry(size, size, resolution, resolution)
  plane.rotateX(-Math.PI / 2)
  const vertices = plane.attributes.position
  const colors = new THREE.BufferAttribute(new Float32Array(vertices.count * 3), 3)
  plane.setAttribute('color', colors)
  const sand = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })
  const surface = new THREE.Mesh(plane, sand)
  scene.add(surface)

  const box = new THREE.BoxGeometry()
  const sphere = new THREE.SphereGeometry(0.5, 10, 8)
  const rock = new THREE.IcosahedronGeometry(0.5, 0)
  const paint = new THREE.MeshStandardMaterial({ roughness: 0.72 })
  const blocks = new THREE.InstancedMesh(box, paint, size ** 2 + 2)
  const stones = new THREE.InstancedMesh(rock, paint, size ** 2)
  const plants = new THREE.InstancedMesh(sphere, paint, size ** 2 * 10)
  const water = plane.clone()
  const blue = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.24, transparent: true, opacity: 0.88,
  })
  const pool = new THREE.Mesh(water, blue)
  scene.add(pool)
  const parts = [blocks, stones, plants]
  for (const part of parts) {
    part.frustumCulled = false
    scene.add(part)
  }
  const transform = new THREE.Object3D()
  const tint = new THREE.Color()
  function piece(mesh: THREE.InstancedMesh, color: string, x: number, y: number, z: number, w: number, h: number, d: number) {
    transform.position.set(x, y, z)
    transform.scale.set(w, h, d)
    transform.updateMatrix()
    mesh.setMatrixAt(mesh.count, transform.matrix)
    mesh.setColorAt(mesh.count++, tint.set(color))
  }
  const clamp = (x: number) => Math.min(size - 1, Math.max(0, x))
  const damp = new THREE.Color(0xad6230)
  const deep = new THREE.Color(0x1586da)
  const texture = Float32Array.from({ length: vertices.count }, () => Math.random())
  function render(world: Tile[], turns: number) {
    const tiles = world.map((_, i) => world[rotate(i, turns)])
    for (const mesh of parts) mesh.count = 0
    piece(blocks, '#a65b39', 0, -1.12, 0, 15.1, 0.86, 15.1)
    piece(blocks, '#edac58', 0, -0.38, 0, 15, 0.74, 15)
    const wet = tiles.some(tile => tile.water > 0)
    pool.visible = wet
    const time = performance.now() / 360
    // Interpolate the sand height field, with a thin skirt down to the tray at its edges.
    for (let i = 0; i < vertices.count; i++) {
      const x = clamp(vertices.getX(i) + 7), z = clamp(vertices.getZ(i) + 7)
      const a = Math.floor(x), b = Math.floor(z)
      const left = b * size + a, right = b * size + clamp(a+1)
      const below = b === size-1 ? 0 : size
      const sample = (field: 'sand' | 'water' | 'moisture') => THREE.MathUtils.lerp(
        THREE.MathUtils.lerp(tiles[left][field], tiles[right][field], x-a),
        THREE.MathUtils.lerp(tiles[left+below][field], tiles[right+below][field], x-a), z-b)
      const h = sample('sand')
      const edge = Math.max(Math.abs(vertices.getX(i)), Math.abs(vertices.getZ(i))) === size / 2
      vertices.setY(i, edge ? -0.04 : h * layer + texture[i] * 0.035)
      const tile = tiles[Math.round(z)*size + Math.round(x)]
      const shade = tile.water || tile.stone || tile.plant ? 0.78 : 1
      tint.set('#ffd580').lerp(damp, sample('moisture')).multiplyScalar((0.81 + texture[i] * 0.31) * shade)
      colors.setXYZ(i, tint.r, tint.g, tint.b)
      if (wet) {
        const depth = sample('water')
        const wave = Math.sin(x*3 + z*4 + time) * Math.cos(z*5 - time)
        // Dry vertices lie under the terrain, leaving a continuous shoreline.
        const level = edge || depth < 0.04 ? -0.08 : (h + depth)*layer + 0.04 + 0.023*wave
        water.attributes.position.setY(i, level)
        tint.set(depth < 0.09 ? '#a5fffa' : '#23d5fc')
          .lerp(deep, Math.min(depth / 2, 1))
          .multiplyScalar(1 + 0.12*wave)
        water.attributes.color.setXYZ(i, tint.r, tint.g, tint.b)
      }
    }
    colors.needsUpdate = vertices.needsUpdate = true
    plane.computeVertexNormals()
    if (wet) {
      water.attributes.position.needsUpdate = water.attributes.color.needsUpdate = true
      water.computeVertexNormals()
    }
    tiles.forEach((tile, i) => {
      const x = i % size - 7, z = Math.floor(i / size) - 7
      let y = tile.sand * layer
      if (tile.stone) {
        const h = tile.stone * layer
        piece(stones, '#93a1b7', x, y+h/2, z, 1.36, h+0.27, 1.36)
        y += h
      }
      if (!tile.plant) return
      const progress = tile.growth / bloomSteps
      if (progress < 0.125) {
        piece(plants, '#894522', x, y+0.09, z, 0.42, 0.25, 0.29)
        return
      }
      const leaf = Math.min(1, progress * 3)
      const stem = Math.min(1, progress / 0.75)
      piece(plants, '#5cb344', x-0.2*leaf, y+0.15*leaf, z, 0.68*leaf, 0.32*leaf, 0.34*leaf)
      piece(plants, '#349852', x+0.2*leaf, y+0.15*leaf, z, 0.65*leaf, 0.34*leaf, 0.42*leaf)
      piece(plants, '#29964c', x, y+stem/2, z, 0.14, stem, 0.14)
      const open = Math.max(0, (progress - 0.625) / 0.375)
      if (!open) return
      y += stem
      if (tile.tulip) {
        for (let k = 0; k < 5; k++) {
          const angle = k * Math.PI * 2 / 5
          piece(plants, k % 2 ? '#ff5268' : '#ec1847', x + Math.cos(angle)*0.23*open,
            y + 0.22*open, z + Math.sin(angle)*0.23*open, 0.39*open, 0.76*open, 0.39*open)
        }
        return
      }
      const color = ['#ff5285','#fff9ed','#ff7933'][rotate(i, turns) % 3]
      for (let k = 0; k < 6; k++) {
        const angle = k * Math.PI / 3
        piece(plants, color, x + Math.cos(angle)*0.36*open, y, z + Math.sin(angle)*0.36*open, 0.45*open, 0.37*open, 0.45*open)
      }
      piece(plants, '#ffb51b', x, y+0.1*open, z, 0.46*open, 0.42*open, 0.46*open)
    })
    for (const mesh of parts) {
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    }
    renderer.render(scene, camera)
  }
  return { render, dispose() {
    for (const item of [...parts, box, sphere, rock, plane, water, sand, paint, blue, renderer]) item.dispose()
  } }
}

export default function Model({world, turns, unavailable}: {world: Tile[], turns: number, unavailable: () => void}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const scene = useRef<ReturnType<typeof createScene> | null>(null)
  useEffect(() => {
    const element = canvas.current!
    element.addEventListener('webglcontextlost', unavailable)
    try {
      scene.current = createScene(element)
    } catch {
      unavailable()
    }
    return () => {
      element.removeEventListener('webglcontextlost', unavailable)
      scene.current?.dispose()
      scene.current = null
    }
  }, [unavailable])
  useEffect(() => { scene.current?.render(world, turns) }, [world, turns])
  return <canvas className={styles.model} ref={canvas} aria-hidden="true"/>
}
