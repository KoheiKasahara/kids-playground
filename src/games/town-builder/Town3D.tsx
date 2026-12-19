import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import GameBackButton from '../../components/GameBackButton'
import { primeAudio } from '../../audio/sound'
import { hasSavedStamp, saveStamp } from './saves'
import { ToolIcon } from './PartArt'
import { isBuilding, partLabel, type BuildingId, type Scale, type ToolId } from './parts'
import { demoGaps, demoKeys, playTownSound } from './sounds'
import { GROUND_LABELS, type Town } from './town'
import { VEHICLE_NAMES, type VehicleKind } from './vehicles'
import { WeatherButton, WeatherOverlay, type Weather } from './TownWeather'
import { createTownScene, type TownPick, type TownSceneHandle, type VehicleCounts } from './three/townScene'
import styles from './Town3D.module.css'

// できた まちを 3D で ながめる がめん。three.js を つかうので ひらいた ときに はじめて よみこむ（React.lazy）。

type Props = {
  town: Town
  /** はじめに ながめる マス（2D で みて いた ばしょ）。 */
  focus: number
  night: boolean
  onToggleNight: () => void
  weather: Weather
  rainbow: boolean
  onChangeWeather: (next: Weather) => void
  sound: boolean
  onToggleSound: () => void
  onSelectTool: (tool: ToolId, scale?: Scale) => void
  onOpenMap: () => void
  onClose: () => void
}

const pianoKeys = [
  ['ド', 'pianoC'], ['レ', 'pianoD'], ['ミ', 'pianoE'], ['ファ', 'pianoF'],
  ['ソ', 'pianoG'], ['ラ', 'pianoA'], ['シ', 'pianoB'], ['高いド', 'pianoHighC'],
] as const

const demoScore = demoKeys.map((note) => {
  const index = pianoKeys.findIndex(([, key]) => key === note)
  return { label: pianoKeys[index][0], shortcut: index + 1 }
})

const mapBoards = new Set<BuildingId>(['town-map-board', 'bus-timetable', 'route-board'])

type Status = 'loading' | 'ready' | 'error'

function prefersReducedMotion(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
}

function pickLabel(pick: TownPick): string {
  if (pick.kind === 'vehicle') return VEHICLE_NAMES[pick.vehicle][1]
  if (pick.kind === 'ground') return GROUND_LABELS[pick.ground]
  const name = partLabel(pick.part)
  return pick.bridge ? `${name}の はし` : name
}

function PickIcon({ pick }: { pick: TownPick }) {
  if (pick.kind === 'vehicle') return <span className={styles.bubbleEmoji} aria-hidden="true">{VEHICLE_NAMES[pick.vehicle][0]}</span>
  if (pick.kind === 'ground') return <ToolIcon tool={pick.ground} />
  return <ToolIcon tool={pick.part === 'crossing' ? 'rail' : pick.part} />
}

const appleBasketCapacity = 3

function OrchardJuice({ apples, onPress }: { apples: number; onPress: () => void }) {
  const [served, setServed] = useState(false)
  if (served) return <span>🍎 しぼりたての りんごジュースが できたよ！</span>
  return <>
    <span>りんごを {appleBasketCapacity}こ あつめよう（{apples} / {appleBasketCapacity}）</span>
    <button type="button" disabled={apples < appleBasketCapacity} onClick={() => {
      onPress()
      setServed(true)
    }}>ジュースを しぼる</button>
  </>
}

const bentoMenu = [
  { name: 'おにぎりべんとう', contents: '🍙 おにぎりと たまごやき' },
  { name: 'おさかなべんとう', contents: '🍱 やきざかなと ごはん' },
] as const

const ticketStops = [
  { name: 'うみべ', stamp: '🐚 かいがら' },
  { name: 'はなぞの', stamp: '🌷 チューリップ' },
  { name: 'やまのうえ', stamp: '⛰️ やま' },
]

const stampPages = [
  { stamp: '🚂 きしゃ', hint: 'きっぷを もたずに おしてみよう' },
  ...ticketStops.map(({ name, stamp }) => ({ stamp, hint: `${name} ゆきの きっぷで おしてみよう` })),
]

function StationStamp({ ticket, onStamp }: { ticket: string; onStamp: (stamp: string) => void }) {
  const [stamped, setStamped] = useState(false)
  const stop = ticketStops.find(({ name }) => name === ticket)
  if (stamped) return <span className={styles.trainTicket}>
    {stop ? `${stop.name} ゆき ${stop.stamp}の スタンプ！` : '🚂 きねんきっぷに きしゃの スタンプ！'}
  </span>
  return <button type="button" onClick={() => {
    primeAudio()
    playTownSound('select')
    onStamp(stop?.stamp ?? '🚂 きしゃ')
    setStamped(true)
  }}>きねんきっぷに スタンプを おす</button>
}

function TicketMachine({ stamps, onIssue }: { stamps: readonly string[]; onIssue: (stop: string) => void }) {
  const [destination, setDestination] = useState('')
  if (destination) return <>
    <span className={styles.trainTicket}>🎫 {destination} ゆき きっぷ 1まい</span>
    <button type="button" onClick={() => setDestination('')}>ほかの きっぷを えらぶ</button>
  </>
  return <>
    <span>どこゆきの きっぷに する？</span>
    {ticketStops.map(({ name: stop, stamp }) => <button key={stop} type="button" aria-label={stop + ' ゆき'}
      aria-describedby={'stamp-' + stop} onClick={() => {
      primeAudio()
      playTownSound('select')
      onIssue(stop)
      setDestination(stop)
    }}>{stop} ゆき<small className={styles.ticketStampStatus} id={'stamp-' + stop}>
      {stamps.includes(stamp) ? stamp + ' あつめたよ' : 'スタンプは まだ'}
    </small></button>)}
  </>
}

function TicketGate({ ticket, onUse, onBoard }: { ticket: string; onUse: () => void; onBoard?: () => void }) {
  const [accepted, setAccepted] = useState('')
  if (accepted) return <>
    <span>{accepted} ゆきの きっぷを とおしたよ！</span>
    {onBoard && <button type="button" onClick={onBoard}>かいさつから でんしゃに のる</button>}
  </>
  if (!ticket) return <span>けんばいきで きっぷを えらんでね。</span>
  return <button type="button" onClick={() => {
    primeAudio()
    playTownSound('select')
    setAccepted(ticket)
    onUse()
  }}>{ticket} ゆきの きっぷを とおす</button>
}

const lostItems = [
  { item: 'ぼうし', clue: 'あたまに かぶる ものを わすれたよ。' },
  { item: 'かさ', clue: 'あめの ひに ひらく ものを わすれたよ。' },
]

function LostPropertyBox() {
  const [returned, setReturned] = useState(0)
  const [retry, setRetry] = useState(false)
  if (returned === lostItems.length) return <>
    <span>ふたりに わすれものを かえせたよ！</span>
    <button type="button" onClick={() => setReturned(0)}>もういちど あそぶ</button>
  </>
  const request = lostItems[returned]
  return <>
    <span>{request.clue}</span>
    {lostItems.map(({ item }) => <button key={item} type="button" onClick={() => {
      const matches = request.item === item
      setRetry(!matches)
      if (matches) {
        primeAudio()
        playTownSound('select')
        setReturned(returned + 1)
      }
    }}>{item}を わたす</button>)}
    {retry && <span>ほかの ものを みてみよう。</span>}
  </>
}

const storyPages = [
  ['🐦🌱', 'ことりが みちばたに たねを おとしました。'],
  ['🌧️🌱', 'ぽつぽつ、あめ。たねから めが でました。'],
  ['🌻🐦', 'おおきな ひまわり！ ことりが たねを たべに きました。'],
] as const

function BookshopStory({ onPlant }: { onPlant: () => void }) {
  const [page, setPage] = useState<number | null>(null)
  if (page === null) return <button type="button" onClick={() => setPage(0)}>えほんを よむ</button>
  const [picture, text] = storyPages[page]
  return <>
    <span className={styles.storyPage}><span aria-hidden="true">{picture}</span>{text}<small>{page + 1} / {storyPages.length}</small></span>
    <button type="button" disabled={page === 0} onClick={() => setPage(page - 1)}>まえの ページ</button>
    <button type="button" disabled={page === storyPages.length - 1} onClick={() => setPage(page + 1)}>つぎの ページ</button>
    {page === storyPages.length - 1 && <button type="button" onClick={onPlant}>ひまわりを うえる</button>}
    <button type="button" onClick={() => setPage(null)}>えほんを とじる</button>
  </>
}

const emaWishes = ['はなが いっぱい さきますように', 'みんなが げんきで いますように', 'ほしが きれいに みえますように']

function EmaRack() {
  const [wish, setWish] = useState('')
  return wish ? <>
    <span className={styles.emaPlaque}>{wish}</span>
    <button type="button" onClick={() => setWish('')}>えらびなおす</button>
  </> : <>
    <span>えまに かく おねがいは？</span>
    {emaWishes.map((message) => <button key={message} type="button" onClick={() => {
      primeAudio()
      playTownSound('select')
      setWish(message)
    }}>{message}</button>)}
  </>
}

const fortunes = [
  'だいきち！ まちに はなが さきそう。',
  'ちゅうきち！ さんぽで すてきな けしきに であえそう。',
  'しょうきち！ あたらしい みちが みつかりそう。',
]

function ShrineFortune() {
  const [fortune, setFortune] = useState('')
  return <>
    <button type="button" onClick={() => {
      primeAudio()
      playTownSound('select')
      const choices = fortunes.filter((message) => message !== fortune)
      setFortune(choices[Math.floor(Math.random() * choices.length)])
    }}>おみくじを ひく</button>
    {fortune && <span>{fortune}</span>}
  </>
}

const syrups = [
  ['いちご', '#e56578'], ['メロン', '#69bc84'], ['レモン', '#e4bf47'],
] as const

function ShavedIce() {
  const [flavor, setFlavor] = useState<(typeof syrups)[number] | null>(null)
  return <>
    {syrups.map((syrup) => <button key={syrup[0]} type="button" aria-pressed={flavor === syrup}
      onClick={() => {
        primeAudio()
        playTownSound('water')
        setFlavor(syrup)
      }}>{syrup[0]}を かける</button>)}
    {flavor && <span><svg width="36" height="32" viewBox="0 0 36 32" aria-hidden="true">
      <path d="M4 20Q2 12 9 11Q10 4 17 5Q24 1 27 10Q33 11 32 20Z" fill={flavor[1]} />
      <path d="M2 19H34L26 29H10Z" fill="#89c7dc" />
    </svg>{flavor[0]}の かきごおりが できた！</span>}
  </>
}

const yoyoColors = ['🔴 あか', '🟡 きいろ', '🟣 むらさき'] as const

function YoyoFishing() {
  const [catchCount, setCatchCount] = useState(0)
  return <>
    <button type="button" onClick={() => {
      primeAudio()
      playTownSound('water')
      setCatchCount((count) => count + 1)
    }}>ヨーヨーを つる</button>
    {catchCount > 0 && <span>{yoyoColors[(catchCount - 1) % yoyoColors.length]}の ヨーヨーが つれた！（{catchCount}こ）</span>}
  </>
}

export default function Town3D({ town, focus, night, onToggleNight, weather, rainbow, onChangeWeather, sound, onToggleSound, onSelectTool, onOpenMap, onClose }: Props) {
  const [stamps, setStamps] = useState(() => stampPages.map(({ stamp }) => stamp).filter(hasSavedStamp))
  const [apples, setApples] = useState(0)
  const [bento, setBento] = useState<(typeof bentoMenu)[number] | null>(null)
  const [bentoOpen, setBentoOpen] = useState(false)
  const [ticket, setTicket] = useState('')
  const [showPianoScore, setShowPianoScore] = useState(false)
  const scoreList = useRef<HTMLOListElement>(null)
  const pianoKeyboard = useRef<HTMLDivElement>(null)
  const host = useRef<HTMLDivElement>(null)
  const handle = useRef<TownSceneHandle | null>(null)
  const initialNight = useRef(night)
  const initialFocus = useRef(focus)
  const [status, setStatus] = useState<Status>('loading')
  const [counts, setCounts] = useState<VehicleCounts>({ car: 0, train: 0 })
  const [tour, setTour] = useState(() => !prefersReducedMotion())
  const [riding, setRiding] = useState<VehicleKind | null>(null)
  const [picked, setPicked] = useState<{ pick: TownPick; stamp: number } | null>(null)

  useEffect(() => {
    const element = host.current
    if (!element) return undefined
    const scene = createTownScene(element, town, initialNight.current, {
      ready: (next) => {
        setCounts(next)
        setStatus('ready')
      },
      error: () => setStatus('error'),
      tour: setTour,
      pick: (pick) => {
        setPicked((previous) => ({ pick, stamp: (previous?.stamp ?? 0) + 1 }))
        playTownSound('select')
      },
    }, initialFocus.current)
    handle.current = scene
    element.focus({ preventScroll: true })
    return () => {
      handle.current = null
      scene.dispose()
    }
  }, [town])

  useEffect(() => {
    handle.current?.setNight(night)
  }, [night, town])

  useEffect(() => {
    handle.current?.setWeather(weather)
  }, [weather, town])

  const vehicle = picked?.pick.kind === 'vehicle' ? picked.pick : null
  const pickedGround = picked?.pick.kind === 'ground' ? picked.pick.ground : null

  const building = picked?.pick.kind === 'part' && isBuilding(picked.pick.part)
    ? { id: picked.pick.part, scale: picked.pick.scale } : null

  const network = picked?.pick.kind === 'part' ? picked.pick.part : null

  function press(action: () => void) {
    primeAudio()
    action()
  }

  function playDemo(kind: keyof typeof demoGaps) {
    const demoGap = demoGaps[kind]
    press(() => playTownSound(kind))
    demoKeys.forEach((note, index) => {
      const key = pianoKeyboard.current?.querySelector<HTMLButtonElement>(`[data-note="${note}"]`)
      const timing = { delay: index * demoGap * 1000, duration: demoGap * 900 }
      const frames = [{ backgroundColor: '#b4d9cf' }, { backgroundColor: '#b4d9cf' }]
      key?.animate?.(frames, timing)
      scoreList.current?.children[index]?.animate?.(frames, timing)
    })
  }

  function toggleTour() {
    press(() => {
      const next = !tour
      setTour(next)
      handle.current?.setTour(next)
      playTownSound('select')
    })
  }

  function board(kind: VehicleKind, id?: number) {
    press(() => {
      if (!handle.current?.ride(kind, id)) return
      setPicked(null)
      setRiding(kind)
      playTownSound('ride')
    })
  }

  function land() {
    press(() => {
      handle.current?.land()
      setRiding(null)
      playTownSound('select')
    })
  }

  function launchFireworks() {
    press(() => {
      if (handle.current?.fireworks()) playTownSound('grow')
    })
  }

  function turn(step: number) {
    press(() => {
      handle.current?.turn(step)
      playTownSound('select')
    })
  }

  function zoom(step: number) {
    press(() => {
      handle.current?.zoom(step)
      playTownSound('select')
    })
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape') {
      event.preventDefault()
      onClose()
      return
    }
    if ((building?.id === 'street-piano' || building?.id === 'taiko') && sound && /^[1-8]$/.test(event.key)
      && !event.repeat && !event.nativeEvent.isComposing && !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey) {
      const key = event.currentTarget.querySelector<HTMLButtonElement>(`[aria-keyshortcuts="${event.key}"]`)
      if (!key) return
      event.preventDefault()
      key.click()
      return
    }
    if (event.target !== host.current || riding) return
    const actions: Record<string, () => void> = {
      ArrowLeft: () => handle.current?.turn(-1),
      ArrowRight: () => handle.current?.turn(1),
      ArrowUp: () => handle.current?.zoom(1),
      ArrowDown: () => handle.current?.zoom(-1),
      '+': () => handle.current?.zoom(1),
      '-': () => handle.current?.zoom(-1),
    }
    const action = actions[event.key]
    if (!action) return
    event.preventDefault()
    action()
  }

  const ready = status === 'ready'

  const mealControls = bento && (bentoOpen ? <>
          <span>{bento.contents}</span>
          <button type="button" onClick={() => setBento(null)}>ごちそうさま</button>
        </> : <button type="button" onClick={() => setBentoOpen(true)}>{bento.name}を あける</button>)

  let nightActionLabel: string | undefined
  if (building?.id === 'lighthouse') nightActionLabel = night ? 'ひるに もどす' : 'よるの うみを みる'
  if (building?.id === 'festival-lantern') nightActionLabel = night ? 'ひるに もどす' : 'よまつりを みる'
  if (building?.id === 'star-chart' && !night) nightActionLabel = 'ほしぞらを みる'

  return <div className={styles.overlay} data-night={night} role="dialog" aria-modal="true" aria-labelledby="town-3d-title" onKeyDown={onKeyDown}>
    <header className={styles.header}>
      <GameBackButton onBack={onClose} ariaLabel="まちづくりに もどる" />
      <h2 id="town-3d-title" className={styles.title}>3Dで みる</h2>
      <button type="button" className={styles.iconButton} onClick={() => press(onToggleNight)} aria-label={night ? 'ひるに する' : 'よるに する'} aria-pressed={night}>
        <span aria-hidden="true">{night ? '☀️' : '🌙'}</span>
      </button>
      <WeatherButton weather={weather} onClick={onChangeWeather} className={styles.iconButton} />
      <button type="button" className={styles.iconButton} onClick={onToggleSound} aria-label="おと" aria-pressed={sound}>
        <span aria-hidden="true">{sound ? '🔊' : '🔇'}</span>
      </button>
    </header>

    <div className={styles.stage}>
      <div
        ref={host}
        className={styles.canvas}
        role="group"
        tabIndex={0}
        aria-label="3Dの まち。ゆびで うごかすと まわるよ。2ほんゆびで ずらしたり ちかづいたり できるよ"
      />
      {ready && <WeatherOverlay weather={weather} rainbow={rainbow && !night} />}
      {ready && night && <button type="button" className={styles.fireworks} onClick={launchFireworks}>
        <span aria-hidden="true">🎆 </span>はなび
      </button>}
      {status === 'loading' && <p className={styles.message} role="status">じゅんびちゅう…</p>}
      {status === 'error' && <div className={styles.message} role="alert">
        <p>3Dで みられなかったよ</p>
        <button type="button" onClick={onClose}>まちづくりに もどる</button>
      </div>}
      {picked && <div key={picked.stamp} className={`${styles.bubble} ${styles.actionBubble}`} role="status">
        <PickIcon pick={picked.pick} />
        <span>{pickLabel(picked.pick)}</span>
        {pickedGround && <button type="button" onClick={() => onSelectTool(pickedGround)}>これで ぬる</button>}
        {building && mapBoards.has(building.id) && <button type="button" onClick={onOpenMap}>まちの ちずを ひらく</button>}
        {building?.id === 'street-piano' && <button type="button" aria-expanded={showPianoScore}
          onClick={() => setShowPianoScore((shown) => !shown)}>
          {showPianoScore ? 'がくふを とじる' : 'がくふを みる'}
        </button>}
        {(building?.id === 'music-stand' || (building?.id === 'street-piano' && showPianoScore)) && <ol ref={scoreList} className={styles.demoScore} aria-label="ピアノの おてほん">
          {demoScore.map(({ label, shortcut }, index) => <li key={index}>{label}<kbd>{shortcut}</kbd></li>)}
        </ol>}
        {building?.id === 'street-piano' && <div ref={pianoKeyboard} className={styles.pianoKeys} role="group" aria-label="ピアノの けんばん">
          {pianoKeys.map(([label, note], index) => <button key={note} type="button" disabled={!sound}
            data-note={note} aria-keyshortcuts={String(index + 1)} onClick={(event) => {
              press(() => playTownSound(note))
              event.currentTarget.animate?.([{ backgroundColor: '#b4d9cf' }, { backgroundColor: '#b4d9cf' }], 280)
            }}>
            {label}<kbd aria-hidden="true">{index + 1}</kbd>
          </button>)}
        </div>}
        {(building?.id === 'music-shop' || building?.id === 'street-piano') && <button type="button" disabled={!sound}
          onClick={() => playDemo('melody')}>メロディーを きく</button>}
        {building?.id === 'street-piano' && <button type="button" disabled={!sound}
          onClick={() => playDemo('slowMelody')}>ゆっくり きく</button>}
        {building?.id === 'ticket-gate' && <TicketGate ticket={ticket} onUse={() => setTicket('')}
          onBoard={counts.train > 0 ? () => board('train') : undefined} />}
        {building?.id === 'station-stamp' && <StationStamp ticket={ticket} onStamp={(stamp) => {
          saveStamp(stamp)
          setStamps((album) => album.includes(stamp) ? album : [...album, stamp])
        }} />}
        {(building?.id === 'station-stamp' || building?.id === 'stamp-board') && <details className={styles.stampAlbum}>
          <summary>スタンプちょう（{stamps.length} / {stampPages.length}）</summary>
          <ul>{stampPages.map(({ stamp, hint }) => <li key={stamp}>
            {stamps.includes(stamp) ? stamp : hint}
          </li>)}</ul>
          {building.id === 'station-stamp' && stamps.length === stampPages.length && <button type="button" onClick={() => onSelectTool('stamp-board', 1)}>きねんかんばんを おく</button>}
        </details>}
        {building?.id === 'ticket-machine' && <TicketMachine stamps={stamps} onIssue={setTicket} />}
        {building?.id === 'lost-property-box' && <LostPropertyBox />}
        {building?.id === 'picnic-table' && mealControls}
        {building?.id === 'apple-juice-stand' && <OrchardJuice apples={apples} onPress={() => {
          setApples(0)
          press(() => playTownSound('water'))
        }} />}
        {(building?.id === 'apple-tree' || building?.id === 'apple-basket') && <>
          <span>かごの りんご {apples} / {appleBasketCapacity}こ</span>
          {building.id === 'apple-tree' && <button type="button" disabled={apples >= appleBasketCapacity}
            onClick={() => setApples((count) => Math.min(appleBasketCapacity, count + 1))}>りんごを つむ</button>}
          {apples === appleBasketCapacity && <button type="button"
            onClick={() => onSelectTool('apple-basket', 1)}>りんごの かごを おく</button>}
        </>}
        {building?.id === 'ekiben-stall' && <>
          {bentoMenu.map((meal) => <button key={meal.name} type="button" onClick={() => {
            setBento(meal)
            setBentoOpen(false)
          }}>{meal.name}を もらう</button>)}
          {bento && <span>{bento.name}を もったよ。でんしゃか ピクニックテーブルで あけよう！</span>}
        </>}
        {building?.id === 'bookshop' && <BookshopStory onPlant={() => onSelectTool('sunflower-bed', 1)} />}
        {building?.id === 'ema-rack' && <EmaRack />}
        {building?.id === 'shrine' && <ShrineFortune />}
        {building?.id === 'shaved-ice' && <ShavedIce />}
        {building?.id === 'yoyo-fishing' && <YoyoFishing />}
        {building?.id === 'sandcastle' && <button type="button"
          onClick={() => onSelectTool('sand-flag', 1)}>はたつき すなやまを つくる</button>}
        {building?.id === 'sailboat' && <button type="button"
          onClick={() => onSelectTool('buoy', 1)}>めじるしの ブイを おく</button>}
        {building?.id === 'floating-dock' && <button type="button"
          onClick={() => onSelectTool('sailboat', 1)}>ヨットを うかべる</button>}
        {building?.id === 'windsock' && <button type="button"
          onClick={() => onSelectTool('beach-kite', 1)}>たこを あげる</button>}
        {building?.id === 'beach-pail' && <button type="button"
          onClick={() => onSelectTool('sandcastle', 1)}>すなの おしろを つくる</button>}
        {building?.id === 'harbor-bell' && <button type="button" disabled={!sound}
          onClick={() => press(() => playTownSound('bell'))}>かねを ならす</button>}
        {building?.id === 'seashell' && <button type="button" disabled={!sound}
          onClick={() => press(() => playTownSound('surf'))}>なみの おとを きく</button>}
        {building?.id === 'taiko' && <>
          <button type="button" aria-keyshortcuts="1" disabled={!sound} onClick={() => press(() => playTownSound('drum'))}>たいこを たたく <kbd aria-hidden="true">1</kbd></button>
          <button type="button" aria-keyshortcuts="2" disabled={!sound} onClick={() => press(() => playTownSound('drumRim'))}>ふちを たたく <kbd aria-hidden="true">2</kbd></button>
        </>}
        {nightActionLabel && <button type="button" onClick={() => {
          press(onToggleNight)
          setPicked(null)
          host.current?.focus({ preventScroll: true })
        }}>{nightActionLabel}</button>}
        {building && <button type="button" onClick={() => onSelectTool(building.id, building.scale)}>これを おく</button>}
        {(network === 'road' || network === 'crossing') && <button type="button" onClick={() => onSelectTool('road')}>みちを ひく</button>}
        {(network === 'rail' || network === 'crossing') && <button type="button" onClick={() => onSelectTool('rail')}>せんろを ひく</button>}
        {vehicle && <button type="button" onClick={() => board(vehicle.vehicle, vehicle.id)}>これに のる</button>}
        <button type="button" aria-label="ふきだしを とじる" onClick={() => {
          setPicked(null)
          host.current?.focus({ preventScroll: true })
        }}>×</button>
      </div>}
      {riding === 'train' && bento && !picked && <div className={`${styles.bubble} ${styles.actionBubble}`} role="status">
        {mealControls}
      </div>}
      {ready && riding === null && <div className={styles.viewTools} role="group" aria-label="みかたを かえる">
        <button type="button" onClick={() => zoom(1)} aria-label="ちかづく"><span aria-hidden="true">＋</span></button>
        <button type="button" onClick={() => zoom(-1)} aria-label="はなれる"><span aria-hidden="true">－</span></button>
        <button type="button" onClick={() => turn(-1)} aria-label="ひだりに まわす"><span aria-hidden="true">↺</span></button>
        <button type="button" onClick={() => turn(1)} aria-label="みぎに まわす"><span aria-hidden="true">↻</span></button>
      </div>}
    </div>

    {ready && <nav className={styles.bar} aria-label="ながめかた">
      {riding === null
        ? <button type="button" className={styles.barButton} onClick={toggleTour} aria-label="ぐるっと まわる" aria-pressed={tour}>
          <span aria-hidden="true">🔄</span>
        </button>
        : <button type="button" className={styles.barButton} onClick={land} aria-label="そらから みる">
          <span aria-hidden="true">🎈</span>
        </button>}
      {(Object.keys(VEHICLE_NAMES) as VehicleKind[]).map((kind) => {
        if (!counts[kind] && kind !== 'car' && kind !== 'train') return null
        const [icon, name] = VEHICLE_NAMES[kind]
        const aboard = riding === kind
        const canSwitch = aboard && (counts[kind] ?? 0) > 1
        const label = canSwitch ? `つぎの ${name}に のる` : aboard ? `${name}に のっている` : `${name}に のる`
        return <button key={kind} type="button" className={styles.barButton} onClick={() => board(kind)}
          disabled={!counts[kind] || (aboard && !canSwitch)} aria-label={label} aria-pressed={aboard}>
          <span aria-hidden="true">{icon}</span>
          {aboard && <small className={styles.rideLabel}>{canSwitch ? 'つぎへ' : 'のっている'}</small>}
        </button>
      })}
    </nav>}
  </div>
}
