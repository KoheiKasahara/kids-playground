import * as T from 'three'
import { bugs, radius, type Match } from './match'

function part(
  parent: T.Object3D,
  shape: T.BufferGeometry,
  color: string,
  x: number,
  y: number,
  z: number,
  lit = false,
) {
  const material = lit
    ? new T.MeshBasicMaterial({ color })
    : new T.MeshStandardMaterial({ color, metalness: 0.35, roughness: 0.26 })
  const mesh = new T.Mesh(shape, material)
  mesh.position.set(x, y, z)
  parent.add(mesh)
  return mesh
}

const steel = '#c9e7ff'
const cyan = '#48eeff'
const dark = '#101831'
const yellow = '#ffdc38'

function beetle(id: number) {
  const root = new T.Group()
  const color = bugs[id].color
  const oval = (c: string, x: number, y: number, z: number, w: number, h: number, d: number, lit = false) => {
    const mesh = part(root, new T.SphereGeometry(1, 24, 16), c, x, y, z, lit)
    mesh.scale.set(w, h, d)
    return mesh
  }
  oval(dark, 0, 0.34, 0, 0.69, 0.28, 0.95)
  oval(color, 0, 0.51, -0.48, 0.69, 0.38, 0.51)
  oval(dark, 0, 0.48, -0.76, 0.62, 0.2, 0.29)
  oval(steel, 0, 0.62, 0.32, 0.12, 0.46, 0.67)
  for (const side of [-1, 1]) {
    oval(color, side * 0.32, 0.61, 0.32, 0.4, 0.46, 0.69).rotation.z = -side * 0.23
    oval(id === 1 ? cyan : yellow, side * 0.33, 0.52, -0.96, 0.2, 0.07, 0.09, true).rotation.z = side * 0.28
    for (const z of [-0.44, 0.52]) {
      const x = side * 0.7
      part(root, new T.CylinderGeometry(0.34, 0.34, 0.31, 16), '#141629', x, 0.34, z).rotation.z = Math.PI / 2
      for (const [r, c, offset] of [
        [0.23, steel, 0.16],
        [0.16, dark, 0.17],
        [0.085, color, 0.18],
      ] as const) {
        part(root, new T.CylinderGeometry(r, r, 0.03, 8), c, x + side * offset, 0.34, z).rotation.z =
          Math.PI / 2
      }
    }
  }
  function horn(points: number[][], size: number) {
    const curve = new T.CatmullRomCurve3(points.map(([x, y, z]) => new T.Vector3(x, y, z)))
    const mesh = new T.TubeGeometry(curve, 16, size, 10, false)
    const pos = mesh.attributes.position
    for (let i = 0; i < pos.count; i++) {
      const t = Math.floor(i / 11) / 16
      const p = new T.Vector3().fromBufferAttribute(pos, i).lerp(curve.getPointAt(t), t ** 3)
      pos.setXYZ(i, p.x, p.y, p.z)
    }
    part(root, mesh, id === 2 ? '#38435d' : steel, 0, 0, 0)
  }
  if (id === 1) {
    for (const d of [-1, 1])
      horn(
        [
          [d * 0.43, 0.58, -0.7],
          [d * 0.55, 0.64, -1.21],
          [d * 0.12, 0.75, -1.56],
        ],
        0.14,
      )
  } else if (id === 2) {
    horn(
      [
        [0, 0.87, -0.2],
        [0, 1.26, -0.86],
        [0, 0.88, -1.75],
      ],
      0.19,
    )
    horn(
      [
        [0, 0.42, -0.85],
        [0, 0.38, -1.25],
        [0, 0.69, -1.7],
      ],
      0.15,
    )
  } else {
    horn(
      [
        [0, 0.62, -0.69],
        [0, 0.86, -1.13],
        [0, 1.35, -1.38],
      ],
      0.16,
    )
    for (const d of [-1, 1])
      horn(
        [
          [0, 1.17, -1.31],
          [d * 0.17, 1.31, -1.39],
          [d * 0.36, 1.54, -1.46],
        ],
        0.1,
      )
  }
  return root
}

export function arena(canvas: HTMLCanvasElement, ids: number[], showcase: boolean) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  const scene = new T.Scene()
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 80)
  camera.position.set(0, showcase ? 7 : 19, showcase ? 18 : 12)
  camera.lookAt(0, showcase ? 0.52 : 0, 0)
  scene.add(new T.HemisphereLight(0xecfaff, 0xa1b8ef, 2))
  for (const [x, z, c] of [
    [4, 6, 0xffffff],
    [-4, -5, 0x90dfff],
  ]) {
    const light = new T.DirectionalLight(c, 3)
    light.position.set(x, 6, z)
    scene.add(light)
  }
  const r = showcase ? 1.94 : radius
  part(scene, new T.CylinderGeometry(r, r * 0.97, 0.44, 80), '#233765', 0, -0.23, 0)
  function ring(
    parent: T.Object3D,
    size: number,
    width: number,
    color: string,
    y: number,
    arc = Math.PI * 2,
  ) {
    const mesh = part(parent, new T.RingGeometry(size - width, size, 96, 1, 0, arc), color, 0, y, 0, true)
    mesh.rotation.x = -Math.PI / 2
    return mesh
  }
  ring(scene, r, 0.046, cyan, 0)
  ring(scene, r * 0.94, 0.08, '#577cbe', 0)
  ring(scene, r * 0.6, 0.025, cyan, 0)
  ring(scene, r * 0.3, 0.02, '#87aeff', 0)
  for (let i = 0; i < 24; i++) {
    const mark = ring(scene, r * 0.9, 0.055, i % 3 ? '#779cdc' : '#ff941f', 0, 0.17)
    mark.rotateZ((i * Math.PI) / 12)
  }
  const models = ids.map((id, i) => {
    const bug = beetle(id)
    scene.add(bug)
    const glow = ring(bug, 1, 0.065, i ? '#ff804c' : cyan, 0.035)
    const jet = part(bug, new T.ConeGeometry(0.25, 1.4, 10), yellow, 0, 0.37, 1.35, true)
    jet.rotation.x = Math.PI / 2
    const shadow = part(bug, new T.CircleGeometry(0.9, 36), '#0d1837', 0, 0.015, 0, true)
    shadow.rotation.x = -Math.PI / 2
    return { bug, glow, jet }
  })
  const sparks = new T.Group()
  scene.add(sparks)
  for (let i = 0; i < 10; i++) {
    const angle = (i * Math.PI) / 5
    const ray = part(
      sparks,
      new T.ConeGeometry(0.09, 0.72, 5),
      i % 2 ? yellow : '#ffffff',
      0.62 * Math.sin(angle),
      0,
      0.62 * Math.cos(angle),
      true,
    )
    ray.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), ray.position.clone().normalize())
  }
  let w = 0,
    h = 0
  function draw(match: Match | undefined, charge: number, t: number, flash = 0) {
    if (canvas.clientWidth !== w || canvas.clientHeight !== h) {
      w = Math.max(1, canvas.clientWidth)
      h = Math.max(1, canvas.clientHeight)
      renderer.setSize(w, h, false)
      const span = Math.max(((showcase ? 2.2 : 5.6) * h) / w, showcase ? 1.42 : 4.88)
      camera.top = span
      camera.bottom = -span
      camera.left = (-span * w) / h
      camera.right = (span * w) / h
      camera.updateProjectionMatrix()
    }
    models.forEach(({ bug, glow, jet }, i) => {
      const car = match?.cars[i]
      const p = car?.body.translation()
      bug.position.set(p?.x ?? 0, Math.abs(Math.sin(car?.tilt ?? 0)) * 0.63, p?.z ?? 0)
      bug.rotation.set(car?.tilt ?? 0, car?.heading ?? Math.PI - 0.75 + Math.sin(t) * 0.22, 0)
      jet.visible = !!car && car.burst > 0.16
      jet.scale.y = car?.burst ?? 0
      glow.material.color.set(!i && charge >= 1 ? yellow : i ? '#ff804c' : cyan)
      glow.scale.setScalar(i ? 1 : 1 + charge * 0.23)
    })
    sparks.visible = flash > 0 && models.length === 2
    if (sparks.visible) {
      sparks.position.lerpVectors(models[0].bug.position, models[1].bug.position, 0.5)
      sparks.position.y = 1.15
      sparks.scale.setScalar(1.45 - flash * 5)
    }
    renderer.render(scene, camera)
  }
  function dispose() {
    scene.traverse((obj) => {
      if (obj instanceof T.Mesh) {
        obj.geometry.dispose()
        obj.material.dispose()
      }
    })
    renderer.dispose()
  }
  return { draw, dispose }
}
