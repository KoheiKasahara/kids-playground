import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { observeGameActivity } from '../../../utils/gameActivity'
import { isBuilding, type Scale, type TilePart } from '../parts'
import { COLS, ROWS, scaleOf, type Ground, type Town } from '../town'
import { flightsOf } from '../airTraffic'
import type { Weather } from '../TownWeather'
import type { VehicleKind } from '../vehicles'
import { buildTownModel, type TownModel } from './townModel'
import { buildingCenter, farDistance, fitDistance, tileAt, tileCenter } from './townLayout'
import { advanceTracks, headingOf, startTracks, trackPoseInto, type Track, type TrackPose } from './vehicleTracks'
import { surfaceHeight, vehicleModel } from './vehicleModels'
import { createTownFireworks } from './townFireworks'

// できた まちを 3D で ながめる がめん。three.js の OrbitControls で 1ぽんゆびで まわし、2ほんゆびで ずらす・ちかづく。
// くるま・でんしゃは 2D と おなじ きまりで はしり、のって ながめる ことも できる。

export type TownPick =
  | { kind: 'part'; part: TilePart; bridge: boolean; scale: Scale }
  | { kind: 'ground'; ground: Ground }
  | { kind: 'vehicle'; vehicle: VehicleKind; id: number }

export type VehicleCounts = { car: number; train: number } & Partial<Record<VehicleKind, number>>

export type TownSceneCallbacks = {
  /** かけるように なった。はしって いる のりものの かずも しらせる。 */
  ready: (counts: VehicleCounts) => void
  /** WebGL が つかえない・とちゅうで きえた。 */
  error: () => void
  /** ゆびで さわって ぐるっと まわるのが とまった。 */
  tour: (on: boolean) => void
  pick: (pick: TownPick) => void
}

export type TownSceneHandle = {
  setNight: (night: boolean) => void
  setWeather: (weather: Weather) => void
  fireworks: () => boolean
  setTour: (on: boolean) => void
  /** よこに まわす（1 で みぎへ）。 */
  turn: (step: number) => void
  /** ちかづく（1）・はなれる（-1）。 */
  zoom: (step: number) => void
  /** くるま・でんしゃに のる。のって いる ときは つぎの 1だいへ。のれなければ false。 */
  ride: (kind: VehicleKind, id?: number) => boolean
  /** そらから ながめる みかたに もどる。 */
  land: () => void
  dispose: () => void
}

const FOV = 42
/** ほしと つきを おく そらの はんけい。ちず ぜんたいを はなれて みても そとがわに ある。 */
const SKY_RADIUS = 240
/** たいようの むき（かげの おちる ほう）。 */
const SUN_OFFSET = new THREE.Vector3(7, 14, 9)
const STEP_SECONDS = 1
const INTRO_SECONDS = 1.8
const NIGHT_SECONDS = 0.7
/** うごく ものの かげを かきなおす かんかく（びょう）。まいフレーム えがかず 20fps に おさえて してんいどうを なめらかに する。 */
const SHADOW_INTERVAL = 1 / 20
const SHADOW_MAP_SIZE = 1024
const HOME_PHI = 0.98
const HOME_THETA = 0.42
const TAP_PX = 8
const SKY = { day: new THREE.Color('#bfe6ff'), night: new THREE.Color('#141c3a') }
const HEMI = { day: new THREE.Color('#ffffff'), night: new THREE.Color('#8ea2ff'), groundDay: new THREE.Color('#9ccf73'), groundNight: new THREE.Color('#1d2540') }
const SUN = { day: new THREE.Color('#fff4e0'), night: new THREE.Color('#a9bcff') }
const WEATHER_SKY = { rain: new THREE.Color('#849cba'), snow: new THREE.Color('#d7e3f0') }
const CLOUD = { day: new THREE.Color('#ffffff'), night: new THREE.Color('#5b6488') }
/** のって いる ときの カメラ（のりものの うしろ・うえ と、みる さき）。 */
const ROAD_CAMERA = { back: 0.8, up: 0.36, ahead: 0.9, look: 0.08 }
const RIDE_CAMERA: Partial<Record<VehicleKind, typeof ROAD_CAMERA>> = {
  train: { back: 1.45, up: 0.72, ahead: 1.1, look: 0 },
  boat: { back: 0.92, up: 0.35, ahead: 1.35, look: 0.08 },
  yacht: { back: 1.1, up: 0.53, ahead: 1.4, look: 0.09 },
  plane: { back: 2.3, up: 1.25, ahead: 5.3, look: -3.25 },
  helicopter: { back: 1.8, up: 1.05, ahead: 4.2, look: -2.05 },
}
const NOOP: TownSceneHandle = {
  setNight: () => {}, setWeather: () => {}, fireworks: () => false, setTour: () => {}, turn: () => {}, zoom: () => {}, ride: () => false, land: () => {}, dispose: () => {},
}

/** これより せまい がめんは スマホと して かるく えがく。 */
const PHONE_WIDTH = 768
/** えがく ピクセルの かずの うえかぎり（おおきな がめんでも おもく なりすぎない）。 */
const PIXEL_BUDGET = 2_500_000

const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value))

/** がめんの こまかさ。スマホは 1.5ばい、ほかは 2ばい まで、さらに ピクセルの かずで おさえる。 */
export function pixelRatioFor(width: number, height: number, deviceRatio = window.devicePixelRatio || 1): number {
  const cap = width < PHONE_WIDTH ? 1.5 : 2
  return Math.min(Math.max(1, deviceRatio), cap, Math.sqrt(PIXEL_BUDGET / Math.max(1, width * height)))
}
const ease = (t: number) => 1 - Math.pow(1 - t, 3)

function skyDecor(): { group: THREE.Group; stars: THREE.PointsMaterial; moon: THREE.MeshBasicMaterial; cloud: THREE.MeshLambertMaterial; dispose: () => void } {
  const group = new THREE.Group()
  group.name = 'town-sky'
  const positions: number[] = []
  let seed = 7
  const random = () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  for (let n = 0; n < 260; n += 1) {
    const angle = random() * Math.PI * 2
    const height = 0.15 + random() * 0.85
    const flat = Math.sqrt(1 - height * height)
    positions.push(Math.cos(angle) * flat * SKY_RADIUS, height * SKY_RADIUS, Math.sin(angle) * flat * SKY_RADIUS)
  }
  const starGeometry = new THREE.BufferGeometry()
  starGeometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  const stars = new THREE.PointsMaterial({ color: '#fff8d6', size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false })
  const points = new THREE.Points(starGeometry, stars)
  points.name = 'town-stars'
  group.add(points)

  const moonGeometry = new THREE.IcosahedronGeometry(SKY_RADIUS * 0.03, 2)
  const moon = new THREE.MeshBasicMaterial({ color: '#fff6c8', transparent: true, opacity: 0 })
  const moonMesh = new THREE.Mesh(moonGeometry, moon)
  moonMesh.position.set(-SKY_RADIUS * 0.375, SKY_RADIUS * 0.425, -SKY_RADIUS * 0.575)
  group.add(moonMesh)

  const puffGeometry = new THREE.IcosahedronGeometry(1, 0)
  const cloud = new THREE.MeshLambertMaterial({ color: '#ffffff' })
  // くもは ちずより したに うかべる（そらに うかぶ しまの まち）。うえに おくと まちを かくして しまう。
  // ちずの まわりに ならべる くも（4つずつの たま）を まとめて 1かいで えがく。ひろい ちずほど おおく ならべる。
  const edge = Math.max(COLS, ROWS) / 2
  const count = Math.round(edge * 1.3)
  const clouds = new THREE.InstancedMesh(puffGeometry, cloud, count * 4)
  clouds.name = 'town-clouds'
  clouds.frustumCulled = false
  const puff = new THREE.Object3D()
  for (let n = 0; n < count; n += 1) {
    const angle = (n / count) * Math.PI * 2 + random() * 0.4
    const radius = edge + 2 + random() * 6
    const center = new THREE.Vector3(Math.cos(angle) * radius, -2.6 + random() * 1.1, Math.sin(angle) * radius)
    for (let p = 0; p < 4; p += 1) {
      const size = 0.55 + random() * 0.5
      puff.scale.set(size * 1.3, size, size)
      puff.position.set(center.x + (p - 1.5) * 0.7, center.y + random() * 0.3, center.z + (random() - 0.5) * 0.6)
      puff.updateMatrix()
      clouds.setMatrixAt(n * 4 + p, puff.matrix)
    }
  }
  group.add(clouds)
  return {
    group, stars, moon, cloud,
    dispose() {
      starGeometry.dispose()
      stars.dispose()
      moonGeometry.dispose()
      moon.dispose()
      puffGeometry.dispose()
      cloud.dispose()
      clouds.dispose()
    },
  }
}

/** focus は はじめに ながめる マス（2D で みて いた ばしょ）。 */
export function createTownScene(host: HTMLDivElement, town: Town, night: boolean, callbacks: TownSceneCallbacks, focus?: number): TownSceneHandle {
  let renderer: THREE.WebGLRenderer
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
  } catch {
    callbacks.error()
    return NOOP
  }
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  renderer.shadowMap.autoUpdate = false
  renderer.shadowMap.needsUpdate = true
  renderer.domElement.setAttribute('aria-hidden', 'true')
  renderer.domElement.style.touchAction = 'none'
  renderer.domElement.style.display = 'block'
  host.appendChild(renderer.domElement)

  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
  const scene = new THREE.Scene()
  scene.background = SKY.day.clone()
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.05, 700)
  const hemi = new THREE.HemisphereLight(HEMI.day, HEMI.groundDay, 1.7)
  const sun = new THREE.DirectionalLight(SUN.day, 2.4)
  sun.position.copy(SUN_OFFSET)
  sun.castShadow = true
  sun.shadow.mapSize.set(SHADOW_MAP_SIZE, SHADOW_MAP_SIZE)
  sun.shadow.bias = -0.0004
  sun.shadow.normalBias = 0.02
  let shadowSpan = 0
  let shadowTargetX = Number.NaN
  let shadowTargetZ = Number.NaN
  let lastShadowAt = -SHADOW_INTERVAL
  scene.add(hemi, sun, sun.target)

  const model: TownModel = buildTownModel(town)
  scene.add(model.root)
  const sky = skyDecor()
  scene.add(sky.group)

  const random = Math.random
  let tracks: Track[] = startTracks(town, random)
  const vehicles = new Map<number, { group: THREE.Group; kind: VehicleKind }>()
  const vehicleRoot = new THREE.Group()
  vehicleRoot.name = 'town-vehicles'

  function addVehicle(id: number, kind: VehicleKind, variant: number) {
    const group = vehicleModel(model.kit, kind, variant)
    group.userData.vehicleId = id
    vehicles.set(id, { group, kind })
    vehicleRoot.add(group)
    return group
  }

  for (const { lead } of tracks) addVehicle(lead.id, lead.kind, lead.variant)
  const flights = flightsOf(town).map((flight, index) => {
    const group = addVehicle(-index - 1, flight.kind, 0)
    return { flight, group, rotor: group.getObjectByName('helicopter-rotor') }
  })
  scene.add(vehicleRoot)

  const fireworkShow = createTownFireworks(reducedMotion)
  scene.add(fireworkShow.root)
  let progress = 0

  // タップした ところの しるし。
  const markerGeometry = new THREE.RingGeometry(0.42, 0.5, 32).rotateX(-Math.PI / 2)
  const markerMaterial = new THREE.MeshBasicMaterial({ color: '#ffd43b', transparent: true, opacity: 0, depthWrite: false })
  const marker = new THREE.Mesh(markerGeometry, markerMaterial)
  marker.visible = false
  scene.add(marker)
  let markerStart = -1

  const controls = new OrbitControls(camera, renderer.domElement)
  controls.enableDamping = true
  controls.dampingFactor = 0.08
  controls.rotateSpeed = 0.7
  controls.panSpeed = 0.9
  controls.screenSpacePanning = false
  controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN }
  controls.minDistance = 2.2
  controls.minPolarAngle = 0.12
  controls.maxPolarAngle = 1.38
  controls.autoRotateSpeed = 0.6
  controls.autoRotate = false
  const home = focus === undefined ? { x: 0, z: 0 } : tileCenter(focus)
  controls.target.set(home.x, 0.2, home.z)

  let disposed = false
  let failed = false
  let raf = 0
  let last: number | null = null
  let seconds = 0
  let fit = 24
  let nightness = night ? 1 : 0
  let nightTarget = nightness
  let weather: Weather = 'sunny'
  let tourWanted = !reducedMotion
  let intro: { start: number } | null = reducedMotion ? null : { start: 0 }
  type Mode = { kind: 'sky' } | { kind: 'ride'; id: number } | { kind: 'return' }
  let mode: Mode = { kind: 'sky' }
  const skyView = { position: new THREE.Vector3(), target: new THREE.Vector3() }
  const look = new THREE.Vector3()
  const scratchSpherical = new THREE.Spherical()
  const rideForward = new THREE.Vector3()
  const rideEye = new THREE.Vector3()
  const rideAhead = new THREE.Vector3()
  const poseScratch: TrackPose = { x: 0, z: 0, heading: 0 }
  const pickNdc = new THREE.Vector2()
  const pickPoint = new THREE.Vector3()
  const lampOff = model.kit.resolve('#5a1d1d')
  const lampOn = model.crossings.length ? model.kit.resolve(model.kit.glow('red')) : lampOff
  const hasMovingShadow = vehicles.size > 0 || model.ticks.length > 0

  /** はじめの みかた（みなみ がわ から ななめに みおろす）。 */
  function homeSpherical(distance: number) {
    return scratchSpherical.set(distance, HOME_PHI, HOME_THETA)
  }

  function placeOnSphere(spherical: THREE.Spherical) {
    camera.position.setFromSpherical(spherical).add(controls.target)
    camera.lookAt(controls.target)
  }

  function applyNight(amount: number) {
    const overcast = weather !== 'sunny'
    const background = scene.background as THREE.Color
    background.copy(weather === 'sunny' ? SKY.day : WEATHER_SKY[weather]).lerp(SKY.night, amount)
    hemi.color.copy(HEMI.day).lerp(HEMI.night, amount)
    hemi.groundColor.copy(HEMI.groundDay).lerp(HEMI.groundNight, amount)
    hemi.intensity = 1.7 + (0.4 - 1.7) * amount
    sun.color.copy(SUN.day).lerp(SUN.night, amount)
    sun.intensity = (2.4 + (0.5 - 2.4) * amount) * (overcast ? 0.65 : 1)
    sky.stars.opacity = overcast ? 0 : amount
    sky.moon.opacity = amount * (overcast ? 0.35 : 1)
    sky.cloud.color.copy(CLOUD.day).lerp(CLOUD.night, amount)
    model.setNight(amount)
  }

  /** 2ほんゆびで ずらしても ちずの うえから はなれない（カメラも おなじ だけ うごかす）。 */
  function clampTarget() {
    const target = controls.target
    const limitX = COLS / 2
    const limitZ = ROWS / 2
    const dx = clamp(target.x, -limitX, limitX) - target.x
    const dy = clamp(target.y, 0, 1.5) - target.y
    const dz = clamp(target.z, -limitZ, limitZ) - target.z
    if (dx === 0 && dy === 0 && dz === 0) return
    target.x += dx
    target.y += dy
    target.z += dz
    camera.position.x += dx
    camera.position.y += dy
    camera.position.z += dz
  }

  /** ひろい ちずでも かげが くっきり するよう、みて いる あたり だけに かげを おとす。 */
  function updateShadow(force = false) {
    const center = mode.kind === 'sky' ? controls.target : look
    const span = clamp(camera.position.distanceTo(center) * 0.55, 9, 30)
    let dirty = force
    if (Math.abs(span - shadowSpan) > shadowSpan * 0.15) {
      shadowSpan = span
      Object.assign(sun.shadow.camera, { left: -span, right: span, top: span, bottom: -span, near: 1, far: 60 })
      sun.shadow.camera.updateProjectionMatrix()
      dirty = true
    }
    // かげが ちらつかない よう、マスの はんぶんの きざみで うごかす。
    const tx = Math.round(center.x * 2) / 2
    const tz = Math.round(center.z * 2) / 2
    if (tx !== shadowTargetX || tz !== shadowTargetZ) {
      shadowTargetX = tx
      shadowTargetZ = tz
      sun.target.position.set(tx, 0, tz)
      sun.position.copy(sun.target.position).add(SUN_OFFSET)
      dirty = true
    }
    if (dirty || (hasMovingShadow && seconds - lastShadowAt >= SHADOW_INTERVAL)) {
      renderer.shadowMap.needsUpdate = true
      lastShadowAt = seconds
    }
  }

  function updateVehicles() {
    for (const track of tracks) {
      const group = vehicles.get(track.lead.id)?.group
      if (!group) continue
      trackPoseInto(track, progress, poseScratch)
      group.position.set(poseScratch.x, surfaceHeight(track.lead.kind), poseScratch.z)
      group.rotation.y = poseScratch.heading
    }
    for (const { flight, group, rotor } of flights) {
      const angle = flight.start * Math.PI / 180 + (seconds / flight.seconds) * Math.PI * 2
      const sin = Math.sin(angle)
      const cos = Math.cos(angle)
      group.position.set(
        flight.x + flight.radiusX * sin - COLS / 2,
        flight.altitude + sin * 0.32,
        flight.z - flight.radiusZ * cos - ROWS / 2,
      )
      group.rotation.y = headingOf(flight.radiusX * cos, flight.radiusZ * sin)
      group.rotation.z = flight.kind === 'plane' ? -0.18 : -0.06
      if (rotor && !reducedMotion) rotor.rotation.y = seconds * 26
    }
  }

  function updateCrossings() {
    if (!model.crossings.length) return
    const blink = Math.floor(seconds * 2.5) % 2
    for (const crossing of model.crossings) {
      let near = false
      for (const track of tracks) {
        if (track.lead.kind !== 'train') continue
        const position = vehicles.get(track.lead.id)?.group.position
        if (position && Math.hypot(position.x - crossing.center.x, position.z - crossing.center.z) < 1.4) {
          near = true
          break
        }
      }
      for (let index = 0; index < crossing.lamps.length; index += 1) {
        const lamp = crossing.lamps[index]
        const next = near && index % 2 === blink ? lampOn : lampOff
        if (lamp.material !== next) lamp.material = next
      }
    }
  }

  function updateMarker() {
    if (markerStart < 0) return
    const t = (seconds - markerStart) / 0.7
    if (t >= 1) {
      marker.visible = false
      markerStart = -1
      return
    }
    marker.visible = true
    marker.scale.setScalar(0.7 + t * 0.5)
    markerMaterial.opacity = 1 - t
  }

  function updateCamera(dt: number) {
    if (mode.kind === 'ride') {
      const vehicle = vehicles.get(mode.id)
      if (!vehicle) {
        land()
        return
      }
      const { group, kind } = vehicle
      const setting = RIDE_CAMERA[kind] ?? ROAD_CAMERA
      rideForward.set(-Math.sin(group.rotation.y), 0, -Math.cos(group.rotation.y))
      rideEye.copy(group.position).addScaledVector(rideForward, -setting.back).setY(group.position.y + setting.up)
      rideAhead.copy(group.position).addScaledVector(rideForward, setting.ahead).setY(group.position.y + setting.look)
      const k = 1 - Math.exp(-dt * 5)
      camera.position.lerp(rideEye, k)
      look.lerp(rideAhead, k)
      camera.lookAt(look)
      return
    }
    if (mode.kind === 'return') {
      const k = 1 - Math.exp(-dt * 4)
      camera.position.lerp(skyView.position, k)
      look.lerp(skyView.target, k)
      camera.lookAt(look)
      if (camera.position.distanceTo(skyView.position) < 0.05) {
        mode = { kind: 'sky' }
        camera.position.copy(skyView.position)
        controls.target.copy(skyView.target)
        controls.enabled = true
        controls.autoRotate = tourWanted
      }
      return
    }
    if (intro) {
      const t = clamp((seconds - intro.start) / INTRO_SECONDS, 0, 1)
      const e = ease(t)
      placeOnSphere(scratchSpherical.set(fit * (1.7 - 0.7 * e), 0.35 + (HOME_PHI - 0.35) * e, HOME_THETA + 1.4 * (1 - e)))
      if (t >= 1) {
        intro = null
        controls.autoRotate = tourWanted
      }
    }
    controls.update(dt)
    clampTarget()
  }

  function render(time: number) {
    raf = 0
    if (disposed || failed) return
    const dt = last === null ? 0 : Math.min(0.1, (time - last) / 1000)
    last = time
    seconds += dt
    progress += dt / STEP_SECONDS
    for (let guard = 0; progress >= 1 && guard < 3; guard += 1) {
      tracks = advanceTracks(town, tracks, random)
      progress -= 1
    }
    progress = Math.min(progress, 0.999)
    updateVehicles()
    updateCrossings()
    if (nightness !== nightTarget) {
      const step = dt / NIGHT_SECONDS
      nightness = nightTarget > nightness ? Math.min(nightTarget, nightness + step) : Math.max(nightTarget, nightness - step)
      applyNight(nightness)
    }
    for (const tick of model.ticks) tick(reducedMotion ? 0 : seconds)
    sky.group.rotation.y = reducedMotion ? 0 : seconds * 0.01
    updateMarker()
    fireworkShow.update(seconds)
    updateCamera(dt)
    updateShadow()
    renderer.render(scene, camera)
    raf = requestAnimationFrame(render)
  }

  function start() {
    if (disposed || failed || raf) return
    last = null
    raf = requestAnimationFrame(render)
  }

  function stop() {
    cancelAnimationFrame(raf)
    raf = 0
  }

  function resize() {
    const width = Math.max(1, host.clientWidth)
    const height = Math.max(1, host.clientHeight)
    const aspect = width / height
    camera.aspect = aspect
    camera.updateProjectionMatrix()
    const previous = fit
    fit = fitDistance(aspect, FOV)
    controls.maxDistance = farDistance(aspect, FOV)
    if (mode.kind === 'sky' && !intro && previous !== fit) {
      // がめんの むきが かわったら、おなじ わりあいの きょりに する。
      const offset = camera.position.clone().sub(controls.target)
      offset.setLength(clamp(offset.length() * (fit / previous), controls.minDistance, controls.maxDistance))
      camera.position.copy(controls.target).add(offset)
    }
    renderer.setPixelRatio(pixelRatioFor(width, height))
    renderer.setSize(width, height, false)
  }

  function stopTour() {
    intro = null
    if (controls.autoRotate || tourWanted) {
      tourWanted = false
      controls.autoRotate = false
      callbacks.tour(false)
    }
  }

  function turn(step: number) {
    if (mode.kind !== 'sky') return
    stopTour()
    controls.rotateLeft(-step * (Math.PI / 6))
  }

  function zoom(step: number) {
    if (mode.kind !== 'sky') return
    stopTour()
    // OrbitControls の dollyIn は 1より ちいさい わりあいで ちかづく。
    if (step > 0) controls.dollyIn(1 / 1.3)
    else controls.dollyOut(1 / 1.3)
  }

  function ride(kind: VehicleKind, id?: number): boolean {
    const candidates = [...vehicles].filter(([, vehicle]) => vehicle.kind === kind).map(([id]) => id).sort((a, b) => a - b)
    if (!candidates.length || (id !== undefined && !candidates.includes(id))) return false
    const current = mode.kind === 'ride' ? mode.id : null
    const index = current === null ? -1 : candidates.indexOf(current)
    const next = id ?? candidates[(index + 1) % candidates.length]
    if (mode.kind === 'sky') {
      intro = null
      skyView.position.copy(camera.position)
      skyView.target.copy(controls.target)
      look.copy(controls.target)
    }
    controls.enabled = false
    controls.autoRotate = false
    mode = { kind: 'ride', id: next }
    return true
  }

  function land() {
    if (mode.kind !== 'ride') return
    mode = { kind: 'return' }
  }

  // ---------------- タップで なまえを みる ----------------

  const raycaster = new THREE.Raycaster()
  let press: { id: number; x: number; y: number; moved: boolean } | null = null
  let fingers = 0

  function pick(clientX: number, clientY: number) {
    const rect = renderer.domElement.getBoundingClientRect()
    pickNdc.set(((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1, -((clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1)
    scene.updateMatrixWorld(true)
    camera.updateMatrixWorld()
    raycaster.setFromCamera(pickNdc, camera)
    // ひるの あかりの わ など、みえない ものには あたらない。
    const hit = raycaster.intersectObjects([vehicleRoot, model.root], true).find(({ object }) => {
      const material = (object as THREE.Mesh).material
      return object.visible && !(material instanceof THREE.Material && (!material.visible || material.opacity < 0.05))
    })
    if (!hit) return
    let object: THREE.Object3D | null = hit.object
    while (object && object.userData.vehicle === undefined) object = object.parent
    if (object) {
      callbacks.pick({ kind: 'vehicle', vehicle: object.userData.vehicle as VehicleKind, id: object.userData.vehicleId })
      return
    }
    pickPoint.copy(hit.point).addScaledVector(raycaster.ray.direction, 0.01)
    const index = tileAt(pickPoint.x, pickPoint.z)
    if (index === null) return
    const tile = town[index]
    const center = buildingCenter(town, index)
    marker.position.set(center.x, 0.06, center.z)
    markerStart = seconds
    callbacks.pick(tile.part ? { kind: 'part', part: tile.part, scale: scaleOf(tile), bridge: !isBuilding(tile.part) && tile.ground === 'water' } : { kind: 'ground', ground: tile.ground })
  }

  function down(event: PointerEvent) {
    fingers += 1
    press = fingers === 1 && (event.button ?? 0) === 0 ? { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false } : null
  }

  function move(event: PointerEvent) {
    if (press && press.id === event.pointerId && Math.hypot(event.clientX - press.x, event.clientY - press.y) > TAP_PX) press.moved = true
  }

  function up(event: PointerEvent) {
    fingers = Math.max(0, fingers - 1)
    if (press && press.id === event.pointerId && !press.moved) pick(event.clientX, event.clientY)
    press = null
  }

  function cancel() {
    fingers = Math.max(0, fingers - 1)
    press = null
  }

  function lost(event: Event) {
    event.preventDefault()
    failed = true
    stop()
    callbacks.error()
  }

  controls.addEventListener('start', stopTour)
  const canvas = renderer.domElement
  canvas.addEventListener('pointerdown', down)
  canvas.addEventListener('pointermove', move)
  canvas.addEventListener('pointerup', up)
  canvas.addEventListener('pointercancel', cancel)
  canvas.addEventListener('webglcontextlost', lost)
  const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(resize) : null
  observer?.observe(host)
  resize()
  applyNight(nightness)
  placeOnSphere(intro ? scratchSpherical.set(fit * 1.7, 0.35, HOME_THETA + 1.4) : homeSpherical(fit))
  controls.autoRotate = !intro && tourWanted
  controls.update()
  updateVehicles()
  updateShadow(true)
  if (typeof renderer.compile === 'function') renderer.compile(scene, camera)
  const stopObserving = observeGameActivity((active) => {
    if (active) start()
    else stop()
  })
  const counts: VehicleCounts = { car: 0, train: 0 }
  for (const { kind } of vehicles.values()) counts[kind] = (counts[kind] ?? 0) + 1
  callbacks.ready(counts)

  return {
    setNight(next) {
      nightTarget = next ? 1 : 0
      if (!next) fireworkShow.stop()
      if (reducedMotion) {
        nightness = nightTarget
        applyNight(nightness)
      }
    },
    setWeather(next) {
      weather = next
      applyNight(nightness)
    },
    fireworks: () => !disposed && !failed && nightTarget === 1 && fireworkShow.launch(camera, seconds),
    setTour(on) {
      tourWanted = on
      if (on) intro = null
      controls.autoRotate = on && mode.kind === 'sky'
    },
    turn,
    zoom,
    ride,
    land,
    dispose() {
      disposed = true
      stop()
      stopObserving()
      observer?.disconnect()
      controls.removeEventListener('start', stopTour)
      controls.dispose()
      canvas.removeEventListener('pointerdown', down)
      canvas.removeEventListener('pointermove', move)
      canvas.removeEventListener('pointerup', up)
      canvas.removeEventListener('pointercancel', cancel)
      canvas.removeEventListener('webglcontextlost', lost)
      scene.remove(vehicleRoot, sky.group, marker)
      vehicleRoot.clear()
      fireworkShow.dispose()
      model.dispose()
      sky.dispose()
      markerGeometry.dispose()
      markerMaterial.dispose()
      sun.shadow.dispose()
      renderer.dispose()
      canvas.remove()
    },
  }
}
