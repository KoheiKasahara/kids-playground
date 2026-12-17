import { COMPOST } from './compost'
import { FISH_MATERIALS } from './fishing'
import { act, renderHook } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import * as THREE from 'three'
import {
  CHIPS_PER_BLOCK, clampTarget, DEBRIS_PER_BLAST, FIREWORK_SPARKS, FLAME_SPARKS, headingCandidatesFromYaw, headingFromYaw, MAX_DEBRIS, MAX_POPS, TOUCHABLE_OUTLINE_COLOR, MAX_LIT, MAX_SPARKS, ROCKET_LIFE, SLIDE_STEP, SPARKLE_SPARKS, MAX_WEATHER_DROPS, STAR_COUNT, useCraftScene, walkFov, type CraftSceneOptions,
} from './useCraftScene'
import { ANIMAL_SPAWNS, herdFrom } from './animals'
import { FACED } from './textures'
import { createWorld, DEFAULT_WORLD, editWorld, materialCode, MATERIALS, startWalker, topBlock } from './world'

const resources = vi.hoisted(() => ({
  render: vi.fn(), rendererDispose: vi.fn(), controlsDispose: vi.fn(), disconnect: vi.fn(),
  orbit: null as { target: THREE.Vector3; camera: THREE.Camera } | null,
}))
vi.mock('three', async importOriginal => {
  const actual = await importOriginal<typeof THREE>()
  return { ...actual, WebGLRenderer: class {
    domElement = document.createElement('canvas')
    setPixelRatio() {}
    setSize() {}
    render = resources.render
    dispose = resources.rendererDispose
  } }
})
vi.mock('three/examples/jsm/controls/OrbitControls.js', () => ({ OrbitControls: class {
  target = new THREE.Vector3()
  touches = {}
  enabled = true
  constructor(public camera: THREE.Camera) { resources.orbit = this }
  update() { this.camera.lookAt(this.target) }
  addEventListener() {}
  removeEventListener() {}
  dispose = resources.controlsDispose
} }))
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.clearAllMocks(); vi.useRealTimers() })

const SIZE = DEFAULT_WORLD.size
function options(overrides: Partial<CraftSceneOptions> = {}): CraftSceneOptions {
  return { world: createWorld(), cursor: { x: 5, y: 0, z: 5 }, onPick: vi.fn(), ...overrides }
}
function stubFrames() {
  const callbacks = new Map<number, FrameRequestCallback>()
  let next = 1
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => { callbacks.set(next, callback); return next++ })
  vi.stubGlobal('cancelAnimationFrame', (id: number) => { callbacks.delete(id) })
  /** まっている コールバックを 1かい うごかす。 */
  const run = (time: number) => { const pending = [...callbacks.values()]; callbacks.clear(); pending.forEach(callback => callback(time)) }
  return { run, pending: () => callbacks.size }
}

it('reuses a moving nameplate and disposes its texture when renaming or leaving the world', () => {
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} })
  stubFrames()
  const canvas = { measureText: () => ({ width: 60 }), fillRect: vi.fn(), fillText: vi.fn() }
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(canvas as unknown as CanvasRenderingContext2D)
  const cat = { kind: 'cat' as const, id: 4, x: 5, z: 5, collar: 'red' as const, name: 'みかん' }
  const props = options({ herd: [cat] })
  const view = renderHook(useCraftScene, { initialProps: props })
  act(() => view.result.current.setContainer(document.createElement('div')))
  const [scene] = resources.render.mock.lastCall as [THREE.Scene]
  const plate = scene.getObjectByName('みかん') as THREE.Sprite
  const oldTexture = vi.spyOn(plate.material.map!, 'dispose')
  view.rerender({ ...props, herd: [{ ...cat, x: 6 }] })
  expect(scene.getObjectByName('みかん')).toBe(plate)
  view.rerender({ ...props, herd: [{ ...cat, name: 'ゆず' }] })
  expect(oldTexture).toHaveBeenCalledOnce()
  expect(scene.getObjectByName('みかん')).toBeUndefined()
  const renamed = scene.getObjectByName('ゆず') as THREE.Sprite
  const texture = vi.spyOn(renamed.material.map!, 'dispose')
  view.unmount()
  expect(texture).toHaveBeenCalledOnce()
})

it('magnifies the projection through a spyglass and restores the current camera on closing it', () => {
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} })
  stubFrames()
  const props = options()
  const view = renderHook(useCraftScene, { initialProps: props })
  act(() => view.result.current.setContainer(document.createElement('div')))
  const camera = resources.orbit!.camera as THREE.PerspectiveCamera
  const wide = camera.projectionMatrix.elements[0]
  view.rerender({ ...props, viewing: true })
  expect(camera.projectionMatrix.elements[0]).toBeCloseTo(wide * 3)
  const walker = startWalker(props.world, 8, 8)
  view.rerender({ ...props, viewing: true, walker })
  const narrow = camera.projectionMatrix.elements[0]
  const [scene] = resources.render.mock.lastCall as [THREE.Scene]
  expect(scene.fog).toBeNull()
  // 地面まで10マス離れた位置から同じ光線を当てる。望遠鏡の観察では手の届く範囲を越えられる。
  const pointAtGround = () => {
    camera.position.set(8, 12, 8)
    camera.lookAt(8, 2, 8)
    view.result.current.api.current!.actAtCenter('pick')
  }
  pointAtGround()
  expect(props.onPick).toHaveBeenCalledTimes(1)
  view.rerender({ ...props, viewing: false, walker })
  expect(scene.fog).toBeInstanceOf(THREE.Fog)
  pointAtGround()
  expect(props.onPick).toHaveBeenCalledTimes(1)
  expect(camera.projectionMatrix.elements[0]).toBeCloseTo(narrow / 3)
  view.unmount()
})

it('disposes GPU resources, observer, timers and input handlers on exit and can enter again', () => {
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect = resources.disconnect })
  stubFrames()
  const geometryDispose = vi.spyOn(THREE.BufferGeometry.prototype, 'dispose')
  const materialDispose = vi.spyOn(THREE.Material.prototype, 'dispose')
  const textureDispose = vi.spyOn(THREE.Texture.prototype, 'dispose')
  const meshDispose = vi.spyOn(THREE.InstancedMesh.prototype, 'dispose')
  const props = options()
  const container = document.createElement('div')
  let meshesCreated = 0
  for (let entry = 1; entry <= 2; entry++) {
    const view = renderHook(() => useCraftScene(props))
    act(() => view.result.current.setContainer(container))
    const canvas = container.querySelector('canvas')!
    const removeListener = vi.spyOn(canvas, 'removeEventListener')
    expect(canvas).not.toBeNull()
    expect(view.result.current.api.current).not.toBeNull()
    const [scene] = resources.render.mock.lastCall as [THREE.Scene]
    scene.traverse(object => { if (object instanceof THREE.InstancedMesh) meshesCreated++ })
    view.unmount()
    expect(view.result.current.api.current).toBeNull()
    expect(container.children).toHaveLength(0)
    expect(resources.rendererDispose).toHaveBeenCalledTimes(entry)
    expect(resources.controlsDispose).toHaveBeenCalledTimes(entry)
    expect(resources.disconnect).toHaveBeenCalledTimes(entry)
    expect(removeListener.mock.calls.map(call => call[0])).toEqual(expect.arrayContaining(['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'webglcontextlost']))
  }
  // はこ・ばってん・かいだん・どうぶつ・わく。わくの もとの はこと、ばってんの いた 2まい・かいだんの だん 2つは つくる ときに すてる。
  // ばくだんの ひかり・かけら・ひかる つぶは どうぶつの はこを つかう
  // トロッコ本体の合成メッシュ1個と、底・側板・車輪の元のはこ9個も解放する。
  // でんしゃも合成メッシュ1個と、車体・屋根・車輪の元のはこ6個を解放する。
  // 生魚と焼き魚の輪郭にも個別の立体がある。
  // 各コンポスターにつき木の板5枚と合成した箱1個、空の箱以外に土の面を1個。
  const compostGeometries = COMPOST.length * 6 + COMPOST.length - 1
  expect(geometryDispose).toHaveBeenCalledTimes((6 + compostGeometries + 5 + 1 + 4 + 1 + 9 + 1 + 6 + 1 + FISH_MATERIALS.length) * 2)
  // ブロック（うえと したの もようが ちがう ブロックは 2つ ふえる）・どうぶつ・わく・ばくだんの ひかり・かけら・ひかる つぶ・あめと ゆき・ほしと つき
  // ・おいた／こわした ブロックの うごき・こわした ブロックの かけら
  // 建築の始点はカーソルと同じ形を使い、色だけを別に持つ。
  expect(materialDispose).toHaveBeenCalledTimes((MATERIALS.length + FACED.length * 2 + 11) * 2)
  expect(textureDispose).toHaveBeenCalledTimes((MATERIALS.length + FACED.length * 2) * 2)
  expect(meshesCreated).toBeGreaterThan(2)
  expect(meshDispose).toHaveBeenCalledTimes(meshesCreated)
})

it('marks the first building corner until the plan ends', () => {
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} })
  stubFrames()
  const props = options()
  const view = renderHook((next: CraftSceneOptions) => useCraftScene(next), { initialProps: props })
  act(() => view.result.current.setContainer(document.createElement('div')))
  const [scene] = resources.render.mock.lastCall as [THREE.Scene]
  const anchor = scene.children.find(o => o instanceof THREE.LineSegments && !o.visible)!
  const buildStart = { x: 4, y: 2, z: 6 }
  view.rerender({ ...props, buildStart })
  expect(anchor.visible).toBe(true)
  expect(anchor.position.toArray()).toEqual([4, 2, 6])
  view.rerender(props)
  expect(anchor.visible).toBe(false)
  view.unmount()
})

it('animates only while the game is visible and stops the loop on blur, context loss and exit', () => {
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} })
  const frames = stubFrames()
  const container = document.createElement('div')
  const view = renderHook(props => useCraftScene(props), { initialProps: options() })
  act(() => view.result.current.setContainer(container))
  expect(frames.pending()).toBe(1)
  act(() => { frames.run(16); frames.run(32) })
  expect(frames.pending()).toBe(1)
  act(() => { window.dispatchEvent(new Event('blur')) })
  expect(frames.pending()).toBe(0)
  act(() => { window.dispatchEvent(new Event('focus')) })
  expect(frames.pending()).toBe(1)
  act(() => { container.querySelector('canvas')!.dispatchEvent(new Event('webglcontextlost')) })
  expect(view.result.current.failed).toBe(true)
  expect(frames.pending()).toBe(0)
  act(() => { window.dispatchEvent(new Event('blur')); window.dispatchEvent(new Event('focus')) })
  expect(frames.pending()).toBe(0)
  view.unmount()
  expect(frames.pending()).toBe(0)
})

it('pauses background WebGL animation in a menu and resumes after closing it on an active page', () => {
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} })
  const frames = stubFrames(), props = options()
  const view = renderHook(next => useCraftScene(next), { initialProps: props })
  act(() => view.result.current.setContainer(document.createElement('div')))
  view.rerender({ ...props, panelOpen: true })
  expect(frames.pending()).toBe(0)
  act(() => window.dispatchEvent(new Event('blur')))
  view.rerender({ ...props, panelOpen: false })
  expect(frames.pending()).toBe(0)
  act(() => window.dispatchEvent(new Event('focus')))
  expect(frames.pending()).toBe(1)
  view.unmount()
  expect(frames.pending()).toBe(0)
})

it('draws slowly for visible water alone and redraws immediately after an edit', () => {
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} })
  const frames = stubFrames()
  const container = document.createElement('div')
  const props = options()
  const view = renderHook(next => useCraftScene(next), { initialProps: props })
  act(() => view.result.current.setContainer(container))
  resources.render.mockClear()
  for (let time = 16; time <= 160; time += 16) frames.run(time)
  expect(resources.render).toHaveBeenCalledTimes(2)
  const changes = editWorld(props.world, { x: 5, y: 3, z: 5 }, 'brick', 'place')
  expect(changes).toHaveLength(1)
  view.rerender({ ...props })
  expect(resources.render).toHaveBeenCalledTimes(3)
  view.unmount()
})

it('switches to walking, turns, and keeps animating animals without errors', () => {
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} })
  const frames = stubFrames()
  const world = createWorld()
  const container = document.createElement('div')
  const view = renderHook(props => useCraftScene(props), { initialProps: options({ world }) })
  act(() => view.result.current.setContainer(container))
  view.rerender(options({ world, walker: startWalker(world, 8, 8), night: true }))
  view.rerender(options({ world, walker: startWalker(world, 8, 8), night: true, holdingTorch: true }))
  const [scene, camera] = resources.render.mock.lastCall as [THREE.Scene, THREE.Camera]
  const light = scene.children.find(child => child instanceof THREE.PointLight)!
  expect(light.visible).toBe(true)
  expect(light.position.toArray()).toEqual(camera.position.toArray())
  const api = view.result.current.api.current!
  const facing = api.heading()
  expect(Math.abs(facing.x) + Math.abs(facing.z)).toBe(1)
  act(() => { api.turn('left'); api.turn('left') })
  expect(api.heading()).toEqual({ x: -facing.x || 0, z: -facing.z || 0 })
  for (let time = 16; time < 5000; time += 16) frames.run(time)
  view.rerender(options({ world, walker: null, holdingTorch: true }))
  expect(light.visible).toBe(false)
  expect(resources.render).toHaveBeenCalled()
  view.unmount()
})

it('looks from half a block lower while standing on a half block', () => {
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} })
  const frames = stubFrames()
  const eyeOn = (material: 'stone' | 'slab') => {
    const world = createWorld()
    editWorld(world, { x: 8, y: 3, z: 8 }, material, 'place')
    const walker = startWalker(world, 8, 8)
    expect(walker.y).toBe(4)
    const view = renderHook(props => useCraftScene(props), { initialProps: options({ world }) })
    act(() => view.result.current.setContainer(document.createElement('div')))
    view.rerender(options({ world, walker }))
    for (let time = 16; time < 500; time += 16) frames.run(time)
    const y = resources.orbit!.camera.position.y
    view.unmount()
    return y
  }
  expect(eyeOn('stone') - eyeOn('slab')).toBeCloseTo(0.5)
})

it('starts close to the cursor in a wide world, follows focus, and views the place walked to', () => {
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} })
  stubFrames()
  const world = createWorld({ size: 96, height: 32 })
  const container = document.createElement('div')
  const cursor = { x: 48, y: 0, z: 48 }
  const view = renderHook(props => useCraftScene(props), { initialProps: options({ world, cursor }) })
  act(() => view.result.current.setContainer(container))
  const { target, camera } = resources.orbit!
  const ground = world.topY(48, 48, true)
  expect(target.toArray()).toEqual([48, ground, 48])
  // せかいの ひろさに かかわらず、ブロックが よく みえる きょりから はじまる
  const offset = camera.position.clone().sub(target)
  expect(offset.length()).toBeLessThan(40)
  const api = view.result.current.api.current!
  resources.render.mockClear()
  act(() => api.focus(80, 12))
  expect(target.toArray()).toEqual([80, world.topY(80, 12, true), 12])
  expect(camera.position.clone().sub(target).toArray()).toEqual(offset.toArray())
  expect(resources.render).toHaveBeenCalled()
  // あるいた さきで やめると、その ばしょを おなじ むきで ながめる
  view.rerender(options({ world, cursor, walker: startWalker(world, 80, 12) }))
  const far = startWalker(world, 20, 70)
  view.rerender(options({ world, cursor, walker: far }))
  act(() => api.focus(5, 5))
  expect(target.toArray()).toEqual([80, world.topY(80, 12, true), 12])
  view.rerender(options({ world, cursor, walker: null }))
  expect(target.toArray()).toEqual([far.x, far.y, far.z])
  const after = camera.position.clone().sub(target)
  expect(after.distanceTo(offset)).toBeLessThan(1e-9)
  view.unmount()
})

it('lifts the overhead view one block at a time, keeping its angle, within the world height', () => {
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} })
  stubFrames()
  const world = createWorld()
  const container = document.createElement('div')
  const view = renderHook(props => useCraftScene(props), { initialProps: options({ world, cursor: { x: 8, y: 0, z: 8 } }) })
  act(() => view.result.current.setContainer(container))
  const { target, camera } = resources.orbit!
  const api = view.result.current.api.current!
  const start = target.y, offset = camera.position.clone().sub(target)
  resources.render.mockClear()
  expect(api.lift(1)).toBe(true)
  expect(target.y).toBe(start + 1)
  expect(camera.position.clone().sub(target).distanceTo(offset)).toBeLessThan(1e-9)
  expect(resources.render).toHaveBeenCalled()
  // せかいの たかさより うえには いかない
  for (let i = 0; i < world.height; i++) api.lift(1)
  expect(target.y).toBe(world.height - 2)
  expect(api.lift(1)).toBe(false)
  for (let i = 0; i < world.height; i++) api.lift(-1)
  expect(target.y).toBe(0)
  expect(api.lift(-1)).toBe(false)
  expect(camera.position.clone().sub(target).distanceTo(offset)).toBeLessThan(1e-9)
  // あるいている ときは うごかさない
  view.rerender(options({ world, cursor: { x: 8, y: 0, z: 8 }, walker: startWalker(world, 8, 8) }))
  expect(api.lift(1)).toBe(false)
  view.unmount()
})

it('slides the overhead view forward and back along the ground like a two-finger pan, within the world', () => {
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} })
  stubFrames()
  const world = createWorld()
  const container = document.createElement('div')
  const view = renderHook(props => useCraftScene(props), { initialProps: options({ world, cursor: { x: 8, y: 0, z: 8 } }) })
  act(() => view.result.current.setContainer(container))
  const { target, camera } = resources.orbit!
  const api = view.result.current.api.current!
  const start = target.clone(), offset = camera.position.clone().sub(target)
  const ahead = offset.clone().negate().setY(0).normalize()
  resources.render.mockClear()
  expect(api.slide(1)).toBe(true)
  // むいている ほうへ すすみ、たかさと むきは かわらない
  const moved = target.clone().sub(start)
  expect(moved.y).toBe(0)
  expect(moved.length()).toBeCloseTo(SLIDE_STEP)
  expect(moved.normalize().dot(ahead)).toBeCloseTo(1)
  expect(camera.position.clone().sub(target).distanceTo(offset)).toBeLessThan(1e-9)
  expect(resources.render).toHaveBeenCalled()
  expect(api.slide(-1)).toBe(true)
  expect(target.distanceTo(start)).toBeLessThan(1e-9)
  // せかいの そとまでは いかない
  for (let i = 0; i < world.size; i++) api.slide(1)
  expect(api.slide(1)).toBe(false)
  for (const value of [target.x, target.z]) expect(value).toBeGreaterThanOrEqual(-1)
  for (const value of [target.x, target.z]) expect(value).toBeLessThanOrEqual(world.size)
  expect(camera.position.clone().sub(target).distanceTo(offset)).toBeLessThan(1e-9)
  // あるいている ときは うごかさない
  view.rerender(options({ world, cursor: { x: 8, y: 0, z: 8 }, walker: startWalker(world, 8, 8) }))
  expect(api.slide(1)).toBe(false)
  view.unmount()
})

it('batches animals and preserves wool, shearing, babies and hearts', () => {
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} })
  const frames = stubFrames()
  vi.spyOn(Math, 'random').mockReturnValue(0.9)
  const herd = herdFrom(ANIMAL_SPAWNS)
  const container = document.createElement('div')
  const props = options({ herd, sky: '#f4dfae' })
  const view = renderHook(next => useCraftScene(next), { initialProps: props })
  act(() => view.result.current.setContainer(container))
  const [scene] = resources.render.mock.lastCall as [THREE.Scene]
  const [mesh] = scene.children.filter(o => o instanceof THREE.InstancedMesh)
  expect(mesh.count).toBe(23)
  const color = new THREE.Color()
  mesh.getColorAt(6, color)
  expect(color.getHexString()).toBe('f5a8c8')
  const changed = [...herd.slice(1).map(a => a.kind === 'sheep' ? { ...a, sheared: true, love: true } : a),
    { id: 9, kind: 'sheep' as const, x: 3, z: 3, wool: 'blue' as const, baby: true }]
  view.rerender({ ...props, herd: changed, night: true })
  expect(scene.children.filter(o => o instanceof THREE.InstancedMesh)).toEqual([mesh])
  expect(mesh.count).toBe(26)
  mesh.getColorAt(0, color)
  expect(color.getHexString()).toBe('efcdb9')
  mesh.getColorAt(6, color)
  expect(color.getHexString()).toBe('ff4f7b')
  mesh.getColorAt(20, color)
  expect(color.getHexString()).toBe('8fcdf2')
  const matrix = new THREE.Matrix4()
  mesh.getMatrixAt(0, matrix)
  expect(matrix.elements[0]).toBeCloseTo(0.5)
  mesh.getMatrixAt(20, matrix)
  expect(matrix.elements[0]).toBeCloseTo(0.7 * 0.55)
  const topY = vi.spyOn(props.world, 'topY')
  for (let time = 16; time <= 160; time += 16) frames.run(time)
  expect(topY).not.toHaveBeenCalled()
  editWorld(props.world, { x: changed[0].x, y: 3, z: changed[0].z }, 'brick', 'place')
  expect(topY.mock.calls).toEqual([[changed[0].x, changed[0].z, true], [changed[0].x, changed[0].z, true]])
  view.unmount()
})

it('selects the animal when it is in front of terrain and shows its tap hop', () => {
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} })
  const frames = stubFrames()
  vi.spyOn(Math, 'random').mockReturnValue(0.9)
  const herd = herdFrom([ANIMAL_SPAWNS[0]])
  const onAnimal = vi.fn()
  const props = options({ herd, onAnimal })
  const view = renderHook(next => useCraftScene(next), { initialProps: props })
  act(() => view.result.current.setContainer(document.createElement('div')))
  const [scene, camera] = resources.render.mock.lastCall as [THREE.Scene, THREE.PerspectiveCamera]
  const [mesh] = scene.children.filter(o => o instanceof THREE.InstancedMesh)
  const matrix = new THREE.Matrix4()
  mesh.getMatrixAt(0, matrix)
  const target = new THREE.Vector3().setFromMatrixPosition(matrix)
  // The legacy raycaster tested the hidden heart parts as well.
  camera.position.set(herd[0].x - 0.08, target.y + 0.66, herd[0].z + 2)
  camera.lookAt(herd[0].x - 0.08, target.y + 0.66, herd[0].z)
  act(() => view.result.current.api.current?.actAtCenter('pick'))
  expect(onAnimal).toHaveBeenCalledOnce()
  onAnimal.mockClear()
  camera.position.copy(target).add(new THREE.Vector3(0, 5, 0))
  camera.lookAt(target)
  act(() => view.result.current.api.current?.actAtCenter('pick'))
  expect(onAnimal).toHaveBeenCalledWith(herd[0], { x: herd[0].x, z: herd[0].z })
  expect(props.onPick).not.toHaveBeenCalled()
  for (let time = 16; time <= 160; time += 16) frames.run(time)
  mesh.getMatrixAt(0, matrix)
  expect(matrix.elements[13]).toBeGreaterThan(target.y + 0.3)
  onAnimal.mockClear()
  for (let y = 3; y <= 6; y++) editWorld(props.world, { x: herd[0].x, y, z: herd[0].z }, 'brick', 'place')
  act(() => view.result.current.api.current?.actAtCenter('pick'))
  expect(onAnimal).not.toHaveBeenCalled()
  expect(props.onPick).toHaveBeenCalledWith({ x: herd[0].x, y: 6, z: herd[0].z }, { x: 0, y: 1, z: 0 }, expect.objectContaining({ y: expect.any(Number) }))
  view.unmount()
})

it('treats a long press as choosing a block, never as placing one', () => {
  vi.useFakeTimers()
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} })
  stubFrames()
  const onPick = vi.fn()
  const onHold = vi.fn()
  const container = document.createElement('div')
  const view = renderHook(props => useCraftScene(props), { initialProps: options({ onPick, onHold }) })
  act(() => view.result.current.setContainer(container))
  const canvas = container.querySelector('canvas')!
  const pointer = (type: string) => canvas.dispatchEvent(Object.assign(new Event(type), { clientX: 10, clientY: 10, pointerId: 1, isPrimary: true, button: 0 }))
  pointer('pointerdown')
  vi.advanceTimersByTime(1000)
  pointer('pointerup')
  expect(onPick).not.toHaveBeenCalled()
  pointer('pointerdown')
  view.unmount()
  vi.advanceTimersByTime(1000)
  expect(onHold).not.toHaveBeenCalled()
})

it('turns a camera angle into one of four walking directions', () => {
  expect(headingFromYaw(0)).toEqual({ x: 0, z: -1 })
  expect(headingFromYaw(Math.PI / 2)).toEqual({ x: -1, z: 0 })
  expect(headingFromYaw(Math.PI)).toEqual({ x: 0, z: 1 })
  expect(headingFromYaw(-Math.PI / 2 + 0.3)).toEqual({ x: 1, z: 0 })
})

it('keeps two-finger panning over the world without changing the viewing angle', () => {
  const target = new THREE.Vector3(SIZE + 20, 30, -50)
  const camera = new THREE.Vector3(SIZE + 30, 50, -40)
  const offset = camera.clone().sub(target)
  expect(clampTarget(target, camera, DEFAULT_WORLD)).toBe(true)
  expect(target.x).toBeLessThanOrEqual(SIZE)
  expect(target.z).toBeGreaterThanOrEqual(-1)
  expect(target.y).toBeLessThan(SIZE)
  expect(camera.clone().sub(target)).toEqual(offset)
  expect(clampTarget(new THREE.Vector3(SIZE / 2, 2, SIZE / 2), new THREE.Vector3(), DEFAULT_WORLD)).toBe(false)
})

it('flashes lit bombs and throws pieces from a blast until they fall away', () => {
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} })
  const frames = stubFrames()
  const container = document.createElement('div')
  const props = options()
  const view = renderHook(next => useCraftScene(next), { initialProps: props })
  act(() => view.result.current.setContainer(container))
  const [scene] = resources.render.mock.lastCall as [THREE.Scene]
  const fuses = scene.getObjectByName('fuses') as THREE.InstancedMesh
  const debris = scene.getObjectByName('debris') as THREE.InstancedMesh
  expect(fuses.count).toBe(0)
  const bomb = { x: 5, y: 3, z: 5 }
  view.rerender({ ...props, lit: [bomb] })
  expect(fuses.count).toBe(1)
  view.rerender({ ...props, lit: Array.from({ length: MAX_LIT + 4 }, (_, x) => ({ ...bomb, x })) })
  expect(fuses.count).toBe(MAX_LIT)
  act(() => view.result.current.api.current!.burst([bomb]))
  act(() => { frames.run(16) })
  expect(debris.count).toBe(DEBRIS_PER_BLAST)
  act(() => { for (let time = 32; time <= 2000; time += 16) frames.run(time) })
  expect(debris.count).toBe(0)
  view.rerender({ ...props, lit: [] })
  expect(fuses.count).toBe(0)
  act(() => view.result.current.api.current!.burst(Array.from({ length: 20 }, (_, x) => ({ ...bomb, x }))))
  act(() => { frames.run(2016) })
  expect(debris.count).toBe(MAX_DEBRIS)
  view.unmount()
})

it('outlines the tapped block, falls back to the top of the column, and marks touchable blocks', () => {
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} })
  stubFrames()
  const world = createWorld()
  const top = topBlock(world, 5, 5)
  const wall = { x: 5, y: top.y + 1, z: 5 }
  editWorld(world, [wall, { ...wall, y: wall.y + 1 }], 'stone', 'place')
  const props = options({ world, aim: wall })
  const view = renderHook(next => useCraftScene(next), { initialProps: props })
  act(() => view.result.current.setContainer(document.createElement('div')))
  const [scene] = resources.render.mock.lastCall as [THREE.Scene]
  const outline = scene.getObjectByName('outline') as THREE.LineSegments<THREE.BufferGeometry, THREE.LineBasicMaterial>
  // かべの よこを タッチしても、わくは てっぺんへ とばない
  expect(outline.position.toArray()).toEqual([wall.x, wall.y, wall.z])
  expect(outline.material.color.equals(TOUCHABLE_OUTLINE_COLOR)).toBe(false)
  view.rerender({ ...props, touchable: at => at.y === wall.y })
  expect(outline.material.color.equals(TOUCHABLE_OUTLINE_COLOR)).toBe(true)
  // こわして なくなったら、その れつの いちばん うえ
  editWorld(world, wall, 'stone', 'remove')
  view.rerender({ ...props })
  expect(outline.position.toArray()).toEqual([wall.x, wall.y + 1, wall.z])
  // カーソルが ほかの れつへ うごいたら、ふるい タッチは つかわない
  view.rerender({ ...props, cursor: { x: 6, y: 0, z: 5 } })
  expect(outline.position.y).toBe(topBlock(world, 6, 5).y)
  view.unmount()
})

it('outlines the block in the middle of the view while walking and reports it', () => {
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} })
  const frames = stubFrames()
  const world = createWorld()
  const walker = startWalker(world, 8, 8)
  // どちらを むいていても めの たかさに あたる よう、2マス さきを ぐるりと かこむ
  const ring = []
  for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) {
    if (Math.max(Math.abs(dx), Math.abs(dz)) === 2) ring.push({ x: walker.x + dx, y: walker.y + 1, z: walker.z + dz })
  }
  editWorld(world, ring, 'stone', 'place')
  const onAim = vi.fn()
  const props = options({ world, onAim })
  const view = renderHook(next => useCraftScene(next), { initialProps: props })
  act(() => view.result.current.setContainer(document.createElement('div')))
  view.rerender({ ...props, walker })
  // むきを かえて カメラが おちつくまで うごかす
  act(() => view.result.current.api.current!.turn('left'))
  act(() => { for (let time = 16; time <= 1000; time += 16) frames.run(time) })
  const [scene] = resources.render.mock.lastCall as [THREE.Scene]
  const outline = scene.getObjectByName('outline') as THREE.LineSegments<THREE.BufferGeometry, THREE.LineBasicMaterial>
  const aimed = onAim.mock.lastCall![0]
  expect(ring).toContainEqual(aimed)
  expect(outline.visible).toBe(true)
  expect(outline.position.toArray()).toEqual([aimed.x, aimed.y, aimed.z])
  // かくれた へんは すけさせず、みえている へんだけ えがく
  expect(outline.material.depthTest).toBe(true)
  // そらに もどると ねらいは なくなり、わくは たてものの むこうでも みえる
  view.rerender({ ...props, walker: null })
  expect(onAim).toHaveBeenLastCalledWith(null)
  expect(outline.material.depthTest).toBe(false)
  view.unmount()
})

it('pops placed blocks and shrinks broken ones with pieces of their colour', () => {
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} })
  const frames = stubFrames()
  const view = renderHook(next => useCraftScene(next), { initialProps: options() })
  act(() => view.result.current.setContainer(document.createElement('div')))
  const [scene] = resources.render.mock.lastCall as [THREE.Scene]
  const pops = scene.getObjectByName('pops') as THREE.InstancedMesh
  const chips = scene.getObjectByName('chips') as THREE.InstancedMesh
  const stone = materialCode('stone'), brick = materialCode('brick')
  act(() => view.result.current.api.current!.edited([{ x: 4, y: 3, z: 4, before: 0, after: stone }]))
  act(() => { frames.run(16) })
  expect(pops.count).toBe(1)
  expect(chips.count).toBe(0)
  act(() => view.result.current.api.current!.edited([{ x: 4, y: 3, z: 4, before: brick, after: 0 }]))
  act(() => { frames.run(32) })
  expect(pops.count).toBe(2)
  expect(chips.count).toBe(CHIPS_PER_BLOCK)
  const color = new THREE.Color()
  chips.getColorAt(0, color)
  expect(color.getHexString()).toBe(MATERIALS.find(m => m.id === 'brick')!.color.slice(1))
  // ドアの あけしめの ような おきかえや みずは うごかさない
  act(() => view.result.current.api.current!.edited([{ x: 4, y: 3, z: 4, before: stone, after: stone }, { x: 4, y: 4, z: 4, before: 0, after: materialCode('water') }]))
  act(() => { frames.run(48) })
  expect(pops.count).toBe(2)
  act(() => { for (let time = 64; time <= 1000; time += 16) frames.run(time) })
  expect(pops.count).toBe(0)
  expect(chips.count).toBe(0)
  const many = Array.from({ length: MAX_POPS + 10 }, (_, x) => ({ x, y: 3, z: 4, before: 0, after: stone }))
  act(() => view.result.current.api.current!.edited(many))
  act(() => { frames.run(1016) })
  expect(pops.count).toBe(MAX_POPS)
  view.unmount()
})

const hexes = (mesh: THREE.InstancedMesh) => {
  const color = new THREE.Color()
  return Array.from({ length: mesh.count }, (_, i) => { mesh.getColorAt(i, color); return color.getHexString() })
}

it('launches fireworks that rise, open into colored sparks and fade away', () => {
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} })
  const frames = stubFrames()
  const view = renderHook(next => useCraftScene(next), { initialProps: options() })
  act(() => view.result.current.setContainer(document.createElement('div')))
  const [scene] = resources.render.mock.lastCall as [THREE.Scene]
  const sparks = scene.getObjectByName('sparks') as THREE.InstancedMesh
  // よるでも あかるく みえる
  expect(sparks.material).toBeInstanceOf(THREE.MeshBasicMaterial)
  const launch = { x: 5, y: 3, z: 5 }
  act(() => view.result.current.api.current!.fireworks(launch))
  act(() => { frames.run(16) })
  expect(sparks.count).toBe(1)
  const matrix = new THREE.Matrix4()
  let time = 16
  const height = () => { sparks.getMatrixAt(0, matrix); return matrix.elements[13] }
  act(() => { for (; time < 16 + ROCKET_LIFE * 1000 - 50; time += 16) frames.run(time) })
  // あがっていく たまの うしろに ひの こが のこる
  expect(height()).toBeGreaterThan(launch.y + 6)
  expect(sparks.count).toBeGreaterThan(1)
  act(() => { for (const end = time + 200; time < end; time += 16) frames.run(time) })
  expect(sparks.count).toBeGreaterThanOrEqual(FIREWORK_SPARKS)
  expect(new Set(hexes(sparks)).size).toBeGreaterThan(1)
  act(() => { for (const end = time + 3000; time < end; time += 16) frames.run(time) })
  expect(sparks.count).toBe(0)
  // たくさん うちあげても じょうげんを こえない
  act(() => { for (let i = 0; i < 20; i++) view.result.current.api.current!.fireworks(launch) })
  act(() => { for (const end = time + ROCKET_LIFE * 1000 + 200; time < end; time += 16) frames.run(time) })
  expect(sparks.count).toBe(MAX_SPARKS)
  view.unmount()
})

it('sparkles up from a block, or lets snow fall around it, and then clears', () => {
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} })
  const frames = stubFrames()
  const view = renderHook(next => useCraftScene(next), { initialProps: options() })
  act(() => view.result.current.setContainer(document.createElement('div')))
  const [scene] = resources.render.mock.lastCall as [THREE.Scene]
  const sparks = scene.getObjectByName('sparks') as THREE.InstancedMesh
  const at = { x: 5, y: 3, z: 5 }
  const matrix = new THREE.Matrix4()
  const heights = () => Array.from({ length: sparks.count }, (_, i) => { sparks.getMatrixAt(i, matrix); return matrix.elements[13] })
  let time = 16
  const run = (ms: number) => act(() => { for (const end = time + ms; time < end; time += 16) frames.run(time) })
  // きらきらは ブロックの うえへ まいあがる
  act(() => view.result.current.api.current!.sparkle(at, 'twinkle'))
  run(300)
  expect(sparks.count).toBe(SPARKLE_SPARKS)
  expect(heights().every(y => y > at.y + 0.4)).toBe(true)
  expect(hexes(sparks).every(hex => ['ffd23f', 'ff8fc7', '7fe3ff', 'fff6b0'].includes(hex))).toBe(true)
  run(1600)
  expect(sparks.count).toBe(0)
  // ゆきは あたまの うえから しろい つぶが ふってくる
  act(() => view.result.current.api.current!.sparkle(at, 'snow'))
  run(32)
  const start = heights()
  expect(sparks.count).toBe(SPARKLE_SPARKS)
  expect(start.every(y => y > at.y + 1.4)).toBe(true)
  expect(hexes(sparks).every(hex => ['ffffff', 'e3f2ff', 'cfe8ff'].includes(hex))).toBe(true)
  run(600)
  expect(heights().every((y, i) => y < start[i])).toBe(true)
  run(2400)
  expect(sparks.count).toBe(0)
  view.unmount()
})

it('flies a dragon above the ground with its wings out, and breathes fire when it is touched', () => {
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} })
  const frames = stubFrames()
  vi.spyOn(Math, 'random').mockReturnValue(0.9)
  const dragon = { id: 0, kind: 'dragon' as const, x: 8, z: 8 }
  const onAnimal = vi.fn()
  const props = options({ herd: [dragon], onAnimal })
  const view = renderHook(next => useCraftScene(next), { initialProps: props })
  act(() => view.result.current.setContainer(document.createElement('div')))
  const [scene, camera] = resources.render.mock.lastCall as [THREE.Scene, THREE.PerspectiveCamera]
  const [mesh] = scene.children.filter(o => o instanceof THREE.InstancedMesh)
  const sparks = scene.getObjectByName('sparks') as THREE.InstancedMesh
  expect(mesh.count).toBe(11)
  const matrix = new THREE.Matrix4()
  mesh.getMatrixAt(0, matrix)
  const body = new THREE.Vector3().setFromMatrixPosition(matrix)
  // くさの うえ（y=2）から うかんで いる
  expect(body.y).toBeCloseTo(2.5 + 0.5 + 0.5)
  expect(hexes(mesh).slice(0, 3)).toEqual(['e4572e', 'f7c948', 'e4572e'])
  // はねは ななめに ひろげて いる
  mesh.getMatrixAt(8, matrix)
  expect(Math.abs(matrix.elements[1])).toBeGreaterThan(0.05)
  camera.position.copy(body).add(new THREE.Vector3(0, 5, 0))
  camera.lookAt(body)
  act(() => view.result.current.api.current?.actAtCenter('pick'))
  expect(onAnimal).toHaveBeenCalledWith(dragon, { x: 8, z: 8 })
  act(() => { frames.run(16); frames.run(32); frames.run(200) })
  expect(sparks.count).toBe(FLAME_SPARKS)
  expect(hexes(sparks).every(hex => ['ff3b1f', 'ff7a1a', 'ffb020', 'ffe066'].includes(hex))).toBe(true)
  // まえ（+z）へ ひを はく
  sparks.getMatrixAt(0, matrix)
  expect(matrix.elements[14]).toBeGreaterThan(dragon.z + 0.8)
  act(() => { for (let time = 216; time < 1500; time += 16) frames.run(time) })
  expect(sparks.count).toBe(0)
  view.unmount()
})

it('widens walking FOV on narrow portrait viewports while clamping distortion', () => {
  expect(walkFov(1.5)).toBe(74)
  expect(walkFov(1)).toBe(74)
  expect(walkFov(0.8)).toBeGreaterThan(80)
  expect(walkFov(0.8)).toBeLessThan(90)
  expect(walkFov(0.5)).toBe(90)
})

it('adds a secondary heading candidate only when looking diagonally', () => {
  expect(headingCandidatesFromYaw(0)).toEqual([{ x: 0, z: -1 }])
  expect(headingCandidatesFromYaw(0.1)).toEqual([{ x: 0, z: -1 }])
  expect(headingCandidatesFromYaw(-Math.PI / 4)).toEqual([{ x: 0, z: -1 }, { x: 1, z: 0 }])
  expect(headingCandidatesFromYaw(-Math.PI / 3)).toEqual([{ x: 1, z: 0 }, { x: 0, z: -1 }])
})


it('lets rain or snow fall around the view above the ground, and stops on a clear day', () => {
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} })
  const frames = stubFrames()
  const world = createWorld()
  const view = renderHook(next => useCraftScene(next), { initialProps: options({ world, weather: 'rain' }) })
  act(() => view.result.current.setContainer(document.createElement('div')))
  const [scene] = resources.render.mock.lastCall as [THREE.Scene]
  const drops = scene.getObjectByName('weather') as THREE.InstancedMesh
  const matrix = new THREE.Matrix4()
  const position = new THREE.Vector3(), scale = new THREE.Vector3(), turn = new THREE.Quaternion()
  const read = () => Array.from({ length: drops.count }, (_, i) => {
    drops.getMatrixAt(i, matrix)
    matrix.decompose(position, turn, scale)
    return { x: position.x, y: position.y, z: position.z, tall: scale.y > scale.x }
  })
  let time = 16
  const run = (ms: number) => act(() => { for (const end = time + ms; time < end; time += 16) frames.run(time) })
  run(32)
  expect(drops.count).toBe(MAX_WEATHER_DROPS)
  const fallen = (from: ReturnType<typeof read>, to: ReturnType<typeof read>) => to.filter((drop, i) => drop.y < from[i].y).length
  const rain = read()
  expect(rain.every(drop => drop.tall)).toBe(true)
  run(160)
  const later = read()
  expect(later.every(drop => drop.y > world.topY(Math.round(drop.x), Math.round(drop.z)))).toBe(true)
  expect(later.every(drop => Math.abs(drop.x - SIZE / 2) <= SIZE && Math.abs(drop.z - SIZE / 2) <= SIZE)).toBe(true)
  expect(fallen(rain, later)).toBeGreaterThan(MAX_WEATHER_DROPS * 0.8)
  // ゆきは まるい つぶで、あめより ゆっくり おちる
  view.rerender(options({ world, weather: 'snow' }))
  run(32)
  const snow = read()
  expect(snow.every(drop => !drop.tall)).toBe(true)
  expect(hexOf(drops.material as THREE.MeshBasicMaterial)).toBe('ffffff')
  run(160)
  const drift = read()
  const rainFall = rain.reduce((sum, drop, i) => sum + Math.max(0, drop.y - later[i].y), 0)
  const snowFall = snow.reduce((sum, drop, i) => sum + Math.max(0, drop.y - drift[i].y), 0)
  expect(snowFall).toBeLessThan(rainFall / 3)
  view.rerender(options({ world, weather: 'clear' }))
  run(32)
  expect(drops.count).toBe(0)
  view.unmount()
})
const hexOf = (material: THREE.MeshBasicMaterial) => material.color.getHexString()

it('shows stars and a moon far away in the night sky only, following the camera', () => {
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} })
  stubFrames()
  const world = createWorld()
  const view = renderHook(next => useCraftScene(next), { initialProps: options({ world }) })
  act(() => view.result.current.setContainer(document.createElement('div')))
  const [scene, camera] = resources.render.mock.lastCall as [THREE.Scene, THREE.PerspectiveCamera]
  const stars = scene.getObjectByName('stars') as THREE.InstancedMesh
  const moon = scene.getObjectByName('moon')!
  expect(stars.count).toBe(STAR_COUNT)
  expect(stars.parent!.visible).toBe(false)
  view.rerender(options({ world, night: true }))
  expect(stars.parent!.visible).toBe(true)
  expect(stars.parent!.position.equals(camera.position)).toBe(true)
  // ほしと つきは そらの うえの ほうで、カメラが みえる きょりの なか
  const matrix = new THREE.Matrix4(), at = new THREE.Vector3()
  for (let i = 0; i < STAR_COUNT; i++) {
    stars.getMatrixAt(i, matrix)
    at.setFromMatrixPosition(matrix)
    expect(at.y).toBeGreaterThan(0)
    expect(at.length()).toBeLessThan(camera.far)
  }
  expect(moon.position.y).toBeGreaterThan(0)
  view.rerender(options({ world, night: false }))
  expect(stars.parent!.visible).toBe(false)
  view.unmount()
})
