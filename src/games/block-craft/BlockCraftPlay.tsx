import { useCallback, useEffect, useRef, useState } from 'react'
import GameBackButton from '../../components/GameBackButton'
import GamePlaySurface from '../../components/GamePlaySurface'
import { useGameIntroPlaying } from '../../components/gameIntroState'
import { useSoundToggle } from '../../audio/useSoundToggle'
import { vibrate } from '../../utils/haptics'
import { feedAnimal, hatchDragon, shearSheep, type Animal, type Cell, type FeedResult, type Herd } from './animals'
import { biome, BIOMES } from './biomes'
import { MAX_WHEAT, newGame, readCrafted, readGame, readWool, writeCrafted, writeGame, writeWool, type Game } from './save'
import {
  arriveAt, blockAt, brushCells, DEFAULT_QUICK_MATERIALS, eatFood, editWorld, explode, GIFT_SURPRISES, growTree, isCrop, key, ladderForFace, ladderStep, materialCode, materialDef, netMaterialChange, nextPortal,
  openGift, pickAs, pushQuickMaterial, settleWalker, stackSlabs, stairsToward, startWalker, tendCrops, toggleDoor, topBlock, undoChanges, walk, wheatAt, woolMaterial,
  type Changes, type EditMode, type Material, type Position, type WoolColor, type World,
} from './world'
import { useCraftScene, type SceneApi, type Sparkle } from './useCraftScene'
import BlockPickerPanel from './BlockPickerPanel'
import CraftMap from './CraftMap'
import CraftPanel from './CraftPanel'
import { CRAFTED, isCrafted, type CraftedMaterial } from './recipes'
import { NOTE_NAMES, noteStep, playCraftSound, playNote, type CraftSound } from './sounds'
import styles from './BlockCraftPlay.module.css'

/** おしらせを だす じかん [ms]。 */
const TOAST_MS = 2400
type Farm = { wheat: number; herd: Herd }
const FEED_MESSAGES: Record<FeedResult, string> = {
  grow: '🐾 おおきく なった！',
  wool: '🐑 けが はえてきた！',
  love: '💕 なかよしに なった！',
  baby: '🐣 あかちゃんが うまれた！',
}
/** タッチすると あいさつしたり おとが なったり する ブロック（せかいは かわらない）。 */
const CHIMES: Record<'snowman' | 'bell' | 'musicbox', { message: string; sparkle: Sparkle }> = {
  snowman: { message: '⛄ こんにちは！', sparkle: 'snow' },
  bell: { message: '🔔 カラーン！', sparkle: 'twinkle' },
  musicbox: { message: '🎶 ♪〜 ♪〜', sparkle: 'twinkle' },
}
type HistoryEntry = { farm: Farm } & ({ changes: Changes } | { world: World })
const OBSIDIAN = materialCode('obsidian')
/** ばくだんに ひが ついてから はじけるまで [ms]。 */
export const FUSE_MS = 1600
/** ベッドで ねている じかん [ms]。 */
export const SLEEP_MS = 1500
/** おしっぱなしで あるきつづける：はじめの まち [ms] と くりかえす はやさ [ms]。 */
const REPEAT_DELAY_MS = 380
const REPEAT_MS = 170

/** ボタンを おしている あいだ、おなじ うごきを くりかえす。 */
function useHoldRepeat(action: () => void, enabled = true) {
  const latest = useRef(action)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const repeated = useRef(false)
  useEffect(() => { latest.current = action })
  const stop = useCallback(() => { clearTimeout(timer.current); timer.current = undefined }, [])
  useEffect(() => { if (!enabled) stop() }, [enabled, stop])
  useEffect(() => {
    window.addEventListener('blur', stop)
    return () => { window.removeEventListener('blur', stop); stop() }
  }, [stop])
  const start = () => {
    stop()
    repeated.current = false
    const tick = () => {
      repeated.current = true
      latest.current()
      timer.current = setTimeout(tick, REPEAT_MS)
    }
    timer.current = setTimeout(tick, REPEAT_DELAY_MS)
  }
  // おしっぱなしの あとに はなした ときは、もう 1ぽ すすまない
  const click = () => { if (repeated.current) repeated.current = false; else latest.current() }
  return { onPointerDown: start, onPointerUp: stop, onPointerLeave: stop, onPointerCancel: stop, onClick: click }
}

const addWheat = (farm: Farm, harvested: number): Farm => harvested ? { ...farm, wheat: Math.min(MAX_WHEAT, farm.wheat + harvested) } : farm
/** ブロックを えらんだら おく。ぬっている ときは その ブロックで ぬりつづける。 */
const placeOrPaint = (mode: EditMode): EditMode => mode === 'paint' ? 'paint' : 'place'

function Craft({ initial, onBack }: { initial: Game; onBack: () => void }) {
  useGameIntroPlaying(true)
  const land = biome(initial.biome)
  const [world, setWorld] = useState(initial.world)
  const [farm, setFarm] = useState<Farm>({ wheat: initial.wheat, herd: initial.herd })
  const [history, setHistory] = useState<HistoryEntry[]>([])
  const [material, setMaterial] = useState<Material>('wood')
  const [quick, setQuick] = useState<readonly Material[]>(DEFAULT_QUICK_MATERIALS)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [mode, setMode] = useState<EditMode>('place')
  const [wide, setWide] = useState(false)
  const [cursor, setCursor] = useState<Position>({ x: Math.floor(world.size / 2), y: 0, z: Math.floor(world.size / 2) })
  const [night, setNight] = useState(false)
  const [walker, setWalker] = useState<Position | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const [resetting, setResetting] = useState(false)
  const [mapOpen, setMapOpen] = useState(false)
  const [wool, setWool] = useState(readWool)
  const [crafted, setCrafted] = useState(readCrafted)
  const [crafting, setCrafting] = useState(false)
  const [sleeping, setSleeping] = useState(false)
  const [lit, setLit] = useState<Position[]>([])
  /** ひの ついた ばくだん（ばしょ → はじける タイマー）。 */
  const fuses = useRef(new Map<string, { at: Position; timer: ReturnType<typeof setTimeout> }>())
  const boom = useRef<(at: Position) => void>(() => {})
  /** さきに つくる そうさから つかう 3Dの がめん（useCraftScene の あとで つなぐ）。 */
  const sceneApi = useRef<() => SceneApi | null>(() => null)
  const [sound, toggleSound] = useSoundToggle()
  const [saveFailed, setSaveFailed] = useState(false)
  const found = world.foundCount
  const treasureCount = world.treasures.length
  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), TOAST_MS)
    return () => clearTimeout(timer)
  }, [toast])

  const settle = useCallback((next: World) => {
    setWalker(previous => previous && settleWalker(next, previous))
  }, [])
  /** こわした・もどした ばくだんの ひを けす。 */
  const pruneFuses = useCallback((current: World) => {
    let pruned = false
    for (const [id, fuse] of fuses.current) {
      if (current.materialAt(fuse.at) === 'bomb') continue
      clearTimeout(fuse.timer)
      fuses.current.delete(id)
      pruned = true
    }
    if (pruned) setLit([...fuses.current.values()].map(fuse => fuse.at))
  }, [])
  useEffect(() => {
    const active = fuses.current
    return () => { for (const fuse of active.values()) clearTimeout(fuse.timer) }
  }, [])
  useEffect(() => {
    if (!sleeping) return
    const timer = setTimeout(() => {
      setSleeping(false)
      setNight(false)
      setToast('🌅 おはよう！ あさに なったよ')
      playCraftSound('morning')
      vibrate('success')
    }, SLEEP_MS)
    return () => clearTimeout(timer)
  }, [sleeping])
  /** せかい・こむぎ・どうぶつを かえて、もどす ための きろくを のこす。 */
  const commit = useCallback((changes: Changes, nextFarm: Farm, effect: CraftSound, message?: string) => {
    if (!changes.length && nextFarm === farm) return
    setHistory(previous => [...previous.slice(-29), { changes, farm }])
    if (changes.length) {
      settle(world)
      pruneFuses(world)
    }
    setFarm(nextFarm)
    const discovered = world.discovered(changes)
    if (discovered.length) {
      const all = world.foundCount === world.treasures.length
      const treasure = materialDef(discovered[0].material)
      setToast(all ? '🎉 たからを ぜんぶ みつけた！' : `${treasure.emoji} ${treasure.label}を みつけた！`)
      playCraftSound(all ? 'complete' : 'treasure')
      vibrate(all ? 'celebrate' : 'success')
      return
    }
    if (message) setToast(message)
    playCraftSound(effect)
    vibrate(effect === 'baby' || effect === 'hatch' ? 'celebrate' : effect === 'boom' ? 'impact' : 'tap')
  }, [world, farm, settle, pruneFuses])
  /** ばくだんに ひを つける。すこし たつと まわりの ブロックごと はじける。 */
  const light = useCallback((at: Position) => {
    const id = key(at)
    if (fuses.current.has(id)) return
    fuses.current.set(id, { at, timer: setTimeout(() => boom.current(at), FUSE_MS) })
    setLit([...fuses.current.values()].map(fuse => fuse.at))
    playCraftSound('fuse')
    vibrate('tap')
  }, [])
  const sleep = useCallback(() => {
    if (!night) {
      setToast('☀️ まだ あかるいよ。よるに ねようね')
      playCraftSound('select')
      return
    }
    setToast(null)
    setSleeping(true)
    playCraftSound('sleep')
    vibrate('tap')
  }, [night])
  const unlockCrafted = useCallback((made: CraftedMaterial) => {
    if (crafted.includes(made)) return
    const next = [...crafted, made]
    setCrafted(next)
    writeCrafted(next)
  }, [crafted])
  /** さわった ワープから つぎの ワープへ とぶ。あるいている ときは その うえに たつ。 */
  const warp = useCallback((from: Position) => {
    const gate = nextPortal(world, from)
    if (!gate) {
      setToast('🌀 ワープを もう 1つ おくと とべるよ')
      playCraftSound('select')
      return
    }
    setCursor({ x: gate.x, y: 0, z: gate.z })
    setWalker(previous => previous && arriveAt(world, gate))
    sceneApi.current()?.focus(gate.x, gate.z)
    setToast('🌀 ワープ！')
    playCraftSound('warp')
    vibrate('success')
  }, [world])
  const pick = useCallback((position: Position, normal: Position, direction?: Position) => {
    setCursor({ ...position, y: 0 })
    const touched = blockAt(world, position)?.material
    if (mode === 'place' && material === 'ladder') {
      const facing = ladderForFace(normal)
      if (facing) {
        const target = { x: position.x + normal.x, y: position.y, z: position.z + normal.z }
        const changes = editWorld(world, brushCells(target, normal, wide), facing, mode)
        if (changes.length) { commit(changes, farm, 'place'); return }
      }
      setToast('🪜 かべの よこに つけてね')
      return
    }
    if (mode === 'place' && touched === 'sapling') {
      commit(growTree(world, position), farm, 'grow')
      return
    }
    if (mode === 'place' && touched && isCrop(touched)) {
      const { changes, harvested } = tendCrops(world, brushCells(position, normal, wide))
      commit(changes, addWheat(farm, harvested), harvested ? 'harvest' : 'grow', harvested ? `🌾 こむぎが ${harvested}こ とれた！` : undefined)
      return
    }
    // さわると うごく ブロック
    if (mode === 'place') switch (touched) {
      case 'workbench':
        setCrafting(true)
        playCraftSound('select')
        return
      case 'bed':
        sleep()
        return
      case 'door':
      case 'door_open':
        commit(toggleDoor(world, position), farm, 'door')
        return
      case 'bomb':
        light(position)
        return
      case 'note':
        playNote(noteStep(position.y))
        setToast(`🎵 ${NOTE_NAMES[noteStep(position.y)]}`)
        vibrate('tap')
        return
      case 'cake':
      case 'cake_half':
      case 'cookie':
        commit(eatFood(world, position), farm, 'eat', touched === 'cake' ? '😋 おいしい！' : touched === 'cookie' ? '😋 サクサク！' : '😋 ぜんぶ たべた！')
        return
      case 'gift': {
        // あける たびに なにが でるか かわる（もどすと また あけられる）
        const surprise = GIFT_SURPRISES[Math.floor(Math.random() * GIFT_SURPRISES.length)]
        const inside = materialDef(surprise)
        sceneApi.current()?.sparkle(position, 'twinkle')
        commit(openGift(world, position, surprise), farm, 'gift', `🎁 ${inside.emoji} ${inside.label}が でてきた！`)
        return
      }
      case 'snowman':
      case 'bell':
      case 'musicbox': {
        const { message, sparkle } = CHIMES[touched]
        sceneApi.current()?.sparkle(position, sparkle)
        setToast(message)
        playCraftSound(touched)
        vibrate('tap')
        return
      }
      case 'dragon_egg': {
        const herd = hatchDragon(farm.herd, position)
        if (!herd) {
          setToast('🥚 どうぶつが いっぱいで まだ うまれないよ')
          playCraftSound('select')
          return
        }
        commit(editWorld(world, position, 'dragon_egg', 'remove'), { ...farm, herd }, 'hatch', '🐉 ドラゴンが うまれた！')
        return
      }
      case 'portal':
        warp(position)
        return
      case 'fireworks':
        sceneApi.current()?.fireworks(position)
        setToast('🎆 きれい！')
        playCraftSound('firework')
        vibrate('tap')
        return
    }
    // はんぶんの うえに はんぶんを おくと、かさなって 1つの いしに なる
    if (mode === 'place' && material === 'slab' && touched === 'slab' && normal.y === 1) {
      commit(stackSlabs(world, brushCells(position, normal, wide)), farm, 'place')
      return
    }
    if (mode !== 'place' && position.y === 0) return
    // おく ときは さわった めんの となり、こわす・ぬる ときは さわった ブロック
    const target = mode === 'place' ? { x: position.x + normal.x, y: position.y + normal.y, z: position.z + normal.z } : position
    const cells = brushCells(target, normal, wide)
    const harvested = mode === 'remove' ? wheatAt(world, cells) : 0
    // かいだんは みている ほうへ のぼれる むきに おく
    const placing = material === 'stairs' && direction ? stairsToward(direction) : material
    const changes = editWorld(world, cells, placing, mode)
    if (!changes.length) return
    // ようがんが みずに ふれて くろいしに なった
    const cooled = !(mode === 'place' && material === 'obsidian') && netMaterialChange(changes, OBSIDIAN) > 0
    commit(changes, addWheat(farm, harvested), cooled ? 'cool' : harvested ? 'harvest' : mode, cooled ? '⬛ ようがんが かたまった！' : undefined)
  }, [world, farm, material, mode, wide, commit, sleep, light, warp])
  const unlockWool = useCallback((color: WoolColor) => {
    if (wool.includes(color)) return
    const next = [...wool, color]
    setWool(next)
    writeWool(next)
  }, [wool])
  const selectMaterial = useCallback((next: Material) => {
    setMaterial(next)
    setQuick(current => pushQuickMaterial(current, next))
    setMode(placeOrPaint)
  }, [])
  /** ながおしした ブロックと おなじ ざいりょうを えらぶ（スポイト）。 */
  const hold = useCallback((position: Position) => {
    const block = blockAt(world, position)
    if (!block) return
    const picked = pickAs(block.material)
    const color = materialDef(picked).wool
    if (color) unlockWool(color)
    if (isCrafted(picked)) unlockCrafted(picked)
    selectMaterial(picked)
    playCraftSound('select')
    vibrate('tap')
  }, [world, unlockWool, unlockCrafted, selectMaterial])
  /** クラフトだいで つくった ブロックを えらぶ（はじめて なら パレットに ふえる。さいごの 1つは おいわい）。 */
  const craft = (made: CraftedMaterial) => {
    const fresh = !crafted.includes(made)
    const all = fresh && crafted.length + 1 === CRAFTED.length
    unlockCrafted(made)
    selectMaterial(made)
    closeCrafting()
    const def = materialDef(made)
    setToast(all ? `🏆 ${def.emoji} ${def.label}で ぜんぶ つくれた！` : fresh ? `${def.emoji} ${def.label}が できた！` : `${def.emoji} ${def.label}を えらんだよ`)
    playCraftSound(all ? 'complete' : fresh ? 'craft' : 'select')
    vibrate(all ? 'celebrate' : fresh ? 'success' : 'tap')
  }
  /** こわす で ひつじに さわると けいとが とれ、こむぎが あれば えさを あげる。 */
  const touchAnimal = useCallback((animal: Animal, cell: Cell) => {
    if (mode === 'remove') {
      const shorn = shearSheep(farm.herd, animal.id)
      if (shorn) {
        commit([], { ...farm, herd: shorn.herd }, 'shear', `🧶 ${materialDef(woolMaterial(shorn.wool)).label}の けいとが とれた！`)
        unlockWool(shorn.wool)
        return
      }
    }
    const fed = farm.wheat > 0 ? feedAnimal(farm.herd, animal.id, cell) : null
    if (fed) {
      commit([], { wheat: farm.wheat - 1, herd: fed.herd }, fed.result === 'baby' ? 'baby' : 'feed', FEED_MESSAGES[fed.result])
      return
    }
    // ドラゴンは さわると ひを はく（がめんでは useCraftScene が ほのおを だす）
    playCraftSound(animal.kind === 'dragon' ? 'flame' : 'pet')
    vibrate('tap')
  }, [farm, mode, commit, unlockWool])
  const { setContainer, failed, api } = useCraftScene({
    world, cursor, night, walker, herd: farm.herd, sky: land.sky, lit, onPick: pick, onHold: hold, onAnimal: touchAnimal,
  })
  const sceneElement = useRef<HTMLDivElement | null>(null)
  const sceneRef = useCallback((element: HTMLDivElement | null) => {
    sceneElement.current = element
    setContainer(element)
  }, [setContainer])
  /** クラフトだいを とじたら、キーボードで そのまま せかいを そうさ できる。 */
  const closeCrafting = () => {
    setCrafting(false)
    sceneElement.current?.focus()
  }
  useEffect(() => {
    sceneApi.current = () => api.current
    boom.current = (at: Position) => {
      fuses.current.delete(key(at))
      // こわした ばくだんは はじけない。まきこまれた ばくだんの ひは commit で きえる
      const { changes, bombs } = explode(world, at)
      if (changes.length) {
        api.current?.burst(bombs)
        commit(changes, farm, 'boom', '💥 ドカーン！')
      }
      setLit([...fuses.current.values()].map(fuse => fuse.at))
    }
  })

  const move = (dx: number, dz: number) => {
    const next = { x: Math.max(0, Math.min(world.size - 1, cursor.x + dx)), y: 0, z: Math.max(0, Math.min(world.size - 1, cursor.z + dz)) }
    setCursor(next)
    // ひろい せかいでも カーソルを みうしなわない
    api.current?.focus(next.x, next.z)
  }
  const actAtCursor = () => pick(topBlock(world, cursor.x, cursor.z), { x: 0, y: 1, z: 0 })
  const step = (back: boolean) => {
    if (!walker) return
    const candidates = api.current?.headings?.() ?? [api.current?.heading() ?? { x: 0, z: -1 }]
    let next = walker
    for (const heading of candidates) {
      const attempt = walk(world, walker, back ? { x: -heading.x, z: -heading.z } : heading)
      if (attempt !== walker) { next = attempt; break }
    }
    if (next === walker) return
    setWalker(next)
    const ground = { ...next, y: next.y - 1 }
    const underfoot = world.materialAt(ground)
    // ワープに のると つぎの ワープへ とぶ（ワープの うえを あるいている あいだは とばない）
    if (underfoot === 'portal' && world.materialAt({ ...walker, y: walker.y - 1 }) !== 'portal') {
      warp(ground)
      return
    }
    // おんぷ ブロックの うえを あるくと おとが なる
    if (underfoot === 'note') playNote(noteStep(ground.y))
    else playCraftSound('step')
  }
  const turn = (side: 'left' | 'right') => {
    api.current?.turn(side)
    playCraftSound('select')
  }
  const toggleWalk = () => {
    // あるきおえた ばしょから つづけて つくれる
    if (walker) setCursor({ x: walker.x, y: 0, z: walker.z })
    setWalker(walker ? null : startWalker(world, cursor.x, cursor.z))
    playCraftSound('select')
  }
  /** ちずで タッチした ばしょへ とぶ。 */
  const jump = (event: React.MouseEvent<HTMLButtonElement>) => {
    setMapOpen(false)
    playCraftSound('select')
    // キーボードで おした ときは とじるだけ
    if (!event.detail) return
    const rect = event.currentTarget.querySelector('canvas')?.getBoundingClientRect()
    if (!rect?.width || !rect.height) return
    const cell = (offset: number, length: number) => Math.max(0, Math.min(world.size - 1, Math.floor(offset / length * world.size)))
    const x = cell(event.clientX - rect.left, rect.width), z = cell(event.clientY - rect.top, rect.height)
    setCursor({ x, y: 0, z })
    if (walker) setWalker(startWalker(world, x, z))
    else api.current?.focus(x, z)
    vibrate('tap')
  }
  const forward = useHoldRepeat(() => step(false))
  const backward = useHoldRepeat(() => step(true))
  const turnLeft = useHoldRepeat(() => turn('left'))
  const turnRight = useHoldRepeat(() => turn('right'))
  const up = walker && ladderStep(world, walker, 1)
  const down = walker && ladderStep(world, walker, -1)
  const climb = (to: Position | null | undefined) => {
    if (to) { setWalker(to); playCraftSound('step') }
  }
  const ascend = useHoldRepeat(() => climb(up), !!up)
  const descend = useHoldRepeat(() => climb(down), !!down)
  const undo = () => {
    const previous = history.at(-1)
    if (!previous) return
    if ('world' in previous) {
      setWorld(previous.world)
      settle(previous.world)
      pruneFuses(previous.world)
    } else {
      undoChanges(world, previous.changes)
      settle(world)
      pruneFuses(world)
    }
    setFarm(previous.farm)
    setHistory(history.slice(0, -1))
    playCraftSound('select')
  }
  const save = () => {
    const saved = writeGame({ world, biome: land.id, seed: initial.seed, ...farm })
    setSaveFailed(!saved)
    if (!saved) return
    playCraftSound('select')
  }
  const reset = () => {
    const next = newGame(land.id, world, initial.seed)
    setHistory(previous => [...previous.slice(-29), { world, farm }])
    setWorld(next.world)
    settle(next.world)
    pruneFuses(next.world)
    setFarm({ wheat: next.wheat, herd: next.herd })
    setResetting(false)
    playCraftSound('select')
    vibrate('tap')
  }
  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key.startsWith('Arrow') || event.key === 'Enter' || event.key === ' ') event.preventDefault()
    const act = (event.key === 'Enter' || event.key === ' ') && !event.repeat
    if (walker) {
      if (event.key === 'PageUp' || event.key === 'PageDown') {
        event.preventDefault()
        climb(event.key === 'PageUp' ? up : down)
      }
      if (event.key === 'ArrowUp') step(false)
      if (event.key === 'ArrowDown') step(true)
      if (event.key === 'ArrowLeft') turn('left')
      if (event.key === 'ArrowRight') turn('right')
      if (act) api.current?.actAtCenter(event.shiftKey ? 'hold' : 'pick')
      return
    }
    if (event.key === 'ArrowLeft') move(-1, 0)
    if (event.key === 'ArrowRight') move(1, 0)
    if (event.key === 'ArrowUp') move(0, -1)
    if (event.key === 'ArrowDown') move(0, 1)
    if (act && event.shiftKey) hold(topBlock(world, cursor.x, cursor.z))
    else if (act) actAtCursor()
  }
  const closePicker = () => {
    setPickerOpen(false)
    sceneElement.current?.focus()
  }
  const pickFromPanel = (picked: Material) => {
    selectMaterial(picked)
    closePicker()
    playCraftSound('select')
  }
  const here = walker ?? cursor
  return <div className={`${styles.game} ${walker ? styles.walking : ''}`}>
    <header className={styles.header}>
      <GameBackButton onBack={onBack} ariaLabel="タイトルへ もどる" />
      <h1>ブロッククラフト</h1>
      <button className={styles.icon} onClick={() => { setNight(value => !value); playCraftSound('select') }} aria-pressed={night} aria-label="よる">{night ? '🌙' : '☀️'}</button>
      <button className={styles.icon} onClick={toggleSound} aria-pressed={sound} aria-label="おと">{sound ? '🔊' : '🔇'}</button>
    </header>
    <GamePlaySurface>
      <div className={styles.stage}>
        <div className={styles.scene} ref={sceneRef} role="application" tabIndex={0} onKeyDown={onKeyDown} style={{ background: night ? undefined : land.sky }}
          aria-label={walker
            ? 'ブロックの せかいを あるく。やじるしで すすむ・むきを かえ、PageUp・PageDownで はしごを のぼる・おりる。Enterで まんなかの ブロックを おく・こわす'
            : 'ブロックの せかい。やじるしで ばしょを えらび、Enterで おく・こわす。Shift＋Enterで その ブロックを えらぶ'} />
        {walker && <span className={styles.crosshair} aria-hidden="true">＋</span>}
        <button className={styles.mapButton} onClick={() => { setMapOpen(true); playCraftSound('select') }} aria-label="ちず" aria-expanded={mapOpen}>
          <CraftMap world={world} at={here} found={found} />
        </button>
        <div className={styles.hud}>
          <span className={styles.treasure} aria-label={`みつけた たから ${found}こ（ぜんぶで ${treasureCount}こ）`}>{found === treasureCount ? '🎉' : '💎'} {found}/{treasureCount}</span>
          <span className={styles.wheat} aria-label={`もっている こむぎ ${farm.wheat}こ`}>🌾 {farm.wheat}</span>
        </div>
        <button className={styles.walkToggle} onClick={toggleWalk} aria-pressed={!!walker} aria-label="あるく">🚶 あるく</button>
        {walker && <div className={styles.walkPad} role="group" aria-label="あるく そうさ">
          <button className={styles.turnLeft} {...turnLeft} aria-label="ひだりを むく">↶</button>
          <button className={styles.forward} {...forward} aria-label="まえへ すすむ">⬆</button>
          <button className={styles.turnRight} {...turnRight} aria-label="みぎを むく">↷</button>
          {(up || down) && <>
            <button className={styles.ascend} {...ascend} disabled={!up}>のぼる</button>
            <button className={styles.descend} {...descend} disabled={!down}>おりる</button>
          </>}
          <button className={styles.backward} {...backward} aria-label="うしろへ さがる">⬇</button>
        </div>}
        {toast && <p className={styles.toast} role="status">{toast}</p>}
        {failed && <p className={styles.notice} role="alert">りったいの ひょうじが できなかったよ。もどって もういちど あそんでね。</p>}
        {saveFailed && <p className={styles.notice} role="alert">ほぞん できなかったよ。まえの ほぞんは そのままだよ。</p>}
        {mapOpen && <div className={styles.mapPanel} role="dialog" aria-label="せかいの ちず">
          <p>🗺️ いきたい ばしょを タッチ！ <span aria-hidden="true">✖</span>は たから</p>
          <button className={styles.mapBig} onClick={jump} aria-label="ちずの ばしょへ いく">
            <CraftMap world={world} at={here} found={found} />
          </button>
          <button onClick={() => { setMapOpen(false); playCraftSound('select') }}>とじる</button>
        </div>}
      </div>
      <div className={styles.tools}>
        <div className={styles.modes}>
          <button aria-pressed={mode === 'place'} onClick={() => { setMode('place'); playCraftSound('select') }}>🧱 おく</button>
          <button aria-pressed={mode === 'remove'} onClick={() => { setMode('remove'); playCraftSound('select') }}>⛏️ こわす</button>
          <button aria-pressed={mode === 'paint'} onClick={() => { setMode('paint'); playCraftSound('select') }}>🖌️ ぬる</button>
          <button aria-pressed={wide} onClick={() => { setWide(value => !value); playCraftSound('select') }}>🔲 ひろく</button>
          <button disabled={!history.length} onClick={undo}>↩ もどす</button>
        </div>
        <div className={styles.paletteRow}>
          <button className={styles.pickerButton} aria-expanded={pickerOpen}
            onClick={() => { setPickerOpen(true); playCraftSound('select') }}>
            <span className={styles.swatch} style={{ background: '#ffe9a8' }} aria-hidden="true">📦</span>ブロック
          </button>
          <div className={styles.palette} role="group" aria-label="ブロックを えらぶ">
            {quick.map(id => {
              const item = materialDef(id)
              // けいとは ひつじの けを とるまで、クラフトの ブロックは つくるまで つかえない
              const sheep = item.wool !== undefined && !wool.includes(item.wool)
              const locked = sheep || (isCrafted(id) && !crafted.includes(id))
              return <button key={id} disabled={locked} aria-pressed={material === id}
                aria-label={sheep ? 'ひつじの けを とると つかえる' : locked ? 'クラフトだいで つくると つかえる' : undefined}
                onClick={() => { selectMaterial(id); playCraftSound('select') }}>
                <span className={styles.swatch} style={{ background: locked ? '#e7e3d8' : item.color }} aria-hidden="true">{locked ? '❓' : item.emoji}</span>{locked ? '？' : item.label}
              </button>
            })}
          </div>
        </div>
        <div className={styles.actions}>
          <button onClick={save}>💾 ほぞん</button>
          <button onClick={() => setResetting(true)}>🌱 はじめの せかい</button>
        </div>
      </div>
    </GamePlaySurface>
    {pickerOpen && <BlockPickerPanel selected={material} wool={wool} crafted={crafted} onPick={pickFromPanel}
      onSelect={() => playCraftSound('select')} onClose={() => { closePicker(); playCraftSound('select') }} />}
    {crafting && <CraftPanel crafted={crafted} onCraft={craft} onSelect={() => playCraftSound('select')}
      onClose={() => { closeCrafting(); playCraftSound('select') }} />}
    {sleeping && <div className={styles.sleep} role="status">💤 ぐうぐう…</div>}
    {resetting && <div className={styles.confirm} role="group" aria-label="せかいを もどす かくにん">
      <p>つくったものを けして、はじめの せかいに もどす？</p>
      <button onClick={reset}>もどして あそぶ</button>
      <button onClick={() => setResetting(false)}>やめる</button>
    </div>}
  </div>
}

export default function BlockCraftPlay() {
  const [initial, setInitial] = useState<Game | null>(null)
  const [saved, setSaved] = useState(readGame)
  if (initial) return <Craft initial={initial} onBack={() => { setSaved(readGame()); setInitial(null) }} />
  const begin = (game: Game) => { playCraftSound('select'); setInitial(game) }
  return <div className={styles.title}>
    <header className={styles.header}><GameBackButton to="/" /><h1>ブロッククラフト</h1></header>
    <div className={styles.hero} aria-hidden="true">🌳 🐑 🧱 🌳</div>
    <h2>ひろい せかいを たんけんして つくろう</h2>
    <p>やま・うみ・おしろ・そらの しま…<br />えらぶ たびに あたらしい せかいが できるよ！</p>
    <div className={styles.biomes} role="group" aria-label="あたらしい せかいを えらぶ">
      {BIOMES.map(land => <button key={land.id} className={styles.biome} style={{ background: land.sky }} onClick={() => begin(newGame(land.id))}>
        <span aria-hidden="true">{land.emoji}</span>{land.label}
      </button>)}
    </div>
    {saved && <button className={styles.start} onClick={() => begin(saved)}>💾 つづきから あそぶ</button>}
    <p className={styles.tips}>👆 タッチで ブロックを おく<br />👉 ドラッグで まわりを みる<br />✌️ 2ほんゆびで いどう・ちかづく<br />✋ ながおしで その ブロックを えらぶ<br />🚶 あるいて たんけん（おしっぱなしで すすむ）<br />🗺️ ちずを タッチすると そこへ とべるよ<br />⛏️ ちずの ✖ を ほると たからが あるよ<br />🌿 なえぎ・🌾 たねは タッチで そだつよ<br />🐑 こむぎを あげると どうぶつと なかよしに<br />🛠️ クラフトだいを タッチして あたらしい ブロックを つくろう<br />🛏️ よるは ベッドで ねると あさに なるよ<br />💣 ばくだんを タッチすると ドカーン！<br />🌋🔥🌋 で できる たまごを タッチすると…？<br />🌀 ワープを 2つ おくと タッチで とべるよ<br />🎆 はなびを タッチすると そらに あがるよ<br />🎁 プレゼントを タッチすると なにが でるかな？<br />🔔 ベルや 🎶 オルゴールを タッチすると おとが なるよ<br />🖌️「ぬる」で ブロックを べつの ブロックに かえられるよ<br />💾 おわる まえに「ほぞん」を おしてね</p>
  </div>
}
