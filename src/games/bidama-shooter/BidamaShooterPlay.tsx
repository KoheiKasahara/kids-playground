import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent, type PointerEvent } from 'react'
import GameBackButton from '../../components/GameBackButton'
import GamePlaySurface from '../../components/GamePlaySurface'
import StageClearBadge from '../../components/StageClearBadge'
import { useGameIntroPlaying } from '../../components/gameIntroState'
import { primeAudio } from '../../audio/sound'
import { useSoundToggle } from '../../audio/useSoundToggle'
import { observeGameActivity } from '../../utils/gameActivity'
import { vibrate } from '../../utils/haptics'
import { angleToward, canShoot, clampAngle, coolDown, createRapid, isFever, press, START_ANGLE } from './rapid'
import { LEVELS, starsFor, targetCount } from './levels'
import { createFx, drawScene, makeView, spawnFx, toWorld, updateFx, type View } from './render'
import { readProgress, recordStars, type BidamaProgress } from './progress'
import { createGame, predictPath, type Game, type GameState } from './world'
import { playClearSound, playDownSound, playFailSound, playFeverSound, playHitSound, playShootSound } from './sounds'
import styles from './BidamaShooterPlay.module.css'

const TITLE = 'ビーだまシューター'
const FRAME_MS = 1000 / 60
/** クリア・ざんねんの カードを だすまでの ま。 */
const RESULT_DELAY = 30
/** けっかの カードを だしてから この フレーム数 たったら、うごきを とめて 電池を まもる。 */
const REST_AFTER_RESULT = 150
/** 1フレームで ならす ぶつかる音の かず。いっきに くずれても 音が われない。 */
const HIT_SOUNDS_PER_FRAME = 2
/** やじるしキー 1かいで かわる かくど。 */
const KEY_ANGLE_STEP = 3
/** ゲージの みため（画面の 文字）を かえる きざみ。 */
const HEAT_STEPS = 5

// かみふぶきは 毎回 同じ ばらつきで ふらせる（テストでも ゆれない）。
const CONFETTI: CSSProperties[] = Array.from({ length: 24 }, (_, i) => {
  const r = (n: number) => { const x = Math.sin(i * 12.9898 + n * 78.233) * 43758.5453; return x - Math.floor(x) }
  return { left: `${r(1) * 100}%`, background: `hsl(${Math.round(r(2) * 360)} 90% 62%)`, animationDuration: `${1.8 + r(3) * 1.6}s`, animationDelay: `${-r(4) * 3}s`, width: `${6 + r(5) * 6}px` }
})

type Hud = { state: GameState; left: number; standing: number; used: number; heat: number }
type Result = { kind: 'clear'; stars: number; used: number } | { kind: 'fail'; standing: number }

function reducedMotionQuery() {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
}

/** ゲージを HEAT_STEPS だんかいに まるめる（毎フレーム 画面を かきかえない）。 */
const heatStep = (heat: number) => Math.round(heat * HEAT_STEPS) / HEAT_STEPS

function Stage({ index, onExit, onRetry, onNext }: { index: number; onExit: () => void; onRetry: () => void; onNext: () => void }) {
  useGameIntroPlaying(true)
  const level = LEVELS[index]
  const [sound, toggleSound] = useSoundToggle()
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const gameRef = useRef<Game | null>(null)
  const viewRef = useRef<View | null>(null)
  const angleRef = useRef(START_ANGLE)
  const rapidRef = useRef(createRapid())
  const aimPointer = useRef<number | null>(null)
  const pathDirty = useRef(true)
  const pressRef = useRef(0)
  const activeRef = useRef(true)
  const [hud, setHud] = useState<Hud>(() => ({ state: 'play', left: level.marbles, standing: targetCount(level), used: 0, heat: 0 }))
  const [result, setResult] = useState<Result | null>(null)

  useEffect(() => {
    const game = createGame(level)
    gameRef.current = game
    rapidRef.current = createRapid()
    const fx = createFx()
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d') ?? null
    const reducedMotion = reducedMotionQuery()
    let size = { w: 800, h: 600, dpr: 1 }
    let resting = false
    let path: { x: number; y: number }[] = []
    let pathHeat = -1
    const measure = () => {
      if (!canvas) return
      const box = canvas.getBoundingClientRect()
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      size = { w: box.width || 800, h: box.height || 600, dpr }
      canvas.width = Math.round(size.w * dpr)
      canvas.height = Math.round(size.h * dpr)
      viewRef.current = makeView(size.w, size.h)
      // とまった あとでも 大きさが かわったら かきなおす（canvasは 大きさを かえると きえる）。
      if (resting) draw()
    }
    measure()
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null
    if (canvas) observer?.observe(canvas)
    window.addEventListener('resize', measure)
    const stopActivity = observeGameActivity(active => {
      activeRef.current = active
      if (!active) aimPointer.current = null
    })

    let frame = 0, previous = 0, accumulator = 0, time = 0
    let resultTimer = -1
    let restTimer = -1
    let lastHud: Hud = { state: game.state, left: game.left, standing: game.standing, used: game.used, heat: 0 }
    let lastState = game.state

    function draw() {
      const view = viewRef.current
      if (!ctx || !view) return
      const loaded = game.state === 'play' && game.left > 0
      const heat = rapidRef.current.heat
      // みちすじは ねらいか ゲージが かわった ときだけ けいさんしなおす。
      if (loaded && (pathDirty.current || Math.abs(heat - pathHeat) > .05)) {
        pathDirty.current = false
        pathHeat = heat
        path = predictPath(angleRef.current, heat)
      }
      drawScene(ctx, {
        view, dpr: size.dpr, time,
        targets: game.targets, blocks: game.blocks, fixtures: game.fixtures,
        marbles: game.marbles.map(m => ({ x: m.body.position.x, y: m.body.position.y, angle: m.body.angle })),
        loaded, angle: angleRef.current, heat, path: loaded ? path : [], press: pressRef.current, fx,
      })
    }

    function tick(now: number) {
      const elapsed = previous ? Math.min(100, now - previous) : 0
      previous = now
      let frames = 0
      if (activeRef.current && !document.hidden) {
        accumulator += elapsed
        while (accumulator >= FRAME_MS && frames < 6) {
          game.step()
          updateFx(fx)
          rapidRef.current = coolDown(rapidRef.current)
          pressRef.current = Math.max(0, pressRef.current - .15)
          accumulator -= FRAME_MS
          frames++
        }
        if (frames === 6) accumulator = 0
      }
      time += frames / 60
      let hits = 0
      for (const event of game.drainEvents()) {
        if (event.type === 'hit' && ++hits > HIT_SOUNDS_PER_FRAME) continue
        spawnFx(fx, event, reducedMotion)
        if (event.type === 'shoot') playShootSound(event.power)
        else if (event.type === 'hit') playHitSound(event.material, event.strength)
        else if (event.type === 'down') { playDownSound(); vibrate('impact') }
      }
      if (game.state !== lastState) {
        if (game.state === 'clear' || game.state === 'fail') resultTimer = RESULT_DELAY
        lastState = game.state
      }
      if (resultTimer > 0) {
        resultTimer -= frames
        if (resultTimer <= 0) {
          resultTimer = -1
          if (game.state === 'clear') {
            const stars = starsFor(level, game.used)
            recordStars(index, stars)
            playClearSound()
            vibrate('celebrate')
            setResult({ kind: 'clear', stars, used: game.used })
          } else {
            playFailSound()
            setResult({ kind: 'fail', standing: game.standing })
          }
          restTimer = REST_AFTER_RESULT
        }
      }
      draw()
      const heat = heatStep(rapidRef.current.heat)
      if (lastHud.state !== game.state || lastHud.left !== game.left || lastHud.standing !== game.standing || lastHud.used !== game.used || lastHud.heat !== heat) {
        lastHud = { state: game.state, left: game.left, standing: game.standing, used: game.used, heat }
        setHud(lastHud)
      }
      if (restTimer > 0 && (restTimer -= frames) <= 0) { resting = true; return }
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(frame)
      observer?.disconnect()
      window.removeEventListener('resize', measure)
      stopActivity()
      game.destroy()
      gameRef.current = null
    }
  }, [level, index])

  /** ポン！ボタン。おすたびに 1ぱつ。つづけて おすほど つよく なる。 */
  function fire() {
    const game = gameRef.current
    if (!game || !activeRef.current || game.state !== 'play' || !canShoot(rapidRef.current)) return
    const before = rapidRef.current.heat
    const shot = press(rapidRef.current)
    if (!game.fire(angleRef.current, shot.power)) return
    rapidRef.current = shot.rapid
    pressRef.current = 1
    vibrate('tap')
    if (isFever(shot.rapid.heat) && !isFever(before)) { playFeverSound(); vibrate('success') }
  }

  function fireDown(event: PointerEvent<HTMLButtonElement>) {
    if (!event.isPrimary && event.pointerType === 'mouse') return
    event.preventDefault()
    primeAudio()
    fire()
  }

  /** キーボードで ボタンを おした とき（ゆびや マウスは fireDown で うつ）。 */
  function fireClick(event: MouseEvent<HTMLButtonElement>) {
    if (event.detail === 0) fire()
  }

  function aimAt(event: PointerEvent<HTMLCanvasElement>) {
    const view = viewRef.current
    if (!view) return
    const box = event.currentTarget.getBoundingClientRect()
    angleRef.current = angleToward(toWorld(view, event.clientX - box.left, event.clientY - box.top))
    pathDirty.current = true
  }

  function down(event: PointerEvent<HTMLCanvasElement>) {
    if (!event.isPrimary || event.button !== 0 || aimPointer.current !== null) return
    event.preventDefault()
    primeAudio()
    aimPointer.current = event.pointerId
    event.currentTarget.setPointerCapture?.(event.pointerId)
    aimAt(event)
  }

  function move(event: PointerEvent<HTMLCanvasElement>) {
    if (aimPointer.current !== event.pointerId) return
    event.preventDefault()
    aimAt(event)
  }

  function up(event: PointerEvent<HTMLCanvasElement>) {
    if (aimPointer.current !== event.pointerId) return
    aimPointer.current = null
    if (event.currentTarget.hasPointerCapture?.(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId)
  }

  function keyDown(event: KeyboardEvent<HTMLCanvasElement>) {
    if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault()
      primeAudio()
      // おしっぱなしの くりかえしでは うたない（れんだで うつ）。
      if (!event.repeat) fire()
      return
    }
    const step = event.key === 'ArrowUp' ? KEY_ANGLE_STEP : event.key === 'ArrowDown' ? -KEY_ANGLE_STEP : 0
    if (!step) return
    event.preventDefault()
    angleRef.current = clampAngle(angleRef.current + step)
    pathDirty.current = true
  }

  const fever = isFever(hud.heat)
  const hint = hud.state === 'play' && hud.used === 0 ? level.hint : fever && hud.state === 'play' ? 'フィーバー！' : ''
  return <GamePlaySurface><main className={styles.play}>
    <h1 className={styles.srOnly}>{TITLE}</h1>
    <GameBackButton onBack={onExit} />
    <canvas ref={canvasRef} className={styles.canvas} tabIndex={0}
      aria-label={`ステージ ${index + 1} ${level.name}。がめんを なぞって ねらい、ポン！ボタンを おすと ビーだまが とぶよ。やじるしキーで ねらって、スペースを れんだしても うてるよ`}
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onLostPointerCapture={up}
      onKeyDown={keyDown} />
    <div className={styles.hud}>
      <div className={styles.levelTag}><span className={styles.levelNumber}>{index + 1}</span><span className={styles.levelName}>{level.name}</span></div>
      <div className={styles.stats}>
        <span className={styles.stat} aria-label={`のこりの まと ${hud.standing}こ`}><span aria-hidden="true">🎯</span>×{hud.standing}</span>
        <span className={styles.stat} aria-label={`のこりの ビーだま ${hud.left}こ`}><span className={styles.marbleDot} />×{hud.left}</span>
      </div>
      <button type="button" className={styles.iconButton} aria-label={sound ? 'おとを けす' : 'おとを だす'} aria-pressed={sound} onClick={toggleSound}>
        <span aria-hidden="true">{sound ? '🔊' : '🔇'}</span>
      </button>
      <button type="button" className={styles.iconButton} onClick={onRetry} aria-label="さいしょから やりなおす">↻</button>
    </div>
    <div className={styles.fireArea} data-fever={fever || undefined}>
      <div className={styles.heat} role="meter" aria-label="れんしゃ ゲージ" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(hud.heat * 100)}>
        <span className={styles.heatLabel} aria-hidden="true">{fever ? 'フィーバー' : 'れんしゃ'}</span>
        <span className={styles.heatBar} aria-hidden="true"><i style={{ width: `${hud.heat * 100}%` }} /></span>
      </div>
      <button type="button" className={styles.fireButton} disabled={hud.state !== 'play' || hud.left === 0}
        onPointerDown={fireDown} onClick={fireClick} aria-label="ポン！ ビーだまを うつ">
        <span aria-hidden="true">ポン！</span>
      </button>
    </div>
    <p className={styles.bubble} role="status" data-show={Boolean(hint) || undefined}>{hint}</p>
    {result && <div className={styles.overlay}>
      {result.kind === 'clear' ? <div className={styles.card} role="dialog" aria-label="クリア">
        <div className={styles.confetti} aria-hidden="true">{CONFETTI.map((style, i) => <i key={i} style={style} />)}</div>
        <h2>クリア！</h2>
        <p className={styles.resultLead}>まとを ぜんぶ たおしたよ</p>
        <div className={styles.stars} aria-label={`ほし ${result.stars}こ`}>{[0, 1, 2].map(i => <span key={i} className={i < result.stars ? styles.starOn : styles.starOff} style={{ animationDelay: `${.25 + i * .28}s` }}>★</span>)}</div>
        <p className={styles.resultNote}>{result.stars === 3 ? `すごい！ ${result.used}こで クリア！` : `ビーだま ${level.par}こで クリアすると ほし3つ`}</p>
        <div className={styles.cardButtons}>
          <button type="button" onClick={onRetry}>↻ もういちど</button>
          <button type="button" className={styles.primary} autoFocus onClick={onNext}>{index === LEVELS.length - 1 ? 'ステージを えらぶ' : 'つぎへ →'}</button>
        </div>
      </div> : <div className={styles.card} role="dialog" aria-label="ざんねん">
        <h2>おしい！</h2>
        <p className={styles.resultNote}>まとが あと {result.standing}こ のこっているよ</p>
        <p className={styles.resultNote}>ねらう ばしょを かえて、どんどん れんしゃしよう！</p>
        <div className={styles.cardButtons}>
          <button type="button" onClick={onExit}>ステージを えらぶ</button>
          <button type="button" className={styles.primary} autoFocus onClick={onRetry}>↻ もういちど</button>
        </div>
      </div>}
    </div>}
  </main></GamePlaySurface>
}

function TitleArt() {
  return <svg className={styles.titleArt} viewBox="0 0 320 120" aria-hidden="true">
    <rect x="0" y="100" width="320" height="20" fill="#b8794a" />
    <rect x="0" y="100" width="320" height="6" fill="#d4955f" />
    <circle cx="58" cy="62" r="36" fill="#339af0" stroke="#0b4f8a" strokeWidth="3" />
    <rect x="46" y="18" width="24" height="12" rx="5" fill="#ff6b6b" stroke="#a61e1e" strokeWidth="2" />
    <rect x="60" y="56" width="40" height="22" rx="6" fill="#ffa94d" stroke="#c2410c" strokeWidth="3" />
    <circle cx="64" cy="67" r="13" fill="#e7f5ff" />
    <circle cx="64" cy="67" r="8" fill="#74c0fc" />
    <ellipse cx="46" cy="46" rx="4" ry="5.5" fill="#212529" /><ellipse cx="66" cy="46" rx="4" ry="5.5" fill="#212529" />
    <path d="M112 66 Q170 30 230 62" stroke="#fff" strokeWidth="3" strokeDasharray="2 9" strokeLinecap="round" fill="none" />
    <circle cx="232" cy="64" r="8" fill="#4dabf7" stroke="#1c7ed6" strokeWidth="2" />
    <path d="M250 100 V60 Q250 52 256 50 V40 H264 V50 Q270 52 270 60 V100Z" fill="#51cf66" stroke="#1f7a4f" strokeWidth="2" />
    <rect x="280" y="72" width="26" height="28" rx="3" fill="#ff6b6b" stroke="#b02a2a" strokeWidth="2" />
  </svg>
}

function StageSelect({ progress, onPick }: { progress: BidamaProgress; onPick: (index: number) => void }) {
  const total = Object.values(progress).reduce((sum, n) => sum + n, 0)
  return <main className={styles.select}>
    <GameBackButton to="/" />
    <header className={styles.selectHeader}>
      <TitleArt />
      <h1>{TITLE}</h1>
      <p>ビーだまで ビンや かんを たおそう！</p>
      <p className={styles.totalStars} aria-label={`あつめた ほし ${total} / ${LEVELS.length * 3}`}>★ {total} / {LEVELS.length * 3}</p>
    </header>
    <ol className={styles.levelGrid}>
      {LEVELS.map((level, i) => {
        const stars = progress[i] ?? 0
        return <li key={level.name}>
          <button type="button" className={styles.levelCard} data-cleared={stars > 0 || undefined} aria-label={`${i + 1} ${level.name}${stars ? ` ほし${stars}こ` : ''}`} onClick={() => { primeAudio(); onPick(i) }}>
            <span className={styles.cardNumber} aria-hidden="true">{i + 1}</span>
            <span className={styles.cardName} aria-hidden="true">{level.name}</span>
            <span className={styles.cardMarbles} aria-hidden="true"><i className={styles.marbleDot} />×{level.marbles}</span>
            <StageClearBadge stars={stars} />
          </button>
        </li>
      })}
    </ol>
    <p className={styles.tip}>ポン！ボタンを どんどん おして れんしゃしよう</p>
  </main>
}

export default function BidamaShooterPlay() {
  const [index, setIndex] = useState<number | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [progress, setProgress] = useState<BidamaProgress>(() => readProgress())
  if (index !== null) {
    return <Stage key={`${index}-${attempt}`} index={index}
      onExit={() => { setProgress(readProgress()); setIndex(null) }}
      onRetry={() => setAttempt(a => a + 1)}
      onNext={() => { setProgress(readProgress()); setIndex(index + 1 < LEVELS.length ? index + 1 : null) }} />
  }
  return <StageSelect progress={progress} onPick={setIndex} />
}
