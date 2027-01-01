import { useMusicBox } from './useMusicBox'
import NotePanel from './NotePanel'
import { isNoteCode, noteName, noteLabel, noteStep, pruneNotePitches, tunedPitch, type NotePitches } from './notePitches'
import { fishForCats, followCats, isCatFish, type FishBasket } from './cats'
import { growAmethystOvernight, isAmethystBud, nearestAmethyst, tendAmethyst } from './geodes'
import { bearing, compassTarget } from './compass'
import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react'
import GameBackButton from '../../components/GameBackButton'
import GamePlaySurface from '../../components/GamePlaySurface'
import { useGameIntroPlaying } from '../../components/gameIntroState'
import { useSoundToggle } from '../../audio/useSoundToggle'
import { vibrate } from '../../utils/haptics'
import { ANIMAL_ICONS, ANIMAL_LABELS, animalLabel, MAX_HERD, addCompanion, feedAnimal, hatchDragon, shearSheep, type Animal, type Cell, type FeedResult, type Herd } from './animals'
import { biome, BIOMES } from './biomes'
import { MAX_WHEAT, newGame, readCrafted, readGame, readWool, writeCrafted, writeGame, writeWool, type Game, type ShelfBooks } from './save'
import {
  definitionAt, arriveAt, bedArrival, blockAt, brushCells, brushCopper, climb, copperStage, eatFood, editWorld, explode, extendScaffold, fertilize, firingMessage, GIFT_SURPRISES, growTree, isCrop, key, ladderForFace, ladderStep, DEFAULT_QUICK_MATERIALS, pushQuickMaterial, landingNear, markHomeBed, materialCode, materialDef, netMaterialChange, nearestConduit, nextPortal,
  bounce, floatingRaft, fly, flyStep, hoverWalker, paddle, isPotFlower, plantedPot, openGift, WAYMARKS, pickAs, portalColor, settleWalker, smeltBlock, stackSlabs, stairsToward, startWalker, growCaneOvernight, tendCane, tendCrops, toggleDoor, toggleLamps, toggleLever, topBlock, undoChanges, unwaxedCopper, walk, weatherOutdoorCopper, wheatAt, woolMaterial,
  type Changes, type EditMode, type Material, type Position, type WoolColor, type World,
} from './world'
import { useCraftScene, type SceneApi, type Sparkle } from './useCraftScene'
import { advanceCart, boardCart, cartStepTime, isRailCode, mergeTripChanges, nearestCart, stationTransfer, railUpgrade, TRACK_DIRECTIONS, upgradedRail, type CartRide } from './rails'
import BlockPickerPanel from './BlockPickerPanel'
import CraftMap from './CraftMap'
import FreightPanel from './FreightPanel'
import { CRATE_CAPACITY, stockId, stockSensorMode, type Goods } from './freight'
import { readQuickSets, writeQuickSet } from './quickSets'
import { build, SHAPES, type Plan } from './building'
import { COMPOST, MAX_MEAL } from './compost'
import { adjustBasket, isVegetable, startCrop, VEGETABLES, type Basket, type Vegetable } from './vegetables'
import MapNamePanel from './MapNamePanel'
import { mapFlags, type FlagNames } from './flagMap'
import MapCoordinates from './MapCoordinates'
import { bannerBase, bannerId } from './banners'
import LoomPanel from './LoomPanel'
import DyePanel from './DyePanel'
import { carpetMaterial, dyeColor } from './textiles'
import CraftPanel from './CraftPanel'
import { HAND_DOORS } from './doors'
import { brushDeposit, isDeposit, isSherd, nearestDig, siteHasBrush, type Sherd } from './archaeology'
import FurnacePanel from './FurnacePanel'
import { deliverNectar, flightIsOpen, foragingFlight, harvestHive, hiveLevel, type BeeFlight } from './bees'
import FishingPanel from './FishingPanel'
import { aquariumEdit, catchSpecies, isFish, nearestFishingDock, openWater, warmWater, type FishJournal } from './fishing'
import ShelfBookPanel from './ShelfBookPanel'
import { CRAFTED, caneCost, shardCost, isCrafted, type CraftedMaterial } from './recipes'
import { noteInstrument, playCraftSound, playNote, type CraftSound } from './sounds'
import { warmUp } from './campfire'
import { isPainting, nextPainting, pickBerries, ripenBerries } from './decor'
import { nextWeather, RAIN_FULL, rainLevel, sprinkle, WEATHER_INFO, WEATHER_TICK_MS, weatherTick, type Weather } from './weather'
import { useGameInterval } from '../../utils/useGameInterval'
import { achievement, ACHIEVEMENTS, metAchievements, readAchievements, writeAchievements, type AchievementId } from './achievements'
import { touchHint } from './touchables'
import styles from './BlockCraftPlay.module.css'

/** おしらせを だす じかん [ms]。 */
const TOAST_MS = 2400
type Farm = { wheat: number; canes?: number; shards?: number; flagNames?: FlagNames; notePitches?: NotePitches; compassAt?: number; basket?: Basket; meal?: number; herd: Herd; books?: ShelfBooks; copiedBook?: string; fish?: FishJournal; fishBasket?: FishBasket; sherds?: readonly Sherd[] }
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
/** おいた・こわした ブロックが ぽんっと うごく そうさ（たてもの づくりや ドアの あけしめは うごかさない）。 */
const SHOWN_EDITS: ReadonlySet<CraftSound> = new Set(['place', 'remove', 'paint', 'harvest', 'boom', 'cool'])
type HistoryEntry = { farm: Farm } & ({ changes: Changes; trip?: symbol } | { world: World })
const OBSIDIAN = materialCode('obsidian')
const WATER = materialCode('water')
const GATE_DOWN = materialCode('crossing_gate_down')
/** ばくだんに ひが ついてから はじけるまで [ms]。 */
export const FUSE_MS = 1600
/** できたことの おしらせを だしている じかん [ms]。 */
export const CHEER_MS = 2600
const CHEER_SOUND_DELAY_MS = 500
/** ぷるぷるブロックで とびあがってから おちてくるまで [ms]。 */
export const BOUNCE_MS = 450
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

const spendVegetable = (farm: Farm, crop: Vegetable): Farm => ({ ...farm, basket: adjustBasket(farm.basket, crop, -1) })
const gatherVegetables = (farm: Farm, crops: Vegetable[]): Farm =>
  crops.length ? { ...farm, basket: crops.reduce<Basket>((basket, crop) => adjustBasket(basket, crop, 1), farm.basket ?? {}) } : farm
const addWheat = (farm: Farm, harvested: number): Farm => harvested ? { ...farm, wheat: Math.min(MAX_WHEAT, farm.wheat + harvested) } : farm
/** ブロックを えらんだら おく。ぬっている ときは その ブロックで ぬりつづける。 */
const placeOrPaint = (mode: EditMode): EditMode => mode === 'paint' ? 'paint' : 'place'

function playPoweredNotes(world: World, changes: Changes, pitches?: NotePitches) {
  // 同じ高さ・同じ楽器が並んだときは、一つの音として鳴らす。
  const voices = new Set<string>()
  for (const cell of changes) {
    if (cell.after !== materialCode('note_on')) continue
    const pitch = tunedPitch(world, cell, pitches), instrument = noteInstrument(world, cell)
    const voice = `${instrument}/${pitch}`
    if (voices.has(voice)) continue
    voices.add(voice)
    playNote(pitch, instrument)
  }
}

function Craft({ initial, onBack }: { initial: Game; onBack: () => void }) {
  useGameIntroPlaying(true)
  const land = biome(initial.biome)
  const [world, setWorld] = useState(initial.world)
  const [farm, setFarm] = useState<Farm>({ wheat: initial.wheat, canes: initial.canes, shards: initial.shards, flagNames: initial.flagNames, notePitches: initial.notePitches, compassAt: initial.compassAt, basket: initial.basket, meal: initial.meal, herd: initial.herd, books: initial.books, copiedBook: initial.copiedBook, fish: initial.fish, fishBasket: initial.fishBasket, sherds: initial.sherds })
  const [history, setHistory] = useState<HistoryEntry[]>([])
  const [selection, setSelection] = useState<Material | 'viewing'>('wood')
  const viewing = selection === 'viewing'
  const material = selection === 'viewing' ? 'spyglass' : selection === 'amethyst_shard' && !farm.shards ? 'budding_amethyst' : selection === 'bone_meal' && !farm.meal ? 'seed' : isVegetable(selection) && !farm.basket?.[selection] ? startCrop(selection)
    : isFish(selection) && !farm.fish?.[selection] ? 'fishing_rod'
    : isSherd(selection) && !farm.sherds?.includes(selection) ? 'archaeology_brush' : selection
  const [bee, setBee] = useState<BeeFlight | null>(null)
  const [fishing, setFishing] = useState<Position | null>(null)
  const [quick, setQuick] = useState<readonly Material[]>(DEFAULT_QUICK_MATERIALS)
  const [quickSets, setQuickSets] = useState(readQuickSets)
  const setMaterial = useCallback((next: Material | 'viewing') => {
    setSelection(next)
    setQuick(current => pushQuickMaterial(current, next === 'viewing' ? 'spyglass' : pickAs(next)))
  }, [])
  const [pickerOpen, setPickerOpen] = useState(false)
  const [mode, setMode] = useState<EditMode>('place')
  const [wide, setWide] = useState(false)
  const [plan, setPlan] = useState<Plan | null>(null)
  const [cursor, setCursor] = useState<Position>({ x: Math.floor(world.size / 2), y: 0, z: Math.floor(world.size / 2) })
  /** さいごに タッチした ブロック（わくを だす）と、あるく ときに まんなかで ねらっている ブロック。 */
  const [aim, setAim] = useState<Position | null>(null)
  const [aimed, setAimed] = useState<Position | null>(null)
  /** あるく ときに タッチした かず（てを ふる）。 */
  const [swing, setSwing] = useState(0)
  const [night, setNight] = useState(false)
  const [weather, setWeather] = useState<Weather>('clear')
  /** あめや ゆきで かわった かず（かわった ときに がめんを かきなおす）。 */
  const [weatherChanges, setWeatherChanges] = useState(0)
  const [ride, setRide] = useState<CartRide | null>(null)
  const [compassHeading, setCompassHeading] = useState({ x: 0, z: -1 })
  const [walker, setWalker] = useState<Position | null>(null)
  /** あるく ときに そらを とぶ（おちずに うえ・したへ うごける）。 */
  const [flight, setFlight] = useState(false)
  const flying = !!walker && flight
  const [toast, setToast] = useState<string | null>(null)
  const [resetting, setResetting] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)
  const [mapView, setMapView] = useState<'map' | 'coordinates' | 'flags' | 'animals' | null>(null)
  const [mapDesk, setMapDesk] = useState(false)
  const [tuning, setTuning] = useState<Position | null>(null)
  const [naming, setNaming] = useState<Position | null>(null)
  const [nameAnimal, setNameAnimal] = useState<{ id: number; at: Cell } | null>(null)
  const [animalLocations, setAnimalLocations] = useState<ReadonlyMap<number, Cell>>(new Map())
  const mapOpen = mapView !== null
  const mapToggle = useRef<HTMLButtonElement>(null)
  const bigMap = useRef<HTMLButtonElement>(null)
  useEffect(() => { if (mapView === 'map') bigMap.current?.focus() }, [mapView])
  const flagHeading = useRef<HTMLHeadingElement>(null)
  useEffect(() => { if (mapView === 'flags' || mapView === 'animals') flagHeading.current?.focus() }, [mapView])
  const closeMap = () => {
    setMapDesk(false)
    setMapView(null)
    mapToggle.current?.focus({ preventScroll: true })
  }
  const [dyeTarget, setDyeTarget] = useState<number | null>(null)
  const [wool, setWool] = useState(readWool)
  const [crafted, setCrafted] = useState(readCrafted)
  const [achieved, setAchieved] = useState(readAchievements)
  const achievedNow = useRef(achieved)
  /** これから おしらせする できたこと（ひとつずつ じゅんばんに だす）。 */
  const [cheers, setCheers] = useState<readonly AchievementId[]>([])
  const award = useCallback((ids: readonly AchievementId[]) => {
    const fresh = ids.filter(id => !achievedNow.current.includes(id))
    if (!fresh.length) return
    achievedNow.current = [...achievedNow.current, ...fresh]
    setAchieved(achievedNow.current)
    writeAchievements(achievedNow.current)
    setCheers(queue => [...queue, ...fresh])
  }, [])
  const [storeAt, setStoreAt] = useState<Position | null>(null)
  const [loom, setLoom] = useState<Position | null>(null)
  const [crafting, setCrafting] = useState<Position | 'quick' | null>(null)
  const [shelf, setShelf] = useState<Position | null>(null)
  const [furnace, setFurnace] = useState<Position | null>(null)
  const [sleeping, setSleeping] = useState(false)
  const [lit, setLit] = useState<Position[]>([])
  /** ひの ついた ばくだん（ばしょ → はじける タイマー）。 */
  const fuses = useRef(new Map<string, { at: Position; timer: ReturnType<typeof setTimeout> }>())
  const boom = useRef<(at: Position) => void>(() => {})
  /** さきに つくる そうさから つかう 3Dの がめん（useCraftScene の あとで つなぐ）。 */
  const sceneApi = useRef<() => SceneApi | null>(() => null)
  const landing = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => () => clearTimeout(landing.current), [])
  const sparkleNote = useCallback((at: Position) => sceneApi.current()?.sparkle(at, 'twinkle'), [])
  const { performance: song, toggle: playRows, stop: stopMusic } = useMusicBox(world, farm.notePitches, sparkleNote)
  const openMap = useCallback((desk: boolean) => {
    const locations = new Map<number, Cell>()
    for (const a of farm.herd) {
      if (a.name) locations.set(a.id, sceneApi.current()?.animalCell(a.id) ?? { x: a.x, y: a.y, z: a.z })
    }
    setAnimalLocations(locations)
    setMapDesk(desk)
    setMapView(desk ? 'flags' : 'map')
  }, [farm.herd])
  const [sound, toggleSound] = useSoundToggle()
  const [saveFailed, setSaveFailed] = useState(false)
  const found = world.foundCount
  const treasureCount = world.treasures.length
  const vegetablesHarvested = VEGETABLES.reduce((sum, crop) => sum + (farm.basket?.[crop.id] ?? 0), 0)
  const fishCaught = Object.values(farm.fish ?? {}).reduce((sum, count) => sum + (count ?? 0), 0)
  useEffect(() => {
    award(metAchievements({
      crafted: crafted.length, treasuresFound: found, treasureTotal: treasureCount, wheat: farm.wheat, vegetables: vegetablesHarvested,
      herd: farm.herd, fish: fishCaught, sherds: farm.sherds?.length ?? 0, slept: false, riding: !!ride,
    }))
  }, [award, crafted.length, found, treasureCount, farm.wheat, vegetablesHarvested, farm.herd, fishCaught, farm.sherds, ride])
  const cheer = cheers[0]
  useEffect(() => {
    if (!cheer) return
    // そうさした おとの あとに「キラリン」
    const jingle = setTimeout(() => { playCraftSound('medal'); vibrate('celebrate') }, CHEER_SOUND_DELAY_MS)
    const timer = setTimeout(() => setCheers(queue => queue.slice(1)), CHEER_MS)
    return () => { clearTimeout(jingle); clearTimeout(timer) }
  }, [cheer])
  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), TOAST_MS)
    return () => clearTimeout(timer)
  }, [toast])

  const settle = useCallback((next: World) => {
    setWalker(previous => previous && (flying ? hoverWalker : settleWalker)(next, previous))
  }, [flying])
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
  /** せかい・こむぎ・どうぶつを かえて、もどす ための きろくを のこす。 */
  const commit = useCallback((changes: Changes, nextFarm: Farm, effect: CraftSound, message?: string) => {
    if (!changes.length && nextFarm === farm) return
    setDirty(true)
    setHistory(previous => [...previous.slice(-29), { changes, farm }])
    if (changes.length) {
      if (SHOWN_EDITS.has(effect)) sceneApi.current()?.edited(changes)
      settle(world)
      if (ride && (!world.hasCart(world.index(ride.at)) || !isRailCode(world.codeAt(ride.at.x, ride.at.y - 1, ride.at.z)))) {
        setWalker(settleWalker(world, ride.at))
        setRide(null)
      }
      pruneFuses(world)
      playPoweredNotes(world, changes, nextFarm.notePitches)
      const notePitches = pruneNotePitches(world, changes, nextFarm.notePitches)
      if (notePitches !== nextFarm.notePitches) nextFarm = { ...nextFarm, notePitches }
      for (const cooked of ['cooked_cod', 'cooked_salmon'] as const) {
        if (!nextFarm.fish?.[cooked] && changes.some(c => c.after === materialCode(cooked))) {
          nextFarm = { ...nextFarm, fish: { ...nextFarm.fish, [cooked]: 1 } }
          setQuick(current => pushQuickMaterial(current, cooked))
        }
      }
      if (changes.some(c => definitionAt(c.before)?.stock && !definitionAt(c.after)?.stock)) {
        setStoreAt(current => current && !definitionAt(world.codeAtIndex(world.index(current)))?.stock ? null : current)
      }
      if (nextFarm.compassAt !== undefined && compassTarget(world, nextFarm.compassAt) === undefined) {
        nextFarm = { ...nextFarm, compassAt: undefined }
      }
      if (nextFarm.herd.some(a => a.kind === 'cat' && a.y !== undefined && changes.some(c => c.x === a.x && c.z === a.z))) {
        const herd = nextFarm.herd.map(a => {
          if (a.kind !== 'cat' || a.y === undefined) return a
          const { y } = settleWalker(world, { x: a.x, y: a.y, z: a.z })
          return y === a.y ? a : { ...a, y }
        })
        nextFarm = { ...nextFarm, herd }
      }
      const lostFlags = changes.filter(c => definitionAt(c.before)?.banner && !definitionAt(c.after)?.banner)
      if (lostFlags.length) {
        setNaming(current => current && !definitionAt(world.codeAtIndex(world.index(current)))?.banner ? null : current)
        if (nextFarm.flagNames) {
          const flagNames = { ...nextFarm.flagNames }
          for (const flag of lostFlags) delete flagNames[world.index(flag)]
          nextFarm = { ...nextFarm, flagNames }
        }
      }
      const removedShelves = changes.filter(c => c.before === materialCode('bookshelf'))
      if (removedShelves.length) {
        setShelf(current => current && world.materialAt(current) === 'bookshelf' ? current : null)
        if (nextFarm.books) {
          const books = { ...nextFarm.books }
          for (const cell of removedShelves) delete books[world.index(cell)]
          nextFarm = { ...nextFarm, books }
        }
      }
    }
    const basket = nextFarm.basket
    const harvested = VEGETABLES.map(crop => crop.id).filter(id => (basket?.[id] ?? 0) > (farm.basket?.[id] ?? 0))
    if (harvested.length) setQuick(current => harvested.reduce(pushQuickMaterial, current))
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
  }, [world, farm, settle, pruneFuses, ride, setShelf, setStoreAt, setNaming])
  const returnBee = useEffectEvent((trip: BeeFlight) => {
    if (trip !== bee || night) return
    const changes = deliverNectar(world, trip), hive = trip.path[0]
    if (!changes.length) { setBee(null); return }
    const level = hiveLevel(world.materialAt(hive))
    commit(changes, farm, 'grow', level === 3 ? '🍯 みつが いっぱい！ すばこを タッチしてね' : `🐝 みつが ${level}/3 たまったよ`)
    setBee(foragingFlight(world, hive, performance.now()))
  })
  useEffect(() => {
    if (!bee) return
    const timer = setTimeout(() => returnBee(bee), Math.max(0, bee.start + bee.duration - performance.now()))
    const unwatch = world.subscribe(() => {
      if (!flightIsOpen(world, bee)) setBee(current => current === bee ? null : current)
    })
    return () => { unwatch(); clearTimeout(timer) }
  }, [bee, world])
  /**
   * あめは そらの したの はたけを そだて、ゆきは みずを こおらせる。
   * すこしずつ かわるので「もどす」の きろくには のこさない（あそんだ きろくが ながされないように）。
   */
  useGameInterval(() => {
    if (sleeping || ride) return
    const changes = weatherTick(world, weather)
    if (!changes.length) return
    settle(world)
    setDirty(true)
    if (weather === 'snow') award(['freeze'])
    if (weatherChanges === 0) setToast(weather === 'rain' ? '🌧️ あめで はたけが そだったよ' : '🌨️ ゆきが つもって、みずが こおったよ')
    setWeatherChanges(weatherChanges + 1)
    playCraftSound(weather === 'rain' ? 'grow' : 'snow')
  }, weather === 'clear' ? null : WEATHER_TICK_MS)
  const changeWeather = () => {
    const next = nextWeather(weather)
    setWeather(next)
    setWeatherChanges(0)
    setToast(`${WEATHER_INFO[next].emoji} ${WEATHER_INFO[next].label}に なったよ`)
    playCraftSound(next === 'rain' ? 'rain' : next === 'snow' ? 'snow' : 'select')
  }
  const wakeUp = useEffectEvent(() => {
    setSleeping(false)
    setNight(false)
    // ねて おきると はれる
    setWeather('clear')
    const copper = weatherOutdoorCopper(world)
    const cane = growCaneOvernight(world)
    const gems = growAmethystOvernight(world)
    const berries = ripenBerries(world)
    if (copper.length || cane.length || gems.length || berries.length) {
      const message = [copper.length && 'そとの どうが すこし いろづいたよ', cane.length && 'サトウキビが のびたよ', gems.length && 'アメジストが そだったよ', berries.length && 'ベリーが なったよ'].filter(Boolean).join('。')
      commit([...copper, ...cane, ...gems, ...berries], farm, 'morning', `🌅 おはよう！ ${message}`)
    } else {
      setToast('🌅 おはよう！ あさに なったよ')
      playCraftSound('morning')
      vibrate('success')
    }
  })
  useEffect(() => {
    if (!sleeping) return
    const timer = setTimeout(() => wakeUp(), SLEEP_MS)
    return () => clearTimeout(timer)
  }, [sleeping])
  /** ばくだんに ひを つける。すこし たつと まわりの ブロックごと はじける。 */
  const light = useCallback((at: Position) => {
    const id = key(at)
    if (fuses.current.has(id)) return
    fuses.current.set(id, { at, timer: setTimeout(() => boom.current(at), FUSE_MS) })
    setLit([...fuses.current.values()].map(fuse => fuse.at))
    playCraftSound('fuse')
    vibrate('tap')
  }, [])
  const sleep = useCallback((position: Position) => {
    if (!night) {
      setToast('☀️ まだ あかるいよ。よるに ねようね')
      playCraftSound('select')
      return
    }
    setToast(null)
    setSleeping(true)
    award(['sleep'])
    const changes = markHomeBed(world, position)
    if (changes.length) commit(changes, farm, 'sleep')
    else {
      playCraftSound('sleep')
      vibrate('tap')
    }
  }, [night, world, commit, farm, award])
  const unlockCrafted = useCallback((...made: CraftedMaterial[]) => {
    const fresh = made.filter((m, i) => !crafted.includes(m) && made.indexOf(m) === i)
    if (!fresh.length) return
    const next = [...crafted, ...fresh]
    setCrafted(next)
    writeCrafted(next)
  }, [crafted])
  const walkWithCats = useCallback((destination: Position) => {
    setWalker(destination)
    setFarm(previous => {
      const herd = followCats(world, previous.herd, destination)
      return herd === previous.herd ? previous : { ...previous, herd }
    })
  }, [world])
  /** さわった ワープから つぎの ワープへ とぶ。あるいている ときは その うえに たつ。 */
  const warp = useCallback((from: Position) => {
    const gate = nextPortal(world, from)
    if (!gate) {
      setToast('🌀 ワープを もう 1つ おくと とべるよ')
      playCraftSound('select')
      return
    }
    setCursor({ x: gate.x, y: 0, z: gate.z })
    if (walker) walkWithCats(arriveAt(world, gate))
    sceneApi.current()?.focus(gate.x, gate.z)
    const color = portalColor(world, gate)
    setToast(color ? `🌀 ${materialDef(woolMaterial(color)).label}の ワープ！` : '🌀 ワープ！')
    playCraftSound('warp')
    vibrate('success')
    award(['warp'])
  }, [world, walker, walkWithCats, award])
  const board = useCallback((cart: CartRide) => {
    setRide(cart)
    setCursor({ ...cart.at, y: 0 })
    setWalker(null)
    setFlight(false)
    setToast(world.materialAt(cart.at) === 'train' ? '🚃 でんしゃに のったよ！「はしる」で しゅっぱつ' : '🛒 のったよ！「はしる」で しゅっぱつ')
    playCraftSound('select')
  }, [world])
  const onTrain = ride ? world.materialAt(ride.at) === 'train' : false
  const dismount = () => {
    if (!ride) return
    walkWithCats(settleWalker(world, ride.at))
    setCursor({ ...ride.at, y: 0 })
    setRide(null)
    playCraftSound('step')
  }
  const toggleCart = () => {
    if (onTrain && !ride?.running) playCraftSound('horn')
    setRide(previous => previous && { ...previous, running: !previous.running, trip: Symbol() })
  }
  const reverseCart = () => setRide(previous => previous && { ...previous, direction: (previous.direction + 2) % 4, running: false, trip: Symbol() })
  const pauseCart = useCallback(() => setRide(previous => previous?.running ? { ...previous, running: false } : previous), [])
  useEffect(() => {
    window.addEventListener('blur', pauseCart)
    const onVisibility = () => { if (document.hidden) pauseCart() }
    document.addEventListener('visibilitychange', onVisibility)
    return () => { window.removeEventListener('blur', pauseCart); document.removeEventListener('visibilitychange', onVisibility) }
  }, [pauseCart])
  const roll = useEffectEvent(() => {
    if (!ride?.running) return
    const next = advanceCart(world, ride)
    if (typeof next === 'string') {
      if (next === 'missing') dismount()
      else pauseCart()
      setToast({ end: '🛤️ レールは ここまで', signal: '🚦 あかしんごうだよ', blocked: '🛒 さきが ふさがっているよ', missing: '🛤️ レールから おりたよ' }[next])
      return
    }
    setHistory(history => {
      const last = history.at(-1)
      if (!last || !('changes' in last) || last.trip !== ride.trip) {
        return [...history.slice(-29), { changes: next.changes, farm, trip: ride.trip }]
      }
      const changes = mergeTripChanges(world, last.changes, next.changes)
      const earlier = history.slice(0, -1)
      return changes.length ? [...earlier, { ...last, changes }] : earlier
    })
    playPoweredNotes(world, next.changes, farm.notePitches)
    setRide({ ...ride, at: next.at, direction: next.direction, running: !next.station })
    setCursor({ ...next.at, y: 0 })
    if (next.station) { setToast(next.transfer ? `📦 ${materialDef(next.transfer.crop).label}を ${Math.abs(next.transfer.delta)}こ ${next.transfer.delta > 0 ? 'つんだよ' : 'おろしたよ'}` : '🚉 えきに ついたよ'); playCraftSound('bell') }
    else if (next.changes.some(change => change.after === GATE_DOWN && change.before !== GATE_DOWN)) {
      playCraftSound('crossing')
      vibrate('tap')
    } else playCraftSound('step')
  })
  const cartDelay = ride?.running ? cartStepTime(world, ride.at) : 0
  useEffect(() => {
    if (!cartDelay) return
    const timer = setTimeout(() => roll(), cartDelay)
    return () => clearTimeout(timer)
  }, [ride, cartDelay])
  const pick = useCallback((position: Position, normal: Position, direction?: Position) => {
    if (viewing) {
      const seen = world.materialAt(position)
      if (seen) setToast(`🔭 ${materialDef(seen).label}（X ${position.x} Z ${position.z}）`)
      return
    }
    if (ride) return
    setCursor({ ...position, y: 0 })
    setAim(position)
    if (plan) {
      if (!plan.start) {
        setPlan({ ...plan, start: position })
        playCraftSound('select')
        return
      }
      const result = build(world, plan, plan.start, position)
      if (typeof result === 'string') {
        setToast(result)
        setPlan({ ...plan, start: undefined })
        return
      }
      setPlan(null)
      commit(result, farm, 'craft', '🏗️ できたよ！')
      return
    }
    const touched = blockAt(world, position)?.material
    if (mode === 'place' && material === 'ladder') {
      if (normal.y === 1 && touched && materialDef(touched).ladder !== undefined) {
        const changes = editWorld(world, { ...position, y: position.y + 1 }, touched, mode)
        if (changes.length) { commit(changes, farm, 'place'); return }
      }
      const facing = ladderForFace(normal)
      if (facing) {
        const target = { x: position.x + normal.x, y: position.y, z: position.z + normal.z }
        const changes = editWorld(world, brushCells(target, normal, wide), facing, mode)
        if (changes.length) { commit(changes, farm, 'place'); return }
      }
      setToast('🪜 かべの よこに つけてね')
      return
    }
    if (mode === 'place' && touched?.startsWith('carpet_') && isCatFish(material)) {
      const supply = fishForCats(farm.fishBasket, farm.fish)
      if (!supply[material]) { setToast('🎣 ネコの おやつに タラか サケを つろう'); return }
      const wild = farm.herd.find(a => a.kind === 'cat' && !a.collar)
      if (!wild && farm.herd.length >= MAX_HERD) { setToast('🐈 どうぶつが いっぱいだよ'); return }
      const cell = { x: position.x, y: position.y, z: position.z }
      const herd: Herd = wild ? farm.herd.map(a => a === wild ? { ...a, ...cell } : a) : [...farm.herd, {
        kind: 'cat', id: Math.max(-1, ...farm.herd.map(a => a.id)) + 1, ...cell,
      }]
      commit([], { ...farm, herd }, 'pet', '🐈 ネコが きたよ！ さかなを もって ネコを タッチ')
      return
    }
    if (mode === 'place' && (touched === 'budding_amethyst' || isAmethystBud(touched))) {
      const result = tendAmethyst(world, position)
      if (!result) { setToast('🔮 めばえた アメジストの うえを あけてね'); return }
      const next = result.shards ? { ...farm, shards: Math.min(MAX_WHEAT, (farm.shards ?? 0) + result.shards) } : farm
      commit(result.changes, next, result.shards ? 'harvest' : 'grow', result.shards ? '💜 アメジストの かけらを 2こ とった！' : '🔮 けっしょうが そだったよ')
      sceneApi.current()?.sparkle(position, 'twinkle')
      return
    }
    if (mode === 'place' && touched === 'spyglass') {
      unlockCrafted('spyglass')
      setMaterial('viewing')
      playCraftSound('select')
      return
    }
    if (mode === 'place' && material === 'compass' && compassTarget(world, world.index(position)) !== undefined) {
      const index = world.index(position), clear = farm.compassAt === index
      commit([], { ...farm, compassAt: clear ? undefined : index }, 'select', clear ? '🧭 ひろばを さすよ' : '🧭 コンパスに ばしょを おぼえたよ')
      return
    }
    if (mode === 'place' && touched === 'compass') {
      unlockCrafted('compass')
      setMaterial('compass')
      setToast('🧭 ロードストーンか はたを タッチして ばしょを おぼえよう')
      playCraftSound('select')
      return
    }
    const waymark = WAYMARKS.findIndex(id => id === touched)
    if (mode === 'place' && waymark >= 0) {
      const next = WAYMARKS[(waymark + 1) % WAYMARKS.length]
      const changes = world.change(write => write(position, materialCode(next)))
      commit(changes, farm, 'select', materialDef(next).label)
      return
    }
    if (mode === 'place' && touched && materialDef(touched).banner && (material === 'paper' || material === 'map_sheet')) {
      setNaming(position)
      playCraftSound('select')
      return
    }
    if (mode === 'place' && (touched === 'cartography_table' || touched === 'map_sheet')) {
      openMap(touched === 'cartography_table')
      playCraftSound('select')
      return
    }
    if (mode === 'place' && touched === 'sugar_cane') {
      const result = tendCane(world, position)
      if (result) {
        const next = result.cut ? { ...farm, canes: Math.min(MAX_WHEAT, (farm.canes ?? 0) + result.cut) } : farm
        commit(result.changes, next, result.cut ? 'harvest' : 'grow', result.cut ? `🎋 サトウキビを ${result.cut}ほん かりとった！` : '🎋 サトウキビが のびた！')
      } else setToast('🎋 ねもとの よこに みず、うえには あきが いるよ')
      return
    }
    const compost = touched && materialDef(touched).compost
    if (mode === 'place' && compost !== undefined && position.y > 0) {
      if (compost === COMPOST.length - 1) {
        if ((farm.meal ?? 0) >= MAX_MEAL) { setToast('🦴 こっぷんが いっぱい！ はたけで つかおう'); return }
        const changes = world.change(write => write(position, materialCode('composter')))
        commit(changes, { ...farm, meal: (farm.meal ?? 0) + 1 }, 'harvest', '🦴 こっぷんが できた！ なえを タッチしてね')
        setMaterial('bone_meal')
        return
      }
      const vegetable = isVegetable(material) && farm.basket?.[material] ? material : undefined
      if (!vegetable && (material !== 'seed' || farm.wheat <= 0)) {
        setToast('🪣 とれた やさいを もって タッチ！ こむぎは たねを えらんでね')
        return
      }
      const next = vegetable ? spendVegetable(farm, vegetable) : { ...farm, wheat: farm.wheat - 1 }
      const changes = world.change(write => write(position, materialCode(COMPOST[compost + 1])))
      commit(changes, next, 'grow', compost === 2 ? '🪣 できあがり！ タッチで こっぷんを とろう' : `🪣 コンポスター（${compost + 1}/3）`)
      return
    }
    if (mode === 'place' && material === 'bone_meal' && touched && (isCrop(touched) || touched === 'sapling' || touched === 'moss' || touched === 'azalea' || touched === 'flowering_azalea')) {
      const changes = fertilize(world, position)
      if (changes.length) {
        commit(changes, { ...farm, meal: (farm.meal ?? 1) - 1 }, 'grow', '🌿 こっぷんで おおきく そだった！')
        sceneApi.current()?.sparkle(position, 'twinkle')
        return
      }
      if (touched === 'moss') { setToast('🌿 こけの まわりを あけてね'); return }
      if (touched === 'sapling' || touched === 'flowering_azalea') { setToast('🌿 なえぎの うえを あけてね'); return }
    }
    if (mode === 'place' && touched === 'archaeology_brush') {
      unlockCrafted('archaeology_brush')
      setMaterial('archaeology_brush')
      setToast('🖌️ もようの ある すなや じゃりを 3かい はらってね')
      return
    }
    if (mode === 'place' && isDeposit(touched)) {
      if (material !== 'archaeology_brush') {
        setToast('🏺 なかに なにか ありそう！ はっくつブラシで はらってね')
        return
      }
      const dig = brushDeposit(world, position)
      if (dig) {
        const sherd = dig.sherd
        const nextFarm = sherd && !farm.sherds?.includes(sherd) ? { ...farm, sherds: [...(farm.sherds ?? []), sherd] } : farm
        commit(dig.changes, nextFarm, sherd ? 'treasure' : 'paint', sherd ? `🏺 ${materialDef(sherd).label}を はっけん！` : `🖌️ かけらが みえてきた（${dig.progress}/3）`)
        if (sherd) sceneApi.current()?.sparkle(position, 'twinkle')
        return
      }
    }
    if (mode === 'paint' && material === 'terracotta' && (touched === 'sand' || touched === 'gravel')) {
      const changes = world.change(write => {
        for (const cell of brushCells(position, normal, wide)) {
          const ground = world.materialAt(cell)
          if (cell.y > 0 && (ground === 'sand' || ground === 'gravel')) write(cell, materialCode(ground === 'sand' ? 'suspicious_sand' : 'suspicious_gravel'))
        }
      })
      commit(changes, farm, 'paint', '🏺 はっくつばしょが できた！ ブラシで はらおう')
      return
    }
    const pot = touched && materialDef(touched).pot
    if (pot && mode === 'place' && isPotFlower(material)) {
      const planted = plantedPot(material)
      if (pot !== material && position.y > 0) {
        commit(world.change(write => write(position, materialCode(planted))), farm, 'place', `🪴 ${materialDef(material).label}を うえたよ`)
        unlockCrafted(planted)
      }
      return
    }
    if (pot && pot !== 'empty' && mode === 'remove' && position.y > 0) {
      commit(world.change(write => write(position, materialCode('flower_pot'))), farm, 'harvest', `🪴 ${materialDef(pot).label}を とりだしたよ`)
      setMaterial(pot)
      return
    }
    const textile = touched && (materialDef(touched).wool || touched === 'carpet' || touched.startsWith('carpet_'))
    const tint = mode === 'paint' && textile && dyeColor(material)
    if (tint) {
      const changes = world.change(write => {
        for (const p of brushCells(position, normal, wide)) {
          const current = world.materialAt(p)
          if (p.y <= 0 || !current) continue
          if (materialDef(current).wool) write(p, materialCode(woolMaterial(tint)))
          else if (current === 'carpet' || current.startsWith('carpet_')) write(p, materialCode(carpetMaterial(tint)))
        }
      })
      commit(changes, farm, 'paint', `🧶 ${materialDef(woolMaterial(tint)).label}に そめたよ`)
      return
    }
    if (mode === 'place' && isPainting(touched)) {
      const changes = nextPainting(world, position)
      commit(changes, farm, 'paint', `🖼️ ${materialDef(world.materialAt(position)!).label}`)
      return
    }
    if (mode === 'place' && touched === 'berry_bush_ripe') {
      commit(pickBerries(world, position), farm, 'eat', '🍒 あまずっぱい ベリー！')
      return
    }
    if (mode === 'place' && touched === 'berry_bush') {
      setToast('🌿 あめや よるの あいだに みが なるよ')
      playCraftSound('select')
      return
    }
    if (mode === 'place' && touched === 'campfire') {
      sceneApi.current()?.sparkle(position, 'smoke')
      const changes = warmUp(world, position)
      if (changes.length) commit(changes, farm, 'flame', '🔥 あったかい！ こおりと ゆきが とけたよ')
      else { setToast('🔥 ぽかぽか あったかい'); playCraftSound('flame') }
      return
    }
    if (mode === 'place' && touched === 'raft') {
      if (!floatingRaft(world, position)) { setToast('🛶 みずの うえに うかべてね'); playCraftSound('select'); return }
      walkWithCats(position)
      setToast('🛶 のったよ！ ⬆で こごう。きしへ すすむと おりるよ')
      playCraftSound('select')
      return
    }
    const rain = rainLevel(touched)
    if (mode === 'place' && rain >= 0) {
      if (rain < RAIN_FULL) {
        setToast(`🌧️ あめが ふると みずが たまるよ（${rain}/${RAIN_FULL}）`)
        playCraftSound('select')
        return
      }
      const changes = sprinkle(world, position)
      if (!changes.length) { setToast('🌱 ちかくに そだつ はたけが ないよ'); playCraftSound('select'); return }
      sceneApi.current()?.sparkle(position, 'splash')
      commit(changes, farm, 'grow', '💦 みずを まいたよ！ はたけが そだった')
      return
    }
    const nectar = hiveLevel(touched)
    if (mode === 'place' && nectar >= 0) {
      if (nectar === 3) {
        const harvest = material === 'glass' ? 'honey' : 'honeycomb'
        const changes = harvestHive(world, position, harvest)
        if (changes.length) commit(changes, farm, 'harvest', `🍯 ${materialDef(harvest).label}が とれた！`)
        else setToast('🐝 すばこの うえを あけてね')
      } else if (night) {
        setToast('🌙 ハチは おやすみ。ひるに きてね')
      } else if (bee && world.index(bee.path[0]) === world.index(position)) {
        setToast(`🐝 みつを あつめているよ（${nectar}/3）`)
      } else {
        const trip = foragingFlight(world, position, performance.now())
        if (trip) setBee(trip)
        setToast(trip ? '🐝 ハチが はなへ とんでいったよ！' : '🌼 すばこの そばに はなを うえてね')
      }
      return
    }
    if (mode === 'place' && touched === 'fishing_rod') {
      unlockCrafted('fishing_rod')
      setMaterial('fishing_rod')
      setToast('🎣 みずを タッチして なげよう！')
      return
    }
    if (mode === 'place' && material === 'fishing_rod' && touched === 'water') {
      if (openWater(world, position)) setFishing(position)
      else setToast('🎣 みずの うえを あけてね')
      return
    }
    const stock = touched && materialDef(touched).stock
    if (mode !== 'place' && stock?.count) { setToast('📦 にもつを とりだしてね'); return }
    if (mode === 'place' && stock?.carrier === 'crate') { setStoreAt(position); playCraftSound('select'); return }
    if (mode === 'place' && touched && materialDef(touched).cart) {
      const boarded = boardCart(world, position, sceneApi.current()?.heading())
      if (boarded) board(boarded)
      else if (stock) setStoreAt(position)
      else setToast('🛤️ レールの うえに おいて、あたまの うえを あけてね')
      return
    }
    if (mode === 'place' && materialDef(material).cart && (normal.y !== 1 || !isRailCode(materialCode(touched)))) {
      setToast('🛤️ レールの うえに トロッコを おこう')
      return
    }
    if (mode === 'paint' && touched === 'quartz' && materialDef(material).stock?.carrier === 'crate') {
      const quartz = brushCells(position, normal, wide).filter(p => world.materialAt(p) === 'quartz')
      commit(editWorld(world, quartz, 'stock_sensor', 'paint'), farm, 'craft', '📶 にもつセンサー！ きばこの よこに おこう')
      return
    }
    const sensor = touched && stockSensorMode(touched)
    if (mode === 'place' && sensor && position.y > 0) {
      const full = sensor === 'stock_sensor'
      commit(world.change(write => write(position, materialCode(full ? 'full_stock_sensor' : 'stock_sensor'))), farm, 'select',
        full ? '📶 まんぱいモード！ 8こで オン' : '📶 にもつモード！ かずが おおいほど とおくまで つたわるよ')
      return
    }
    if (mode === 'paint' && touched === 'quartz' && material === 'honeycomb') {
      const cells = brushCells(position, normal, wide).filter(p => world.materialAt(p) === 'quartz')
      commit(editWorld(world, cells, 'hive_sensor', 'paint'), farm, 'craft', '📶 みつセンサーが できた！ すばこの となりに おこう')
      return
    }
    const tank = aquariumEdit(touched, material, mode)
    if (tank) {
      const changes = world.change(write => {
        for (const cell of brushCells(position, normal, wide)) {
          if (cell.y <= 0) continue
          const result = aquariumEdit(world.materialAt(cell), material, mode)
          if (result) write(cell, materialCode(result))
        }
      })
      const message = tank === 'glass' ? '🧽 すいそうの みずを ぬいたよ' : `🫧 ${materialDef(tank).label}が できた！`
      commit(changes, farm, 'place', message)
      return
    }
    const upgrade = mode === 'paint' && railUpgrade(touched, material)
    if (upgrade) {
      const changes = world.change(write => {
        for (const cell of brushCells(position, normal, wide)) {
          if (cell.y <= 0) continue
          const result = railUpgrade(world.materialAt(cell), material)
          if (result) write(cell, materialCode(result))
        }
      })
      commit(changes, farm, 'craft', `🛤️ ${materialDef(upgrade).label}が できた！`)
      return
    }
    if (mode === 'paint' && touched && copperStage(touched) !== undefined && (material === 'water' || material === 'sponge' || material === 'honey' || material === 'honeycomb')) {
      const changes = brushCopper(world, brushCells(position, normal, wide), material === 'honeycomb' ? 'honey' : material)
      const label = materialDef(world.materialAt(position)!).label
      if (changes.length) commit(changes, farm, 'paint', `🖌️ ${label}`)
      else setToast(unwaxedCopper(touched) && material === 'water' ? '🍯 ろうが いろを まもっているよ' : `🖌️ ${label}`)
      return
    }
    if (mode === 'place' && material === 'torch') {
      const load = touched === 'furnace' ? { ...position, y: position.y + 1 } : position
      if (touched === 'furnace' || world.materialAt({ ...load, y: load.y - 1 }) === 'furnace') {
        const changes = smeltBlock(world, load)
        if (changes.length) {
          const result = materialDef(world.materialAt(load)!)
          commit(changes, farm, 'craft', result.id === 'sponge' ? '🧽 スポンジが かわいた！' : `${result.emoji} ${result.label}が やけた！`)
          sceneApi.current()?.sparkle(load, 'twinkle')
          return
        }
        if (touched === 'furnace') {
          if (!world.materialAt(load) && load.y < world.height) setFurnace(position)
          else setToast('♨️ かまどの うえを あけてね')
          playCraftSound('select')
          return
        }
      }
    }
    if (mode === 'place' && touched === 'sapling') {
      commit(growTree(world, position), farm, 'grow')
      return
    }
    if (mode === 'place' && touched && isCrop(touched)) {
      const { changes, harvested, vegetables } = tendCrops(world, brushCells(position, normal, wide))
      const next = gatherVegetables(addWheat(farm, harvested), vegetables)
      const crop = vegetables[0]
      if (crop) setMaterial(crop)
      const amount = crop ? vegetables.filter(v => v === crop).length : harvested
      const item = materialDef(crop ?? 'wheat')
      commit(changes, next, amount ? 'harvest' : 'grow', amount ? `${item.emoji} ${item.label}が ${amount}こ とれた！` : undefined)
      return
    }
    // さわると うごく ブロック
    if (mode === 'place' && touched && HAND_DOORS.includes(pickAs(touched))) {
      commit(toggleDoor(world, position), farm, 'door')
      return
    }
    if (mode === 'place') switch (touched) {
      case 'lamp':
      case 'lamp_off':
        // おなじ ひかりなら くっつけて おける。ほかの ブロックでは おかずに つけかたを おしえる。
        if (material === 'lamp' || material === 'lamp_off') break
        if (material !== 'torch') {
          setToast('💡 たいまつを もって タッチすると つく・きえるよ')
          playCraftSound('select')
          return
        }
        commit(toggleLamps(world, position), farm, 'select', touched === 'lamp' ? '💡 あかりを けしたよ' : '💡 あかりを つけたよ')
        return
      case 'switch':
      case 'switch_on':
        commit(toggleLever(world, position), farm, 'select', touched === 'switch' ? '🔘 オン！' : '🔘 オフ！')
        return
      case 'lever':
      case 'lever_on':
        commit(toggleLever(world, position), farm, 'select', touched === 'lever' ? '🎚️ オン！' : '🎚️ オフ！')
        return
      case 'scaffolding': {
        if (material !== 'bamboo') break
        const changes = extendScaffold(world, position)
        if (changes.length) commit(changes, farm, 'place', '🎋 あしばが のびた！')
        else setToast('🎋 あしばの うえを あけてね')
        return
      }
      case 'bookshelf':
        if (material === 'bookshelf') break
        setShelf(position)
        playCraftSound('select')
        return
      case 'loom':
        setLoom(position)
        playCraftSound('select')
        return
      case 'kitchen':
      case 'workbench':
        setCrafting(position)
        playCraftSound('select')
        return
      case 'bed':
      case 'home_bed':
      case 'gold_bed':
      case 'home_gold_bed':
      case 'emerald_bed':
      case 'home_emerald_bed':
      case 'diamond_bed':
      case 'home_diamond_bed':
        sleep(position)
        return
      case 'bomb':
        light(position)
        return
      case 'note':
      case 'note_on': {
        if (material === 'paper' || material === 'map_sheet') { setTuning(position); return }
        const step = tunedPitch(world, position, farm.notePitches)
        const instrument = noteInstrument(world, position)
        playNote(step, instrument)
        setToast(`🎵 ${noteName(step)}・${instrument}`)
        vibrate('tap')
        return
      }
      case 'dried_kelp': {
        if (material === 'dried_kelp') {
          const cells = brushCells(position, normal, wide).filter(p => world.materialAt(p) === 'dried_kelp')
          commit(editWorld(world, cells, 'kelp_block', 'paint'), farm, 'craft', '📦 ほしコンブの たば！ かまどの したに おこう')
        } else {
          commit(eatFood(world, position), farm, 'eat', '🌿 パリパリの コンブ！')
        }
        return
      }
      case 'cooked_cod':
      case 'cooked_salmon':
        commit(eatFood(world, position), farm, 'eat', '🍽️ やきざかな、いただきます！')
        return
      case 'carrot':
      case 'potato':
      case 'beetroot':
      case 'beetroot_soup':
      case 'baked_potato':
        commit(eatFood(world, position), farm, 'eat', touched === 'baked_potato' ? '🥔 ほくほくの ベイクドポテト！' : `${materialDef(touched).emoji} やさい、いただきます！`)
        return
      case 'pumpkin_pie':
        commit(eatFood(world, position), farm, 'eat', '🥧 あまい かぼちゃパイ！')
        return
      case 'bread':
        commit(eatFood(world, position), farm, 'eat', '🍞 ふわふわ！')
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
        if (touched === 'musicbox' && playRows(position)) {
          setToast(null)
          vibrate('tap')
          return
        }
        const { message, sparkle } = CHIMES[touched]
        sceneApi.current()?.sparkle(position, sparkle)
        setToast(message)
        playCraftSound(touched)
        vibrate('tap')
        return
      }
      case 'pumpkin': {
        const body = [1, 2].map(dy => ({ ...position, y: position.y - dy }))
        if (position.y < 3 || world.topY(position.x, position.z) !== position.y || !body.every(p => world.materialAt(p) === 'snow')) break
        const herd = addCompanion(farm.herd, position, 'snow_golem')
        if (!herd) {
          setToast('⛄ どうぶつが いっぱいだよ')
          playCraftSound('select')
          return
        }
        const changes = editWorld(world, [position, ...body], 'snow', 'remove')
        commit(changes, { ...farm, herd }, 'snowman', '⛄ ゆきだるまが あるきだした！')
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
    if (mode === 'place' && (material === 'slab' || material === 'prismarine_slab') && touched === material && normal.y === 1) {
      commit(stackSlabs(world, brushCells(position, normal, wide), material), farm, 'place')
      return
    }
    if (mode !== 'place' && position.y === 0) return
    // おく ときは さわった めんの となり、こわす・ぬる ときは さわった ブロック
    if (material === 'bone_meal' && mode !== 'remove') {
      setToast('🦴 はたけの なえや なえぎに つかってね')
      return
    }
    const target = mode === 'place' ? { x: position.x + normal.x, y: position.y + normal.y, z: position.z + normal.z } : position
    const cells = brushCells(target, normal, wide && !materialDef(material).cart && (mode === 'remove' || !isVegetable(material)))
    const harvested = mode === 'remove' ? wheatAt(world, cells) : 0
    // かいだんは みている ほうへ のぼれる むきに おく
    let placing = material
    const banner = materialDef(material).banner
    if (banner && mode === 'place') {
      const facing = normal.y ? direction ?? normal : normal
      placing = bannerId({ ...banner, axis: Math.abs(facing.x) > Math.abs(facing.z) ? 'x' : 'z' })
    }
    if (material === 'stairs' && direction) placing = stairsToward(direction)
    if (material === 'wood' && normal.x) placing = 'wood_x'
    if (material === 'wood' && normal.z) placing = 'wood_z'
    const changes = editWorld(world, cells, placing, mode)
    if (!changes.length) {
      if (mode === 'place' && material === 'sugar_cane') setToast('🎋 みずの よこの つちか すなに うえよう')
      else if (mode === 'place' && material === 'seed') {
        const below = blockAt(world, { x: target.x, y: target.y - 1, z: target.z })?.material
        if (below && below !== 'dirt' && below !== 'grass' && below !== 'farmland') setToast('🌾 たねは つちや くさの うえに うえてね')
      } else if (mode === 'paint') {
        const chosen = materialDef(material)
        if (material === 'water' || chosen.plant) setToast('🖌️ この ブロックは ぬれないよ')
        else if (touched === 'water' || (touched && materialDef(touched).plant)) setToast('🖌️ みずや くさばなは ぬれないよ')
      }
      return
    }
    if (mode !== 'remove' && isVegetable(material)) {
      const fired = firingMessage(changes)
      commit(changes, spendVegetable(farm, material), fired ? 'craft' : mode, fired)
      return
    }
    if ((material === 'sponge' || material === 'water') && mode !== 'remove'
      && changes.some(change => change.after === materialCode('wet_sponge'))) {
      commit(changes, farm, mode, '🧽 スポンジが みずを すったよ！')
      return
    }
    if (mode === 'place' && material === 'bookshelf') {
      commit(changes, farm, 'place', '📚 ほかの ブロックで タッチすると よめるよ')
      return
    }
    const fired = mode === 'place' && firingMessage(changes)
    if (fired) {
      commit(changes, farm, 'craft', fired)
      return
    }
    // ようがんが みずに ふれて くろいしに なった
    const cooled = !(mode === 'place' && material === 'obsidian') && netMaterialChange(changes, OBSIDIAN) > 0
    const vegetables = mode === 'remove' ? changes.flatMap(c => {
      const ripe = VEGETABLES.find(v => c.before === materialCode(`${v.id}_ripe`))
      return ripe && cells.some(p => p.x === c.x && p.y === c.y && p.z === c.z) ? [ripe.id] : []
    }) : []
    const cut = mode === 'remove' ? changes.filter(c => c.before === materialCode('sugar_cane')).length : 0
    const gems = mode === 'remove' ? 2 * changes.filter(c => c.before === materialCode('amethyst_cluster')).length : 0
    let nextFarm = cut ? { ...farm, canes: Math.min(MAX_WHEAT, (farm.canes ?? 0) + cut) } : farm
    if (gems) nextFarm = { ...nextFarm, shards: Math.min(MAX_WHEAT, (nextFarm.shards ?? 0) + gems) }
    commit(changes, gatherVegetables(addWheat(nextFarm, harvested), vegetables), cooled ? 'cool' : harvested ? 'harvest' : mode, cooled ? '⬛ ようがんが かたまった！' : undefined)
  }, [world, farm, material, viewing, mode, wide, plan, commit, sleep, light, warp, walkWithCats, ride, board, unlockCrafted, bee, night, setShelf, setFurnace, setLoom, setStoreAt, setNaming, openMap, playRows, setMaterial])
  const unlockWool = useCallback((color: WoolColor) => {
    if (wool.includes(color)) return
    const next = [...wool, color]
    setWool(next)
    setQuick(current => pushQuickMaterial(current, woolMaterial(color)))
    writeWool(next)
  }, [wool])
  const selectMaterial = useCallback((next: Material) => {
    setMaterial(next)
    setMode(placeOrPaint)
  }, [setMaterial])
  /** ながおしした ブロックと おなじ ざいりょうを えらぶ（スポイト）。 */
  const hold = useCallback((position: Position) => {
    if (ride) return
    const block = blockAt(world, position)
    if (!block) return
    const picked = pickAs(block.material)
    const color = materialDef(picked).wool
    if (color) unlockWool(color)
    if (isCrafted(picked)) unlockCrafted(picked)
    const finish = materialDef(block.material).banner || materialDef(block.material).aquarium || picked === 'kelp' || block.material === 'wet_sponge' || copperStage(block.material) !== undefined ? block.material : upgradedRail(block.material) ?? picked
    const copied = block.material === 'hive_sensor' || block.material === 'hive_sensor_on' ? 'hive_sensor' : stockSensorMode(block.material) ?? finish
    selectMaterial(copied)
    const def = materialDef(copied)
    setToast(copied !== picked ? `🖌️ ${def.label}を えらんだよ` : `${def.emoji} ${def.label}を えらんだよ`)
    setMode(placeOrPaint)
    playCraftSound('select')
    vibrate('tap')
  }, [world, unlockWool, unlockCrafted, ride, selectMaterial])
  const landFish = () => {
    setFishing(null)
    if (!fishing || !openWater(world, fishing)) {
      setToast('🎣 みずの ある ばしょで つろう')
      return
    }
    const caught = catchSpecies(warmWater(world, fishing, land.id), Math.random())
    const count = Math.min(9999, (farm.fish?.[caught] ?? 0) + 1)
    setQuick(current => pushQuickMaterial(current, caught))
    const fishBasket = fishForCats(farm.fishBasket, farm.fish)
    const supply = isCatFish(caught) ? { ...fishBasket, [caught]: Math.min(9999, fishBasket[caught] + 1) } : farm.fishBasket
    commit([], { ...farm, fishBasket: supply, fish: { ...farm.fish, [caught]: count } }, 'treasure', `🐟 ${materialDef(caught).label}が つれた！ ${count}ひきめ`)
    sceneApi.current()?.sparkle(fishing, 'twinkle')
  }
  const shelveBook = (text: string) => {
    if (!shelf || world.materialAt(shelf) !== 'bookshelf') return
    const cell = world.index(shelf)
    setShelf(null)
    const content = text.trim() ? text : ''
    if (content === (farm.books?.[cell] ?? '')) return
    const books = { ...farm.books }
    if (content) books[cell] = content
    else delete books[cell]
    commit([], { ...farm, books }, 'select', '📚 ほんだなに しまったよ')
  }
  const loadFurnace = (input: Material) => {
    setFurnace(null)
    if (!furnace || world.materialAt(furnace) !== 'furnace' || (isVegetable(input) && !farm.basket?.[input])) return
    const load = { ...furnace, y: furnace.y + 1 }
    if (world.materialAt(load)) return
    const changes = editWorld(world, load, input, 'place')
    if (!changes.length) return
    const fired = firingMessage(changes)
    commit(changes, isVegetable(input) ? spendVegetable(farm, input) : farm, fired ? 'craft' : 'place', fired ?? '🔥 のせた ざいりょうを タッチ！')
  }
  const stored = storeAt && world.materialAt(storeAt)
  const stock = stored && materialDef(stored).stock
  const moveGoods = (crop: Goods, direction: 'in' | 'out') => {
    if (!stock || !storeAt || (stock.crop && stock.crop !== crop)) return
    const held = crop === 'wheat' ? farm.wheat : farm.basket?.[crop] ?? 0
    const delta = direction === 'in' ? 1 : -1
    if (delta > 0 ? !held || stock.count >= CRATE_CAPACITY : !stock.count || held >= MAX_WHEAT) return
    const changes = world.change(write => write(storeAt, materialCode(stockId({ ...stock, crop, count: stock.count + delta }))))
    const next = crop === 'wheat' ? { ...farm, wheat: held - delta } : { ...farm, basket: adjustBasket(farm.basket, crop, -delta) }
    commit(changes, next, 'place')
  }
  const station = !!storeAt && stock?.carrier === 'cart' && world.materialAt({ ...storeAt, y: storeAt.y - 1 }) === 'loading_rail'
  const transfer = station && stock && storeAt && stationTransfer(world, storeAt, stock)
  const useStation = () => {
    if (!transfer || !storeAt) return
    const changes = world.change(write => {
      write(storeAt, materialCode(transfer.cart))
      write(transfer.pos, materialCode(transfer.crate))
    })
    commit(changes, farm, 'harvest')
  }
  const dishCell = crafting && crafting !== 'quick' ? { ...crafting, y: crafting.y + 1 } : null
  const cookingStation = crafting && crafting !== 'quick' ? world.materialAt(crafting) : undefined
  const tableClear = !!dishCell && (cookingStation === 'workbench' || cookingStation === 'kitchen') && dishCell.y < world.height && !world.materialAt(dishCell)
  const cook = (dish: 'bread' | 'beetroot_soup') => {
    const bread = dish === 'bread'
    if (!dishCell || !tableClear || (bread ? farm.wheat : farm.basket?.beetroot ?? 0) < 3) return
    const changes = editWorld(world, dishCell, dish, 'place')
    if (!changes.length) return
    const next = bread ? { ...farm, wheat: farm.wheat - 3 } : { ...farm, basket: adjustBasket(farm.basket, 'beetroot', -3) }
    commit(changes, next, 'craft', bread ? '🍞 パンが やけた！ タッチで たべよう' : '🥣 ビートスープが できた！ タッチで たべよう')
    closeCrafting()
  }
  /** クラフトだいで つくった ブロックを えらぶ（はじめて なら パレットに ふえる。さいごの 1つは おいわい）。 */
  const craft = (made: CraftedMaterial, steps: readonly CraftedMaterial[]) => {
    const fresh = !crafted.includes(made)
    const needed = fresh ? caneCost(made) : 0
    const shards = fresh ? shardCost(made) : 0
    if (needed > (farm.canes ?? 0) || shards > (farm.shards ?? 0)) return
    if (needed || shards) commit([], { ...farm, canes: (farm.canes ?? 0) - needed, shards: (farm.shards ?? 0) - shards }, 'craft')
    const all = fresh && crafted.length + steps.length + 1 === CRAFTED.length
    unlockCrafted(...steps, made)
    selectMaterial(made)
    closeCrafting()
    const def = materialDef(made)
    const along = steps.length ? `（${steps.map(m => materialDef(m).emoji).join('')} も できたよ）` : ''
    setToast(all ? `🏆 ${def.emoji} ${def.label}で ぜんぶ つくれた！` : fresh ? `${def.emoji} ${def.label}が できた！${along}` : `${def.emoji} ${def.label}を えらんだよ${along}`)
    if ((!needed && !shards) || all) playCraftSound(all ? 'complete' : fresh ? 'craft' : 'select')
    vibrate(all ? 'celebrate' : fresh ? 'success' : 'tap')
  }
  const dyeSheep = useCallback((id: number, color: WoolColor) => {
    const sheep = farm.herd.find(a => a.id === id && a.kind === 'sheep')
    if (!sheep) return
    if (sheep.wool === color) { setToast('🐑 もう この いろだよ'); return }
    const herd = farm.herd.map(a => a === sheep ? { ...a, wool: color } : a)
    commit([], { ...farm, herd }, 'paint', `🐑 ${materialDef(woolMaterial(color)).label}に そめたよ`)
  }, [farm, commit])
  /** こわす で ひつじに さわると けいとが とれ、こむぎが あれば えさを あげる。 */
  const touchAnimal = useCallback((animal: Animal, cell: Cell) => {
    if (mode === 'place' && (material === 'paper' || material === 'map_sheet')) {
      setNameAnimal({ id: animal.id, at: { ...cell } })
      playCraftSound('select')
      return
    }
    if (animal.kind === 'cat') {
      const cat = farm.herd.find(a => a.id === animal.id && a.kind === 'cat')
      if (!cat) return
      let changed: Animal
      let fishBasket = farm.fishBasket
      let message: string
      if (!cat.collar) {
        if (mode !== 'place' || !isCatFish(material)) { setToast('🐈 タラか サケを もって なかよく なろう'); return }
        const stock = fishForCats(fishBasket, farm.fish)
        if (!stock[material]) { setToast('🎣 ネコの おやつに タラか サケを つろう'); return }
        fishBasket = { ...stock, [material]: stock[material] - 1 }
        changed = { ...cat, ...cell, y: cell.y ?? world.topY(cell.x, cell.z, true) + 1, collar: 'red' }
        message = '🐈 なかよし！ いっしょに あるこう'
      } else if (mode === 'paint') {
        const color = dyeColor(material)
        if (!color) { setToast('🐈 はなや そめものを もって くびわを ぬろう'); return }
        if (color === cat.collar) { setToast('🐈 もう この いろだよ'); return }
        changed = { ...cat, collar: color }
        message = '🐈 くびわの いろが かわった！'
      } else if (mode === 'place') {
        changed = { ...cat, ...cell, sitting: !cat.sitting }
        message = changed.sitting ? '🐈 おすわり。ここで まってるよ' : '🐈 いっしょに あるこう'
      } else return
      const herd = farm.herd.map(a => a === cat ? changed : a)
      commit([], { ...farm, herd, fishBasket }, cat.collar ? 'pet' : 'feed', message)
      return
    }
    if (mode === 'paint' && animal.kind === 'sheep') {
      const dye = dyeColor(material)
      if (dye) dyeSheep(animal.id, dye)
      else setDyeTarget(animal.id)
      return
    }
    if (animal.kind === 'snow_golem') {
      const y = world.topY(cell.x, cell.z, true) + 1
      sceneApi.current()?.sparkle({ ...cell, y }, 'snow')
      setToast('⛄ ゆきが ひらひら！')
      playCraftSound('snowman')
      vibrate('tap')
      return
    }
    if (mode === 'remove') {
      const shorn = shearSheep(farm.herd, animal.id)
      if (shorn) {
        commit([], { ...farm, herd: shorn.herd }, 'shear', `🧶 ${materialDef(woolMaterial(shorn.wool)).label}の けいとが とれた！`)
        unlockWool(shorn.wool)
        return
      }
    }
    const carrot = mode === 'place' && animal.kind === 'rabbit' && material === 'carrot' && !!farm.basket?.carrot
    const fed = carrot || farm.wheat > 0 ? feedAnimal(farm.herd, animal.id, cell) : null
    if (fed) {
      const next = carrot ? spendVegetable(farm, 'carrot') : { ...farm, wheat: farm.wheat - 1 }
      commit([], { ...next, herd: fed.herd }, fed.result === 'baby' ? 'baby' : 'feed', FEED_MESSAGES[fed.result])
      return
    }
    // ドラゴンは さわると ひを はく（がめんでは useCraftScene が ほのおを だす）
    playCraftSound(animal.kind === 'dragon' ? 'flame' : 'pet')
    vibrate('tap')
  }, [farm, mode, commit, unlockWool, world, dyeSheep, material, setDyeTarget])
  const { setContainer, failed, api } = useCraftScene({
    panelOpen: !!(pickerOpen || tuning || naming || nameAnimal || storeAt || mapOpen || crafting || shelf || furnace || loom || fishing || dyeTarget !== null || resetting || helpOpen || leaving),
    onInspectAnimal: (animal, cell) => setToast(`🔭 ${animalLabel(animal)} X ${cell.x} Z ${cell.z}`),
    onCompassHeading: material === 'compass' && walker ? setCompassHeading : undefined,
    world, cursor, night, bee, viewing, holdingTorch: material === 'torch', walker: ride?.at ?? walker, cartHeading: ride && TRACK_DIRECTIONS[ride.direction], herd: farm.herd, sky: WEATHER_INFO[weather].sky ?? land.sky, lit, weather,
    onPick: (position, normal, direction) => {
      if (walker && !viewing) setSwing(count => count + 1)
      pick(position, normal, direction)
    },
    aim, onAim: setAimed, touchable: at => mode === 'place' && !plan && !viewing && !!touchHint(world.materialAt(at), material),
    buildStart: plan?.start, onHold: plan ? undefined : hold, onAnimal: plan ? () => setToast('ブロックを えらんでね') : touchAnimal,
  })
  const sceneElement = useRef<HTMLDivElement | null>(null)
  const sceneRef = useCallback((element: HTMLDivElement | null) => {
    sceneElement.current = element
    setContainer(element)
  }, [setContainer])
  /** クラフトだいを とじたら、キーボードで そのまま せかいを そうさ できる。 */
  const closeCrafting = () => {
    setCrafting(null)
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
    setAim(null)
    // ひろい せかいでも カーソルを みうしなわない
    api.current?.focus(next.x, next.z)
  }
  const actAtCursor = () => {
    const at = topBlock(world, cursor.x, cursor.z)
    if (plan) return pick(at, { x: 0, y: 1, z: 0 })
    if (mode === 'place' && (material === 'paper' || material === 'map_sheet')) {
      for (const animal of farm.herd) {
        const cell = api.current?.animalCell(animal.id) ?? animal
        if (cell.x === at.x && cell.z === at.z && (cell.y === undefined || cell.y >= at.y)) {
          touchAnimal(animal, cell)
          return
        }
      }
    }
    const cat = at.material.startsWith('carpet_') && farm.herd.find(a =>
      a.kind === 'cat' && a.x === at.x && a.z === at.z && a.y === at.y)
    if (cat && mode !== 'remove') touchAnimal(cat, cat)
    else pick(at, { x: 0, y: 1, z: 0 })
  }
  const step = (back: boolean) => {
    if (!walker) return
    const candidates = api.current?.headings?.() ?? [api.current?.heading() ?? { x: 0, z: -1 }]
    let next = walker
    // とんでいる ときは おちずに すすむ（じめんの しかけは うごかさない）
    if (flying) {
      for (const heading of candidates) {
        next = fly(world, walker, back ? { x: -heading.x, z: -heading.z } : heading)
        if (next !== walker) break
      }
      if (next === walker) return
      walkWithCats(next)
      playCraftSound('step')
      return
    }
    // いかだに のっている ときは みずの うえを こぐ。きしへは あるいて おりる（みずには はいらない）
    const rafting = floatingRaft(world, walker)
    let rowed = false
    for (const heading of candidates) {
      const dir = back ? { x: -heading.x, z: -heading.z } : heading
      const paddled = rafting ? paddle(world, walker, dir) : null
      if (paddled) { next = paddled; rowed = true; break }
      const attempt = walk(world, walker, dir)
      if (attempt !== walker && !(rafting && world.codeAt(attempt.x, attempt.y - 1, attempt.z) === WATER)) { next = attempt; break }
    }
    if (next === walker) return
    walkWithCats(next)
    if (rowed) {
      setDirty(true)
      award(['raft'])
      playCraftSound('step')
      return
    }
    const ground = { ...next, y: next.y - 1 }
    const underfoot = world.materialAt(ground)
    if (underfoot === 'switch' || underfoot === 'switch_on') {
      commit(toggleLever(world, ground), farm, 'select', underfoot === 'switch' ? '🔘 オン！' : '🔘 オフ！')
      return
    }
    // ワープに のると つぎの ワープへ とぶ（ワープの うえを あるいている あいだは とばない）
    if (underfoot === 'portal' && world.materialAt({ ...walker, y: walker.y - 1 }) !== 'portal') {
      warp(ground)
      return
    }
    // ぷるぷるブロックに のると ぽーんと はねて、すこし たつと おちてくる
    const jump = bounce(world, next)
    if (jump) {
      setWalker(jump)
      clearTimeout(landing.current)
      landing.current = setTimeout(() => setWalker(current => current && current.x === jump.x && current.z === jump.z ? settleWalker(world, current) : current), BOUNCE_MS)
      playCraftSound('boing')
      vibrate('tap')
      return
    }
    // おんぷ ブロックの うえを あるくと おとが なる
    if (underfoot === 'note' || underfoot === 'note_on') playNote(tunedPitch(world, ground, farm.notePitches), noteInstrument(world, ground))
    else playCraftSound('step')
  }
  const turn = (side: 'left' | 'right') => {
    api.current?.turn(side)
    playCraftSound('select')
  }
  const toggleWalk = () => {
    // あるきおえた ばしょから つづけて つくれる
    if (walker) setCursor({ x: walker.x, y: 0, z: walker.z })
    if (walker) setWalker(null)
    else walkWithCats(startWalker(world, cursor.x, cursor.z))
    setFlight(false)
    playCraftSound('select')
  }
  /** とぶのを やめると したの じめんに おりる。 */
  const toggleFly = () => {
    if (!walker) return
    if (flying) walkWithCats(settleWalker(world, walker))
    else setToast('🕊️ とんでるよ！「のぼる」「おりる」で うえ・した')
    setFlight(!flying)
    playCraftSound('select')
  }
  /** そらから ながめる ばしょを 1だん うえ・したへ うごかす。 */
  const liftView = (dy: 1 | -1) => {
    if (api.current?.lift(dy)) playCraftSound('select')
  }
  /** そらから ながめる ばしょを まえ・うしろへ すべらせる（2ほんゆびで うごかすのと おなじ）。 */
  const slideView = (direction: 1 | -1) => {
    if (api.current?.slide(direction)) playCraftSound('select')
  }
  const travelTo = (x: number, z: number, arrival?: Position) => {
    setCursor({ x, y: 0, z })
    if (ride) setRide(null)
    if (walker || ride) walkWithCats(arrival ?? startWalker(world, x, z))
    else api.current?.focus(x, z)
    vibrate('tap')
  }
  /** ちずで タッチした ばしょへ とぶ。 */
  const jump = (event: React.MouseEvent<HTMLButtonElement>) => {
    playCraftSound('select')
    if (!event.detail) {
      setMapView('coordinates')
      return
    }
    closeMap()
    const rect = event.currentTarget.querySelector('canvas')?.getBoundingClientRect()
    if (!rect?.width || !rect.height) return
    const cell = (offset: number, length: number) => Math.max(0, Math.min(world.size - 1, Math.floor(offset / length * world.size)))
    const x = cell(event.clientX - rect.left, rect.width), z = cell(event.clientY - rect.top, rect.height)
    travelTo(x, z)
  }
  const climbUp = walker && (flying ? flyStep(world, walker, 1) : ladderStep(world, walker, 1) ?? climb(world, walker, 1))
  const climbDown = walker && (flying ? flyStep(world, walker, -1) : ladderStep(world, walker, -1) ?? climb(world, walker, -1))
  const climbTo = (destination: Position | null) => {
    if (!destination) return
    walkWithCats(destination)
    playCraftSound('step')
  }
  const ascend = useHoldRepeat(() => climbTo(climbUp), !!climbUp)
  const descend = useHoldRepeat(() => climbTo(climbDown), !!climbDown)
  const forward = useHoldRepeat(() => step(false))
  const backward = useHoldRepeat(() => step(true))
  const turnLeft = useHoldRepeat(() => turn('left'))
  const turnRight = useHoldRepeat(() => turn('right'))
  const viewUp = useHoldRepeat(() => liftView(1))
  const viewDown = useHoldRepeat(() => liftView(-1))
  const viewForward = useHoldRepeat(() => slideView(1))
  const viewBackward = useHoldRepeat(() => slideView(-1))
  const undo = () => {
    setBee(null)
    const previous = history.at(-1)
    if (!previous) return
    if (ride) dismount()
    if ('world' in previous) {
      stopMusic()
      setWorld(previous.world)
      settle(previous.world)
      pruneFuses(previous.world)
    } else {
      undoChanges(world, previous.changes)
      settle(world)
      pruneFuses(world)
    }
    setFarm(previous.farm)
    setDirty(true)
    setHistory(history.slice(0, -1))
    playCraftSound('select')
  }
  const save = () => {
    const herd = farm.herd.map(a => {
      if (!a.name || (a.kind === 'cat' && a.y !== undefined)) return a
      const cell = api.current?.animalCell(a.id)
      return cell ? { ...a, x: cell.x, z: cell.z } : a
    })
    const saved = writeGame({ world, biome: land.id, seed: initial.seed, ...farm, herd })
    setSaveFailed(!saved)
    if (!saved) return false
    setDirty(false)
    setToast('💾 ほぞん したよ！')
    playCraftSound('select')
    return true
  }
  const handleBack = () => {
    if (dirty) {
      pauseCart()
      setLeaving(true)
      playCraftSound('select')
      return
    }
    onBack()
  }
  const reset = () => {
    stopMusic()
    setBee(null)
    setRide(null)
    const next = newGame(land.id, world, initial.seed)
    setHistory(previous => [...previous.slice(-29), { world, farm }])
    setWorld(next.world)
    settle(next.world)
    pruneFuses(next.world)
    setFarm({ wheat: next.wheat, herd: next.herd, books: next.books })
    setDirty(true)
    setResetting(false)
    playCraftSound('select')
    vibrate('tap')
  }
  const onKeyDown = (event: React.KeyboardEvent) => {
    if (plan && event.key === 'Escape') { setPlan(null); return }
    if (viewing && event.key === 'Escape') { event.preventDefault(); setMaterial('spyglass'); return }
    if (event.key.startsWith('Arrow') || event.key === 'Enter' || event.key === ' ') event.preventDefault()
    const act = (event.key === 'Enter' || event.key === ' ') && !event.repeat
    if (viewing && act) { api.current?.actAtCenter('pick'); return }
    if (ride) {
      if (act && event.key === 'Enter') dismount()
      if (act && event.key === ' ') toggleCart()
      if (event.key === 'ArrowUp' && !event.repeat && !ride.running) toggleCart()
      if (event.key === 'ArrowDown' && !event.repeat) reverseCart()
      return
    }
    if (walker) {
      if (event.key === 'PageUp' || event.key === 'PageDown') {
        event.preventDefault()
        climbTo(event.key === 'PageUp' ? climbUp : climbDown)
      }
      if (event.key === 'ArrowUp') step(false)
      if (event.key === 'ArrowDown') step(true)
      if (event.key === 'ArrowLeft') turn('left')
      if (event.key === 'ArrowRight') turn('right')
      if (act) api.current?.actAtCenter(event.shiftKey ? 'hold' : 'pick')
      return
    }
    if (event.key === 'PageUp' || event.key === 'PageDown') {
      event.preventDefault()
      liftView(event.key === 'PageUp' ? 1 : -1)
    }
    if (event.key === 'ArrowLeft') move(-1, 0)
    if (event.key === 'ArrowRight') move(1, 0)
    if (event.key === 'ArrowUp') move(0, -1)
    if (event.key === 'ArrowDown') move(0, 1)
    if (act && event.shiftKey && !plan) hold(topBlock(world, cursor.x, cursor.z))
    else if (act) actAtCursor()
  }
  const choice = (id: Material) => {
    const item = materialDef(id)
    const count = isVegetable(id) ? farm.basket?.[id] : id === 'bone_meal' ? farm.meal : id === 'amethyst_shard' ? farm.shards : undefined
    const label = count ? `${id === 'amethyst_shard' ? 'かけら' : item.label} ×${count}` : item.label
    const lock = item.wool && !wool.includes(item.wool) ? 'ひつじの けを とると つかえる'
      : isFish(id) && !farm.fish?.[id] ? (id === 'cooked_cod' || id === 'cooked_salmon' ? 'かまどで やくと つかえる' : 'さかなを つると つかえる')
      : isSherd(id) && !farm.sherds?.includes(id) ? 'はっくつすると つかえる'
      : isVegetable(id) && !count ? 'やさいを しゅうかくすると つかえる'
      : id === 'bone_meal' && !count ? 'コンポスターで つくると つかえる'
      : id === 'amethyst_shard' && !count ? 'アメジストを とると つかえる'
      : isCrafted(id) && !crafted.includes(id) ? 'クラフトだいで つくると つかえる' : undefined
    return { label, lock }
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
  const homeBed = mapOpen ? world.homeBed() : null
  const here = ride?.at ?? walker ?? cursor
  const aimHint = walker && !ride && aimed && mode === 'place' && !plan && !viewing ? touchHint(world.materialAt(aimed), material) : undefined
  const waypoint = farm.compassAt === undefined ? null : world.position(farm.compassAt)
  const center = Math.floor(world.size / 2)
  const needle = material === 'compass' ? bearing(here, waypoint ?? { x: center, z: center }, walker ? compassHeading : ride ? TRACK_DIRECTIONS[ride.direction] : undefined) : null
  const waypointName = farm.compassAt === undefined ? 'ひろば'
    : farm.flagNames?.[farm.compassAt] ?? definitionAt(world.codeAtIndex(farm.compassAt))?.label ?? 'ひろば'
  const observedHive = bee?.path[0] ?? { x: here.x, y: world.topY(here.x, here.z), z: here.z }
  const visibleNectar = hiveLevel(world.materialAt(observedHive))
  const conduit = mapOpen ? nearestConduit(world, here) : null
  const dock = mapOpen ? nearestFishingDock(world, here) : null
  const geode = mapOpen ? nearestAmethyst(world, here) : null
  const digSite = mapOpen ? nearestDig(world, here) : null
  const editingAnimal = nameAnimal && farm.herd.find(a => a.id === nameAnimal.id)
  const mapAnimals = mapOpen ? farm.herd.filter(a => a.name).map(a => ({ ...a, ...animalLocations.get(a.id) })) : []
  const flags = mapOpen ? mapFlags(world, here, farm.flagNames, mapDesk) : []
  const mappedCart = mapOpen && !ride ? nearestCart(world, here) : null
  return <div className={`${styles.game} ${walker ? styles.walking : ''}`}>
    <header className={styles.header}>
      <GameBackButton onBack={handleBack} ariaLabel="タイトルへ もどる" />
      <h1>ブロッククラフト</h1>
      <button className={styles.icon} onClick={() => { pauseCart(); setCrafting('quick'); playCraftSound('select') }} aria-label="クラフトだいを ひらく">🛠️</button>
      <button className={styles.icon} onClick={() => { pauseCart(); setHelpOpen(true); playCraftSound('select') }} aria-label="あそびかた">❓</button>
      <button className={styles.icon} onClick={() => { setBee(null); setNight(value => !value); playCraftSound('select') }} aria-pressed={night} aria-label="よる">{night ? '🌙' : '☀️'}</button>
      <button className={styles.icon} onClick={changeWeather} aria-label={`てんき：${WEATHER_INFO[weather].label}`}>{WEATHER_INFO[weather].emoji}</button>
      <button className={styles.icon} onClick={toggleSound} aria-pressed={sound} aria-label="おと">{sound ? '🔊' : '🔇'}</button>
    </header>
    <GamePlaySurface>
      <div className={styles.stage}>
        <div className={styles.scene} ref={sceneRef} role="application" tabIndex={0} onKeyDown={onKeyDown} style={{ background: night ? undefined : WEATHER_INFO[weather].sky ?? land.sky }} data-weather={weather}
          aria-label={ride ? `${onTrain ? 'でんしゃ' : 'トロッコ'}。スペースで はしる・とまる、したやじるしで むきを かえ、Enterで おりる` : walker
            ? 'ブロックの せかいを あるく。やじるしで すすむ・むきを かえ、PageUp・PageDownで のぼる・おりる、Enterで まんなかの ブロックを おく・こわす'
            : 'ブロックの せかい。やじるしで ばしょを えらび、Enterで おく・こわす。Shift＋Enterで その ブロックを えらぶ。PageUp・PageDownで みる たかさを かえる'} />
        {viewing && <div className={styles.scopeMask} aria-hidden="true" />}
        {material === 'spyglass' && <button className={styles.scopeToggle} aria-pressed={viewing} onClick={() => {
          setMaterial(viewing ? 'spyglass' : 'viewing')
          sceneElement.current?.focus({ preventScroll: true })
        }}>{viewing ? '🔭 のぞくのを やめる' : '🔭 のぞく'}</button>}
        {walker && <span className={styles.crosshair} aria-hidden="true">＋</span>}
        {aimHint && <span className={styles.aimHint} role="status">👆 {aimHint}</span>}
        {walker && material !== 'spyglass' && <span key={swing} className={`${styles.hand} ${swing ? styles.swing : ''}`} aria-hidden="true">
          {mode === 'remove' ? '⛏️' : mode === 'paint' ? '🖌️' : materialDef(material).emoji}
        </span>}
        <button ref={mapToggle} className={styles.mapButton} onClick={() => { setPlan(null); pauseCart(); openMap(false); playCraftSound('select') }} aria-label="ちず" aria-expanded={mapOpen}>
          <CraftMap world={world} at={here} found={found} heading={walker ? compassHeading : null} />
        </button>
        <div className={styles.hud}>
          <span className={styles.treasure} aria-label={`みつけた たから ${found}こ（ぜんぶで ${treasureCount}こ）`}>{found === treasureCount ? '🎉' : '💎'} {found}/{treasureCount}</span>
          {isCatFish(material) && <span className={styles.wheat} aria-label="ネコの おやつ">🐟 ×{fishForCats(farm.fishBasket, farm.fish)[material]}</span>}
          {needle && <div className={styles.compass} role="group" aria-label="コンパスの あんない">
            <strong>🧭 {waypointName}</strong>
            <span>{needle.distance ? `${needle.arrow} ${needle.direction} ${needle.distance}マス` : '📍 とうちゃく！'}</span>
          </div>}
          {visibleNectar >= 0 && <span className={styles.wheat} role="meter" aria-label="すばこの みつ" aria-valuemin={0} aria-valuemax={3} aria-valuenow={visibleNectar}>
            🍯 {visibleNectar}/3
          </span>}
          <span className={styles.wheat} aria-label={`もっている こむぎ ${farm.wheat}こ`}>🌾 {farm.wheat}</span>
        </div>
        {ride && <div className={styles.cartPad} role="group" aria-label={onTrain ? 'でんしゃの そうさ' : 'トロッコの そうさ'}>
          <button onClick={toggleCart}>{ride.running ? '⏹ とまる' : '▶ はしる'}</button>
          <button onClick={reverseCart}>↩ はんたい</button>
          {materialDef(world.materialAt(ride.at) ?? 'minecart').stock && <button onClick={() => { pauseCart(); setStoreAt(ride.at) }}>📦 にもつ</button>}
          <button onClick={dismount}>🚶 おりる</button>
        </div>}
        {song && <button className={styles.musicProgress} onClick={stopMusic} aria-label="えんそうを とめる">
          ♫ {song.step + 1} / {song.beats.length} ■
        </button>}
        {!ride && <button className={styles.walkToggle} onClick={toggleWalk} aria-pressed={!!walker} aria-label="あるく">🚶 あるく</button>}
        {walker && <button className={styles.flyToggle} onClick={toggleFly} aria-pressed={flying} aria-label="とぶ">🕊️ とぶ</button>}
        {!walker && !ride && <div className={styles.viewPad} role="group" aria-label="みる ばしょ">
          <button {...viewUp} aria-label="みる ばしょを うえへ">🎥⬆</button>
          <button {...viewForward} aria-label="みる ばしょを まえへ">⬆</button>
          <button {...viewDown} aria-label="みる ばしょを したへ">🎥⬇</button>
          <button {...viewBackward} aria-label="みる ばしょを うしろへ">⬇</button>
        </div>}
        {walker && <div className={styles.walkPad} role="group" aria-label="あるく そうさ">
          <button className={styles.turnLeft} {...turnLeft} aria-label="ひだりを むく">↶</button>
          <button className={styles.forward} {...forward} aria-label="まえへ すすむ">⬆</button>
          <button className={styles.turnRight} {...turnRight} aria-label="みぎを むく">↷</button>
          {(flying || climbUp || climbDown) && <>
            <button className={styles.ascend} {...ascend} disabled={!climbUp} aria-label="のぼる">のぼる</button>
            <button className={styles.descend} {...descend} disabled={!climbDown} aria-label="おりる">おりる</button>
          </>}
          <button className={styles.backward} {...backward} aria-label="うしろへ さがる">⬇</button>
        </div>}
        {toast && <p className={styles.toast} role="status">{toast}</p>}
        <p className={styles.cheer} aria-live="polite">{cheer && <span key={cheer}>🏅 できた！ {achievement(cheer).emoji} {achievement(cheer).label}</span>}</p>
        {failed && <p className={styles.notice} role="alert">りったいの ひょうじが できなかったよ。もどって もういちど あそんでね。</p>}
        {saveFailed && <p className={styles.notice} role="alert">ほぞん できなかったよ。まえの ほぞんは そのままだよ。</p>}
        {mapOpen && <div className={styles.mapPanel} role="dialog" aria-label="せかいの ちず" onKeyDown={event => {
          if (event.key !== 'Escape') return
          event.preventDefault()
          if (mapView !== 'map') setMapView('map')
          else closeMap()
        }}>
          {mapView === 'animals' ? <div className={styles.flagList}>
            <h3 ref={flagHeading} tabIndex={-1}>🐾 あいたい どうぶつ</h3>
            {mapAnimals.map(a => <button key={a.id} onClick={() => {
              const at = { x: a.x, y: a.y ?? world.topY(a.x, a.z, true) + 1, z: a.z }
              const landing = landingNear(world, at, true)
              closeMap()
              if ((walker || ride) && !landing) { setToast('🐾 どうぶつの そばに あしばを つくってね'); return }
              travelTo(a.x, a.z, landing ?? undefined)
              playCraftSound('warp')
            }}>{animalLabel(a)} <small>X {a.x} Z {a.z}</small></button>)}
            <button onClick={() => setMapView('map')}>ちずへ もどる</button>
          </div> : mapView === 'flags' ? <div className={styles.flagList}>
            <h3 ref={flagHeading} tabIndex={-1}>🚩 いきたい はた</h3><p>{flags.length ? mapDesk ? '✎ で はたの なまえを かけるよ' : 'なまえの ある はたと、いろごとの もよりの はた' : 'そらの したに はたを たてよう'}</p>
            {flags.map(flag => <div className={styles.flagRow} key={world.index(flag)}><button onClick={() => {
              const landing = landingNear(world, flag)
              if ((walker || ride) && !landing) {
                setToast('🚩 はたの まわりに あしばを つくってね')
              } else {
                travelTo(flag.x, flag.z, landing ?? undefined)
                playCraftSound('warp')
              }
              closeMap()
            }}><span style={{ color: flag.tint }} aria-hidden="true">⚑</span> {flag.name ?? flag.label} <small>X {flag.x} Z {flag.z}</small></button>
              {mapDesk && <button aria-label={`${flag.name ?? flag.label}の なまえを かく X ${flag.x} Z ${flag.z}`} onClick={() => setNaming(flag)}>✎</button>}
            </div>)}
            <button onClick={() => setMapView('map')}>ちずへ もどる</button>
          </div> : mapView === 'coordinates' ? <MapCoordinates size={world.size} at={here} onBack={() => setMapView('map')} onGo={(x, z) => {
            travelTo(x, z)
            closeMap()
            playCraftSound('warp')
          }} /> : <>
            <div className={styles.mapHeader}>
              {mapAnimals.length > 0 && <button className={styles.coordinateButton} aria-label="なまえの ある どうぶつを さがす" onClick={() => setMapView('animals')}>🐾</button>}
              {flags.length > 0 && <button className={styles.coordinateButton} aria-label="はたを えらぶ" onClick={() => setMapView('flags')}>🚩</button>}
              {dock && <button className={styles.coordinateButton} aria-label="むらの つりばへ いく" onClick={() => {
                travelTo(dock.x, dock.z, landingNear(world, dock) ?? undefined)
                closeMap()
                playCraftSound('warp')
              }}>🎣</button>}
              {geode && <button className={styles.coordinateButton} aria-label="もよりの アメジストへ いく" onClick={() => {
                travelTo(geode.x, geode.z, { ...geode, y: geode.y + 1 })
                closeMap()
                playCraftSound('warp')
              }}>🔮</button>}
              {digSite && <button className={styles.coordinateButton} aria-label="もよりの はっくつばしょへ いく" onClick={() => {
                travelTo(digSite.x, digSite.z, landingNear(world, digSite) ?? undefined)
                closeMap()
                if (crafted.includes('archaeology_brush') || siteHasBrush(world, digSite)) {
                  unlockCrafted('archaeology_brush')
                  setMaterial('archaeology_brush')
                  setMode('place')
                  setToast('🖌️ ブラシを もったよ。もようの ある ところを はらってね')
                } else setToast('🏺 はっくつばしょ！ クラフトだいで ブラシを つくろう')
                playCraftSound('warp')
              }}>🏺</button>}
              {conduit && <button className={styles.coordinateButton} aria-label="もよりの コンジットへ いく" onClick={() => {
                const landing = landingNear(world, conduit)
                if ((walker || ride) && !landing) {
                  closeMap()
                  setToast('🐚 コンジットの そばに たてる ばしょが ないよ')
                  return
                }
                const target = (walker || ride) && landing ? landing : conduit
                travelTo(target.x, target.z, landing ?? undefined)
                closeMap()
                playCraftSound('warp')
              }}>🐚</button>}
              {mappedCart && <button className={styles.coordinateButton} aria-label="もよりの トロッコに のる" onClick={() => {
                closeMap()
                board(mappedCart)
                sceneElement.current?.focus()
              }}>🛒</button>}
              <p>🗺️ タッチで いどう ✖ は たから</p>
              <button className={styles.coordinateButton} onClick={() => setMapView('coordinates')}>📍 ざひょう</button>
            </div>
            <button ref={bigMap} className={styles.mapBig} onClick={jump} aria-label="ちずの ばしょへ いく">
              <CraftMap world={world} at={here} found={found} flags={flags} animals={mapAnimals} dock={dock} amethyst={geode} bed={homeBed} dig={digSite} conduit={conduit} cart={mappedCart?.at} heading={walker ? compassHeading : null} />
            </button>
            <div className={styles.mapActions}>
              <button onClick={() => {
                const center = Math.floor(world.size / 2)
                travelTo(center, center)
                closeMap()
                playCraftSound('warp')
              }}>🧭 ひろばへ かえる</button>
              {homeBed && <button onClick={() => {
                closeMap()
                const arrival = (walker || ride) && bedArrival(world, homeBed)
                if ((walker || ride) && !arrival) {
                  setToast('🛏️ ベッドの まわりを あけてね')
                  return
                }
                travelTo(homeBed.x, homeBed.z, arrival ?? undefined)
                playCraftSound('warp')
              }}>🛏️ ベッドへ</button>}
              <button onClick={() => { closeMap(); playCraftSound('select') }}>とじる</button>
            </div>
          </>}
        </div>}
      </div>
      {plan ? <div className={styles.buildGuide}>
        <strong>{SHAPES.find(([id]) => id === plan.shape)?.[1]} ・ {materialDef(plan.block).label}</strong>
        <div aria-live="polite">{plan.start
          ? 'はんたいの かどを タッチしてね'
          : 'はじめの かどを タッチしてね'}</div>
        <button onClick={() => { setPlan(null); playCraftSound('select'); sceneElement.current?.focus() }}>やめる</button>
      </div> : <div className={styles.tools}>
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
              const { label, lock } = choice(id)
              return <button key={id} aria-disabled={lock ? true : undefined} data-locked={lock ? true : undefined} aria-pressed={!lock && (material === id || pickAs(material) === id)} aria-label={lock}
                onClick={() => {
                  if (lock) { setToast(`🔒 ${lock}よ！`); playCraftSound('select'); return }
                  selectMaterial(id)
                  playCraftSound('select')
                }}>
                <span className={styles.swatch} style={{ background: lock ? '#e7e3d8' : item.color }} aria-hidden="true">{lock ? '❓' : item.emoji}</span>{lock ? '？' : label}
              </button>
            })}
          </div>
        </div>
        <div className={styles.actions}>
          <button onClick={save}>💾 ほぞん</button>
          <button onClick={() => { pauseCart(); setResetting(true) }}>🌱 はじめの せかい</button>
        </div>
      </div>}
    </GamePlaySurface>
    {pickerOpen && <BlockPickerPanel selected={material} choice={choice} onPick={pickFromPanel}
      onBuild={ride ? undefined : next => {
        setPlan(next)
        setWide(false)
        setMode('place')
        pickFromPanel(next.block)
      }}
      quick={quick} sets={quickSets} onSaveSet={slot => {
        const selected = pickAs(material)
        const set = { items: quick, selected: quick.includes(selected) ? selected : quick[1] }
        if (!writeQuickSet(slot, set)) return false
        setQuickSets(current => current.map((old, i) => i + 1 === slot ? set : old))
        return true
      }}
      onLoadSet={set => {
        setQuick(set.items)
        const fallback = set.items.find(id => id !== 'workbench' && !choice(id).lock)
        pickFromPanel(choice(set.selected).lock ? fallback ?? 'workbench' : set.selected)
      }}
      onSelect={() => playCraftSound('select')} onClose={() => { closePicker(); playCraftSound('select') }} />}
    {tuning && <NotePanel current={tunedPitch(world, tuning, farm.notePitches)} natural={noteStep(tuning.y)}
      instrument={noteInstrument(world, tuning)} onListen={pitch => playNote(pitch, noteInstrument(world, tuning))}
      onClose={() => setTuning(null)} onSave={pitch => {
        setTuning(null)
        if (!isNoteCode(world.codeAt(tuning.x, tuning.y, tuning.z)) || pitch === tunedPitch(world, tuning, farm.notePitches)) return
        const notes = { ...farm.notePitches }, index = world.index(tuning)
        if (pitch === noteStep(tuning.y)) delete notes[index]
        else notes[index] = pitch
        commit([], { ...farm, notePitches: notes }, 'select', `🎵 ${noteLabel(pitch)} に したよ`)
      }} />}
    {nameAnimal && editingAnimal && <MapNamePanel at={nameAnimal.at}
      subject={`${ANIMAL_ICONS[editingAnimal.kind]} ${ANIMAL_LABELS[editingAnimal.kind]}`} name={editingAnimal.name ?? ''} onClose={() => setNameAnimal(null)} onSave={name => {
        setNameAnimal(null)
        if ((editingAnimal.name ?? '') === name) return
        const herd = farm.herd.map(a => a.id === editingAnimal.id ? { ...a, name: name || undefined } : a)
        commit([], { ...farm, herd }, 'select', name ? `🐾「${name}」を ちずに きろくしたよ` : '🐾 なまえを けしたよ')
      }} />}
    {naming && <MapNamePanel subject="🚩 はた" at={naming} name={farm.flagNames?.[world.index(naming)] ?? ''} onClose={() => setNaming(null)} onSave={name => {
      setNaming(null)
      const cell = world.index(naming)
      if (!definitionAt(world.codeAtIndex(cell))?.banner || (farm.flagNames?.[cell] ?? '') === name) return
      const flagNames = { ...farm.flagNames }
      if (name) flagNames[cell] = name
      else delete flagNames[cell]
      commit([], { ...farm, flagNames }, 'select', name ? `🚩「${name}」を ちずに きろくしたよ` : '🚩 はたの なまえを けしたよ')
    }} />}
    {shelf && world.materialAt(shelf) === 'bookshelf' && <ShelfBookPanel
      position={shelf} text={farm.books?.[world.index(shelf)] ?? ''} copy={farm.copiedBook}
      onCopy={copiedBook => commit([], { ...farm, copiedBook }, 'select')}
      onStore={shelveBook} onClose={() => setShelf(null)}
    />}
    {fishing && <FishingPanel journal={farm.fish} onLand={landFish} onClose={() => setFishing(null)} />}
    {furnace && <FurnacePanel basket={farm.basket} journal={farm.fish} onLoad={loadFurnace} onClose={() => setFurnace(null)} />}
    {stock && <FreightPanel stock={stock} wheat={farm.wheat} basket={farm.basket} station={station} canTransfer={!!transfer}
      onMove={moveGoods} onTransfer={useStation} onClose={() => setStoreAt(null)} />}
    {loom && world.materialAt(loom) === 'loom' && <LoomPanel wool={wool} initial={materialDef(material).banner?.color ?? materialDef(material).wool}
      motif={materialDef(material).banner?.motif} onClose={() => setLoom(null)} onWeave={(color, motif) => {
        const made = bannerId({ color, motif, axis: 'z' })
        unlockCrafted(bannerBase(motif))
        setMaterial(made)
        setMode('place')
        setLoom(null)
        setToast(`🚩 ${materialDef(made).label}を おったよ！`)
        playCraftSound('craft')
        sceneElement.current?.focus()
      }} />}
    {dyeTarget !== null && <DyePanel color={farm.herd.find(a => a.id === dyeTarget)?.wool} onDye={dye => {
      dyeSheep(dyeTarget, dye.id)
      setMaterial(dye.dye)
      setDyeTarget(null)
    }} onClose={() => setDyeTarget(null)} />}
    {crafting && <CraftPanel kitchen={cookingStation === 'kitchen'} shards={farm.shards ?? 0} canes={farm.canes ?? 0} wool={wool} sherds={farm.sherds} wheat={farm.wheat} beets={farm.basket?.beetroot ?? 0} tableClear={tableClear} onCook={cook} crafted={crafted} onCraft={craft} onSelect={() => playCraftSound('select')}
      onClose={() => { closeCrafting(); playCraftSound('select') }} />}
    {helpOpen && <div className={styles.helpPanel} role="dialog" aria-label="あそびかた"
      onKeyDown={event => { if (event.key === 'Escape') { setHelpOpen(false); playCraftSound('select'); sceneElement.current?.focus() } }}>
      <h2>❓ あそびかた</h2>
      <div className={styles.helpBody}>
        <section className={styles.helpSection} aria-label="できたこと">
          <h3>🏅 できたこと {achieved.length}/{ACHIEVEMENTS.length}</h3>
          <ul className={styles.medals}>{ACHIEVEMENTS.map(item => {
            const done = achieved.includes(item.id)
            return <li key={item.id} className={done ? styles.medalDone : undefined}>
              <span aria-hidden="true">{done ? item.emoji : '❔'}</span>
              <span><b>{item.label}</b>{done ? <small>（できた！）</small> : <small>{item.hint}</small>}</span>
            </li>
          })}</ul>
        </section>
        {GUIDE_SECTIONS.map(section => (
          <section key={section.title} className={styles.helpSection}>
            <h3>{section.title}</h3>
            <ul>{section.items.map(item => <li key={item}>{item}</li>)}</ul>
          </section>
        ))}
      </div>
      <button onClick={() => { setHelpOpen(false); playCraftSound('select'); sceneElement.current?.focus() }}>とじる</button>
    </div>}
    {sleeping && <div className={styles.sleep} role="status">💤 ぐうぐう…</div>}
    {leaving && <div className={styles.confirm} role="dialog" aria-label="ほぞんして もどる かくにん">
      <p>つくった せかいを ほぞんして もどる？</p>
      <button onClick={() => { if (save()) onBack(); else setLeaving(false) }}>💾 ほぞんして もどる</button>
      <button onClick={onBack}>そのまま もどる</button>
      <button onClick={() => { setLeaving(false); playCraftSound('select') }}>やめる</button>
    </div>}
    {resetting && <div className={styles.confirm} role="group" aria-label="せかいを もどす かくにん">
      <p>つくったものを けして、はじめの せかいに もどす？</p>
      <button onClick={reset}>もどして あそぶ</button>
      <button onClick={() => setResetting(false)}>やめる</button>
    </div>}
  </div>
}

const GUIDE_SECTIONS: readonly { title: string; items: readonly string[] }[] = [
  {
    title: 'きほんの そうさ',
    items: [
      '👆 タッチで ブロックを おく',
      '👉 ドラッグで まわりを みる・✌️ 2ほんゆびで いどう・ちかづく',
      '🎥⬆ 🎥⬇ で みる たかさを かえると、たかい たてものも つくりやすいよ',
      '⬆ ⬇ で みる ばしょを まえ・うしろへ うごかせるよ',
      '✋ ながおしで その ブロックを えらぶ（スポイト）',
      '📦「ブロック」で なかまべつに さがしたり、セットほぞん・2てんけんちくが できるよ',
      '🖌️「ぬる」で ブロックを かえたり、どうを みずや はちみつで みがけるよ',
      '💾 おわる まえに「ほぞん」を おしてね',
    ],
  },
  {
    title: 'たんけん・ちず・のりもの',
    items: [
      '🚶 あるいて たんけん（おしっぱなしで すすむ・むきをかえる）。🪜 はしご・あしばは「のぼる」「おりる」',
      '🕊️「とぶ」で そらを とべるよ。「のぼる」「おりる」で うえ・した、もういちど おすと じめんに おりる',
      '🗺️ ちずを タッチすると そこへ とべるよ。✖は たから、🌀は ワープ、🛏️は ねた ベッド',
      '🧭 コンパスで ロードストーンや はたを タッチすると むきと のこりの マスが わかるよ',
      '🛤️ レールに トロッコを おいて タッチ！ えきや きばこ・レバーと くみあわせよう',
      '🛶 いかだを みずに うかべて タッチ。⬆で こいで、きしへ すすむと おりるよ',
      '⛏️ ほらあな・アメジスト（🔮）・はっくつ（🏺）・うみの いせき（🐚）を さがそう',
    ],
  },
  {
    title: 'どうぶつ・はたけ・つり',
    items: [
      '🌿 なえぎ・🌾 たね・やさい・サトウキビは タッチで そだつよ（みずの よこだと はやいよ）',
      '🪣 コンポスターで こっぷんを つくると なえや はなが すぐ そだつよ',
      '🐑 こむぎを あげると どうぶつと なかよしに。🧶「こわす」で けいとが とれるよ',
      '🎣 ちずの 🎣 で つり！ さかなで ネコと ともだちに なったり、すいそう（🫧）に いれられるよ',
      '🐝 ひるに すばこを タッチすると ハニカムや はちみつが とれるよ',
      '🌧️ てんきの ボタンで あめや ゆきに。あめは はたけを そだて、ゆきは つもって みずを こおらせるよ。ねると はれるよ',
      '🛢️ あまみずおけに あめが たまったら タッチ！ まわりの はたけに みずを まくよ',
      '🔥 たきびを タッチすると、まわりの こおりや つもった ゆきが とけるよ',
      '🟩 ぷるぷるブロックに あるいて のると ぽーんと はねるよ',
      '🍒 ベリーの しげみは あめや よるに みが なるよ。🖼️ がくぶちは タッチで え が かわるよ',
    ],
  },
  {
    title: 'クラフト・かいろ・ぎみっく',
    items: [
      '🛠️ クラフトだいで あたらしい ブロックを つくろう',
      '🍳 キッチンや クラフトだいで パン・スープを つくろう',
      '♨️ かまどに すなや こうせき・さかなを のせて、たいまつで やいてみよう',
      '🎚️ レバー・あかい こな・かいろランプ・でんきゅうで しかけを つくろう',
      '🎵 おんぷブロックと オルゴールで ぎっしり がっそう！ したの ブロックで がっきが かわるよ',
      '💣 ばくだん・🌋🔥🌋 の たまご・🌀 ワープ（2つ）・🎆 はなび・🎁 プレゼント・📚 ほんだなも たのしもう',
    ],
  },
]

export default function BlockCraftPlay() {
  const [initial, setInitial] = useState<Game | null>(null)
  const [saved, setSaved] = useState(readGame)
  if (initial) return <Craft initial={initial} onBack={() => { setSaved(readGame()); setInitial(null) }} />
  const begin = (game: Game) => { playCraftSound('select'); setInitial(game) }
  const savedLand = saved ? biome(saved.biome) : null
  return <div className={styles.title}>
    <header className={styles.header}><GameBackButton to="/" /><h1>ブロッククラフト</h1></header>
    {saved && savedLand && <button className={styles.start} onClick={() => begin(saved)}>💾 つづきから あそぶ（{savedLand.emoji} {savedLand.label}）</button>}
    <div className={styles.hero} aria-hidden="true">🌳 🐑 🧱 🌳</div>
    <h2>ひろい せかいを たんけんして つくろう</h2>
    <p>やま・うみ・さくらの さと・すいぞくかん…<br />えらぶ たびに あたらしい せかいが できるよ！</p>
    <div className={styles.biomes} role="group" aria-label="あたらしい せかいを えらぶ">
      {BIOMES.map(land => <button key={land.id} className={styles.biome} style={{ background: land.sky }} onClick={() => begin(newGame(land.id))}>
        <span aria-hidden="true">{land.emoji}</span>{land.label}
      </button>)}
    </div>
    <details className={styles.tipsDetails}>
      <summary>❓ あそびかたを みる</summary>
      <div className={styles.tipsGrid}>
        {GUIDE_SECTIONS.map(section => (
          <section key={section.title} className={styles.helpSection}>
            <h3>{section.title}</h3>
            <ul>{section.items.map(item => <li key={item}>{item}</li>)}</ul>
          </section>
        ))}
      </div>
    </details>
  </div>
}
