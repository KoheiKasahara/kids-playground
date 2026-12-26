import * as T from 'three'
import { blades } from './blades'
import { bugs, chargeLevel, radius, type Hit, type Match, type Result } from './match'

// 1回の当たりの見せ方。spark は残り時間、hurt は機体ごとの白く光る残り時間。
export type Effects = {
  spark: number
  power: Hit['power']
  hurt: number[]
  shake: number
  x: number
  z: number
  hitId: number
  koTarget: number
  koReason?: Result['reason']
  koTime: number
  reducedMotion: boolean
}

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
  root.rotation.order = 'YXZ'
  const { color, weapon } = bugs[id]
  const sideMounts = weapon === 'jaws' || weapon === 'scythes'
  const light = sideMounts ? cyan : yellow
  const wheels: T.Group[] = []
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
    oval(light, side * 0.3, 0.56, -1.005, 0.18, 0.062, 0.075, true).rotation.z = side * 0.28
    for (const z of [-0.44, 0.52]) {
      const x = side * 0.7
      const wheel = new T.Group()
      wheel.position.set(x, 0.34, z)
      root.add(wheel)
      wheels.push(wheel)
      part(wheel, new T.CylinderGeometry(0.34, 0.34, 0.31, 28), rubber, 0, 0, 0).rotation.z = Math.PI / 2
      part(wheel, new T.TorusGeometry(0.25, 0.022, 6, 28), color, side * 0.16, 0, 0).rotation.y = Math.PI / 2
      // 回転が視覚的にわかるスポーク模様。
      part(wheel, new T.BoxGeometry(0.025, 0.42, 0.055), steel, side * 0.165, 0, 0)
      part(wheel, new T.BoxGeometry(0.025, 0.055, 0.42), steel, side * 0.165, 0, 0)
      for (const [r, c, offset] of [
        [0.23, steel, 0.155],
        [0.16, dark, 0.17],
        [0.085, color, 0.18],
      ] as const) {
        part(wheel, new T.CylinderGeometry(r, r, 0.03, 8), c, side * offset, 0, 0).rotation.z = Math.PI / 2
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
  return { root, wheels }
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

type Particle = {
  mesh: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>
  vx: number
  vy: number
  vz: number
  life: number
  maxLife: number
  gravity: number
  baseScale: number
}

type Trail = {
  mesh: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>
  life: number
  maxLife: number
  baseScale: number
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
  const angle = bugs[ids[0]].angle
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
  const outerRim = ring(scene, r, 0.07, cyan, 0.004)
  ring(scene, r * 0.94, 0.08, '#577cbe', 0)
  const midRing = ring(scene, r * 0.6, 0.03, cyan, 0.002)
  ring(scene, r * 0.3, 0.02, '#87aeff', 0)
  const ringMarks = new T.Group()
  scene.add(ringMarks)
  for (let i = 0; i < 24; i++) {
    const mark = ring(ringMarks, r * 0.9, 0.06, i % 3 ? '#779cdc' : '#ff941f', 0.001, 0.17)
    mark.rotateZ((i * Math.PI) / 12)
  }
  const models = ids.map((id, i) => {
    const { root: bug, wheels } = beetle(id)
    const armor: T.MeshStandardMaterial[] = []
    bug.traverse((obj) => {
      if (obj instanceof T.Mesh && obj.material instanceof T.MeshStandardMaterial) armor.push(obj.material)
    })
    scene.add(bug)
    const glow = ring(bug, 1, 0.075, i ? '#ff804c' : cyan, 0.035)
    // 内側の白熱コアと外側の炎で推進ジェットに厚みを持たせる。
    const jet = new T.Group()
    jet.position.set(0, 0.37, 1.35)
    bug.add(jet)
    const jetOuter = part(jet, new T.ConeGeometry(0.28, 1.5, 10), yellow, 0, 0, 0, true)
    jetOuter.rotation.x = Math.PI / 2
    const jetCore = part(jet, new T.ConeGeometry(0.14, 1.05, 8), '#ffffff', 0, 0, -0.15, true)
    jetCore.rotation.x = Math.PI / 2
    const shadow = part(bug, new T.CircleGeometry(0.9, 36), '#0d1837', 0, 0.015, 0, true)
    shadow.rotation.x = -Math.PI / 2
    // ためている間に立ちのぼる光の柱と回転リング。段階で色と大きさが変わる。
    const aura = new T.Mesh(new T.CylinderGeometry(1.05, 1.25, 1.6, 32, 1, true), glowing(cyan, 0.3))
    aura.position.y = 0.8
    scene.add(aura)
    const chargeRing = new T.Mesh(new T.RingGeometry(1.15, 1.32, 40), glowing(cyan, 0.65))
    chargeRing.rotation.x = -Math.PI / 2
    chargeRing.position.y = 0.06
    scene.add(chargeRing)
    return { bug, wheels, glow, jet, jetOuter, aura, chargeRing, shadow, armor }
  })

  // 衝突時の二重衝撃波・フラッシュ球・ひっさつ光の柱。
  const wave = new T.Mesh(new T.RingGeometry(0.68, 1, 48), glowing('#ffffff', 1))
  wave.rotation.x = -Math.PI / 2
  wave.position.y = 0.1
  scene.add(wave)
  const wave2 = new T.Mesh(new T.RingGeometry(0.82, 1, 48), glowing(cyan, 0.8))
  wave2.rotation.x = -Math.PI / 2
  wave2.position.y = 0.14
  scene.add(wave2)
  const flashBall = new T.Mesh(new T.SphereGeometry(0.7, 16, 12), glowing('#ffffff', 0.9))
  flashBall.visible = false
  scene.add(flashBall)
  const pillar = new T.Mesh(new T.CylinderGeometry(0.45, 0.95, 7, 24, 1, true), glowing(yellow, 0.75))
  pillar.visible = false
  scene.add(pillar)

  // 3D飛散火花パーティクルのプール（ヒット火花・タイヤこすり火花・KO煙兼用）。
  const sparkGeo = new T.OctahedronGeometry(0.14, 0)
  const particles: Particle[] = []
  for (let i = 0; i < 36; i++) {
    const mesh = new T.Mesh(sparkGeo, glowing(yellow, 1))
    mesh.visible = false
    scene.add(mesh)
    particles.push({ mesh, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 0.4, gravity: 11, baseScale: 1 })
  }
  let particleCursor = 0
  function spawnParticle(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    color: string,
    life: number,
    scale: number,
    gravity = 11,
  ) {
    const p = particles[particleCursor]
    particleCursor = (particleCursor + 1) % particles.length
    p.mesh.position.set(x, y, z)
    p.mesh.material.color.set(color)
    p.mesh.material.opacity = 1
    p.mesh.visible = true
    p.vx = vx
    p.vy = vy
    p.vz = vz
    p.life = life
    p.maxLife = life
    p.gravity = gravity
    p.baseScale = scale
  }

  // 突進時の軌跡リングプール。
  const trailGeo = new T.RingGeometry(0.42, 0.72, 24)
  const trails: Trail[] = []
  for (let i = 0; i < 20; i++) {
    const mesh = new T.Mesh(trailGeo, glowing(cyan, 0.7))
    mesh.rotation.x = -Math.PI / 2
    mesh.visible = false
    scene.add(mesh)
    trails.push({ mesh, life: 0, maxLife: 0.35, baseScale: 1 })
  }
  let trailCursor = 0
  let trailTimer = 0
  let chargeSparkTimer = 0
  let lastHitId = 0
  let lastT = 0
  let currentZoom = 1

  function spawnTrail(x: number, z: number, color: string, scale: number) {
    const tr = trails[trailCursor]
    trailCursor = (trailCursor + 1) % trails.length
    tr.mesh.position.set(x, 0.09, z)
    tr.mesh.material.color.set(color)
    tr.mesh.material.opacity = 0.75
    tr.mesh.scale.setScalar(scale)
    tr.mesh.visible = true
    tr.life = 0.34
    tr.maxLife = 0.34
    tr.baseScale = scale
  }

  const levelColor = ['#48eeff', '#48eeff', '#ffdc38']
  const focus = new T.Vector3(0, showcase ? 0.52 : 0, 0)
  const home = camera.position.clone()
  let w = 0,
    h = 0

  function draw(match: Match | undefined, charge: number, t: number, fx?: Effects) {
    const dt = lastT ? Math.min(0.05, Math.max(0, t - lastT)) : 1 / 60
    lastT = t
    const reduced = !!fx?.reducedMotion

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

    // リングの装飾をゆっくり回転させ、ライブ感を演出。
    if (!reduced) {
      ringMarks.rotation.y = t * (showcase ? 0.32 : 0.22)
    }

    // 新しいヒットが起きた瞬間に3D火花を一気に飛ばす。
    if (fx && fx.hitId !== lastHitId && models.length === 2) {
      lastHitId = fx.hitId
      const count = fx.power === 'super' ? 28 : fx.power === 'good' ? 18 : 10
      const speed = fx.power === 'super' ? 9.5 : fx.power === 'good' ? 6.5 : 4.5
      const palette =
        fx.power === 'super'
          ? ['#ffffff', yellow, '#ff4fd8', cyan]
          : fx.power === 'good'
            ? ['#ffffff', yellow, '#ff8d29']
            : ['#ffffff', cyan, yellow]
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + Math.sin(i * 12.9898 + fx.hitId) * 0.3
        const spd = speed * (0.45 + Math.abs(Math.sin(i * 78.233 + fx.hitId)) * 0.75)
        const vy = 2.8 + Math.abs(Math.cos(i * 39.123 + fx.hitId)) * (fx.power === 'super' ? 6.8 : 4.2)
        spawnParticle(
          fx.x,
          0.85,
          fx.z,
          Math.cos(a) * spd,
          vy,
          Math.sin(a) * spd,
          palette[i % palette.length],
          fx.power === 'super' ? 0.62 : 0.44,
          fx.power === 'super' ? 1.5 : 1.05,
        )
      }
    }

    let maxDist = 0
    trailTimer += dt
    chargeSparkTimer += dt

    models.forEach(({ bug, wheels, glow, jet, jetOuter, aura, chargeRing, shadow, armor }, i) => {
      const car = match?.cars[i]
      const p = car?.body.translation()
      const px = p?.x ?? 0
      const pz = p?.z ?? 0
      if (car) maxDist = Math.max(maxDist, Math.hypot(px, pz))

      const power = i ? (car?.charge ?? 0) : charge
      const rev = reduced ? 0 : power * 0.075 * Math.sin(t * 95 + i)
      const isKoOut = !!fx && fx.koReason === 'out' && fx.koTarget === i && fx.koTime > 0
      const outProgress = isKoOut ? fx.koTime : 0
      const distOut = Math.hypot(px, pz) || 1
      const fallX = isKoOut ? (px / distOut) * outProgress * 2.8 : 0
      const fallZ = isKoOut ? (pz / distOut) * outProgress * 2.8 : 0
      const fallY = isKoOut ? -3.4 * outProgress * outProgress : 0

      // 加速時はわずかに前傾、被弾転倒時はローカルピッチで大きく反り返る。
      const dashPitch = car && car.burst > 0.15 ? -Math.min(0.16, car.burst * 0.12) : 0
      const tilt = (car?.tilt ?? 0) + dashPitch + (isKoOut ? outProgress * 2.6 : 0)
      const bank = (car?.bank ?? 0) + (isKoOut ? outProgress * 1.9 : 0)
      const heading = car?.heading ?? Math.PI - angle + (reduced ? 0 : Math.sin(t) * 0.14)

      bug.position.set(px + rev + fallX, Math.abs(Math.sin(car?.tilt ?? 0)) * 0.63 + fallY, pz + fallZ)
      bug.rotation.set(tilt, heading, bank)
      shadow.visible = !isKoOut

      // 車輪の回転：移動速度＋ためこすり回転。
      const wheelSpin = reduced ? 0 : ((car?.speed ?? 0) * 2.6 + power * 22 + (car?.burst ?? 0) * 14) * dt
      for (const wh of wheels) {
        wh.rotation.x -= wheelSpin
      }

      const special = !!car?.special
      const bursting = !!car && car.burst > 0.16 && !isKoOut
      jet.visible = bursting
      const flicker = reduced ? 1 : 0.88 + 0.24 * Math.sin(t * 65 + i)
      const jetSize = special ? 2.1 : 1.05
      jet.scale.set(jetSize, (car?.burst ?? 0) * jetSize * flicker, jetSize)
      jetOuter.material.color.setHSL(special ? (t * 3.2) % 1 : 0.12, 1, 0.58)

      // 突進中の軌跡リング生成。
      if (bursting && !reduced && trailTimer >= 0.045) {
        const backX = px + Math.sin(heading) * 0.8
        const backZ = pz + Math.cos(heading) * 0.8
        const trailColor = special ? `hsl(${Math.floor((t * 360) % 360)}, 100%, 62%)` : bugs[ids[i]].color
        spawnTrail(backX, backZ, trailColor, special ? 1.55 : 1.05)
      }

      // ため中のタイヤ火花生成。
      if (car && power > 0.08 && !reduced && chargeSparkTimer >= 0.065) {
        const side = Math.sin(t * 40 + i) > 0 ? 0.65 : -0.65
        const bx = px + Math.sin(heading) * 0.8 + Math.cos(heading) * side
        const bz = pz + Math.cos(heading) * 0.8 - Math.sin(heading) * side
        const lv = chargeLevel(power)
        spawnParticle(
          bx,
          0.18,
          bz,
          Math.sin(heading) * (2.5 + power * 3) + (Math.sin(t * 91 + i) * 1.2),
          1.4 + power * 2,
          Math.cos(heading) * (2.5 + power * 3) + (Math.cos(t * 73 + i) * 1.2),
          lv === 3 ? '#ff6bff' : lv === 2 ? yellow : cyan,
          0.26,
          0.65 + power * 0.5,
          9,
        )
      }

      const level = chargeLevel(power)
      const rainbow = !i && level === 3
      if (i) glow.material.color.set(power > 0 ? (Math.sin(t * 30) > 0 ? '#ff2020' : '#ffffff') : '#ff804c')
      else if (rainbow) glow.material.color.setHSL((t * 2) % 1, 1, 0.6)
      else glow.material.color.set(levelColor[level])
      glow.scale.setScalar(1 + power * 0.35 + (rainbow ? 0.1 * Math.sin(t * 20) : 0))

      aura.visible = !!car && power > 0 && !isKoOut
      aura.position.x = bug.position.x
      aura.position.z = bug.position.z
      aura.scale.set(0.8 + power * 0.45, 0.4 + power * (rainbow ? 1.7 : 0.95), 0.8 + power * 0.45)
      if (i) aura.material.color.set('#ff3030')
      else if (rainbow) aura.material.color.setHSL((t * 2) % 1, 1, 0.55)
      else aura.material.color.set(levelColor[level])
      aura.material.opacity = 0.2 + power * 0.28

      chargeRing.visible = aura.visible
      chargeRing.position.x = bug.position.x
      chargeRing.position.z = bug.position.z
      const pulse = 1.35 - ((t * (1.8 + power * 2)) % 0.85)
      chargeRing.scale.setScalar(pulse * (0.85 + power * 0.45))
      chargeRing.material.color.copy(aura.material.color)
      chargeRing.material.opacity = Math.min(0.85, (1.35 - pulse) * 1.2)

      const hurt = fx?.hurt[i] ?? 0
      for (const m of armor) {
        m.emissive.set(hurt > 0 && Math.floor(hurt * 30) % 2 ? '#ffffff' : '#000000')
      }
    })
    if (trailTimer >= 0.045) trailTimer = 0
    if (chargeSparkTimer >= 0.065) chargeSparkTimer = 0

    // 外周リングの危険警告点滅（リングアウト間近）＆スーパーヒット閃光。
    if (!showcase) {
      const superFlash = !!fx && fx.spark > 0.22 && fx.power === 'super'
      const danger = maxDist > radius * 0.72
      if (superFlash) {
        outerRim.material.color.set(yellow)
        midRing.material.color.set('#ffffff')
      } else if (danger && (!reduced ? Math.sin(t * 24) > 0 : true)) {
        outerRim.material.color.set('#ff3b2f')
        midRing.material.color.set(cyan)
      } else {
        outerRim.material.color.set(cyan)
        midRing.material.color.set(cyan)
      }
    }

    // パーティクルと軌跡リングの更新。
    for (const p of particles) {
      if (p.life <= 0) continue
      p.life = Math.max(0, p.life - dt)
      if (p.life <= 0) {
        p.mesh.visible = false
        continue
      }
      p.vy -= p.gravity * dt
      p.mesh.position.x += p.vx * dt
      p.mesh.position.y = Math.max(0.05, p.mesh.position.y + p.vy * dt)
      p.mesh.position.z += p.vz * dt
      const ratio = p.life / p.maxLife
      p.mesh.scale.set(p.baseScale * ratio, p.baseScale * (0.6 + ratio * 1.4), p.baseScale * ratio)
      p.mesh.rotation.x += dt * 12
      p.mesh.rotation.y += dt * 15
      p.mesh.material.opacity = ratio
    }
    for (const tr of trails) {
      if (tr.life <= 0) continue
      tr.life = Math.max(0, tr.life - dt)
      if (tr.life <= 0) {
        tr.mesh.visible = false
        continue
      }
      const ratio = tr.life / tr.maxLife
      tr.mesh.scale.setScalar(tr.baseScale * (1 + (1 - ratio) * 0.9))
      tr.mesh.material.opacity = ratio * 0.65
    }

    // 衝撃波・ヒットフラッシュ球・ひっさつ光の柱。
    const big = fx?.power === 'super' ? 2.15 : fx?.power === 'good' ? 1.4 : 0.85
    const hitActive = !!fx && fx.spark > 0 && models.length === 2
    wave.visible = hitActive
    wave2.visible = hitActive && fx.power !== 'weak'
    flashBall.visible = hitActive && fx.spark > 0.22
    pillar.visible = hitActive && fx.power === 'super'
    if (fx && hitActive) {
      const progress = 0.4 - fx.spark
      wave.position.x = fx.x
      wave.position.z = fx.z
      wave.scale.setScalar(big * (1 + progress * 9.5))
      wave.material.opacity = Math.min(1, fx.spark * 3)
      wave.material.color.set(fx.power === 'super' ? yellow : '#ffffff')

      wave2.position.x = fx.x
      wave2.position.z = fx.z
      wave2.scale.setScalar(big * (0.7 + progress * 13.5))
      wave2.material.opacity = Math.min(0.85, fx.spark * 2.4)
      wave2.material.color.set(fx.power === 'super' ? '#ff4fd8' : cyan)

      if (flashBall.visible) {
        const fRatio = (fx.spark - 0.22) / 0.18
        flashBall.position.set(fx.x, 0.85, fx.z)
        flashBall.scale.setScalar(big * (0.6 + (1 - fRatio) * 1.4))
        flashBall.material.opacity = fRatio * 0.9
        flashBall.material.color.set(fx.power === 'super' ? '#fff4b8' : '#ffffff')
      }
      if (pillar.visible) {
        const pRatio = fx.spark / 0.4
        pillar.position.set(fx.x, 3.5, fx.z)
        pillar.scale.set(0.6 + (1 - pRatio) * 1.4, 1, 0.6 + (1 - pRatio) * 1.4)
        pillar.material.opacity = pRatio * 0.72
      }
    }

    // カメラのダイナミックズーム＆シェイク。
    const targetZoom =
      showcase || reduced
        ? 1
        : fx && fx.koTime > 0
          ? 1.09
          : fx && fx.spark > 0.15 && fx.power === 'super'
            ? 1.13
            : fx && fx.spark > 0.18 && fx.power === 'good'
              ? 1.05
              : 1
    if (Math.abs(targetZoom - currentZoom) > 0.001) {
      currentZoom += (targetZoom - currentZoom) * Math.min(1, dt * 10)
      camera.zoom = currentZoom
      camera.updateProjectionMatrix()
    }

    const shake = reduced ? 0 : (fx?.shake ?? 0)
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
    const geos = new Set<T.BufferGeometry>()
    const mats = new Set<T.Material>()
    scene.traverse((obj) => {
      if (obj instanceof T.Mesh) {
        geos.add(obj.geometry)
        if (Array.isArray(obj.material)) obj.material.forEach((m) => mats.add(m))
        else mats.add(obj.material)
      }
    })
    geos.forEach((g) => g.dispose())
    mats.forEach((m) => m.dispose())
    scene.environment?.dispose()
    renderer.dispose()
  }

  return { draw, dispose, toScreen }
}
