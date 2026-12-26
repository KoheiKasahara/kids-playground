import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import GameBackButton from '../../components/GameBackButton'
import GamePlaySurface from '../../components/GamePlaySurface'
import { useGameIntroPlaying } from '../../components/gameIntroState'
import { useSoundToggle } from '../../audio/useSoundToggle'
import { primeAudio } from '../../audio/sound'
import { useGameInterval } from '../../utils/useGameInterval'
import { vibrate } from '../../utils/haptics'
import { addAnimal, draw as applyBrush, garden, shake, step, toggleNight, wake, type Garden as State, type Animal } from './garden'
import { butterfly, flutter } from './butterfly'
import Board from './Board'
import { createWorld, stepMs, type Tool } from './world'
import { pop, trickle } from './sounds'
import styles from './Play.module.css'

const Model = lazy(() => import('./Model'))
const tools = [
  ['sand', '🪣', 'すな', 'おすと さらさら すなが ふるよ'],
  ['water', '💧', 'みず', 'おしつづけて みずを ながそう'],
  ['stone', '🪨', 'いし', 'ならべて かべを つくろう'],
  ['seed', '🌱', 'たね', 'すなに まいて みずを かけよう'],
  ['tulip', '🌷', 'チューリップ', 'たねに みずを かけてみよう'],
  ['erase', '🧽', 'けす', 'ひとつずつ けせるよ'],
] as const
const creatures = [
  ['crab', '🦀', 'カニ'], ['hermit', '🐚', 'ヤドカリ'], ['turtle', '🐢', 'カメ'],
] as const
const example = createWorld(true)

function Stage({ world, turns, draw, tool, state, tap, scare, paused }: {
  world: ReturnType<typeof createWorld>, turns: number, draw?: (i: number) => void, tool?: Tool, state?: State, paused?: boolean, tap?: (a: Animal) => void, scare?: () => void
}) {
  const [model, showModel] = useState(true)
  const fallback = useCallback(() => showModel(false), [])
  return <div className={styles.stage}>
    {model && <Suspense fallback={<p>よみこみちゅう…</p>}>
      <Model world={world} turns={turns} unavailable={fallback}/>
    </Suspense>}
    <Board garden={state} tap={tap} scare={scare} model={model} world={world} turns={turns} draw={draw} pouring={tool === 'sand'} watering={tool === 'water'}/>
    {!!state?.bloom && <span role="status" key={state.bloom} className={`${styles.notice} ${styles.bloom}`}>🌸 おはなが さいたよ！</span>}
    {paused && <span role="status" className={styles.notice}>⏸ とめても かけるよ</span>}
  </div>
}

function Garden({ back }: { back: () => void }) {
  const [state, update] = useState(() => garden(createWorld()))
  const { world, bug, animals, night, bloom } = state
  const [wide, setWide] = useState(false)
  const [paused, pause] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [message, hint] = useState('')
  const stage = useRef<HTMLElement>(null)
  useEffect(() => {
    if (bloom) { pop(); vibrate('success') }
  }, [bloom])
  useEffect(() => {
    if (!message) return
    const timer = setTimeout(() => hint(''), 3500)
    return () => clearTimeout(timer)
  }, [message])
  const [turns, setTurns] = useState(0)
  const [tool, select] = useState<Tool>('sand')
  const [sound, toggle] = useSoundToggle()
  const dialog = useRef<HTMLDialogElement>(null)
  const last = useRef(-Infinity)
  useGameInterval(() => update(step), paused || confirming ? null : stepMs)
  function tap(animal: Animal) {
    update(g => ({ ...g, animals: g.animals.map(a => a.kind === animal.kind ? wake(a) : a) }))
    pop()
    vibrate('tap')
  }
  function stir() {
    update(shake)
    pause(false)
    trickle()
    vibrate('impact')
    if (!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      stage.current?.firstElementChild?.animate?.(
        [{ transform: 'translateX(-5px)' }, { transform: 'translateX(5px)' }],
        { duration: 75, iterations: 6, direction: 'alternate' })
    }
  }
  function draw(i: number) {
    update(g => applyBrush(g, i, tool, wide))
    if (performance.now() - last.current > 110) {
      vibrate('tap')
      last.current = performance.now()
      if (tool === 'sand') trickle()
      else pop()
    }
  }
  return <main className={styles.game} data-night={night} data-paused={paused || confirming}>
    <header><GameBackButton reserveSpace onBack={back}/><h1>まほうのすなば 3D</h1>
      <button aria-label="おと" aria-pressed={sound} onClick={toggle}>{sound ? '🔊' : '🔇'}</button>
    </header>
    <section ref={stage}>
      <Stage world={world} turns={turns} draw={draw} tool={tool} state={state} paused={paused} tap={tap}
        scare={() => update(g => ({ ...g, bug: g.bug && flutter(g.bug) }))}/>
      <div className={styles.panel}>
        <p role="status">{message || tools.find(t => t[0] === tool)?.[3]}</p>
        <div className={styles.tools}>
          {tools.map(([key, icon, label]) => <button key={key} aria-label={label} aria-pressed={key === tool} onClick={() => { select(key); hint('') }}>
            <span aria-hidden="true">{icon}</span>{key === 'tulip' ? 'はな' : label}
          </button>)}
        </div>
        <div className={styles.tools}>
          {creatures.map(([kind, icon, name]) => <button key={kind} aria-label={name}
            disabled={animals.some(a => a.kind === kind)} onClick={() => {
              update(g => addAnimal(g, kind))
              hint(world.every(t => t.stone) ? 'いしを けして ばしょを あけよう' : 'おはなを たべると おおきくなるよ')
              pop()
            }}><span aria-hidden="true">{icon}</span>{name}</button>)}
          <button aria-label="ちょうちょ" disabled={!!bug} onClick={() => {
            update(g => ({ ...g, bug: butterfly() }))
            hint('おはなに とまって たねを まくよ')
            pop()
          }}><span aria-hidden="true">🦋</span>ちょう</button>
          <button aria-label="たっぷり" aria-pressed={wide} onClick={() => { setWide(!wide); pop() }}>
            <span aria-hidden="true">{wide ? '⬤' : '●'}</span>{wide ? 'たっぷり' : 'すこし'}</button>
          <button aria-label="よる" aria-pressed={night} onClick={() => { update(toggleNight); pop() }}>
            <span aria-hidden="true">{night ? '☀️' : '🌙'}</span>{night ? 'ひる' : 'よる'}</button>
        </div>
        <div className={styles.actions}>
          <button onClick={() => setTurns(t => (t + 1) % 4)}>↶ まわす</button>
          <button onClick={stir}>ゆらす</button>
          <button aria-pressed={paused} onClick={() => { pause(!paused); pop() }}>{paused ? 'うごかす' : 'とめる'}</button>
          <button onClick={() => { setConfirming(true); dialog.current?.showModal() }}>ぜんぶけす</button>
          <button onClick={() => setTurns(t => (t + 3) % 4)}>まわす ↷</button>
        </div>
      </div>
    </section>
    <dialog ref={dialog} onClose={() => setConfirming(false)}>
      <p>ぜんぶ けす？</p>
      <form method="dialog">
        <button>まだ あそぶ</button>
        <button onClick={() => { update({ ...garden(createWorld()), night }); hint(''); setConfirming(false) }}>けすよ</button>
      </form>
    </dialog>
  </main>
}

export default function Play() {
  const [playing, start] = useState(false)
  useGameIntroPlaying(playing)
  if (playing) return <GamePlaySurface><Garden back={() => start(false)}/></GamePlaySurface>
  return <main className={styles.intro}>
    <header><GameBackButton reserveSpace to="/"/></header>
    <h1>まほうのすなば 3D</h1>
    <p>きみだけの しまを つくろう！</p>
    <Stage world={example} turns={0}/>
    <button onClick={() => { primeAudio(); start(true) }}>あそぶ！</button>
  </main>
}
