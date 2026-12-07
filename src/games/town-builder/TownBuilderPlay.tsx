import { lazy, memo, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent, type PointerEvent, type RefObject } from 'react'
import GameBackButton from '../../components/GameBackButton'
import GamePlaySurface from '../../components/GamePlaySurface'
import { useGameIntroPlaying } from '../../components/gameIntroState'
import { useSoundToggle } from '../../audio/useSoundToggle'
import { primeAudio } from '../../audio/sound'
import { useGameInterval } from '../../utils/useGameInterval'
import { vibrate } from '../../utils/haptics'
import { flightsOf } from './airTraffic'
import { WeatherButton, WeatherOverlay, type Weather } from './TownWeather'
import { SharedTileArt, TileArt, ToolIcon, TownPreview, VehicleArt } from './PartArt'
import {
  CATEGORIES, ERASE_LABEL, PARTS, findPart, fitScale, isBuilding, isBuildingTool, isGroundTool, isLarge, isWaterPart, partLabel, partsInCategory, scaleLabel, SCALES, scalesOf, spanOf,
  type CategoryId, type Scale, type ToolId,
} from './parts'
import { createMapTown, findMap, MAPS, type MapId } from './maps'
import TownMap from './TownMap'
import { sharedArtKeys } from './sharedArt'
import { boardOf, type Board, type TileView } from './tileViews'
import { clearSlot, migrateLegacySave, readAllSlots, readSlot, writeSlot } from './saves'
import {
  applyTool, buildingCells, CENTER_INDEX, COLS, colOf, GROUND_LABELS, rankOf, RANKS, ROWS, rowOf, scaleOf,
  type Town,
} from './town'
import { isOnTrack, stepVehicles, syncVehicles, vehiclePose } from './vehicles'
import { playTownSound, type TownSound } from './sounds'
import { randomSeed } from './worlds'
import {
  centerOfTile, comfortableZoom, tileAtCenter, tileSizeFor, visibleRange, ZOOM_LEVELS, type TileRange, type ViewCenter,
} from './zoom'
import styles from './TownBuilderPlay.module.css'

// まちづくり。さいしょに ちずを えらぶ がめん、えらぶと まちを つくる がめんに なる。

// 3D は three.js を つかうので、「3Dで みる」を おした ときに はじめて よみこむ。
const Town3D = lazy(() => import('./Town3D'))

const HISTORY_LIMIT = 50
const START_CENTER = centerOfTile(CENTER_INDEX)

function soundFor(tool: ToolId): TownSound {
  if (tool === 'erase') return 'erase'
  if (isGroundTool(tool)) return 'water'
  if (tool === 'road' || tool === 'rail') return 'road'
  return 'build'
}

const TileButton = memo(function TileButton({ index, tabbable, view, pop, dust }: { index: number; tabbable: boolean; view: TileView; pop: number; dust: boolean }) {
  const { label, ...art } = view
  return <button type="button" className={styles.tile} data-index={index} aria-label={label} tabIndex={tabbable ? 0 : -1}
    style={{ gridColumn: colOf(index) + 1, gridRow: rowOf(index) + 1 }}>
    <TileArt {...art} pop={pop} dust={dust} shared />
  </button>
})

function inRange(range: TileRange, index: number): boolean {
  const col = colOf(index)
  const row = rowOf(index)
  return col >= range.col0 && col <= range.col1 && row >= range.row0 && row <= range.row1
}

function sameRange(a: TileRange, b: TileRange): boolean {
  return a.col0 === b.col0 && a.col1 === b.col1 && a.row0 === b.row0 && a.row1 === b.row1
}

/** ひろい ちずでも かるいよう、みえて いる マス（と カーソルの マス）だけを ならべる。 */
function visibleTiles(range: TileRange, cursor: number): number[] {
  const tiles: number[] = []
  for (let row = range.row0; row <= range.row1; row += 1) {
    for (let col = range.col0; col <= range.col1; col += 1) tiles.push(row * COLS + col)
  }
  if (!inRange(range, cursor)) tiles.push(cursor)
  return tiles
}

/** くるまと でんしゃ。1びょうに 1かい だけ すすめ、あいだの うごきは CSS に まかせる（まいコマ かきなおさない）。 */
const Vehicles = memo(function Vehicles({ town, tile, range }: { town: Town; tile: number; range: TileRange }) {
  const [vehicles, setVehicles] = useState(() => syncVehicles(town, [], Math.random))
  useGameInterval(() => setVehicles((current) => stepVehicles(town, current, Math.random)), 1000)
  const flights = useMemo(() => flightsOf(town), [town])
  return <div className={styles.vehicles} style={{ '--tile': `${tile}px` } as CSSProperties} aria-hidden="true">
    {vehicles.filter((vehicle) => isOnTrack(town, vehicle) && inRange(range, vehicle.index)).map((vehicle) => {
      const pose = vehiclePose(vehicle)
      return <div key={vehicle.id} className={styles.vehicle} data-kind={vehicle.kind} style={{ '--x': pose.x, '--y': pose.y } as CSSProperties}>
        <div className={styles.vehicleBody} style={{ transform: `rotate(${pose.angle}deg)` }}>
          <VehicleArt kind={vehicle.kind} variant={vehicle.variant} />
        </div>
      </div>
    })}
    {flights.map((flight) => <div key={`${flight.kind}-${flight.index}`} className={styles.flight} data-kind={flight.kind}
      style={{ '--x': flight.x, '--y': flight.z, '--radius-x': flight.radiusX, '--radius-z': flight.radiusZ, '--period': `${flight.seconds}s`, '--start': `${flight.start}deg` } as CSSProperties}>
      <span><VehicleArt kind={flight.kind} variant={0} /></span>
    </div>)}
  </div>
})

/** ちずの みえる おおきさ。ResizeObserver が ない ときは さいしょの あたいの まま。 */
function useViewportSize(ref: RefObject<HTMLDivElement | null>) {
  const [size, setSize] = useState({ width: 360, height: 520 })
  useEffect(() => {
    const node = ref.current
    if (!node || typeof ResizeObserver !== 'function') return
    const observer = new ResizeObserver(() => {
      const width = node.clientWidth
      const height = node.clientHeight
      if (width && height) setSize((previous) => previous.width === width && previous.height === height ? previous : { width, height })
    })
    observer.observe(node)
    return () => observer.disconnect()
  }, [ref])
  return size
}

/** おいた・けした ときの うごきを だす マス（おおきな たてものは ぜんぶの マス）。 */
type Effect = { cells: readonly number[]; stamp: number; dust: boolean }

function effectCells(before: Town, after: Town, index: number, tool: ToolId, scale: Scale): number[] {
  if (isLarge(tool, scale)) return buildingCells(after, index)
  if (tool === 'erase') return buildingCells(before, index)
  return [index]
}

/** おおきな たてものが いくつの マスを つかうか しめす ちいさな ます目。 */
function SizeBadge({ tool, scale }: { tool: ToolId; scale: Scale }) {
  const [cols, rows] = spanOf(tool, scale)
  if (cols * rows === 1) return null
  return <span className={styles.sizeBadge} style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }} data-cells={cols * rows} aria-hidden="true">
    {Array.from({ length: cols * rows }, (_, n) => <span key={n} />)}
  </span>
}

/** おおきさ ボタンの え（ちいさい 1つ・おおきい 2×2・とくだい 3×3 の ます目）。 */
function ScaleIcon({ scale }: { scale: Scale }) {
  return <span className={styles.scaleIcon} style={{ gridTemplateColumns: `repeat(${scale}, 1fr)` }} aria-hidden="true">
    {Array.from({ length: scale * scale }, (_, n) => <span key={n} />)}
  </span>
}

function SoundButton({ sound, onToggle }: { sound: boolean; onToggle: () => void }) {
  return <button type="button" className={styles.iconButton} onClick={onToggle} aria-label="おと" aria-pressed={sound}>
    <span aria-hidden="true">{sound ? '🔊' : '🔇'}</span>
  </button>
}

// ---- ちずを えらぶ がめん ------------------------------------------------------

type MapFilters = { query: string; savedOnly: boolean }
type MapSelectProps = { filters: MapFilters; onFilters: (filters: MapFilters) => void; sound: boolean; onToggleSound: () => void; focusMap: MapId | null; onChoose: (id: MapId) => void }

function handleSearchKey(event: KeyboardEvent<HTMLInputElement>, search: string, results: HTMLElement | null, count: number, select: () => void, exactMatch = false) {
  if (!search || !count || event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229) return
  if (event.key === 'ArrowDown') {
    event.preventDefault()
    results?.querySelector('button')?.focus()
  } else if (event.key === 'Enter' && (count === 1 || exactMatch)) {
    event.preventDefault()
    select()
  }
}

function handleResultKey(event: KeyboardEvent<HTMLElement>, search: string, input: HTMLInputElement | null) {
  if (!search || !input || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
  if (event.key === 'Escape') {
    event.preventDefault()
    input.focus()
    return
  }
  if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
  const buttons = Array.from(event.currentTarget.querySelectorAll('button'))
  const index = buttons.findIndex((button) => button === event.target)
  if (index < 0) return
  event.preventDefault()
  const next = event.key === 'ArrowDown' ? Math.min(index + 1, buttons.length - 1) : index - 1
  if (next < 0) input.focus()
  else buttons[next].focus()
}

function searchableName(value: string): string {
  return value.normalize('NFKC').replace(/\s/g, '').replace(/[ァ-ヶ]/g, (char) => String.fromCharCode(char.charCodeAt(0) - 0x60))
}

const categorySearchNames = new Map(CATEGORIES.map(({ id, label }) => [id, new Set([searchableName(label), ...searchWords(label)])]))

function searchWords(query: string): string[] {
  return query.trim().split(/\s+/).map(searchableName)
}

const watersideWords = ['みずべ', '水辺']

const seasideWords = ['うみべ', '海辺', 'びーち']
const seasideWaterWords = [...seasideWords, ...watersideWords]
const harborWords = [...seasideWords, 'みなと', '港', 'はーばー']
const harborWaterWords = [...harborWords, ...watersideWords]
const harborTools = new Set<ToolId>(['sailboat', 'buoy', 'lifebuoy-stand', 'harbor-bell', 'floating-dock', 'lighthouse'])
const seasideTools = new Set<ToolId>([
  'beach', 'seashell', 'sandcastle', 'beach-kite', 'windsock', 'sand-flag', 'beach-pail', 'beach-hut', 'changing-hut',
  'beach-chair', 'beach-towel', 'beach-shower', 'lifeguard-chair', 'surfboard', 'beach-ball',
  'swim-ring', 'starfish', 'seagull', 'beach-crab',
])

const campTools = new Set<ToolId>([
  'tent', 'bedroll', 'camp-lantern', 'hiking-pack', 'water-jug', 'camp-chair', 'camp-cooler', 'hammock',
])
const campWords = ['きゃんぷ']
const musicWords = ['おんがく', '音楽']
const festivalWords = ['おまつり', 'なつまつり', 'よまつり', 'お祭り', '夏祭り', '夜祭り']
const drumWords = [...musicWords, ...festivalWords]
const festivalTools = new Set<ToolId>(['festival-lantern', 'ema-rack', 'yoyo-fishing', 'candy-apple-stall', 'shaved-ice', 'shrine', 'vegetable-stall', 'flower-cart'])
const stationTools = new Set<ToolId>([
  'station', 'platform-shelter', 'departure-board', 'route-board', 'ekiben-stall', 'stamp-board', 'station-stamp', 'lost-property-box', 'coin-locker', 'ticket-gate', 'ticket-machine', 'station-clock',
])
const stationWords = ['えき', '駅']
const boardingWords = ['のりば', '乗り場', '乗場']
const stationBoardingWords = [...stationWords, ...boardingWords]
const boardingParts = ['station', 'bus-stop', 'taxi-stand'] as const
const boardingTools = new Set<ToolId>(boardingParts)
const noThemeWords: readonly string[] = []

function partThemeWords(id: ToolId | 'crossing'): readonly string[] {
  if (id === 'crossing') return noThemeWords
  const waterside = isWaterPart(id) || id === 'swim-ring' || id === 'beach-ball'
  if (harborTools.has(id)) return waterside ? harborWaterWords : harborWords
  if (seasideTools.has(id)) return waterside ? seasideWaterWords : seasideWords
  if (waterside) return watersideWords
  if (boardingTools.has(id)) return id === 'station' ? stationBoardingWords : boardingWords
  if (id === 'taiko') return drumWords
  if (festivalTools.has(id)) return festivalWords
  if (id === 'street-piano' || id === 'music-shop' || id === 'music-stand') return musicWords
  if (stationTools.has(id)) return stationWords
  return campTools.has(id) ? campWords : noThemeWords
}

function MapSelect({ filters, onFilters, sound, onToggleSound, focusMap, onChoose }: MapSelectProps) {
  // つづきが ある ちずは その まちを、ない ちずは さいしょの まちを みほんに する。
  const [cards] = useState(() => {
    const slots = readAllSlots()
    const firstMaps = [findMap('starter')!, findMap('empty')!]
    const displayOrder = [...firstMaps, ...MAPS.filter((map) => !firstMaps.includes(map))]
    return displayOrder.map((map) => {
      const town = slots[map.id] ?? createMapTown(map.id)
      const parts = new Set<Town[number]['part']>()
      const names = new Set([map.name])
      for (const { part, ground } of town) {
        names.add(GROUND_LABELS[ground])
        if (!part) continue
        if (ground === 'water' && part === 'rail') names.add('てっきょう')
        if (ground === 'water' && part === 'road') names.add('はし')
        if (!parts.has(part)) {
          parts.add(part)
          names.add(partLabel(part))
          partThemeWords(part).forEach((word) => names.add(word))
        }
      }
      return { map, saved: slots[map.id] !== null, town, keywords: Array.from(names, searchableName) }
    })
  })
  const { savedOnly, query } = filters
  const search = searchableName(query)
  const words = searchWords(query)
  const savedCards = cards.filter((card) => card.saved)
  const visibleCards = (savedOnly && savedCards.length > 0 ? savedCards : cards).filter(
    ({ keywords }) => words.every((word) => keywords.some((name) => name.includes(word))),
  )
  const exact = search ? visibleCards.findIndex(({ map }) => searchableName(map.name) === search) : -1
  if (exact > 0) visibleCards.unshift(...visibleCards.splice(exact, 1))
  const results = useRef<HTMLUListElement>(null)
  const searchInput = useRef<HTMLInputElement>(null)
  const focusTarget = useRef<HTMLButtonElement>(null)

  function clearSearch(keepSavedOnly: boolean) {
    onFilters({ query: '', savedOnly: keepSavedOnly })
    searchInput.current?.focus()
  }

  // まちから もどったら、あそんで いた ちずの カードに フォーカスを もどす。
  useEffect(() => { if (focusMap) focusTarget.current?.focus() }, [focusMap])

  return <div className={styles.selectScreen}>
    <header className={styles.header}>
      <GameBackButton to="/" />
      <h1 className={styles.title}>まちづくり</h1>
      <SoundButton sound={sound} onToggle={onToggleSound} />
    </header>
    <h2 id="town-map-title" className={styles.selectTitle}>どの まちで あそぶ？</h2>
    <input ref={searchInput} className={styles.mapSearch} type="search" value={query} onChange={(event) => onFilters({ ...filters, query: event.target.value })}
      onKeyDown={(event) => handleSearchKey(event, search, results.current, visibleCards.length, () => onChoose(visibleCards[0].map.id), exact >= 0)}
      aria-label="ちず・パーツ・じめんで さがす" placeholder="ちず・パーツ・じめんで さがす" />
    {savedCards.length > 0 && <label className={styles.savedFilter}>
      <input type="checkbox" checked={savedOnly} onChange={(event) => onFilters({ ...filters, savedOnly: event.target.checked })} />
      つづきの まちだけ（{savedCards.length}）
    </label>}
    {visibleCards.length === 0 && <div className={styles.noMaps}>
      <p role="status">あてはまる ちずが ないよ</p>
      {savedOnly && <button type="button" onClick={() => clearSearch(true)}>つづきの まちを みる</button>}
      <button type="button" onClick={() => clearSearch(false)}>すべての ちずを みる</button>
    </div>}
    <ul ref={results} onKeyDown={(event) => handleResultKey(event, search, searchInput.current)} className={styles.mapCards} aria-labelledby="town-map-title">
      {visibleCards.map(({ map, saved, town }) => <li key={map.id}>
        <button
          type="button"
          ref={map.id === focusMap ? focusTarget : undefined}
          className={styles.mapCard}
          data-saved={saved}
          aria-label={saved ? `${map.name}・つづきから` : map.name}
          onClick={() => onChoose(map.id)}
        >
          <span className={styles.mapPreview}><TownPreview town={town} /></span>
          <span className={styles.mapName}><span aria-hidden="true">{map.emoji} </span>{map.name}</span>
          <span className={styles.mapBadge} aria-hidden="true">{saved ? '▶ つづきから' : '✨ あたらしく'}</span>
        </button>
      </li>)}
    </ul>
  </div>
}

type PaletteProps = {
  category: CategoryId
  tool: ToolId
  chosenScale: Scale
  onCategory: (category: CategoryId) => void
  onFocusMap: () => void
  onTool: (tool: ToolId) => void
  onScale: (scale: Scale) => void
}

/** おく もの を えらぶ ところ。ちずを タップしても かわらないので かきなおさない。 */
const Palette = memo(function Palette({ category, tool, chosenScale, onCategory, onTool, onScale, onFocusMap }: PaletteProps) {
  const scale = fitScale(tool, chosenScale)
  const searchInput = useRef<HTMLInputElement>(null)
  const results = useRef<HTMLDivElement>(null)
  const [query, setQuery] = useState('')
  const search = searchableName(query)
  const words = searchWords(query)
  const visibleParts = search ? PARTS.filter((part) => {
    const name = searchableName(part.label)
    const categoryWords = categorySearchNames.get(part.category)
    const themeWords = partThemeWords(part.id)
    return words.every((word) => name.includes(word) || categoryWords?.has(word)
      || themeWords.includes(word))
  }) : partsInCategory(category)
  const exact = search ? visibleParts.findIndex((part) => searchableName(part.label) === search) : -1
  if (exact > 0) visibleParts.unshift(...visibleParts.splice(exact, 1))
  const toolScales = scalesOf(tool)
  return <nav className={styles.palette} aria-label="おく もの">
    <div className={styles.tabs} role="group" aria-label="しゅるい">
      {CATEGORIES.map((item) => <button key={item.id} type="button" className={styles.tab}
        aria-pressed={tool !== 'erase' && category === item.id} aria-label={item.label} title={item.label}
        onClick={() => { setQuery(''); onCategory(item.id) }}>
        <ToolIcon tool={item.icon} />
      </button>)}
      <button type="button" className={`${styles.tab} ${styles.erase}`} aria-pressed={tool === 'erase'} aria-label={ERASE_LABEL} title={ERASE_LABEL}
        onClick={() => onTool('erase')}>
        <ToolIcon tool="erase" />
      </button>
    </div>
    <div className={styles.scales} role="group" aria-label="おおきさ">
      {SCALES.map((item) => <button key={item.scale} type="button" className={styles.scale}
        aria-pressed={isBuildingTool(tool) && scale === item.scale} disabled={!toolScales.includes(item.scale) || !isBuildingTool(tool)}
        onClick={() => onScale(item.scale)}>
        <ScaleIcon scale={item.scale} />
        <span>{item.label}</span>
      </button>)}
    </div>
    <input ref={searchInput} className={styles.partSearch} type="search" aria-label="パーツを さがす" placeholder="パーツを さがす"
      value={query} onChange={(event) => setQuery(event.target.value)}
      onKeyDown={(event) => handleSearchKey(event, search, results.current, visibleParts.length, () => {
        onTool(visibleParts[0].id)
        setQuery('')
        onFocusMap()
      }, exact >= 0)} />
    <div ref={results} onKeyDown={(event) => handleResultKey(event, search, searchInput.current)} className={styles.parts} role="group" aria-label={search ? 'さがした パーツ' : CATEGORIES.find((item) => item.id === category)?.label}>
      {visibleParts.length === 0 && <div className={styles.noParts}>
        <span role="status">あてはまる パーツが ないよ</span>
        <button type="button" onClick={() => {
          setQuery('')
          searchInput.current?.focus()
        }}>パーツの いちらんに もどる</button>
      </div>}
      {visibleParts.map((part) => <button key={part.id} type="button" className={search ? `${styles.part} ${styles.namedPart}` : styles.part}
        aria-pressed={tool === part.id} aria-label={part.label} title={part.label} onClick={() => onTool(part.id)}>
        <ToolIcon tool={part.id} />
        {search && <span>{part.label}</span>}
        <SizeBadge tool={part.id} scale={fitScale(part.id, chosenScale)} />
      </button>)}
    </div>
  </nav>
})

// ---- まちを つくる がめん --------------------------------------------------------

type TownEditorProps = { mapId: MapId; night: boolean; onToggleNight: () => void; sound: boolean; onToggleSound: () => void; onBack: () => void }

function TownEditor({ mapId, night, onToggleNight, sound, onToggleSound, onBack }: TownEditorProps) {
  const map = findMap(mapId)!
  const [board, setBoard] = useState<Board>(() => boardOf(readSlot(mapId) ?? createMapTown(mapId)))
  const { town, views, population } = board
  const [future, setFuture] = useState<Town[]>([])
  const [history, setHistory] = useState<Town[]>([])
  const [category, setCategory] = useState<CategoryId>('home')
  const lastPartByCategory = useRef<Partial<Record<CategoryId, ToolId>>>({})
  const [tool, setTool] = useState<ToolId>('house')
  const [picking, setPicking] = useState<boolean | 'crossing'>(false)
  /** えらんだ おおきさ。えらべない どうぐの ときは えらべる いちばん ちかい おおきさで おく。 */
  const [chosenScale, setChosenScale] = useState<Scale>(1)
  /** null の あいだは がめんに あわせた ズーム。＋・− を おすと きまる。 */
  const [chosenZoom, setChosenZoom] = useState<number | null>(null)
  const [{ weather, rainbow }, setWeather] = useState<{ weather: Weather; rainbow: boolean }>({ weather: 'sunny', rainbow: false })

  useEffect(() => {
    if (!rainbow) return
    const timeout = setTimeout(() => setWeather((current) => ({ ...current, rainbow: false })), 6500)
    return () => clearTimeout(timeout)
  }, [rainbow])
  const [cursor, setCursor] = useState(CENTER_INDEX)
  const [effect, setEffect] = useState<Effect | null>(null)
  const [bestRank, setBestRank] = useState(() => rankOf(board.population))
  const [celebration, setCelebration] = useState<number | null>(null)
  /** 「さいしょから」で つくる まち（せかいは きく たびに かたちが かわる）。null の あいだは きかない。 */
  const [restartTown, setRestartTown] = useState<Town | null>(null)
  const [previousPlace, setPreviousPlace] = useState<number | null>(null)
  const [mapOpen, setMapOpen] = useState(false)
  const [showTransit, setShowTransit] = useState(true)
  const [saveFailed, setSaveFailed] = useState(false)
  /** 3D で みて いる あいだ、2D で みて いた ばしょの マス。 */
  const [focus3d, setFocus3d] = useState<number | null>(null)
  const viewing3d = focus3d !== null
  const view3dButton = useRef<HTMLButtonElement>(null)
  const returnFocus = useRef(false)

  const viewportRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<HTMLDivElement>(null)
  const size = useViewportSize(viewportRef)
  const zoom = chosenZoom ?? comfortableZoom(size.width, size.height)
  const tile = tileSizeFor(size.width, size.height, zoom)
  /** いま みて いる ばしょ。スクロールの たびに かわるので、えがきなおしには つかわない。 */
  const center = useRef<ViewCenter>(START_CENTER)
  /** えがく はんいを きめた ときの ばしょ。はんいが かわる ときだけ かえる。 */
  const [anchor, setAnchor] = useState<ViewCenter>(START_CENTER)
  const range = useMemo(() => visibleRange(anchor, size.width, size.height, tile), [anchor, size, tile])
  const shown = useMemo(() => visibleTiles(range, cursor), [range, cursor])
  const drag = useRef<{ x: number; y: number; left: number; top: number; moved: boolean } | null>(null)
  const suppressClick = useRef(false)
  const focusCursor = useRef(false)
  const firstChoice = useRef<HTMLButtonElement>(null)
  const mapClose = useRef<HTMLButtonElement>(null)

  // ちずで つかう え の なまえ。かわらない あいだは おなじ もじ なので <defs> は かきなおさない。
  const artKeys = useMemo(() => [...new Set(views.flatMap(sharedArtKeys))].sort().join(' '), [views])
  const rank = rankOf(population)
  const scale = fitScale(tool, chosenScale)

  // ちずを ひらいたら、キーボードでも すぐ うごかせる よう まんなかの マスに フォーカスする。
  const focusMapTile = useCallback(() => {
    mapRef.current?.querySelector<HTMLElement>('[tabindex="0"]')?.focus({ preventScroll: true })
  }, [])

  useEffect(focusMapTile, [focusMapTile])

  function scrollToCenter() {
    const viewport = viewportRef.current
    if (!viewport) return
    viewport.scrollLeft = center.current.x * viewport.scrollWidth - viewport.clientWidth / 2
    viewport.scrollTop = center.current.y * viewport.scrollHeight - viewport.clientHeight / 2
  }

  // ズームや がめんの おおきさが かわっても、みて いた ばしょを まんなかに たもつ。
  useLayoutEffect(scrollToCenter, [tile])

  // やじるしキーで うごかした カーソルの マスへ フォーカスを うつす（みえて いなければ ブラウザが スクロール する）。
  useEffect(() => {
    if (!focusCursor.current) return
    focusCursor.current = false
    viewportRef.current?.querySelector<HTMLElement>(`[data-index="${cursor}"]`)?.focus()
  }, [cursor, mapOpen])

  useEffect(() => {
    if (celebration === null) return
    const timer = setTimeout(() => setCelebration(null), 2600)
    return () => clearTimeout(timer)
  }, [celebration])

  const confirming = restartTown !== null
  useEffect(() => { if (confirming) firstChoice.current?.focus() }, [confirming])
  useEffect(() => { if (mapOpen) mapClose.current?.focus() }, [mapOpen])

  // 3D から もどったら「3Dで みる」ボタンに フォーカスを もどす。
  useEffect(() => {
    if (viewing3d || !returnFocus.current) return
    returnFocus.current = false
    view3dButton.current?.focus()
  }, [viewing3d])

  /** まちを かえて、まえの まちを ひとつ もどす ために のこす。 */
  function remember(next: Town): Board {
    setFuture([])
    const nextBoard = boardOf(next, board)
    setHistory((previous) => [...previous.slice(1 - HISTORY_LIMIT), town])
    setBoard(nextBoard)
    return nextBoard
  }

  function place(index: number) {
    setCursor(index)
    if (picking) {
      const source = town[index]
      if (source.part === 'crossing') {
        setPicking('crossing')
        return
      }
      const part = findPart(source.part ?? source.ground)
      if (!part) return
      setCategory(part.category)
      if (isBuilding(source.part)) setChosenScale(scaleOf(source))
      chooseTool(part.id)
      return
    }
    const next = applyTool(town, index, tool, scale)
    if (next === town) return
    primeAudio()
    const nextBoard = remember(next)
    setSaveFailed(!writeSlot(mapId, next))
    setEffect((previous) => ({ cells: effectCells(town, next, index, tool, scale), stamp: (previous?.stamp ?? 0) + 1, dust: tool === 'erase' }))
    const nextRank = rankOf(nextBoard.population)
    if (nextRank > bestRank) {
      setBestRank(nextRank)
      setCelebration(nextRank)
      playTownSound('grow')
      vibrate('celebrate')
    } else {
      playTownSound(soundFor(tool))
      vibrate('tap')
    }
  }

  function stepHistory(forward: boolean) {
    const stack = forward ? future : history
    const previous = stack.at(-1)
    if (!previous) return
    primeAudio()
    const pop = forward ? setFuture : setHistory
    const push = forward ? setHistory : setFuture
    pop(stack.slice(0, -1))
    push((items) => [...items, town])
    setBoard((current) => boardOf(previous, current))
    setSaveFailed(!writeSlot(mapId, previous))
    setEffect(null)
    playTownSound('undo')
  }

  const chooseTool = useCallback((next: ToolId) => {
    setPicking(false)
    primeAudio()
    const part = findPart(next)
    if (part) {
      lastPartByCategory.current[part.category] = next
      setCategory(part.category)
    }
    setTool(next)
    playTownSound('select')
  }, [])

  const chooseCategory = useCallback((next: CategoryId) => {
    setCategory(next)
    setPicking(false)
    primeAudio()
    setTool(lastPartByCategory.current[next] ?? partsInCategory(next)[0].id)
    playTownSound('select')
  }, [])

  const chooseScale = useCallback((next: Scale) => {
    setPicking(false)
    primeAudio()
    setChosenScale(next)
    playTownSound('select')
  }, [])

  function changeZoom(step: number) {
    const next = Math.max(0, Math.min(ZOOM_LEVELS - 1, zoom + step))
    if (next === zoom) return
    primeAudio()
    setChosenZoom(next)
    playTownSound('select')
  }

  function changeWeather(next: Weather) {
    primeAudio()
    setWeather(({ weather: current }) => ({
      weather: next,
      rainbow: current === 'rain' && next === 'sunny',
    }))
    playTownSound('select')
  }

  /** みる ばしょを うつす。 */
  function lookAt(next: ViewCenter) {
    center.current = next
    setAnchor(next)
    scrollToCenter()
  }

  function open3d() {
    primeAudio()
    setFocus3d(tileAtCenter(center.current))
    playTownSound('view')
    vibrate('tap')
  }

  function close3d() {
    returnFocus.current = true
    setFocus3d(null)
    playTownSound('select')
  }

  function openMap() {
    primeAudio()
    setMapOpen(true)
    playTownSound('select')
  }

  function jumpTo(index: number) {
    const origin = tileAtCenter(center.current)
    if (origin !== index) setPreviousPlace(origin)
    focusCursor.current = true
    setMapOpen(false)
    setCursor(index)
    lookAt(centerOfTile(index))
    playTownSound('view')
    vibrate('tap')
  }

  /** 「さいしょから」を きく。せかいは あたらしい たねで つくった かたちを みほんに だす。 */
  function askRestart() {
    primeAudio()
    setRestartTown(map.kind === 'world' ? createMapTown(mapId, randomSeed()) : createMapTown(mapId))
    playTownSound('select')
  }

  /** この ちずを さいしょの まちに もどす（ひとつ もどす で とりけせる）。 */
  function restart() {
    if (!restartTown) return
    const next = restartTown
    setRestartTown(null)
    const nextBoard = remember(next)
    // せかいは かたちが かわるので つくった まちを ほぞんし、てがきの ちずは つづきを けす。
    setSaveFailed(!(map.kind === 'world' ? writeSlot(mapId, next) : clearSlot(mapId)))
    setEffect(null)
    // さいしょから やりなおすので、おおきさの おいわいも やりなおす。
    setBestRank(rankOf(nextBoard.population))
    setCursor(CENTER_INDEX)
    lookAt(START_CENTER)
    playTownSound('erase')
    vibrate('tap')
  }

  function onMapClick(event: MouseEvent<HTMLDivElement>) {
    if (suppressClick.current) { suppressClick.current = false; return }
    const target = (event.target as Element).closest<HTMLElement>('[data-index]')
    if (target) place(Number(target.dataset.index))
  }

  function onMapKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if ((event.ctrlKey || event.metaKey) && !event.altKey) {
      const key = event.key.toLowerCase()
      const redoWithY = key === 'y' && event.ctrlKey && !event.shiftKey
      if (key === 'z' || redoWithY) {
        event.preventDefault()
        stepHistory(event.shiftKey || redoWithY)
        return
      }
    }
    const moves: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }
    const move = moves[event.key]
    if (!move) return
    event.preventDefault()
    const col = Math.max(0, Math.min(COLS - 1, colOf(cursor) + move[0]))
    const row = Math.max(0, Math.min(ROWS - 1, rowOf(cursor) + move[1]))
    focusCursor.current = true
    setCursor(row * COLS + col)
  }

  // マウスでは ドラッグで ちずを うごかす（タッチは ブラウザの スクロールに まかせる）。
  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== 'mouse' || event.button !== 0) return
    drag.current = { x: event.clientX, y: event.clientY, left: event.currentTarget.scrollLeft, top: event.currentTarget.scrollTop, moved: false }
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    const current = drag.current
    if (!current) return
    const dx = event.clientX - current.x
    const dy = event.clientY - current.y
    if (!current.moved && Math.hypot(dx, dy) < 8) return
    current.moved = true
    event.currentTarget.scrollLeft = current.left - dx
    event.currentTarget.scrollTop = current.top - dy
  }

  function onPointerEnd() {
    suppressClick.current = Boolean(drag.current?.moved)
    drag.current = null
  }

  function onScroll() {
    const viewport = viewportRef.current
    if (!viewport || !viewport.scrollWidth || !viewport.scrollHeight) return
    const next = {
      x: (viewport.scrollLeft + viewport.clientWidth / 2) / viewport.scrollWidth,
      y: (viewport.scrollTop + viewport.clientHeight / 2) / viewport.scrollHeight,
    }
    center.current = next
    if (!sameRange(range, visibleRange(next, size.width, size.height, tile))) setAnchor(next)
  }

  const destinations = mapOpen ? boardingParts.flatMap((part) => {
    const stops = town.flatMap((tile, index) =>
      tile.part === part && (tile.anchor === undefined || tile.anchor === index) ? [index] : [])
    const next = stops.find((index) => index > cursor) ?? stops[0]
    if (next === undefined) return []
    const label = partLabel(part) + 'へ'
    return [{ part, next, label: stops.length > 1 ? `つぎの ${label}` : label }]
  }) : []
  const rankInfo = RANKS[rank]
  const toolName = tool === 'erase' ? ERASE_LABEL : findPart(tool)?.label ?? ''
  const toolLabel = isBuildingTool(tool) && scale > 1 ? `${scaleLabel(scale)} ${toolName}` : toolName

  return <>
    <div className={styles.screen} data-night={night} inert={viewing3d} aria-hidden={viewing3d || undefined}>
      <header className={styles.header}>
        <GameBackButton onBack={onBack} ariaLabel="ちずを えらぶ" />
        <h1 className={styles.title}><span className={styles.titleEmoji} aria-hidden="true">{map.emoji} </span>{map.name}</h1>
        <span className={styles.stats} role="img" aria-label={`${rankInfo.label}・${population}にん`}>
          <span className={styles.rankIcon}>{rankInfo.icon}</span>
          <span>👤{population}</span>
        </span>
        <SoundButton sound={sound} onToggle={onToggleSound} />
      </header>

      <div className={styles.mapArea}>
        <div
          className={styles.viewport}
          ref={viewportRef}
          onScroll={onScroll}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerEnd}
          onPointerCancel={onPointerEnd}
        >
          <div
            className={styles.map}
            ref={mapRef}
            // マスの おおきさは グリッドだけに わたす（--tile を ちず ぜんたいに うけつがせると、ズームの たびに ぜんぶの え の スタイルを けいさんしなおす）。
            // ひろい ちずでも かるいよう、えがくのは みえて いる マスだけ（ばしょは グリッドの れつ・ぎょうで きめる）。
            style={{ gridTemplateColumns: `repeat(${COLS}, ${tile}px)`, gridTemplateRows: `repeat(${ROWS}, ${tile}px)` }}
            role="group"
            aria-label={picking ? 'まちの ちず。まねしたい パーツを えらんでね' : `まちの ちず。${toolLabel}を おく ばしょを えらんでね`}
            onClick={onMapClick}
            onKeyDown={onMapKeyDown}
          >
            {shown.map((index) => <TileButton
              key={index}
              index={index}
              view={views[index]}
              tabbable={index === cursor}
              pop={effect?.cells.includes(index) ? effect.stamp : 0}
              dust={Boolean(effect?.cells.includes(index) && effect.dust)}
            />)}
            {!viewing3d && <Vehicles town={town} tile={tile} range={range} />}
            <SharedTileArt keys={artKeys} />
          </div>
        </div>

        {!viewing3d && <WeatherOverlay weather={weather} rainbow={rainbow && !night} />}

        <button type="button" ref={view3dButton} className={styles.view3d} onClick={open3d} aria-label="3Dで みる">
          <span aria-hidden="true">👀</span><span aria-hidden="true" className={styles.view3dText}>3D</span>
        </button>

        <div className={`${styles.mapTools} ${styles.mapToolsLeft}`}>
          <button type="button" onClick={() => stepHistory(false)} disabled={!history.length} aria-label="ひとつ もどす" title="ひとつ もどす（Ctrl / ⌘ + Z）"><span aria-hidden="true">↩</span></button>
          <button type="button" onClick={() => stepHistory(true)} disabled={!future.length} aria-label="ひとつ すすむ" title="ひとつ すすむ（Ctrl / ⌘ + Shift + Z）"><span aria-hidden="true">↪</span></button>
          <button type="button" onClick={askRestart} aria-label="この まちを さいしょから"><span aria-hidden="true">🗑️</span></button>
          <button type="button" onClick={openMap} aria-label="ちずを みる"><span aria-hidden="true">🗺️</span></button>
        </div>
        <div className={styles.mapTools}>
          <button type="button" onClick={() => setPicking((active) => !active)} aria-label="パーツを まねする" title="パーツを まねする" aria-pressed={Boolean(picking)}><span aria-hidden="true">🖌️</span></button>
          <button type="button" onClick={() => changeZoom(1)} disabled={zoom === ZOOM_LEVELS - 1} aria-label="おおきく みる"><span aria-hidden="true">＋</span></button>
          <button type="button" onClick={() => changeZoom(-1)} disabled={zoom === 0} aria-label="ちいさく みる"><span aria-hidden="true">－</span></button>
          <button type="button" onClick={onToggleNight} aria-label={night ? 'ひるに する' : 'よるに する'} aria-pressed={night}><span aria-hidden="true">{night ? '☀️' : '🌙'}</span></button>
          <WeatherButton weather={weather} onClick={changeWeather} />
        </div>

        {picking === 'crossing' && <div className={styles.pickHint} role="group" aria-label="ふみきりの どうぐ"
          onKeyDown={(event) => {
            if (event.key !== 'Escape') return
            event.preventDefault()
            setPicking(true)
            focusMapTile()
          }}>
          <button type="button" autoFocus onClick={() => { chooseTool('road'); focusMapTile() }}>みちを ひく</button>
          <button type="button" onClick={() => { chooseTool('rail'); focusMapTile() }}>せんろを ひく</button>
        </div>}
        {picking === true && <p role="status" className={styles.pickHint}>まねしたい パーツを タップ</p>}
        {saveFailed && <p className={styles.saveFailed} role="status">ほぞん できなかったよ</p>}

        {celebration !== null && <div className={styles.celebrate} role="status">
          <div className={styles.celebrateCard}>
            <span className={styles.celebrateIcon} aria-hidden="true">{RANKS[celebration].icon}</span>
            <span className={styles.celebrateText}>{RANKS[celebration].label}に なった！</span>
            <span className={styles.confetti} aria-hidden="true">🎉✨🎉</span>
          </div>
        </div>}

        {restartTown && <div className={styles.dialogBackdrop}>
          <div className={styles.dialog} role="dialog" aria-modal="true" aria-labelledby="town-reset-title"
            onKeyDown={(event) => { if (event.key === 'Escape') setRestartTown(null) }}>
            <span className={styles.dialogPreview}><TownPreview town={restartTown} /></span>
            <p id="town-reset-title">{map.name}を さいしょから つくる？</p>
            <div className={styles.dialogChoices}>
              <button type="button" ref={firstChoice} onClick={restart}><span aria-hidden="true">🔄</span>さいしょから</button>
              <button type="button" className={styles.cancel} onClick={() => setRestartTown(null)}><span aria-hidden="true">✋</span>やめる</button>
            </div>
          </div>
        </div>}

        {mapOpen && <div className={styles.dialogBackdrop}>
          <div className={styles.dialog} role="dialog" aria-modal="true" aria-labelledby="town-whole-map-title"
            onKeyDown={(event) => { if (event.key === 'Escape') setMapOpen(false) }}>
            <p id="town-whole-map-title">ちず</p>
            <TownMap town={town} range={range} onJump={jumpTo} showTransit={showTransit} />
            {destinations.length > 0 && <label>
              <input type="checkbox" checked={showTransit} onChange={(event) => setShowTransit(event.target.checked)} />
              のりばの めじるし
            </label>}
            <div className={styles.mapDestinations}>
              <button type="button" onClick={() => jumpTo(CENTER_INDEX)}>まんなかへ</button>
              {destinations.map(({ part, next, label }) =>
                <button key={part} type="button" onClick={() => jumpTo(next)}>{label}</button>)}
              {previousPlace !== null && <button type="button" onClick={() => jumpTo(previousPlace)}>まえの ばしょへ</button>}
            </div>
            <button type="button" ref={mapClose} className={styles.cancel} onClick={() => setMapOpen(false)}>とじる</button>
          </div>
        </div>}
      </div>

      <Palette category={category} tool={tool} chosenScale={chosenScale} onFocusMap={focusMapTile} onCategory={chooseCategory} onTool={chooseTool} onScale={chooseScale} />
    </div>

    {focus3d !== null && <Suspense fallback={<p className={styles.loading3d} role="status">じゅんびちゅう…</p>}>
      <Town3D town={town} focus={focus3d} night={night} onToggleNight={onToggleNight} weather={weather} rainbow={rainbow} onChangeWeather={changeWeather} sound={sound} onToggleSound={onToggleSound} onSelectTool={(next, selectedScale) => {
        chooseTool(next)
        if (selectedScale !== undefined) setChosenScale(selectedScale)
        close3d()
      }} onOpenMap={() => {
        setFocus3d(null)
        openMap()
      }} onClose={close3d} />
    </Suspense>}
  </>
}

export default function TownBuilderPlay() {
  const [sound, toggleSound] = useSoundToggle()
  const [night, setNight] = useState(false)
  // まえの ほぞん（ちずが 1つ だった ころ）を「はじめの まち」に うつしてから ちずを えらぶ。
  const [mapId, setMapId] = useState<MapId | null>(() => { migrateLegacySave(); return null })
  const [filters, setFilters] = useState<MapFilters>({ query: '', savedOnly: false })
  const [lastMap, setLastMap] = useState<MapId | null>(null)
  useGameIntroPlaying(mapId !== null)

  function toggleNight() {
    primeAudio()
    setNight((value) => !value)
    playTownSound('select')
  }

  function choose(id: MapId) {
    primeAudio()
    setMapId(id)
    playTownSound('view')
    vibrate('tap')
  }

  function backToMaps() {
    setLastMap(mapId)
    setMapId(null)
    playTownSound('select')
  }

  return <GamePlaySurface>
    {mapId === null
      ? <MapSelect filters={filters} onFilters={setFilters} sound={sound} onToggleSound={toggleSound} focusMap={lastMap} onChoose={choose} />
      : <TownEditor key={mapId} mapId={mapId} night={night} onToggleNight={toggleNight} sound={sound} onToggleSound={toggleSound} onBack={backToMaps} />}
  </GamePlaySurface>
}
