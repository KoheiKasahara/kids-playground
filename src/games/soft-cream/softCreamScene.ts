import * as THREE from 'three'
import { observeGameActivity } from '../../utils/gameActivity'
import { buildCreamGeometry } from './creamGeometry'
import { creamHeight, guideTargetForNodes, type CreamNode } from './creamSim'
import { findCone, findFlavor, type ConeId, type FlavorId, type ToppingId } from './data'

export type SceneMode = 'swirl' | 'done' | 'eating'

export type SoftCreamSceneState = {
  nodes: readonly CreamNode[]
  flavorId: FlavorId
  coneId: ConeId
  toppings: readonly ToppingId[]
  coneX: number
  coneZ: number
  leverOn: boolean
  guideEnabled: boolean
  mode: SceneMode
}

export type SoftCreamSceneHandle = {
  sync: (state: SoftCreamSceneState) => void
  orbitBy: (deltaYaw: number) => void
  triggerBiteBurst: () => void
  dispose: () => void
}

const NOZZLE_Y = 2.72
const SPRINKLE_COLORS = ['#ff5b7f', '#ffd23f', '#52d1ff', '#7ee081', '#ffffff', '#ff9f43']

/** ワッフルコーンの格子模様テクスチャをCanvasで生成する。 */
function createWaffleTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 128
  const ctx = canvas.getContext('2d')
  if (!ctx) return null

  ctx.fillStyle = '#d99a52'
  ctx.fillRect(0, 0, 128, 128)
  ctx.strokeStyle = '#a8692a'
  ctx.lineWidth = 4
  for (let i = -128; i < 256; i += 22) {
    ctx.beginPath()
    ctx.moveTo(i, 0)
    ctx.lineTo(i + 128, 128)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(i + 128, 0)
    ctx.lineTo(i, 128)
    ctx.stroke()
  }
  ctx.strokeStyle = '#f2be7a'
  ctx.lineWidth = 2
  for (let i = -128; i < 256; i += 22) {
    ctx.beginPath()
    ctx.moveTo(i + 2, 0)
    ctx.lineTo(i + 130, 128)
    ctx.stroke()
  }
  const tex = new THREE.CanvasTexture(canvas)
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(3, 2)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

/** 選択中うつわの3Dグループを構築する（口の上端がローカル y = 0）。 */
function buildConeMeshGroup(coneId: ConeId, waffleTex: THREE.CanvasTexture | null): THREE.Group {
  const group = new THREE.Group()
  const def = findCone(coneId)

  if (coneId === 'waffle') {
    const bodyGeo = new THREE.ConeGeometry(0.8, 2.05, 28, 1, true)
    bodyGeo.rotateX(Math.PI)
    const bodyMat = new THREE.MeshStandardMaterial({
      color: waffleTex ? '#ffffff' : def.baseColor,
      map: waffleTex,
      roughness: 0.72,
      side: THREE.DoubleSide,
    })
    const body = new THREE.Mesh(bodyGeo, bodyMat)
    body.position.y = -1.025
    group.add(body)

    const rimGeo = new THREE.TorusGeometry(0.79, 0.055, 10, 28)
    rimGeo.rotateX(Math.PI / 2)
    const rimMat = new THREE.MeshStandardMaterial({ color: '#c9863f', roughness: 0.65 })
    const rim = new THREE.Mesh(rimGeo, rimMat)
    rim.position.y = -0.02
    group.add(rim)

    // 持ち手の白い紙スリーブ
    const sleeveGeo = new THREE.CylinderGeometry(0.46, 0.25, 0.85, 24, 1, true)
    const sleeveMat = new THREE.MeshStandardMaterial({ color: '#fff8f2', roughness: 0.85, side: THREE.DoubleSide })
    const sleeve = new THREE.Mesh(sleeveGeo, sleeveMat)
    sleeve.position.y = -1.28
    group.add(sleeve)
  } else if (coneId === 'crispy') {
    // 定番のお花型コーン
    const bodyGeo = new THREE.CylinderGeometry(0.68, 0.32, 1.55, 24)
    const bodyMat = new THREE.MeshStandardMaterial({ color: def.baseColor, roughness: 0.78 })
    const body = new THREE.Mesh(bodyGeo, bodyMat)
    body.position.y = -0.95
    group.add(body)

    // お花型の広がった口
    const flareGeo = new THREE.CylinderGeometry(0.86, 0.68, 0.34, 24)
    const flare = new THREE.Mesh(flareGeo, bodyMat)
    flare.position.y = -0.17
    group.add(flare)

    const ringGeo = new THREE.TorusGeometry(0.74, 0.045, 8, 24)
    ringGeo.rotateX(Math.PI / 2)
    const ringMat = new THREE.MeshStandardMaterial({ color: def.accentColor, roughness: 0.72 })
    const ring = new THREE.Mesh(ringGeo, ringMat)
    ring.position.y = -0.34
    group.add(ring)
  } else {
    // カップ
    const cupGeo = new THREE.CylinderGeometry(0.88, 0.62, 1.32, 28)
    const cupMat = new THREE.MeshStandardMaterial({ color: def.baseColor, roughness: 0.45 })
    const cup = new THREE.Mesh(cupGeo, cupMat)
    cup.position.y = -0.68
    group.add(cup)

    const bandGeo = new THREE.CylinderGeometry(0.81, 0.74, 0.32, 28)
    const bandMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.5 })
    const band = new THREE.Mesh(bandGeo, bandMat)
    band.position.y = -0.58
    group.add(band)

    const rimGeo = new THREE.TorusGeometry(0.88, 0.055, 10, 28)
    rimGeo.rotateX(Math.PI / 2)
    const rimMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.4 })
    const rim = new THREE.Mesh(rimGeo, rimMat)
    rim.position.y = -0.02
    group.add(rim)
  }

  return group
}

/** グループ内のジオメトリとマテリアルをすべて解放する（共有テクスチャは除く）。 */
function disposeGroup(group: THREE.Object3D, skipTexture?: THREE.Texture | null): void {
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry.dispose()
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material]
      for (const m of mats) {
        if (m instanceof THREE.MeshStandardMaterial && m.map && m.map !== skipTexture) {
          m.map.dispose()
        }
        m.dispose()
      }
    }
  })
}

/** トッピングの3Dオブジェクトを再構築する。 */
function rebuildToppings(
  parent: THREE.Group,
  nodes: readonly CreamNode[],
  toppings: readonly ToppingId[],
): void {
  disposeGroup(parent)
  parent.clear()
  if (nodes.length < 3 || toppings.length === 0) return

  const body = nodes.filter((n) => !n.isTip)
  const topNode = nodes[nodes.length - 1]
  const upperStart = Math.floor(body.length * 0.22)

  if (toppings.includes('sprinkles')) {
    const geo = new THREE.CapsuleGeometry(0.026, 0.07, 4, 6)
    const count = Math.min(48, Math.max(12, Math.floor(body.length * 0.45)))
    for (let i = 0; i < count; i++) {
      const idx = upperStart + ((i * 7) % Math.max(1, body.length - upperStart))
      const n = body[idx]
      const theta = i * 2.39996
      const r = n.radius * 0.96
      const mat = new THREE.MeshStandardMaterial({
        color: SPRINKLE_COLORS[i % SPRINKLE_COLORS.length],
        roughness: 0.35,
      })
      const mesh = new THREE.Mesh(geo.clone(), mat)
      mesh.position.set(n.x + Math.cos(theta) * r, n.y + 0.03, n.z + Math.sin(theta) * r)
      mesh.rotation.set(i * 0.9, theta, i * 1.3)
      parent.add(mesh)
    }
    geo.dispose()
  }

  const addSauce = (colorHex: string, offsetPhase: number) => {
    const mat = new THREE.MeshStandardMaterial({
      color: colorHex,
      roughness: 0.16,
      metalness: 0.05,
    })
    const startIdx = Math.floor(body.length * 0.45)
    for (let i = startIdx; i < body.length; i += 4) {
      const n = body[i]
      const theta = i * 1.15 + offsetPhase
      const r = n.radius * 0.92
      const drop = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), mat)
      drop.scale.set(1, 1.35, 1)
      drop.position.set(n.x + Math.cos(theta) * r, n.y + 0.02, n.z + Math.sin(theta) * r)
      parent.add(drop)
    }
  }

  if (toppings.includes('choco-sauce')) {
    addSauce('#4b2714', 0)
  }
  if (toppings.includes('berry-sauce')) {
    addSauce('#e83b68', 1.4)
  }

  if (toppings.includes('cherry')) {
    const cherryGroup = new THREE.Group()
    const berry = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 16, 14),
      new THREE.MeshStandardMaterial({ color: '#e62243', roughness: 0.15, metalness: 0.05 }),
    )
    cherryGroup.add(berry)
    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.015, 0.015, 0.28, 6),
      new THREE.MeshStandardMaterial({ color: '#4d8a32', roughness: 0.6 }),
    )
    stem.position.set(0.05, 0.21, 0)
    stem.rotation.z = -0.35
    cherryGroup.add(stem)
    const anchor = body[Math.max(0, body.length - 5)] ?? topNode
    cherryGroup.position.set(anchor.x + 0.12, Math.max(anchor.y, topNode.y - 0.18), anchor.z + 0.12)
    parent.add(cherryGroup)
  }

  if (toppings.includes('wafer')) {
    const waferGroup = new THREE.Group()
    const stick = new THREE.Mesh(
      new THREE.CylinderGeometry(0.068, 0.068, 1.05, 12),
      new THREE.MeshStandardMaterial({ color: '#e3b374', roughness: 0.65 }),
    )
    waferGroup.add(stick)
    for (let i = -2; i <= 2; i++) {
      const stripe = new THREE.Mesh(
        new THREE.TorusGeometry(0.069, 0.014, 6, 12),
        new THREE.MeshStandardMaterial({ color: '#8f552b', roughness: 0.5 }),
      )
      stripe.rotation.x = Math.PI / 2 + 0.35
      stripe.position.y = i * 0.18
      waferGroup.add(stripe)
    }
    const mid = body[Math.floor(body.length * 0.65)] ?? topNode
    waferGroup.position.set(mid.x + 0.34, mid.y + 0.26, mid.z + 0.1)
    waferGroup.rotation.set(0.12, 0.2, -0.52)
    parent.add(waferGroup)
  }
}

/** Three.js のソフトクリーム3Dシーンを生成する。WebGL非対応環境では安全なダミーハンドルを返す。 */
export function createSoftCreamScene(
  container: HTMLElement,
  initial: SoftCreamSceneState,
): SoftCreamSceneHandle {
  let renderer: THREE.WebGLRenderer
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'default' })
  } catch {
    return {
      sync: () => {},
      orbitBy: () => {},
      triggerBiteBurst: () => {},
      dispose: () => {},
    }
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.08
  renderer.domElement.style.width = '100%'
  renderer.domElement.style.height = '100%'
  renderer.domElement.style.display = 'block'
  container.appendChild(renderer.domElement)

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 40)
  camera.position.set(0, 2.1, 7.6)
  camera.lookAt(0, 0.85, 0)

  // 美味しそうに見える柔らかな3点照明
  const hemi = new THREE.HemisphereLight('#fffaf2', '#ffd9e8', 1.15)
  scene.add(hemi)
  const keyLight = new THREE.DirectionalLight('#fff8eb', 1.35)
  keyLight.position.set(3.6, 6.2, 4.8)
  scene.add(keyLight)
  const rimLight = new THREE.DirectionalLight('#d7f0ff', 0.65)
  rimLight.position.set(-4.2, 3.2, -3.5)
  scene.add(rimLight)

  // ---- ソフトクリームマシン（上部） ----
  const machineGroup = new THREE.Group()
  scene.add(machineGroup)

  const bodyMat = new THREE.MeshStandardMaterial({ color: '#f4f6fb', metalness: 0.28, roughness: 0.28 })
  const pinkAccentMat = new THREE.MeshStandardMaterial({ color: '#ff8fb1', roughness: 0.35 })
  const darkMetalMat = new THREE.MeshStandardMaterial({ color: '#5c6678', metalness: 0.45, roughness: 0.35 })

  const machineHead = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.35, 1.65), bodyMat)
  machineHead.position.set(0, NOZZLE_Y + 1.02, -0.1)
  machineGroup.add(machineHead)

  const frontTrim = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.28, 0.08), pinkAccentMat)
  frontTrim.position.set(0, NOZZLE_Y + 1.45, 0.72)
  machineGroup.add(frontTrim)

  // フレーバー表示ランプ（2色対応）
  const badgeMatA = new THREE.MeshStandardMaterial({ color: '#fff9ed', roughness: 0.3 })
  const badgeMatB = new THREE.MeshStandardMaterial({ color: '#fff9ed', roughness: 0.3 })
  const badgeA = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.08, 18), badgeMatA)
  badgeA.rotation.x = Math.PI / 2
  badgeA.position.set(-0.2, NOZZLE_Y + 0.92, 0.72)
  machineGroup.add(badgeA)
  const badgeB = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.08, 18), badgeMatB)
  badgeB.rotation.x = Math.PI / 2
  badgeB.position.set(0.2, NOZZLE_Y + 0.92, 0.72)
  machineGroup.add(badgeB)

  // 星型ノズル（口金）
  const nozzleCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.24, 0.34, 14), darkMetalMat)
  nozzleCollar.position.set(0, NOZZLE_Y + 0.18, 0)
  machineGroup.add(nozzleCollar)

  // 可動レバー
  const leverPivot = new THREE.Group()
  leverPivot.position.set(0.88, NOZZLE_Y + 0.92, 0.72)
  machineGroup.add(leverPivot)
  const leverArm = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.78, 12), darkMetalMat)
  leverArm.position.set(0, 0.32, 0.12)
  leverArm.rotation.x = 0.25
  leverPivot.add(leverArm)
  const leverKnob = new THREE.Mesh(
    new THREE.SphereGeometry(0.15, 16, 14),
    new THREE.MeshStandardMaterial({ color: '#ff4f79', roughness: 0.25 }),
  )
  leverKnob.position.set(0, 0.7, 0.22)
  leverPivot.add(leverKnob)

  // 押し出し中のクリーム柱
  const streamMat = new THREE.MeshStandardMaterial({ color: '#fff9ed', roughness: 0.34 })
  const streamMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.19, 1, 14), streamMat)
  streamMesh.visible = false
  scene.add(streamMesh)

  // ---- コーン＋クリーム＋トッピング（下部） ----
  const waffleTex = createWaffleTexture()
  const coneRoot = new THREE.Group()
  scene.add(coneRoot)

  const coneHolder = new THREE.Group()
  coneRoot.add(coneHolder)

  const creamMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.34,
    metalness: 0.02,
  })
  const creamMesh = new THREE.Mesh(new THREE.BufferGeometry(), creamMat)
  coneRoot.add(creamMesh)

  const toppingsGroup = new THREE.Group()
  coneRoot.add(toppingsGroup)

  // くるくるガイドリング
  const guideGroup = new THREE.Group()
  coneRoot.add(guideGroup)
  const guideRingMat = new THREE.MeshBasicMaterial({
    color: '#ff6b9c',
    transparent: true,
    opacity: 0.52,
    side: THREE.DoubleSide,
  })
  const guideRing = new THREE.Mesh(new THREE.RingGeometry(0.92, 1.04, 36), guideRingMat)
  guideRing.rotation.x = -Math.PI / 2
  guideGroup.add(guideRing)
  const guideDot = new THREE.Mesh(
    new THREE.SphereGeometry(0.09, 12, 10),
    new THREE.MeshBasicMaterial({ color: '#ffdf4d' }),
  )
  guideGroup.add(guideDot)

  // 食べる演出のキラキラパーティクル
  type Particle = { mesh: THREE.Mesh; vx: number; vy: number; vz: number; life: number }
  const particles: Particle[] = []
  const particleGroup = new THREE.Group()
  scene.add(particleGroup)

  // 状態トラッキング
  let currentState: SoftCreamSceneState = initial
  let lastConeId: ConeId | null = null
  let lastNodesRef: readonly CreamNode[] | null = null
  let lastFlavorId: FlavorId | null = null
  let lastToppingsKey = ''
  let orbitYaw = 0
  let targetOrbitYaw = 0
  let smoothConeX = 0
  let smoothConeZ = 0
  let smoothConeY = 1.1
  let leverAngle = 0
  let machineY = 0
  let active = true
  let disposed = false
  let rafId = 0
  let lastTime = performance.now()
  let elapsed = 0

  const resize = () => {
    const w = Math.max(1, container.clientWidth)
    const h = Math.max(1, container.clientHeight)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    renderer.setSize(w, h, false)
  }

  const syncVisuals = (state: SoftCreamSceneState) => {
    currentState = state
    const flavor = findFlavor(state.flavorId)
    badgeMatA.color.set(flavor.colorA)
    badgeMatB.color.set(flavor.colorB)
    streamMat.color.set(flavor.mix ? flavor.colorB : flavor.colorA)

    if (lastConeId !== state.coneId) {
      disposeGroup(coneHolder, waffleTex)
      coneHolder.clear()
      coneHolder.add(buildConeMeshGroup(state.coneId, waffleTex))
      lastConeId = state.coneId
    }

    const nodesChanged = lastNodesRef !== state.nodes || lastFlavorId !== state.flavorId
    if (nodesChanged) {
      const nextGeo = buildCreamGeometry(state.nodes, flavor)
      creamMesh.geometry.dispose()
      creamMesh.geometry = nextGeo
      lastNodesRef = state.nodes
      lastFlavorId = state.flavorId
    }

    const toppingsKey = state.toppings.join(',')
    if (nodesChanged || lastToppingsKey !== toppingsKey) {
      rebuildToppings(toppingsGroup, state.nodes, state.toppings)
      lastToppingsKey = toppingsKey
    }
  }

  syncVisuals(initial)
  resize()

  const resizeObserver = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null
  resizeObserver?.observe(container)

  const tick = (now: number) => {
    if (disposed || !active) return
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000))
    lastTime = now
    elapsed += dt

    const isSwirl = currentState.mode === 'swirl'
    const h = creamHeight(currentState.nodes)

    // レバーの角度アニメーション
    const targetLever = currentState.leverOn && isSwirl ? 1.15 : 0
    leverAngle += (targetLever - leverAngle) * Math.min(1, dt * 14)
    leverPivot.rotation.x = leverAngle

    // マシンの退避アニメーション（完成時は上へすっと上げる）
    const targetMachineY = isSwirl ? 0 : 3.4
    machineY += (targetMachineY - machineY) * Math.min(1, dt * 6)
    machineGroup.position.y = machineY

    // コーンの位置と自然な高さ調整
    const targetX = isSwirl ? currentState.coneX : 0
    const targetZ = isSwirl ? currentState.coneZ : 0
    const targetY = isSwirl ? Math.max(-0.55, 1.32 - h * 0.62) : Math.max(-0.45, 0.55 - h * 0.28)
    const prevX = smoothConeX
    const prevZ = smoothConeZ
    smoothConeX += (targetX - smoothConeX) * Math.min(1, dt * 16)
    smoothConeZ += (targetZ - smoothConeZ) * Math.min(1, dt * 16)
    smoothConeY += (targetY - smoothConeY) * Math.min(1, dt * 8)

    coneRoot.position.set(smoothConeX, smoothConeY, smoothConeZ)

    if (isSwirl) {
      // 手首で回しているようなわずかな傾き
      const vx = (smoothConeX - prevX) / dt
      const vz = (smoothConeZ - prevZ) / dt
      coneRoot.rotation.z = THREE.MathUtils.clamp(-vx * 0.045, -0.18, 0.18)
      coneRoot.rotation.x = THREE.MathUtils.clamp(vz * 0.045, -0.18, 0.18)
      coneRoot.rotation.y += (0 - coneRoot.rotation.y) * Math.min(1, dt * 8)
    } else {
      coneRoot.rotation.x *= 0.88
      coneRoot.rotation.z *= 0.88
      targetOrbitYaw += dt * 0.35
      orbitYaw += (targetOrbitYaw - orbitYaw) * Math.min(1, dt * 10)
      coneRoot.rotation.y = orbitYaw
    }

    // 押し出し中のクリーム柱
    if (isSwirl && currentState.leverOn) {
      const topWorldY = smoothConeY + Math.max(0.08, h - 0.1)
      const streamLen = Math.max(0.15, NOZZLE_Y - topWorldY)
      streamMesh.visible = true
      streamMesh.scale.set(1, streamLen, 1)
      streamMesh.position.set(0, topWorldY + streamLen * 0.5, 0)
    } else {
      streamMesh.visible = false
    }

    // くるくるガイドリング
    if (isSwirl && currentState.guideEnabled) {
      const target = guideTargetForNodes(currentState.nodes)
      guideGroup.visible = true
      guideGroup.position.y = target.y
      guideRing.scale.set(target.radius, target.radius, 1)
      const dotAngle = -elapsed * 2.6
      guideDot.position.set(Math.cos(dotAngle) * target.radius, 0.03, Math.sin(dotAngle) * target.radius)
    } else {
      guideGroup.visible = false
    }

    // カメラ位置の滑らかな切り替え（完成時はコーン下端〜クリーム上端まで全体が収まるよう自動引き）
    const totalSpan = 2.05 + Math.max(0.8, h + 0.45)
    const camTargetY = isSwirl ? 1.85 : smoothConeY + h * 0.35 + 0.25
    const camTargetZ = isSwirl ? 7.4 : Math.max(6.4, totalSpan * 1.68)
    const lookTargetY = isSwirl ? 1.05 : smoothConeY + h * 0.32 - 0.15
    camera.position.y += (camTargetY - camera.position.y) * Math.min(1, dt * 5)
    camera.position.z += (camTargetZ - camera.position.z) * Math.min(1, dt * 5)
    camera.lookAt(0, lookTargetY, 0)

    // 食べるパーティクル更新
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i]
      p.life -= dt
      if (p.life <= 0) {
        particleGroup.remove(p.mesh)
        p.mesh.geometry.dispose()
        ;(p.mesh.material as THREE.Material).dispose()
        particles.splice(i, 1)
        continue
      }
      p.vy -= 4.2 * dt
      p.mesh.position.x += p.vx * dt
      p.mesh.position.y += p.vy * dt
      p.mesh.position.z += p.vz * dt
      const s = Math.max(0.01, p.life * 1.8)
      p.mesh.scale.setScalar(s)
    }

    renderer.render(scene, camera)
    rafId = window.requestAnimationFrame(tick)
  }

  const stopActivity = observeGameActivity((isActive) => {
    active = isActive
    if (active && !disposed) {
      lastTime = performance.now()
      window.cancelAnimationFrame(rafId)
      rafId = window.requestAnimationFrame(tick)
    } else {
      window.cancelAnimationFrame(rafId)
    }
  })

  return {
    sync: syncVisuals,
    orbitBy: (deltaYaw) => {
      targetOrbitYaw += deltaYaw
    },
    triggerBiteBurst: () => {
      const flavor = findFlavor(currentState.flavorId)
      const h = creamHeight(currentState.nodes)
      const originY = smoothConeY + Math.max(0.2, h)
      for (let i = 0; i < 10; i++) {
        const angle = (i / 10) * Math.PI * 2
        const speed = 1.1 + (i % 3) * 0.45
        const mesh = new THREE.Mesh(
          new THREE.SphereGeometry(0.075, 8, 6),
          new THREE.MeshStandardMaterial({ color: i % 2 === 0 ? flavor.colorA : flavor.colorB, roughness: 0.4 }),
        )
        mesh.position.set(0, originY, 0)
        particleGroup.add(mesh)
        particles.push({
          mesh,
          vx: Math.cos(angle) * speed,
          vy: 1.4 + (i % 2) * 0.8,
          vz: Math.sin(angle) * speed,
          life: 0.55,
        })
      }
    },
    dispose: () => {
      disposed = true
      window.cancelAnimationFrame(rafId)
      stopActivity()
      resizeObserver?.disconnect()
      disposeGroup(machineGroup)
      disposeGroup(coneHolder, waffleTex)
      disposeGroup(toppingsGroup)
      disposeGroup(guideGroup)
      disposeGroup(particleGroup)
      creamMesh.geometry.dispose()
      creamMat.dispose()
      streamMesh.geometry.dispose()
      streamMat.dispose()
      waffleTex?.dispose()
      renderer.dispose()
      renderer.domElement.remove()
    },
  }
}
