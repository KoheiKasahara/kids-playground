import { lazy, Suspense, useCallback, useRef, useState } from 'react'
import GameBackButton from '../../components/GameBackButton'
import GamePlaySurface from '../../components/GamePlaySurface'
import { useGameIntroPlaying } from '../../components/gameIntroState'
import { useSoundToggle } from '../../audio/useSoundToggle'
import { primeAudio } from '../../audio/sound'
import { useGameInterval } from '../../utils/useGameInterval'
import Board from './Board'
import { createWorld, paint, settle, type Tool } from './world'
import { pop, trickle } from './sounds'
import styles from './Play.module.css'

const Model = lazy(() => import('./Model'))
const tools = [
  ['sand', '🪣', 'すな', 'おすと さらさら すなが ふるよ'],
  ['water', '💧', 'みず', 'おしつづけて みずを ながそう'],
  ['stone', '🪨', 'いし', 'ならべて かべを つくろう'],
  ['seed', '🌱', 'たね', 'すなに まいて みずを かけよう'],
  ['erase', '🧽', 'けす', 'ひとつずつ けせるよ'],
] as const
const example = createWorld(true)

function Garden({ back }: { back: () => void }) {
  const [world, setWorld] = useState(() => createWorld())
  const [turns, setTurns] = useState(0)
  const [tool, select] = useState<Tool>('sand')
  const [model, showModel] = useState(false)
  const [failed, fail] = useState(false)
  const fallback = useCallback(() => { showModel(false); fail(true) }, [])
  const [sound, toggle] = useSoundToggle()
  const dialog = useRef<HTMLDialogElement>(null)
  const last = useRef(-Infinity)
  useGameInterval(() => setWorld(settle), 65)
  function draw(i: number) {
    setWorld(w => paint(w, i, tool))
    if (performance.now() - last.current > 110) {
      last.current = performance.now()
      if (tool === 'sand') trickle()
      else pop()
    }
  }
  return <main className={styles.game}>
    <header><GameBackButton reserveSpace onBack={back}/><h1>まほうのすなば 3D</h1>
      <button aria-label="おと" aria-pressed={sound} onClick={toggle}>{sound ? '🔊' : '🔇'}</button>
    </header>
    <section>
      <div className={styles.stage}>
        {model && <Suspense fallback={<p>よみこみちゅう…</p>}>
          <Model world={world} turns={turns} unavailable={fallback}/>
        </Suspense>}
        <Board model={model} world={world} turns={turns} draw={draw} pouring={tool === 'sand'} watering={tool === 'water'}/>
      </div>
      <div className={styles.panel}>
        <div className={styles.actions}>
          <button aria-pressed={!model} onClick={() => showModel(false)}>🧱 ブロック</button>
          <button disabled={failed} aria-pressed={model} onClick={() => showModel(true)}>{failed ? '3D つかえません' : '🏝️ 3Dモデル'}</button>
        </div>
        <p>{tools.find(t => t[0] === tool)?.[3]}</p>
        <div className={styles.tools}>
          {tools.map(([key, icon, label]) => <button key={key} aria-pressed={key === tool} onClick={() => select(key)}>
            <span aria-hidden="true">{icon}</span>{label}
          </button>)}
        </div>
        <div className={styles.actions}>
          <button onClick={() => setTurns(t => (t + 1) % 4)}>↶ まわす</button>
          <button onClick={() => dialog.current?.showModal()}>ぜんぶけす</button>
          <button onClick={() => setTurns(t => (t + 3) % 4)}>まわす ↷</button>
        </div>
      </div>
    </section>
    <dialog ref={dialog}>
      <p>ぜんぶ けす？</p>
      <form method="dialog">
        <button>まだ あそぶ</button>
        <button onClick={() => setWorld(createWorld())}>けすよ</button>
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
    <Board world={example} turns={0}/>
    <button onClick={() => { primeAudio(); start(true) }}>あそぶ！</button>
  </main>
}
