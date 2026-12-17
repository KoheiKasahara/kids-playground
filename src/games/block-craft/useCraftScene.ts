import { createAnimalNameplate, disposeAnimalNameplate } from './animalNameplate'
import { createBeeMesh } from './beeMesh'
import type { BeeFlight } from './bees'
import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { observeGameActivity } from '../../utils/gameActivity'
import { chooseAnimalStep, flies, MAX_HERD, type Animal, type AnimalKind, type Cell, type Herd } from './animals'
import { blockShape, hitBlock, plantCenterY } from './raycast'
import { createBlockGeometries, createTerrainMeshes, viewDepth, WALK_DRAW_DISTANCE } from './terrainMeshes'
import { blockPixels, FACED, TEXTURE_SIZE, type Face } from './textures'
import { FLEECE } from './textiles'
import type { Weather } from './weather'
import { definitionAt, materialCode, MATERIAL_DEFS, settleWalker, sinkAt, topBlock, type Changes, type Dimensions, type Material, type Position, type WoolColor, type World } from './world'

/** direction は みている むき（かいだんの むきを きめる）。 */
type Pick = (position: Position, normal: Position, direction: Position) => void
export type Heading = { x: number; z: number }
export type SceneApi = {
  animalCell: (id: number) => Cell | undefined
  /** あるく ときに むいている ほうこう（まえ・うしろ・ひだり・みぎの どれか）。 */
  heading: () => Heading
  /** ななめを むいている ときは、つぎに ちかい むきも あわせて かえす。 */
  headings: () => readonly Heading[]
  turn: (side: 'left' | 'right') => void
  /** がめんの まんなかの ブロックを おく・こわす（pick）か えらぶ（hold）。 */
  actAtCenter: (kind: 'pick' | 'hold') => void
  /** そらから ながめる カメラを、その ばしょの うえへ はこぶ（むきと きょりは そのまま）。 */
  focus: (x: number, z: number) => void
  /** そらから ながめる カメラを 1だん うえ・したへ うごかす（むきと きょりは そのまま）。うごけば true。 */
  lift: (dy: 1 | -1) => boolean
  /** そらから ながめる カメラを、むいている ほうへ まえ・うしろに すべらせる（2ほんゆびで うごかすのと おなじ。たかさと むきは そのまま）。うごけば true。 */
  slide: (direction: 1 | -1) => boolean
  /** ばくだんが はじけた ばしょに かけらを とばす。 */
  burst: (at: readonly Position[]) => void
  /** はなびを その ブロックから うちあげる。 */
  fireworks: (at: Position) => void
  /** その ブロックから きらきらが まいあがる（twinkle）か、まわりに ゆきが ふる（snow）。 */
  sparkle: (at: Position, kind: Sparkle) => void
  /** おいた ブロックは ぽんっと でて、こわした ブロックは ちぢんで かけらが とぶ。 */
  edited: (changes: Changes) => void
}
export type CraftSceneOptions = {
  world: World
  cursor: Position
  /** さいごに タッチした ブロック。cursor と おなじ れつに ある あいだ、わくを その ブロックに だす。 */
  aim?: Position | null
  /** タッチすると うごく ブロック（わくの いろを かえる）。 */
  touchable?: (position: Position) => boolean
  /** あるく とき、まんなかで ねらっている ブロックが かわった。 */
  onAim?: (position: Position | null) => void
  buildStart?: Position
  panelOpen?: boolean
  night?: boolean
  onCompassHeading?: (heading: Heading) => void
  viewing?: boolean
  holdingTorch?: boolean
  bee?: BeeFlight | null
  /** あるく モードの あしもと。null なら そらから ながめる。 */
  walker?: Position | null
  cartHeading?: Heading | null
  /** せかいに いる どうぶつ。 */
  herd?: Herd
  /** ひるの そらの いろ（ちけいごとに かわる）。 */
  sky?: string
  onPick: Pick
  onHold?: (position: Position) => void
  /** どうぶつを タッチした。cell は いま いる ばしょ。 */
  onAnimal?: (animal: Animal, cell: Cell) => void
  onInspectAnimal?: (animal: Animal, cell: Cell) => void
  /** ひが ついて、もうすぐ はじける ばくだん（ちかちか ひかる）。 */
  lit?: readonly Position[]
  /** あめ・ゆきの ときは みている ばしょの まわりに つぶを ふらせる。 */
  weather?: Weather
}

const DAY = { sky: '#c6eafa', hemisphere: 2.4, sun: 2.5, sunColor: '#fff5db', glow: 0.35 }
const NIGHT = { sky: '#1a2246', hemisphere: 0.75, sun: 0.4, sunColor: '#9fb4ff', glow: 1 }
/** あしもとの ブロックの まんなかから めまでの たかさ。 */
const EYE = 1.1
/** あるく ときに てが とどく きょり。 */
const REACH = 7
/** ながおしで ブロックを えらぶまでの じかん [ms]。 */
export const HOLD_MS = 450
const DRAG_PX = 7
/** ちかちか ひからせる ばくだんの かずの じょうげん。 */
export const MAX_LIT = 16
/** ばくだんの かけら：かずの じょうげん・1つの ばくだんから とぶ かず・きえるまでの じかん [s]。 */
export const MAX_DEBRIS = 120
export const DEBRIS_PER_BLAST = 18
const DEBRIS_LIFE = 0.9
const DEBRIS_COLORS = ['#ffb13b', '#ffe066', '#ff6a3d', '#f4f1ea', '#8a8f98'].map(color => new THREE.Color(color))
type Debris = { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; size: number; color: THREE.Color }
/** ひかる つぶ（はなび・ドラゴンの ひ）の かずの じょうげん。 */
export const MAX_SPARKS = 360
/** はなびが ひらく ときの つぶの かず・あがっている じかん [s]。 */
export const FIREWORK_SPARKS = 40
export const ROCKET_LIFE = 0.85
/** ドラゴンが 1かいに はく ひの つぶの かず。 */
export const FLAME_SPARKS = 14
/** おいた・こわした ブロックの うごき：かずの じょうげん・うごく じかん [s]。 */
export const MAX_POPS = 32
const POP_LIFE = 0.18
/** こわした ブロック 1つから とぶ かけらの かずと、かけらの かずの じょうげん。 */
export const CHIPS_PER_BLOCK = 6
export const MAX_CHIPS = 120
const CHIP_LIFE = 0.55
/** ふつうの わくと、タッチすると うごく ブロックの わく。 */
const OUTLINE_COLOR = new THREE.Color('#ffef56')
export const TOUCHABLE_OUTLINE_COLOR = new THREE.Color('#ff7ad9')
/** grow は おいた ブロック（すこし おおきく でて おさまる）、そうでなければ こわした ブロック（ちぢんで きえる）。 */
type Pop = { x: number; y: number; z: number; width: number; height: number; depth: number; life: number; color: THREE.Color; grow: boolean }
export type Sparkle = 'twinkle' | 'snow' | 'splash' | 'smoke'
/** あめつぶ・ゆきの つぶの かずと、ふらせる はんい（みている ばしょからの きょり）。 */
export const MAX_WEATHER_DROPS = 400
const WEATHER_REACH = { walking: 4, orbit: 14 }
/** あるく ときは めの まえを とおる つぶが おおきく みえるので ちいさく する。 */
const WALK_DROP_SCALE = 0.55
const WEATHER_LOOK: Record<Exclude<Weather, 'clear'>, { color: string; size: [number, number, number]; speed: number; drift: number }> = {
  rain: { color: '#8fb6db', size: [0.035, 0.55, 0.035], speed: 13, drift: 0 },
  snow: { color: '#ffffff', size: [0.1, 0.1, 0.1], speed: 1.6, drift: 0.6 },
}
/** よるの そらの ほしの かず。 */
export const STAR_COUNT = 180
/** あめの ひは ひかりが すこし よわく なる。 */
const RAIN_DIM = 0.72
type Drop = { x: number; y: number; z: number; phase: number }
/** プレゼント・ベル・オルゴールの きらきらや、ゆきだるまの ゆきの つぶの かず。 */
export const SPARKLE_SPARKS = 18
const SPARKLE_COLORS: Record<Sparkle, readonly THREE.Color[]> = {
  twinkle: ['#ffd23f', '#ff8fc7', '#7fe3ff', '#fff6b0'].map(color => new THREE.Color(color)),
  snow: ['#ffffff', '#e3f2ff', '#cfe8ff'].map(color => new THREE.Color(color)),
  splash: ['#3fa9e8', '#7fd0f6', '#bfe9ff'].map(color => new THREE.Color(color)),
  smoke: ['#8f949b', '#b4b8be', '#d5d8dc'].map(color => new THREE.Color(color)),
}
// ひるの そらでも みえる こい いろ
const FIREWORK_COLORS = ['#ff3d7f', '#ffcc00', '#00c2e0', '#3ddc4a', '#a463ff', '#ff7a00', '#ff2e2e'].map(color => new THREE.Color(color))
const FLAME_COLORS = ['#ff3b1f', '#ff7a1a', '#ffb020', '#ffe066'].map(color => new THREE.Color(color))
const EMBER_COLOR = new THREE.Color('#ffc46b')
/**
 * gravity は したむきの かそく（マイナスなら のぼる）、drag は くうきで おそく なる はやさ。
 * burst の ある つぶ（はなびの たま）は、きえる ときに その いろで ひらく。
 */
type Spark = {
  x: number; y: number; z: number; vx: number; vy: number; vz: number
  life: number; max: number; size: number; color: THREE.Color; gravity: number; drag: number
  burst?: readonly THREE.Color[]
}

/** Keeps the two-finger panned view over the world: moves camera and target together so the angle never changes. */
export function clampTarget(target: THREE.Vector3, camera: THREE.Vector3, { size, height }: Dimensions) {
  const clamped = new THREE.Vector3(
    THREE.MathUtils.clamp(target.x, -1, size),
    THREE.MathUtils.clamp(target.y, 0, height - 2),
    THREE.MathUtils.clamp(target.z, -1, size),
  )
  const shift = clamped.clone().sub(target)
  if (shift.lengthSq() === 0) return false
  target.add(shift)
  camera.add(shift)
  return true
}

/** まえ・うしろ ボタン 1かいで そらの カメラが すべる マス。 */
export const SLIDE_STEP = 2

/** あるく モードの しかく。たてがめん でも さゆうが せまく ならないよう たてのかくどを ひろげる。 */
const WALK_BASE_FOV = 74
const WALK_MIN_HORIZONTAL_FOV = 72
const WALK_MAX_FOV = 90
export function walkFov(aspect: number) {
  const safeAspect = Math.max(0.25, aspect)
  const minVertical = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(WALK_MIN_HORIZONTAL_FOV) / 2) / safeAspect) * 180 / Math.PI
  return Math.min(WALK_MAX_FOV, Math.max(WALK_BASE_FOV, minVertical))
}

/** むいている かくどを、いちばん ちかい まえ・うしろ・ひだり・みぎ に そろえる。 */
export function headingFromYaw(yaw: number): Heading {
  const x = -Math.sin(yaw)
  const z = -Math.cos(yaw)
  return Math.abs(x) > Math.abs(z) ? { x: Math.sign(x), z: 0 } : { x: 0, z: Math.sign(z) || -1 }
}

/** ななめを むいている ときは、しょうめんの むきに くわえて 2ばんめの じくも かえす（かどでの ひっかかりを やわらげる）。 */
export function headingCandidatesFromYaw(yaw: number): readonly Heading[] {
  const x = -Math.sin(yaw)
  const z = -Math.cos(yaw)
  const primary: Heading = Math.abs(x) > Math.abs(z) ? { x: Math.sign(x), z: 0 } : { x: 0, z: Math.sign(z) || -1 }
  const secondary: Heading = primary.x !== 0 ? { x: 0, z: Math.sign(z) } : { x: Math.sign(x), z: 0 }
  const minor = primary.x !== 0 ? Math.abs(z) : Math.abs(x)
  return minor >= 0.34 && (secondary.x !== 0 || secondary.z !== 0) ? [primary, secondary] : [primary]
}

const woolTints = Object.fromEntries(FLEECE.map(({ id, tint }) => [id, tint])) as Record<WoolColor, string>
const ANIMAL_COLORS = {
  ...woolTints,
  wool: '#f4f1ea', face: '#4a4038', leg: '#5b4a3e', comb: '#e2463c', beak: '#f2b632', fur: '#c9a27e',
  tabby: '#bf7e48', bib: '#f4debd', collar: '#c34646', tag: '#eac571',
  skin: '#efcdb9', heart: '#ff4f7b',
  pumpkin: '#ee8c32', scale: '#e4572e', belly: '#f7c948', wing: '#b8322a', horn: '#fff1d0',
} as const
type AnimalColor = keyof typeof ANIMAL_COLORS
/** なかよしの しるしの ハート（はこ 3つ）。 */
const HEART_PARTS: readonly (readonly [readonly [number, number, number], readonly [number, number, number], number])[] = [
  [[0.16, 0.16, 0.08], [-0.08, 0.06, 0], 0], [[0.16, 0.16, 0.08], [0.08, 0.06, 0], 0], [[0.18, 0.18, 0.08], [0, -0.04, 0], Math.PI / 4],
]
/** いろ・おおきさ・ばしょ。はねは 4つめに みぎ(1)・ひだり(-1) を もち、ばしょは つけね。 */
type Part = readonly [AnimalColor, readonly [number, number, number], readonly [number, number, number], (1 | -1)?]
/** はこを くみあわせた どうぶつ（まえが +z）。 */
const ANIMAL_PARTS: Record<AnimalKind, readonly Part[]> = {
  cat: [
    ['fur', [0.36, 0.34, 0.7], [0, 0.41, 0]], ['fur', [0.38, 0.33, 0.34], [0, 0.65, 0.34]],
    ['fur', [0.12, 0.16, 0.1], [-0.12, 0.86, 0.31]], ['fur', [0.12, 0.16, 0.1], [0.12, 0.86, 0.31]],
    ['lime', [0.055, 0.06, 0.025], [-0.11, 0.67, 0.52]], ['lime', [0.055, 0.06, 0.025], [0.11, 0.67, 0.52]],
    ['skin', [0.075, 0.05, 0.04], [0, 0.6, 0.53]],
    ['fur', [0.095, 0.26, 0.12], [-0.12, 0.13, 0.23]], ['fur', [0.095, 0.26, 0.12], [0.12, 0.13, 0.23]],
    ['fur', [0.1, 0.26, 0.13], [-0.12, 0.13, -0.24]], ['fur', [0.1, 0.26, 0.13], [0.12, 0.13, -0.24]],
    ['fur', [0.1, 0.13, 0.32], [0, 0.46, -0.47]], ['face', [0.10, 0.27, 0.11], [0, 0.56, -0.61]],
    ['face', [0.37, 0.1, 0.08], [0, 0.54, -0.12]], ['face', [0.37, 0.1, 0.08], [0, 0.54, 0.10]],
    ['bib', [0.18, 0.09, 0.08], [0, 0.56, 0.49]], ['fur', [0.26, 0.22, 0.20], [0, 0.43, 0.29]],
    ['skin', [0.065, 0.085, 0.025], [-0.12, 0.86, 0.36]], ['skin', [0.065, 0.085, 0.025], [0.12, 0.86, 0.36]],
    ['collar', [0.39, 0.085, 0.32], [0, 0.48, 0.32]], ['tag', [0.075, 0.07, 0.035], [0, 0.42, 0.49]],
  ],
  sheep: [
    ['wool', [0.7, 0.5, 0.9], [0, 0.55, 0]], ['face', [0.36, 0.36, 0.36], [0, 0.75, 0.5]],
    ['leg', [0.14, 0.3, 0.14], [0.22, 0.15, 0.3]], ['leg', [0.14, 0.3, 0.14], [-0.22, 0.15, 0.3]],
    ['leg', [0.14, 0.3, 0.14], [0.22, 0.15, -0.3]], ['leg', [0.14, 0.3, 0.14], [-0.22, 0.15, -0.3]],
  ],
  chicken: [
    ['wool', [0.36, 0.36, 0.44], [0, 0.35, 0]], ['wool', [0.24, 0.28, 0.24], [0, 0.62, 0.2]],
    ['comb', [0.06, 0.1, 0.14], [0, 0.8, 0.2]], ['beak', [0.1, 0.08, 0.1], [0, 0.6, 0.36]],
    ['beak', [0.05, 0.18, 0.05], [0.08, 0.09, 0]], ['beak', [0.05, 0.18, 0.05], [-0.08, 0.09, 0]],
  ],
  rabbit: [
    ['fur', [0.4, 0.36, 0.56], [0, 0.28, 0]], ['fur', [0.3, 0.3, 0.3], [0, 0.48, 0.3]],
    ['fur', [0.08, 0.3, 0.06], [0.08, 0.75, 0.28]], ['fur', [0.08, 0.3, 0.06], [-0.08, 0.75, 0.28]],
    ['wool', [0.14, 0.14, 0.1], [0, 0.34, -0.3]],
  ],
  snow_golem: [
    ['wool', [0.72, 0.54, 0.72], [0, 0.27, 0]], ['wool', [0.54, 0.45, 0.54], [0, 0.76, 0]],
    ['pumpkin', [0.5, 0.44, 0.5], [0, 1.2, 0]],
    ['face', [0.09, 0.09, 0.03], [-0.12, 1.24, 0.25]], ['face', [0.09, 0.09, 0.03], [0.12, 1.24, 0.25]],
    ['face', [0.22, 0.05, 0.03], [0, 1.1, 0.25]],
    ['leg', [0.28, 0.06, 0.06], [-0.38, 0.82, 0]], ['leg', [0.28, 0.06, 0.06], [0.38, 0.82, 0]],
  ],
  dragon: [
    ['scale', [0.5, 0.42, 0.78], [0, 0.5, 0]], ['belly', [0.4, 0.08, 0.6], [0, 0.27, 0.02]],
    ['scale', [0.38, 0.36, 0.4], [0, 0.85, 0.48]], ['belly', [0.26, 0.16, 0.18], [0, 0.76, 0.74]],
    ['face', [0.07, 0.08, 0.04], [0.11, 0.92, 0.69]], ['face', [0.07, 0.08, 0.04], [-0.11, 0.92, 0.69]],
    ['horn', [0.07, 0.18, 0.07], [0.11, 1.1, 0.4]], ['horn', [0.07, 0.18, 0.07], [-0.11, 1.1, 0.4]],
    ['wing', [0.62, 0.05, 0.42], [0.2, 0.66, -0.04], 1], ['wing', [0.62, 0.05, 0.42], [-0.2, 0.66, -0.04], -1],
    ['scale', [0.18, 0.18, 0.46], [0, 0.48, -0.6]],
  ],
}
/** 1ぴきに つかう はこの かずの じょうげん（からだと ハート）。 */
const PARTS_PER_ANIMAL = Math.max(...Object.values(ANIMAL_PARTS).map(parts => parts.length)) + HEART_PARTS.length
/** とぶ どうぶつが じめんから うく たかさと、ハートを だす たかさ。 */
const HOVER = 0.5
const heartHeight = (kind: AnimalKind) => kind === 'dragon' ? 1.45 : 1.15
/** ドラゴンの くちの ばしょ（どうぶつの なかの ざひょう）。 */
const MOUTH = new THREE.Vector3(0, 0.76, 0.86)
type AnimalState = {
  data: Animal; from: Cell; to: Cell; t: number; wait: number; hop: number
  fromY: number; toY: number; x: number; y: number; z: number; yaw: number; visible: boolean
  nameplate?: ReturnType<typeof createAnimalNameplate>
  heartTime?: number
}
const ease = (t: number) => t * t * (3 - 2 * t)

/**
 * Renders on demand while the page is hidden; a RAF loop (animals, water, walking camera) runs
 * only while the game is active and stops on hidden page, blur, context loss or unmount.
 */
export function useCraftScene(options: CraftSceneOptions) {
  const [container, setContainer] = useState<HTMLDivElement | null>(null)
  const [failed, setFailed] = useState(false)
  const api = useRef<SceneApi | null>(null)
  const sync = useRef<(() => void) | null>(null)
  const latest = useRef(options)
  useEffect(() => { latest.current = options; sync.current?.() })

  useEffect(() => {
    if (!container) return
    let renderer: THREE.WebGLRenderer
    try { renderer = new THREE.WebGLRenderer({ antialias: true }) } catch {
      let cancelled = false
      queueMicrotask(() => { if (!cancelled) setFailed(true) })
      return () => { cancelled = true }
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    container.appendChild(renderer.domElement)
    const scene = new THREE.Scene()
    const sky = new THREE.Color(DAY.sky)
    scene.background = sky
    const dimensions = latest.current.world
    const center = (dimensions.size - 1) / 2
    // はじめは カーソルの まわりを ちかくで ながめる。ひろい せかいは ひいて みわたせる。
    const start = latest.current.cursor
    const startY = Math.max(2, dimensions.topY(start.x, start.z, true))
    const camera = new THREE.PerspectiveCamera(40, 1, 0.1, Math.max(160, dimensions.size * 4))
    camera.rotation.order = 'YXZ'
    camera.position.set(start.x + 16, startY + 20, start.z + 18)
    const controls = new OrbitControls(camera, renderer.domElement)
    controls.target.set(start.x, startY, start.z)
    // ひとさしゆび1ぽんで まわす・2ほんで いどうと ちかづく（地面にそって うごく）
    controls.enablePan = true
    controls.screenSpacePanning = false
    controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN }
    controls.minDistance = 6
    controls.maxDistance = Math.max(48, dimensions.size * 1.3)
    controls.minPolarAngle = 0.2
    controls.maxPolarAngle = Math.PI / 2.15
    controls.update()
    const hemisphere = new THREE.HemisphereLight('#ffffff', '#74705a', DAY.hemisphere)
    scene.add(hemisphere)
    const handLight = new THREE.PointLight('#ffd58a', 9, 8, 2)
    handLight.visible = false
    scene.add(handLight)
    const sun = new THREE.DirectionalLight(DAY.sunColor, DAY.sun)
    sun.position.set(6, 18, 12)
    scene.add(sun)

    const geometries = createBlockGeometries()
    const texture = (material: Material, face: Face) => {
      const texture = new THREE.DataTexture(blockPixels(material, face), TEXTURE_SIZE, TEXTURE_SIZE)
      texture.colorSpace = THREE.SRGBColorSpace
      texture.magFilter = THREE.NearestFilter
      texture.minFilter = THREE.NearestFilter
      texture.wrapS = THREE.RepeatWrapping
      texture.wrapT = THREE.RepeatWrapping
      texture.needsUpdate = true
      return texture
    }
    const textures = MATERIAL_DEFS.map(m => texture(m.id as Material, 'side'))
    /** うえと したの もよう（FACED の じゅん）。 */
    const capTextures = FACED.map(id => [texture(id, 'top'), texture(id, 'bottom')] as const)
    const waterTexture = textures[materialCode('water') - 1]
    const lavaTexture = textures[materialCode('lava') - 1]
    // ワープの うずまきは まんなかを じくに まわる
    const portalTexture = textures[materialCode('portal') - 1]
    portalTexture.center.set(0.5, 0.5)
    const swimTime = { value: 0 }
    const surfaces = MATERIAL_DEFS.map((m, i) => {
      const material = (map: THREE.Texture) => new THREE.MeshLambertMaterial({
        map,
        transparent: m.opacity !== undefined,
        opacity: m.opacity ?? 1,
        depthWrite: m.opacity === undefined,
        // さくの すきまや くさばなの いたは うらがわも みえる
        alphaTest: m.cutout || m.cross ? 0.5 : 0,
        side: m.cutout || m.cross ? THREE.DoubleSide : THREE.FrontSide,
        emissive: m.glow ? m.color : '#000000',
        emissiveIntensity: m.glow ? DAY.glow : 0,
      })
      const faced = FACED.indexOf(m.id as Material)
      if (faced < 0) {
        const surface = material(textures[i])
        if (m.id === 'cod' || m.id === 'salmon' || m.id === 'tropical_fish') {
          surface.onBeforeCompile = shader => {
            shader.uniforms.swimTime = swimTime
            shader.vertexShader = 'uniform float swimTime;\n' + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
              #ifdef USE_INSTANCING
                float phase = swimTime + instanceMatrix[3].x + instanceMatrix[3].z * 0.73;
                transformed.x += sin(phase) * 0.12;
                transformed.y += sin(phase * 1.7) * 0.045;
              #endif`)
          }
        }
        return surface
      }
      // BoxGeometry の めんの じゅん：+x・-x・+y・-y・+z・-z
      const [sideFace, top, bottom] = [textures[i], ...capTextures[faced]].map(material)
      return [sideFace, sideFace, top, bottom, sideFace, sideFace]
    })
    const materials = [...new Set(surfaces.flat())]
    const glowing = [...new Set(surfaces.filter((_, i) => MATERIAL_DEFS[i].glow).flat())]
    const terrain = createTerrainMeshes(scene, geometries.forMaterial, surfaces)
    const fog = new THREE.Fog(sky, WALK_DRAW_DISTANCE * 0.55, WALK_DRAW_DISTANCE)
    const outlineBox = new THREE.BoxGeometry(1.04, 1.04, 1.04)
    const outlineGeometry = new THREE.EdgesGeometry(outlineBox)
    outlineBox.dispose()
    const outlineMaterial = new THREE.LineBasicMaterial({ color: OUTLINE_COLOR, depthTest: false })
    const outline = new THREE.LineSegments(outlineGeometry, outlineMaterial)
    outline.renderOrder = 2
    outline.name = 'outline'
    scene.add(outline)
    /** タッチで うごく ブロックなら わくの いろを かえる。いろが かわったら true。 */
    const paintOutline = (at: Position | null) => {
      const color = at && latest.current.touchable?.(at) ? TOUCHABLE_OUTLINE_COLOR : OUTLINE_COLOR
      if (outlineMaterial.color.equals(color)) return false
      outlineMaterial.color.copy(color)
      return true
    }
    const anchor = new THREE.LineSegments(outlineGeometry, new THREE.LineBasicMaterial({ color: '#38faff', depthTest: false }))
    anchor.renderOrder = 3
    anchor.visible = false
    scene.add(anchor)

    // どうぶつ
    const unit = new THREE.BoxGeometry(1, 1, 1)
    const animalMaterial = new THREE.MeshLambertMaterial()
    const bee = createBeeMesh(unit, animalMaterial)
    const animalColors = Object.fromEntries(Object.entries(ANIMAL_COLORS).map(([name, color]) => [name, new THREE.Color(color)])) as Record<AnimalColor, THREE.Color>
    const animalMesh = new THREE.InstancedMesh(unit, animalMaterial, MAX_HERD * PARTS_PER_ANIMAL)
    animalMesh.count = 0
    animalMesh.frustumCulled = false // Individual animals are culled before filling the batch.
    animalMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    animalMesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(center, dimensions.height / 2, center), Math.hypot(dimensions.size, dimensions.height) + 3)
    scene.add(animalMesh)
    const animalOwners: AnimalState[] = []
    const animals = new Map<number, AnimalState>()
    const groundTop = (cell: Cell) => {
      const { world } = latest.current
      const y = cell.y === undefined ? Math.max(0, world.topY(cell.x, cell.z, true)) : settleWalker(world, { ...cell, y: cell.y }).y - 1
      return y + 0.5 - sinkAt(world, cell.x, y, cell.z)
    }
    const stepOptions = new Int8Array(4)
    const updateHeight = (animal: AnimalState) => {
      animal.fromY = groundTop(animal.from)
      animal.toY = groundTop(animal.to)
    }
    let animalWorld: World | undefined
    let unwatchGround: (() => void) | undefined
    const watchGround = (world: World) => {
      if (world === animalWorld) return
      animalWorld = world
      unwatchGround?.()
      for (const animal of animals.values()) updateHeight(animal)
      unwatchGround = world.subscribe(changes => {
        for (const animal of animals.values()) {
          if (changes.some(({ x, z }) => (x === animal.from.x && z === animal.from.z) || (x === animal.to.x && z === animal.to.z))) updateHeight(animal)
        }
      })
    }
    const createAnimal = (data: Animal): AnimalState => {
      const from = { x: data.x, z: data.z, y: data.y }
      const y = groundTop(from)
      return { data, from, to: { ...from }, t: 1, wait: Math.random() * 2, hop: 0,
        fromY: y, toY: y, x: from.x, y, z: from.z, yaw: 0, visible: false }
    }
    const noAnimals: Herd = []
    let shownHerd: Herd | undefined
    const syncHerd = (herd: Herd) => {
      if (herd === shownHerd) return false
      shownHerd = herd
      const ids = new Set(herd.map(a => a.id))
      for (const [id, animal] of animals) {
        if (ids.has(id)) continue
        disposeAnimalNameplate(animal.nameplate)
        animals.delete(id)
      }
      for (const data of herd) {
        const previous = animals.get(data.id)
        const animal = previous ?? createAnimal(data)
        if (data.name !== previous?.data.name) {
          disposeAnimalNameplate(animal.nameplate)
          animal.nameplate = data.name ? createAnimalNameplate(data.name) : undefined
          if (animal.nameplate) scene.add(animal.nameplate.sprite)
        }
        if (data.kind === 'cat' && ((!data.collar && data.y !== undefined && animal.data !== data) || animal.data.x !== data.x || animal.data.y !== data.y || animal.data.z !== data.z || animal.data.collar !== data.collar || animal.data.sitting !== data.sitting)) {
          const nearby = Math.abs(animal.to.x - data.x) + Math.abs(animal.to.z - data.z) === 1
          animal.from = nearby ? { ...animal.to } : { x: data.x, y: data.y, z: data.z }
          animal.to = { x: data.x, y: data.y, z: data.z }
          animal.t = nearby && !data.sitting ? 0 : 1
          if (nearby) animal.yaw = Math.atan2(data.x - animal.from.x, data.z - animal.from.z)
          animal.wait = 2
          updateHeight(animal)
        }
        animal.data = data
        animals.set(data.id, animal)
      }
      return true
    }

    // ひの ついた ばくだんと、はじけた かけら
    const flashMaterial = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.7, depthWrite: false })
    const flashMesh = new THREE.InstancedMesh(unit, flashMaterial, MAX_LIT)
    flashMesh.count = 0
    flashMesh.frustumCulled = false
    flashMesh.renderOrder = 2
    flashMesh.name = 'fuses'
    const debrisMaterial = new THREE.MeshLambertMaterial({ emissive: '#ff8a3d', emissiveIntensity: 0.35 })
    const debrisMesh = new THREE.InstancedMesh(unit, debrisMaterial, MAX_DEBRIS)
    debrisMesh.count = 0
    debrisMesh.frustumCulled = false
    debrisMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    debrisMesh.name = 'debris'
    // はなびと ドラゴンの ひは よるでも あかるく ひかる
    const sparkMaterial = new THREE.MeshBasicMaterial({ color: '#ffffff' })
    const sparkMesh = new THREE.InstancedMesh(unit, sparkMaterial, MAX_SPARKS)
    sparkMesh.count = 0
    sparkMesh.frustumCulled = false
    sparkMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    sparkMesh.name = 'sparks'
    const popMaterial = new THREE.MeshLambertMaterial()
    const popMesh = new THREE.InstancedMesh(unit, popMaterial, MAX_POPS)
    popMesh.count = 0
    popMesh.frustumCulled = false
    popMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    popMesh.name = 'pops'
    const chipMaterial = new THREE.MeshLambertMaterial()
    const chipMesh = new THREE.InstancedMesh(unit, chipMaterial, MAX_CHIPS)
    chipMesh.count = 0
    chipMesh.frustumCulled = false
    chipMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    chipMesh.name = 'chips'
    const effects = new THREE.Group()
    effects.add(flashMesh, debrisMesh, sparkMesh, popMesh, chipMesh)
    effects.add(bee.mesh)
    const weatherMaterial = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.8, depthWrite: false })
    const weatherMesh = new THREE.InstancedMesh(unit, weatherMaterial, MAX_WEATHER_DROPS)
    weatherMesh.count = 0
    weatherMesh.frustumCulled = false
    weatherMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    weatherMesh.name = 'weather'
    effects.add(weatherMesh)
    // よるの そら：カメラと いっしょに うごく とおくの ほしと つき（きりで かくれない）
    const starMaterial = new THREE.MeshBasicMaterial({ color: '#fffbe8', fog: false, depthWrite: false })
    const stars = new THREE.InstancedMesh(unit, starMaterial, STAR_COUNT)
    stars.name = 'stars'
    stars.frustumCulled = false
    const moonMaterial = new THREE.MeshBasicMaterial({ color: '#fff1b0', fog: false, depthWrite: false })
    const moon = new THREE.Mesh(unit, moonMaterial)
    moon.name = 'moon'
    const nightSky = new THREE.Group()
    nightSky.add(stars, moon)
    nightSky.visible = false
    nightSky.renderOrder = -1
    scene.add(nightSky)
    {
      const reach = camera.far * 0.6
      let seed = 7
      const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
      const pose = new THREE.Matrix4()
      for (let i = 0; i < STAR_COUNT; i++) {
        const around = random() * Math.PI * 2, up = 0.08 + random() * 1.4
        const size = reach * (0.004 + random() * 0.004)
        pose.makeScale(size, size, size).setPosition(Math.cos(around) * Math.cos(up) * reach, Math.sin(up) * reach, Math.sin(around) * Math.cos(up) * reach)
        stars.setMatrixAt(i, pose)
      }
      moon.position.set(0.45, 0.6, -0.66).normalize().multiplyScalar(reach)
      moon.scale.setScalar(reach * 0.07)
    }
    const drops: Drop[] = []
    const weatherCenter = new THREE.Vector3()
    const weatherReach = () => walking ? WEATHER_REACH.walking : Math.min(WEATHER_REACH.orbit, latest.current.world.size / 2)
    /** そらの たかい ところに つぶを おく（はじめは たかさを ばらばらに して、いっせいに おちないように）。 */
    const dropFrom = (drop: Drop, spread: boolean) => {
      const reach = weatherReach()
      drop.x = weatherCenter.x + (Math.random() * 2 - 1) * reach
      drop.z = weatherCenter.z + (Math.random() * 2 - 1) * reach
      // あるく ときは めの ちかくに たくさん ふるように ひくい ところから
      const top = walking ? 5 : 12
      drop.y = weatherCenter.y + (spread ? Math.random() * (top + 3) - 3 : top + Math.random() * 3)
      drop.phase = Math.random() * Math.PI * 2
    }
    scene.add(effects)
    const debris: Debris[] = []
    const chips: Debris[] = []
    const pops: Pop[] = []
    const sparks: Spark[] = []
    /** ふえた つぶは さいごに たす。いっぱいなら、まだ ひらいていない はなびの たまを のこして ふるい つぶから きえる。 */
    const addSparks = (added: readonly Spark[]) => {
      for (const spark of added) {
        if (sparks.length >= MAX_SPARKS) {
          const oldest = sparks.findIndex(other => !other.burst)
          if (oldest < 0) continue
          sparks.splice(oldest, 1)
        }
        sparks.push(spark)
      }
    }
    const randomOf = <T,>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)]
    const openFirework = (shell: Spark, added: Spark[]) => {
      for (let i = 0; i < FIREWORK_SPARKS; i++) {
        // まるく ひろがる
        const up = Math.random() * 2 - 1
        const around = Math.random() * Math.PI * 2
        const flat = Math.sqrt(1 - up * up)
        const speed = 5 + Math.random() * 1.5
        const life = 1 + Math.random() * 0.5
        added.push({
          x: shell.x, y: shell.y, z: shell.z, vx: Math.cos(around) * flat * speed, vy: up * speed, vz: Math.sin(around) * flat * speed,
          life, max: life, size: 0.22 + Math.random() * 0.14, color: randomOf(shell.burst!), gravity: 3, drag: 1.6,
        })
      }
    }
    const batchSparks = () => {
      sparkMesh.count = 0
      for (const spark of sparks) {
        const scale = spark.size * Math.min(1, spark.life / spark.max * 2)
        effectPose.makeScale(scale, scale, scale).setPosition(spark.x, spark.y, spark.z)
        sparkMesh.setMatrixAt(sparkMesh.count, effectPose)
        sparkMesh.setColorAt(sparkMesh.count++, spark.color)
      }
      if (sparkMesh.count) {
        sparkMesh.instanceMatrix.needsUpdate = true
        sparkMesh.instanceColor!.needsUpdate = true
      }
    }
    const effectPose = new THREE.Matrix4()
    const batchWeather = () => {
      const weather = latest.current.weather ?? 'clear'
      weatherMesh.count = 0
      if (weather === 'clear') return
      const k = walking ? WALK_DROP_SCALE : 1
      const [w, h, d] = WEATHER_LOOK[weather].size.map(n => n * k)
      for (const drop of drops) {
        effectPose.makeScale(w, h, d).setPosition(drop.x, drop.y, drop.z)
        weatherMesh.setMatrixAt(weatherMesh.count++, effectPose)
      }
      weatherMesh.instanceMatrix.needsUpdate = true
    }
    const noLit: readonly Position[] = []
    let shownLit: readonly Position[] | undefined
    const syncLit = (lit: readonly Position[]) => {
      if (lit === shownLit) return false
      shownLit = lit
      flashMesh.count = 0
      for (const p of lit.slice(0, MAX_LIT)) {
        effectPose.makeScale(1.04, 1.04, 1.04).setPosition(p.x, p.y, p.z)
        flashMesh.setMatrixAt(flashMesh.count++, effectPose)
      }
      flashMesh.instanceMatrix.needsUpdate = true
      return true
    }
    const batchPieces = (mesh: THREE.InstancedMesh, pieces: readonly Debris[], life: number) => {
      mesh.count = 0
      for (const piece of pieces) {
        const scale = piece.size * Math.min(1, piece.life / life * 1.6)
        effectPose.makeScale(scale, scale, scale).setPosition(piece.x, piece.y, piece.z)
        mesh.setMatrixAt(mesh.count, effectPose)
        mesh.setColorAt(mesh.count++, piece.color)
      }
      if (mesh.count) {
        mesh.instanceMatrix.needsUpdate = true
        mesh.instanceColor!.needsUpdate = true
      }
    }
    const batchPops = () => {
      popMesh.count = 0
      for (const pop of pops) {
        const t = 1 - pop.life / POP_LIFE
        // おいた ブロックは すこし おおきく でて おさまり、こわした ブロックは ちいさく なって きえる
        const scale = pop.grow ? 1.04 + 0.3 * (1 - t) * (1 - t) : 1 - t
        effectPose.makeScale(pop.width * scale, pop.height * scale, pop.depth * scale).setPosition(pop.x, pop.y, pop.z)
        popMesh.setMatrixAt(popMesh.count, effectPose)
        popMesh.setColorAt(popMesh.count++, pop.color)
      }
      if (popMesh.count) {
        popMesh.instanceMatrix.needsUpdate = true
        popMesh.instanceColor!.needsUpdate = true
      }
    }
    const fall = (pieces: Debris[], dt: number) => {
      for (let i = pieces.length - 1; i >= 0; i--) {
        const piece = pieces[i]
        piece.life -= dt
        if (piece.life <= 0) { pieces.splice(i, 1); continue }
        piece.vy -= 16 * dt
        piece.x += piece.vx * dt
        piece.y += piece.vy * dt
        piece.z += piece.vz * dt
      }
    }
    const blockColors = MATERIAL_DEFS.map(def => new THREE.Color(def.color))
    const WATERY = new Set([materialCode('water'), materialCode('lava')])
    /** おいた・こわした ブロックの うごきと かけらを たす。おおすぎる ときは ふるい ものから けす。 */
    const showEdits = (changes: Changes) => {
      for (const { x, y, z, before, after } of changes.slice(-MAX_POPS)) {
        const code = after || before
        if (before === after || WATERY.has(code)) continue
        const def = definitionAt(code)
        const shape = blockShape(def)
        const color = blockColors[code - 1]
        if (pops.length >= MAX_POPS) pops.shift()
        pops.push({
          x: x + shape.offsetX, y: shape.height < 1 ? plantCenterY(y, shape.height) : y, z: z + shape.offsetZ,
          width: shape.width, height: shape.height, depth: shape.depth, life: POP_LIFE, color, grow: !!after,
        })
        if (after) continue
        for (let i = 0; i < CHIPS_PER_BLOCK; i++) {
          if (chips.length >= MAX_CHIPS) chips.shift()
          const angle = Math.random() * Math.PI * 2
          const speed = 1.2 + Math.random() * 1.6
          chips.push({
            x: x + (Math.random() - 0.5) * 0.6, y: y + (Math.random() - 0.3) * 0.6, z: z + (Math.random() - 0.5) * 0.6,
            vx: Math.cos(angle) * speed, vy: 2.5 + Math.random() * 2.5, vz: Math.sin(angle) * speed,
            life: CHIP_LIFE * (0.7 + Math.random() * 0.3), size: 0.1 + Math.random() * 0.1, color,
          })
        }
      }
    }

    const root = new THREE.Object3D()
    const heart = new THREE.Object3D()
    const part = new THREE.Object3D()
    const pose = new THREE.Matrix4()
    const sphere = new THREE.Sphere(new THREE.Vector3(), 2)
    const projection = new THREE.Matrix4()
    const frustum = new THREE.Frustum()
    const putPart = (animal: AnimalState, parent: THREE.Matrix4, color: AnimalColor) => {
      const index = animalMesh.count++
      part.updateMatrix()
      animalMesh.setMatrixAt(index, pose.multiplyMatrices(parent, part.matrix))
      animalMesh.setColorAt(index, animalColors[color])
      animalOwners[index] = animal
    }
    const placeAnimal = (animal: AnimalState) => {
      const s = ease(animal.t)
      const bounce = Math.sin(Math.PI * animal.t) * 0.18 + Math.sin(Math.PI * animal.hop) * 0.7
      animal.x = animal.from.x + (animal.to.x - animal.from.x) * s
      animal.y = animal.fromY + (animal.toY - animal.fromY) * s + bounce + (flies(animal.data.kind) ? HOVER : 0)
      animal.z = animal.from.z + (animal.to.z - animal.from.z) * s
    }
    const setAnimalPose = (animal: AnimalState) => {
      root.position.set(animal.x, animal.y, animal.z)
      root.rotation.y = animal.yaw
      root.scale.setScalar(animal.data.baby ? 0.55 : 1)
      root.updateMatrix()
    }
    const putHeart = (animal: AnimalState) => {
      const time = animal.heartTime ?? 0
      heart.rotation.y = time / 450
      heart.position.y = heartHeight(animal.data.kind) + Math.sin(time / 260) * 0.08
      heart.updateMatrix()
      heart.matrix.premultiply(root.matrix)
      for (const [size, position, rotation] of HEART_PARTS) {
        part.scale.set(...size)
        part.position.set(...position)
        part.rotation.z = rotation
        putPart(animal, heart.matrix, 'heart')
      }
    }
    const batchAnimals = (time: number, limitDistance: boolean) => {
      animalMesh.count = 0
      for (const animal of animals.values()) {
        placeAnimal(animal)
        sphere.center.set(animal.x, animal.y + 0.6, animal.z)
        animal.visible = (!limitDistance || viewDepth(camera, sphere.center.x, sphere.center.y, sphere.center.z) - sphere.radius <= WALK_DRAW_DISTANCE)
          && frustum.intersectsSphere(sphere)
        const label = animal.nameplate
        if (label) {
          const distance = sphere.center.distanceTo(camera.position)
          label.sprite.visible = animal.visible && distance < (latest.current.viewing ? 70 : 36)
          if (label.sprite.visible) {
            const height = Math.min(0.85, 36 * distance / (camera.projectionMatrix.elements[5] * (container.clientHeight || 360)))
            const head = animal.data.kind === 'snow_golem' ? 1.55 : heartHeight(animal.data.kind)
            label.sprite.scale.set(height * label.aspect, height, 1)
            label.sprite.position.set(animal.x, animal.y + (head + (animal.data.love ? 0.4 : 0.1)) * (animal.data.baby ? 0.55 : 1), animal.z)
          }
        }
        if (!animal.visible) continue
        const { data } = animal
        setAnimalPose(animal)
        const parts = ANIMAL_PARTS[data.kind]
        // うごいている あいだは はばたき、とまると すこし ひろげて やすむ
        const flap = animal.t < 1 || animal.hop > 0 ? Math.sin(time / 70) * 0.7 : 0.25
        for (let i = 0; i < parts.length; i++) {
          const [color, size, position, wing] = parts[i]
          part.scale.set(...size)
          if (wing) {
            // はねの つけねを じくに して まわす
            const half = size[0] / 2
            part.position.set(position[0] + wing * half * Math.cos(flap), position[1] + half * Math.sin(flap), position[2])
            part.rotation.z = wing * flap
          } else {
            part.position.set(...position)
            part.rotation.z = 0
          }
          if (data.kind === 'cat') {
            if ((color === 'collar' || color === 'tag') && !data.collar) continue
            if (data.sitting) {
              if (position[2] <= 0.10) part.position.y = Math.max(size[1] / 2, part.position.y - 0.17)
              if (i === 0) part.rotation.x = -0.18
            }
            const coat = color === 'fur' && data.id % 2 === 0 ? 'tabby' : color
            putPart(animal, root.matrix, color === 'collar' ? data.collar! : coat)
            part.rotation.x = 0
          } else if (i === 0 && data.kind === 'sheep') {
            if (data.sheared) part.scale.set(0.5, 0.38, 0.76)
            putPart(animal, root.matrix, data.sheared ? 'skin' : (data.wool ?? 'white'))
          } else putPart(animal, root.matrix, color)
        }
        if (data.love) {
          animal.heartTime = time
          putHeart(animal)
        }
      }
      animalOwners.length = animalMesh.count
      if (animalMesh.count) {
        animalMesh.instanceMatrix.needsUpdate = true
        animalMesh.instanceColor!.needsUpdate = true
      }
    }

    // あるく モード
    let walking: Position | null = null
    let yaw = 0
    let lastCartHeading: Heading | null = null
    let yawTarget = 0
    let compassHeading: Heading | undefined
    const updateCompass = () => {
      if (!latest.current.onCompassHeading) { compassHeading = undefined; return }
      const heading = headingFromYaw(yawTarget)
      if (heading.x === compassHeading?.x && heading.z === compassHeading.z) return
      compassHeading = heading
      latest.current.onCompassHeading(heading)
    }
    let pitch = -0.1
    const orbitPosition = new THREE.Vector3()
    const orbitTarget = new THREE.Vector3()
    const eye = new THREE.Vector3()
    // はんぶんの うえでは めの たかさも はんぶん さがる
    const eyeY = (p: Position) => p.y + EYE - (latest.current.cartHeading ? 0.35 : 0) - sinkAt(latest.current.world, p.x, p.y - 1, p.z)
    const aimCamera = (blend: number) => {
      if (!walking) return
      eye.set(walking.x, eyeY(walking), walking.z)
      camera.position.lerp(eye, blend)
      yaw += (yawTarget - yaw) * blend
      camera.rotation.set(pitch, yaw, 0)
    }
    const setWalking = (next: Position | null) => {
      if (!next !== !walking) {
        if (next) {
          orbitPosition.copy(camera.position)
          orbitTarget.copy(controls.target)
          const look = controls.target.clone().sub(camera.position)
          yaw = yawTarget = Math.atan2(-look.x, -look.z)
          pitch = -0.1
          controls.enabled = false
          camera.fov = walkFov(camera.aspect)
          camera.position.set(next.x, eyeY(next), next.z)
        } else {
          // あるいて きた ばしょを、まえと おなじ むき・きょりで ながめる
          eye.set(walking!.x - orbitTarget.x, walking!.y - orbitTarget.y, walking!.z - orbitTarget.z)
          camera.position.copy(orbitPosition).add(eye)
          controls.target.copy(orbitTarget).add(eye)
          controls.enabled = true
          camera.fov = 40
          controls.update()
        }
        camera.updateProjectionMatrix()
        outline.visible = !next
        // あるく ときに ねらう ブロックは いつも いちばん てまえ。じめんの したに かくれた へんまで すけると、ずれて うかんで みえる
        outlineMaterial.depthTest = !!next
      }
      walking = next
    }

    // あるく ときは がめんの まんなかで ねらっている ブロックに わくを だす
    let shownAim: Position | null = null
    const look = new THREE.Vector3()
    const aimAtCenter = () => {
      const { world, viewing } = latest.current
      camera.getWorldDirection(look)
      const hit = viewing ? null : hitBlock(world, camera.position, look, REACH)
      const at = hit?.position ?? null
      outline.visible = !!at
      if (at) {
        outline.position.set(at.x, at.y, at.z)
        paintOutline(at)
      }
      if (at?.x === shownAim?.x && at?.y === shownAim?.y && at?.z === shownAim?.z) return
      shownAim = at
      latest.current.onAim?.(at)
    }
    let animatedTerrain = false
    let lastDraw = 0
    let time = 0
    let isNight = false
    const render = () => {
      if (handLight.visible) handLight.position.copy(camera.position)
      camera.updateMatrixWorld()
      if (walking) aimAtCenter()
      projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
      frustum.setFromProjectionMatrix(projection)
      const limitDistance = !!walking && !latest.current.viewing
      scene.fog = limitDistance ? fog : null
      fog.color.copy(sky)
      animatedTerrain = terrain.setVisibility(camera, frustum, limitDistance, isNight)
      batchAnimals(time, limitDistance)
      bee.update(latest.current.bee, time)
      batchPieces(debrisMesh, debris, DEBRIS_LIFE)
      batchPieces(chipMesh, chips, CHIP_LIFE)
      batchPops()
      batchSparks()
      batchWeather()
      nightSky.visible = isNight
      nightSky.position.copy(camera.position)
      // ひの ついた ばくだんは ちかちか ひかる
      flashMaterial.opacity = Math.floor(time / 140) % 2 ? 0.75 : 0.1
      swimTime.value = time * 0.0016
      waterTexture.offset.y = (time / 5000) % 1
      lavaTexture.offset.x = (time / 9000) % 1
      portalTexture.rotation = (time / 1600) % (Math.PI * 2)
      const pulse = isNight ? NIGHT.glow * (0.8 + 0.2 * Math.sin(time / 380)) : DAY.glow
      for (const material of glowing) material.emissiveIntensity = pulse
      renderer.render(scene, camera)
      lastDraw = time
    }

    let frame = 0
    const update = () => {
      const { world, cursor, night = false, walker = null, herd = noAnimals, sky: daySky = DAY.sky, lit = noLit } = latest.current
      const theme = night ? NIGHT : DAY
      const skyColor = night ? NIGHT.sky : daySky
      const nightChanged = night !== isNight || shownSky !== skyColor
      isNight = night
      shownSky = skyColor
      sky.set(skyColor)
      watchGround(world)
      const herdChanged = syncHerd(herd)
      const litChanged = syncLit(lit)
      const dim = !night && latest.current.weather === 'rain' ? RAIN_DIM : 1
      hemisphere.intensity = theme.hemisphere * dim
      sun.intensity = theme.sun * dim
      sun.color.set(theme.sunColor)
      const terrainChanged = terrain.update(world)
      // タッチした ブロックに わくを だす（こわして なくなったり、カーソルが うごいたら その れつの いちばん うえ）
      const aim = latest.current.aim
      const top = aim && aim.x === cursor.x && aim.z === cursor.z && world.codeAt(aim.x, aim.y, aim.z) ? aim : topBlock(world, cursor.x, cursor.z)
      let cursorChanged = false
      if (walker) {
        if (shownAim && latest.current.touchable) cursorChanged = paintOutline(shownAim)
      } else {
        cursorChanged = outline.position.x !== top.x || outline.position.y !== top.y || outline.position.z !== top.z
        outline.position.set(top.x, top.y, top.z)
        if (paintOutline(top)) cursorChanged = true
        if (shownAim) { shownAim = null; latest.current.onAim?.(null) }
      }
      const start = latest.current.buildStart
      const anchorChanged = anchor.visible !== !!start || (start && !anchor.position.equals(start))
      anchor.visible = !!start
      if (start) anchor.position.set(start.x, start.y, start.z)
      const walkChanged = walker !== walking
      setWalking(walker)
      if (!walker) outline.visible = !latest.current.viewing
      const cartHeading = latest.current.cartHeading ?? null
      const headingChanged = cartHeading !== lastCartHeading
      if (cartHeading && headingChanged) {
        const desired = Math.atan2(-cartHeading.x, -cartHeading.z)
        yawTarget = yaw + Math.atan2(Math.sin(desired - yaw), Math.cos(desired - yaw))
      }
      lastCartHeading = cartHeading
      updateCompass()
      const zoom = latest.current.viewing ? 3 : 1
      const zoomChanged = camera.zoom !== zoom
      if (zoomChanged) { camera.zoom = zoom; camera.updateProjectionMatrix() }
      const torchVisible = !!walker && !!latest.current.holdingTorch
      const torchChanged = handLight.visible !== torchVisible
      handLight.visible = torchVisible
      if (!frame) aimCamera(1)
      if (terrainChanged || herdChanged || nightChanged || walkChanged || cursorChanged || anchorChanged || litChanged || torchChanged || headingChanged || zoomChanged) render()
    }
    let shownSky: string | undefined

    const tick = (dt: number) => {
      let moving = false
      for (const animal of animals.values()) {
        if (!animal.visible && !(animal.data.kind === 'cat' && animal.data.collar && animal.t < 1)) continue
        if (animal.t < 1) {
          animal.t = Math.min(1, animal.t + dt / 0.55)
          moving = true
        } else if (!animal.data.collar && animal.data.y === undefined && (animal.wait -= dt) <= 0) {
          const { from, to } = animal
          from.x = to.x
          from.z = to.z
          if (chooseAnimalStep(latest.current.world, from, to, stepOptions, Math.random, flies(animal.data.kind))) {
            animal.yaw = Math.atan2(to.x - from.x, to.z - from.z)
            animal.t = 0
            updateHeight(animal)
            moving = true
          }
          animal.wait = 0.6 + Math.random() * 2.2
        }
        if (animal.hop > 0) {
          animal.hop = Math.max(0, animal.hop - dt * 2)
          moving = true
        }
        if (animal.data.love) moving = true
      }
      if (flashMesh.count) moving = true
      if (debris.length || chips.length) {
        moving = true
        fall(debris, dt)
        fall(chips, dt)
      }
      if (pops.length) {
        moving = true
        for (let i = pops.length - 1; i >= 0; i--) if ((pops[i].life -= dt) <= 0) pops.splice(i, 1)
      }
      if (sparks.length) {
        moving = true
        const added: Spark[] = []
        for (let i = sparks.length - 1; i >= 0; i--) {
          const spark = sparks[i]
          spark.life -= dt
          if (spark.life <= 0) {
            sparks.splice(i, 1)
            if (spark.burst) openFirework(spark, added)
            continue
          }
          const keep = 1 - Math.min(1, spark.drag * dt)
          spark.vx *= keep
          spark.vy = (spark.vy - spark.gravity * dt) * keep
          spark.vz *= keep
          spark.x += spark.vx * dt
          spark.y += spark.vy * dt
          spark.z += spark.vz * dt
          // あがっていく たまは ひの こを のこす（つぶが いっぱいの ときは のこさない）
          if (spark.burst && dt > 0 && sparks.length + added.length < MAX_SPARKS) added.push({ x: spark.x, y: spark.y, z: spark.z, vx: 0, vy: 0, vz: 0, life: 0.35, max: 0.35, size: 0.1, color: EMBER_COLOR, gravity: 2, drag: 0 })
        }
        addSparks(added)
      }
      const weather = latest.current.weather ?? 'clear'
      if (weather !== 'clear') {
        moving = true
        const look = WEATHER_LOOK[weather]
        weatherMaterial.color.set(look.color)
        if (walking) weatherCenter.set(walking.x, eyeY(walking), walking.z)
        else weatherCenter.copy(controls.target)
        const reach = weatherReach() + 1
        while (drops.length < MAX_WEATHER_DROPS) {
          const drop = { x: 0, y: 0, z: 0, phase: 0 }
          dropFrom(drop, true)
          drops.push(drop)
        }
        const world = latest.current.world
        for (const drop of drops) {
          drop.y -= look.speed * dt
          drop.phase += dt * 2
          drop.x += Math.sin(drop.phase) * look.drift * dt
          // はんいの そとに でた つぶ（あるきはじめた ときなど）は、たかさも ばらばらに おきなおす
          if (Math.abs(drop.x - weatherCenter.x) > reach || Math.abs(drop.z - weatherCenter.z) > reach) dropFrom(drop, true)
          else if (drop.y < world.topY(Math.round(drop.x), Math.round(drop.z)) + 0.5) dropFrom(drop, false)
        }
      } else if (drops.length) {
        drops.length = 0
        moving = true
      }
      if (walking) {
        eye.set(walking.x, eyeY(walking), walking.z)
        if (camera.position.distanceToSquared(eye) > 1e-6 || Math.abs(yawTarget - yaw) > 1e-4) {
          aimCamera(1 - Math.exp(-dt * 12))
          moving = true
        }
      }
      return moving
    }
    let last = 0
    const loop = (now: number) => {
      time = now
      const dt = last ? Math.min(0.05, (time - last) / 1000) : 0
      last = time
      if (tick(dt) || ((animatedTerrain || latest.current.bee || bee.mesh.visible) && time - lastDraw >= 80)) render()
      frame = requestAnimationFrame(loop)
    }
    let lost = false
    const stop = () => { cancelAnimationFrame(frame); frame = 0 }
    let pageActive = false
    const syncAnimation = () => {
      if (!pageActive || lost || latest.current.panelOpen) stop()
      else if (!frame) { last = 0; frame = requestAnimationFrame(loop) }
    }
    const stopActivity = observeGameActivity(active => { pageActive = active; syncAnimation() })

    const resize = () => {
      const width = container.clientWidth || 320
      const height = container.clientHeight || 360
      camera.aspect = width / height
      if (walking) camera.fov = walkFov(camera.aspect)
      camera.updateProjectionMatrix()
      renderer.setSize(width, height)
      render()
    }
    const observer = new ResizeObserver(resize)
    observer.observe(container)
    const changed = () => {
      clampTarget(controls.target, camera.position, latest.current.world)
      render()
    }
    controls.addEventListener('change', changed)

    const raycaster = new THREE.Raycaster()
    const ndc = new THREE.Vector2()
    type Hit = { animal: AnimalState } | { position: Position; normal: Position }
    const animalHits: THREE.Intersection[] = []
    const hitAt = (x: number, y: number): Hit | null => {
      ndc.set(x, y)
      camera.updateMatrixWorld()
      raycaster.setFromCamera(ndc, camera)
      raycaster.far = walking && !latest.current.viewing ? REACH : Infinity
      const { origin, direction } = raycaster.ray
      const block = hitBlock(latest.current.world, origin, direction, raycaster.far)
      animalHits.length = 0
      const drawn = animalMesh.count
      try {
        // Three's old group raycast also tested hidden hearts. Add those parts only for picking.
        for (const animal of animals.values()) {
          if (latest.current.viewing || !animal.visible || animal.data.love) continue
          setAnimalPose(animal)
          putHeart(animal)
        }
        raycaster.intersectObject(animalMesh, false, animalHits)
      } finally { animalMesh.count = drawn }
      const hit = animalHits[0]
      if (hit?.instanceId !== undefined && (!block || hit.distance < block.distance)) {
        return { animal: animalOwners[hit.instanceId] }
      }
      return block
    }
    const hitAtClient = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect()
      return hitAt((clientX - rect.left) / rect.width * 2 - 1, -(clientY - rect.top) / rect.height * 2 + 1)
    }
    /** ドラゴンが むいている ほうへ ひを はく。 */
    const breathe = (animal: AnimalState) => {
      placeAnimal(animal)
      setAnimalPose(animal)
      const mouth = MOUTH.clone().applyMatrix4(root.matrix)
      const scale = animal.data.baby ? 0.6 : 1
      const added: Spark[] = []
      for (let i = 0; i < FLAME_SPARKS; i++) {
        const speed = (3.5 + Math.random() * 2) * scale
        const spread = () => (Math.random() - 0.5) * 1.4 * scale
        const life = 0.45 + Math.random() * 0.25
        added.push({
          x: mouth.x, y: mouth.y, z: mouth.z,
          vx: Math.sin(animal.yaw) * speed + spread(), vy: spread() + 0.4, vz: Math.cos(animal.yaw) * speed + spread(),
          life, max: life, size: (0.14 + Math.random() * 0.12) * scale, color: randomOf(FLAME_COLORS), gravity: -1.5, drag: 2.2,
        })
      }
      addSparks(added)
    }
    const act = (hit: Hit | null, kind: 'pick' | 'hold') => {
      if (!hit) return
      if (latest.current.viewing) {
        if ('animal' in hit) latest.current.onInspectAnimal?.(hit.animal.data, hit.animal.t < 0.5 ? hit.animal.from : hit.animal.to)
        else latest.current.onPick(hit.position, hit.normal, raycaster.ray.direction)
        return
      }
      if ('animal' in hit) {
        if (kind === 'hold') return
        hit.animal.hop = 1
        if (hit.animal.data.kind === 'dragon') breathe(hit.animal)
        latest.current.onAnimal?.(hit.animal.data, hit.animal.to)
        if (!frame) render()
        return
      }
      if (kind === 'hold') latest.current.onHold?.(hit.position)
      else {
        const { x, y, z } = raycaster.ray.direction
        latest.current.onPick(hit.position, hit.normal, { x, y, z })
      }
    }

    let down: { x: number; y: number; lastX: number; lastY: number; id: number } | null = null
    let pendingTouch: Hit | null = null
    let dragged = false
    let held = false
    let holdTimer: ReturnType<typeof setTimeout> | undefined
    const clearHold = () => { clearTimeout(holdTimer); holdTimer = undefined }
    const pointerDown = (event: PointerEvent) => {
      pendingTouch = null
      if (down || !event.isPrimary || event.button !== 0) { dragged = true; clearHold(); return }
      down = { x: event.clientX, y: event.clientY, lastX: event.clientX, lastY: event.clientY, id: event.pointerId }
      dragged = false
      held = false
      clearHold()
      // ながおしで その ブロックを えらぶ（スポイト）
      holdTimer = setTimeout(() => {
        holdTimer = undefined
        if (!down || dragged) return
        const hit = hitAtClient(down.x, down.y)
        if (!hit || 'animal' in hit) return
        held = true
        act(hit, 'hold')
      }, HOLD_MS)
    }
    const pointerMove = (event: PointerEvent) => {
      if (!down || down.id !== event.pointerId) return
      if (walking) {
        yaw -= (event.clientX - down.lastX) * 0.008
        yawTarget = yaw
        updateCompass()
        pitch = THREE.MathUtils.clamp(pitch - (event.clientY - down.lastY) * 0.008, -1.2, 1)
        camera.rotation.set(pitch, yaw, 0)
        render()
      }
      down.lastX = event.clientX
      down.lastY = event.clientY
      if (Math.hypot(event.clientX - down.x, event.clientY - down.y) > DRAG_PX) { dragged = true; clearHold() }
    }
    const cancel = () => { down = null; clearHold() }
    const pointerUp = (event: PointerEvent) => {
      if (!down || down.id !== event.pointerId) return
      clearHold()
      const skip = dragged || held
      down = null
      if (skip) return
      const hit = hitAtClient(event.clientX, event.clientY)
      // タッチの click まで待つと、同じ指で開いたばかりの画面のボタンを押さずに済む。
      if (event.pointerType === 'touch') pendingTouch = hit
      else act(hit, 'pick')
    }
    const finishTouch = () => {
      const hit = pendingTouch
      pendingTouch = null
      if (hit) act(hit, 'pick')
    }
    const canvas = renderer.domElement
    canvas.addEventListener('pointerdown', pointerDown)
    canvas.addEventListener('pointermove', pointerMove)
    canvas.addEventListener('pointerup', pointerUp)
    canvas.addEventListener('click', finishTouch)
    canvas.addEventListener('pointercancel', cancel)
    canvas.addEventListener('lostpointercapture', cancel)
    const contextLost = (event: Event) => { event.preventDefault(); lost = true; stop(); setFailed(true) }
    canvas.addEventListener('webglcontextlost', contextLost)

    api.current = {
      animalCell: id => {
        const animal = animals.get(id)
        return animal && { ...(animal.t < 0.5 ? animal.from : animal.to) }
      },
      heading: () => headingFromYaw(yawTarget),
      headings: () => headingCandidatesFromYaw(yawTarget),
      turn: side => {
        yawTarget += side === 'left' ? Math.PI / 2 : -Math.PI / 2
        updateCompass()
        if (!frame) { aimCamera(1); render() }
      },
      actAtCenter: kind => act(hitAt(0, 0), kind),
      focus: (x, z) => {
        if (walking) return
        const world = latest.current.world
        eye.set(x, Math.max(0, world.topY(x, z, true)), z).sub(controls.target)
        controls.target.add(eye)
        camera.position.add(eye)
        clampTarget(controls.target, camera.position, world)
        controls.update()
        render()
      },
      lift: dy => {
        if (walking) return false
        const before = controls.target.y
        eye.set(0, dy, 0)
        controls.target.add(eye)
        camera.position.add(eye)
        clampTarget(controls.target, camera.position, latest.current.world)
        if (controls.target.y === before) return false
        controls.update()
        render()
        return true
      },
      slide: direction => {
        if (walking) return false
        camera.getWorldDirection(eye)
        eye.y = 0
        if (eye.lengthSq() < 1e-6) return false
        eye.normalize().multiplyScalar(direction * SLIDE_STEP)
        const beforeX = controls.target.x, beforeZ = controls.target.z
        controls.target.add(eye)
        camera.position.add(eye)
        clampTarget(controls.target, camera.position, latest.current.world)
        if (controls.target.x === beforeX && controls.target.z === beforeZ) return false
        controls.update()
        render()
        return true
      },
      burst: at => {
        for (const p of at) for (let i = 0; i < DEBRIS_PER_BLAST; i++) {
          if (debris.length >= MAX_DEBRIS) debris.shift()
          const angle = Math.random() * Math.PI * 2
          const speed = 2 + Math.random() * 5
          debris.push({
            x: p.x, y: p.y, z: p.z, vx: Math.cos(angle) * speed, vy: 3 + Math.random() * 6, vz: Math.sin(angle) * speed,
            life: DEBRIS_LIFE * (0.6 + Math.random() * 0.4), size: 0.18 + Math.random() * 0.3,
            color: DEBRIS_COLORS[Math.floor(Math.random() * DEBRIS_COLORS.length)],
          })
        }
        if (!frame) render()
      },
      fireworks: at => {
        const colors = [randomOf(FIREWORK_COLORS), randomOf(FIREWORK_COLORS)]
        addSparks([{
          x: at.x + (Math.random() - 0.5) * 0.3, y: at.y + 0.6, z: at.z + (Math.random() - 0.5) * 0.3,
          vx: (Math.random() - 0.5) * 0.8, vy: 11, vz: (Math.random() - 0.5) * 0.8,
          life: ROCKET_LIFE, max: ROCKET_LIFE, size: 0.26, color: colors[0], gravity: 6, drag: 0, burst: colors,
        }])
        if (!frame) render()
      },
      sparkle: (at, kind) => {
        const added: Spark[] = []
        for (let i = 0; i < SPARKLE_SPARKS; i++) {
          const around = Math.random() * Math.PI * 2
          const color = randomOf(SPARKLE_COLORS[kind])
          if (kind === 'snow') {
            // あたまの うえから まわりに ゆっくり ふる
            const reach = 0.3 + Math.random() * 1.2
            const life = 1.6 + Math.random() * 0.6
            added.push({
              x: at.x + Math.cos(around) * reach, y: at.y + 1.6 + Math.random() * 0.8, z: at.z + Math.sin(around) * reach,
              vx: 0, vy: -0.5, vz: 0, life, max: life, size: 0.1 + Math.random() * 0.06, color, gravity: 0.3, drag: 0.6,
            })
            continue
          }
          // ブロックの うえから ふわっと まいあがる（みずは まわりへ とびちる）
          const speed = (kind === 'splash' ? 1.8 : kind === 'smoke' ? 0.1 : 0.6) + Math.random() * (kind === 'smoke' ? 0.3 : 0.9)
          const life = 0.8 + Math.random() * 0.5
          added.push({
            x: at.x, y: at.y + 0.4, z: at.z, vx: Math.cos(around) * speed, vy: 2.2 + Math.random() * 1.4, vz: Math.sin(around) * speed,
            life, max: life, size: 0.12 + Math.random() * 0.08, color, gravity: kind === 'splash' ? 6 : kind === 'smoke' ? -1.2 : 1.2, drag: 1.2,
          })
        }
        addSparks(added)
        if (!frame) render()
      },
      edited: changes => {
        showEdits(changes)
        if (!frame) render()
      },
    }
    sync.current = () => { syncAnimation(); update() }
    resize()
    update()
    return () => {
      api.current = null
      sync.current = null
      stop()
      stopActivity()
      clearHold()
      observer.disconnect()
      controls.removeEventListener('change', changed)
      controls.dispose()
      canvas.removeEventListener('pointerdown', pointerDown)
      canvas.removeEventListener('pointermove', pointerMove)
      canvas.removeEventListener('pointerup', pointerUp)
      canvas.removeEventListener('click', finishTouch)
      canvas.removeEventListener('pointercancel', cancel)
      canvas.removeEventListener('lostpointercapture', cancel)
      canvas.removeEventListener('webglcontextlost', contextLost)
      geometries.dispose()
      unit.dispose()
      textures.forEach(texture => texture.dispose())
      capTextures.flat().forEach(texture => texture.dispose())
      materials.forEach(material => material.dispose())
      bee.mesh.dispose()
      for (const animal of animals.values()) disposeAnimalNameplate(animal.nameplate)
      animalMesh.dispose()
      animalMaterial.dispose()
      flashMesh.dispose()
      flashMaterial.dispose()
      debrisMesh.dispose()
      debrisMaterial.dispose()
      sparkMesh.dispose()
      sparkMaterial.dispose()
      weatherMesh.dispose()
      weatherMaterial.dispose()
      stars.dispose()
      starMaterial.dispose()
      moonMaterial.dispose()
      popMesh.dispose()
      popMaterial.dispose()
      chipMesh.dispose()
      chipMaterial.dispose()
      terrain.dispose()
      unwatchGround?.()
      outlineGeometry.dispose()
      outlineMaterial.dispose()
      anchor.material.dispose()
      renderer.dispose()
      canvas.remove()
    }
  }, [container])
  return { setContainer, failed, api }
}
