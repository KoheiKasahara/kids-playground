import * as T from 'three'
import { blades } from './blades'
import { bugs, chargeLevel, radius, type Hit, type Match } from './match'

// 1回の当たりの見せ方。spark は残り時間、hurt は機体ごとの白く光る残り時間。
export type Effects = { spark: number; power: Hit['power']; hurt: number[]; shake: number; x: number; z: number }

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
    : new T.MeshStandardMaterial({
        color,
        metalness: color === steel ? 0.65 : 0.42,
        roughness: color === rubber ? 0.8 : 0.155,
      })
  const mesh = new T.Mesh(shape, material)
  mesh.position.set(x, y, z)
  parent.add(mesh)
  return mesh
}

const rubber = '#141629'
const steel = '#c9e7ff'
const cyan = '#48eeff'
const dark = '#101831'
const yellow = '#ffdc38'

function beetle(id: number) {
  const root = new T.Group()
  const { color, weapon } = bugs[id]
  const sideMounts = weapon === 'jaws' || weapon === 'scythes'
  const light = sideMounts ? cyan : yellow
  const oval = (c: string, x: number, y: number, z: number, w: number, h: number, d: number, lit = false) => {
    const mesh = part(root, new T.SphereGeometry(1, 24, 16), c, x, y, z, lit)
    mesh.scale.set(w, h, d)
    return mesh
  }
  oval(dark, 0, 0.34, 0, 0.69, 0.28, 0.95)
  oval(color, 0, 0.51, -0.48, 0.69, 0.38, 0.51)
  oval(dark, 0, 0.48, -0.76, 0.62, 0.2, 0.29)
  oval(dark, 0, 0.62, 0.32, 0.145, 0.48, 0.68)
  oval(light, 0, 0.64, 0.32, 0.047, 0.47, 0.63, true)
  if (!sideMounts) {
    const mount = part(
      root,
      new T.CylinderGeometry(0.235, 0.29, 0.145, 12),
      dark,
      0,
      0.84,
      weapon === 'pincer' ? -0.3 : -0.87,
    )
    mount.rotation.x = weapon === 'pincer' ? -0.56 : -0.93
  }
  for (const side of [-1, 1]) {
    const wing = oval(color, side * 0.32, 0.61, 0.32, 0.4, 0.46, 0.69)
    wing.rotation.z = -side * 0.23
    // 翅の曲面に沿わせた三連の放熱スリット。
    for (let i = 0; i < 3; i++) {
      const arc = 0.86 - i * 0.13
      const start = 1.5 * Math.PI - side * 0.48 - arc / 2
      const vent = new T.SphereGeometry(1.013, 14, 2, start, arc, 1.3 + i * 0.16, 0.078)
      part(wing, vent, dark, 0, 0, 0).rotation.x = Math.PI / 2
    }
    if (sideMounts) {
      part(root, new T.CylinderGeometry(0.155, 0.18, 0.24, 12), dark, side * 0.53, 0.55, -0.84)
      part(root, new T.CylinderGeometry(0.095, 0.095, 0.04, 8), steel, side * 0.53, 0.68, -0.84)
    }
    oval(dark, side * 0.31, 0.55, -0.95, 0.24, 0.115, 0.105).rotation.z = side * 0.32
    oval(light, side * 0.3, 0.56, -1.005, 0.18, 0.062, 0.075, true).rotation.z =
      side * 0.28
    for (const z of [-0.44, 0.52]) {
      const x = side * 0.7
      part(root, new T.CylinderGeometry(0.34, 0.34, 0.31, 32), rubber, x, 0.34, z).rotation.z = Math.PI / 2
      part(root, new T.TorusGeometry(0.25, 0.022, 6, 32), color, x + side * 0.16, 0.34, z).rotation.y =
        Math.PI / 2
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
  for (const shape of blades(weapon)) {
    const material = new T.MeshStandardMaterial({
      vertexColors: true,
      color: weapon === 'pincer' ? '#8395b6' : '#e4f6ff',
      metalness: 0.56,
      roughness: 0.2,
    })
    root.add(new T.Mesh(shape, material))
  }
  return root
}

function glowing(color: string, opacity: number) {
  return new T.MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
  })
}

// スタジオの白い照明と青い地平線を装甲に映し込む。
function studio() {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 128
  const ctx = canvas.getContext('2d')!
  const sky = ctx.createLinearGradient(0, 0, 0, 128)
  sky.addColorStop(0, '#7894c4')
  sky.addColorStop(0.36, '#172348')
  sky.addColorStop(0.49, '#7dcfff')
  sky.addColorStop(0.51, '#08122a')
  sky.addColorStop(1, '#283460')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, 256, 128)
  ctx.fillStyle = '#ffffff'
  for (const x of [12, 98, 184]) {
    ctx.fillRect(x, 24, 49, 9)
    ctx.fillRect(x, 36, 49, 2)
    ctx.fillRect(x + 55, 35, 6, 33)
  }
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.mapping = T.EquirectangularReflectionMapping
  return map
}

export function arena(canvas: HTMLCanvasElement, ids: number[], showcase: boolean) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  const scene = new T.Scene()
  scene.environment = studio()
  scene.environmentIntensity = 1.45
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 80)
  camera.position.set(0, showcase ? 11 : 19, showcase ? 18 : 12)
  camera.lookAt(0, showcase ? 0.52 : 0, 0)
  scene.add(new T.HemisphereLight(0xecfaff, 0x637ab5, 0.75))
  for (const [x, z, c] of [
    [4, 6, 0xffffff],
    [-4, -5, 0x90dfff],
  ]) {
    const light = new T.DirectionalLight(c, 2.2)
    light.position.set(x, 6, z)
    scene.add(light)
  }
  const angle = [0.42, 0.58, 0.72][ids[0]]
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
    const armor: T.MeshStandardMaterial[] = []
    bug.traverse((obj) => {
      if (obj instanceof T.Mesh && obj.material instanceof T.MeshStandardMaterial) armor.push(obj.material)
    })
    scene.add(bug)
    const glow = ring(bug, 1, 0.065, i ? '#ff804c' : cyan, 0.035)
    const jet = part(bug, new T.ConeGeometry(0.25, 1.4, 10), yellow, 0, 0.37, 1.35, true)
    jet.rotation.x = Math.PI / 2
    const shadow = part(bug, new T.CircleGeometry(0.9, 36), '#0d1837', 0, 0.015, 0, true)
    shadow.rotation.x = -Math.PI / 2
    // ためている間に立ちのぼる光の柱。段階で色と大きさが変わる。
    const aura = new T.Mesh(new T.CylinderGeometry(1.05, 1.25, 1.6, 32, 1, true), glowing(cyan, 0.3))
    aura.position.y = 0.8
    scene.add(aura)
    return { bug, glow, jet, aura, armor }
  })
  const wave = new T.Mesh(new T.RingGeometry(0.7, 1, 48), glowing('#ffffff', 1))
  wave.rotation.x = -Math.PI / 2
  wave.position.y = 0.1
  scene.add(wave)
  const sparks = new T.Group()
  scene.add(sparks)
  for (let i = 0; i < 14; i++) {
    const angle = (i * Math.PI * 2) / 14
    const ray = part(
      sparks,
      new T.ConeGeometry(0.09, 0.72 + (i % 2) * 0.4, 5),
      i % 2 ? yellow : '#ffffff',
      0.62 * Math.sin(angle),
      0,
      0.62 * Math.cos(angle),
      true,
    )
    ray.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), ray.position.clone().normalize())
  }
  const levelColor = ['#48eeff', '#48eeff', '#ffdc38']
  const focus = new T.Vector3(0, showcase ? 0.52 : 0, 0)
  const home = camera.position.clone()
  let w = 0,
    h = 0
  function draw(match: Match | undefined, charge: number, t: number, fx?: Effects) {
    if (canvas.clientWidth !== w || canvas.clientHeight !== h) {
      w = Math.max(1, canvas.clientWidth)
      h = Math.max(1, canvas.clientHeight)
      renderer.setSize(w, h, false)
      const span = Math.max(((showcase ? 2.02 : 5.6) * h) / w, showcase ? 1.38 : 4.88)
      camera.top = span
      camera.bottom = -span
      camera.left = (-span * w) / h
      camera.right = (span * w) / h
      camera.updateProjectionMatrix()
    }
    models.forEach(({ bug, glow, jet, aura, armor }, i) => {
      const car = match?.cars[i]
      const p = car?.body.translation()
      // ためるほど エンジンを ふかしたように こきざみに ゆれる。
      const power = i ? (car?.charge ?? 0) : charge
      const rev = power * 0.07 * Math.sin(t * 90 + i)
      bug.position.set((p?.x ?? 0) + rev, Math.abs(Math.sin(car?.tilt ?? 0)) * 0.63, p?.z ?? 0)
      bug.rotation.set(car?.tilt ?? 0, car?.heading ?? Math.PI - angle + Math.sin(t) * 0.14, 0)
      const special = !!car?.special
      jet.visible = !!car && car.burst > 0.16
      jet.scale.set(special ? 2.2 : 1, (car?.burst ?? 0) * (special ? 2.2 : 1), special ? 2.2 : 1)
      jet.material.color.setHSL(special ? (t * 3) % 1 : 0.14, 1, 0.6)
      const level = chargeLevel(power)
      const rainbow = !i && level === 3
      if (i) glow.material.color.set(power > 0 ? (Math.sin(t * 30) > 0 ? '#ff2020' : '#ffffff') : '#ff804c')
      else if (rainbow) glow.material.color.setHSL((t * 2) % 1, 1, 0.6)
      else glow.material.color.set(levelColor[level])
      glow.scale.setScalar(1 + power * 0.35 + (rainbow ? 0.08 * Math.sin(t * 20) : 0))
      aura.visible = !!car && power > 0
      aura.position.x = bug.position.x
      aura.position.z = bug.position.z
      aura.scale.set(0.8 + power * 0.4, 0.4 + power * (rainbow ? 1.6 : 0.9), 0.8 + power * 0.4)
      if (i) aura.material.color.set('#ff3030')
      else if (rainbow) aura.material.color.setHSL((t * 2) % 1, 1, 0.55)
      else aura.material.color.set(levelColor[level])
      aura.material.opacity = 0.18 + power * 0.25
      const hurt = fx?.hurt[i] ?? 0
      for (const m of armor) {
        m.emissive.set(hurt > 0 && Math.floor(hurt * 30) % 2 ? '#ffffff' : '#000000')
      }
    })
    const big = fx?.power === 'super' ? 2 : fx?.power === 'good' ? 1.35 : 0.8
    sparks.visible = !!fx && fx.spark > 0 && models.length === 2
    wave.visible = sparks.visible
    if (fx && sparks.visible) {
      sparks.position.set(fx.x, 1.15, fx.z)
      sparks.scale.setScalar(big * (1.6 - fx.spark * 2.5))
      sparks.rotation.y = fx.spark * 6
      wave.position.x = fx.x
      wave.position.z = fx.z
      wave.scale.setScalar(big * (1 + (0.4 - fx.spark) * 9))
      wave.material.opacity = Math.min(1, fx.spark * 3)
      wave.material.color.set(fx.power === 'super' ? yellow : '#ffffff')
    }
    const shake = fx?.shake ?? 0
    camera.position.set(home.x + Math.sin(t * 97) * shake, home.y, home.z + Math.cos(t * 83) * shake)
    camera.lookAt(focus.x + Math.sin(t * 97) * shake, focus.y, focus.z + Math.cos(t * 83) * shake)
    renderer.render(scene, camera)
  }
  // 3Dの位置を、キャンバス左上からの CSS ピクセルへ変える。文字の演出を重ねるのに使う。
  function toScreen(x: number, y: number, z: number) {
    const v = new T.Vector3(x, y, z).project(camera)
    return { x: ((v.x + 1) / 2) * w, y: ((1 - v.y) / 2) * h }
  }
  function dispose() {
    scene.traverse((obj) => {
      if (obj instanceof T.Mesh) {
        obj.geometry.dispose()
        obj.material.dispose()
      }
    })
    scene.environment?.dispose()
    renderer.dispose()
  }
  return { draw, dispose, toScreen }
}
