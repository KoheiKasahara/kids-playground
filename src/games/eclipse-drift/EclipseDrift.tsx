import { useEffect, useState } from 'react'
import { useSoundToggle } from '../../audio/useSoundToggle'
import GameBackButton from '../../components/GameBackButton'
import { useGameIntroPlaying } from '../../components/gameIntroState'
import { playCorrectSound, playIncorrectSound, playPanelOpenSound } from '../../utils/quizSound'
import { useGameInterval } from '../../utils/useGameInterval'
import { course, cross, duration, finish, start, wrap } from './race'
import { Tunnel } from './Tunnel'
import './drift.css'

export default function EclipseDrift() {
  const [sound, toggle] = useSoundToggle()
  const [track, setTrack] = useState<number[]>([])
  const [race, setRace] = useState(start)
  const [elapsed, setElapsed] = useState(0)
  const [paused, setPaused] = useState(false)
  const [best, setBest] = useState(() => {
    try {
      return Number(localStorage.getItem('eclipse-best')) || 0
    } catch {
      return 0
    }
  })
  const { gate, lane, life, chain, score } = race
  const intro = !track.length
  const done = !life || gate === finish
  const running = !intro && !done && !paused
  useGameIntroPlaying(!intro)

  function begin() {
    playPanelOpenSound()
    setTrack(course())
    setRace(start)
    setElapsed(0)
    setPaused(false)
  }

  function move(delta: number) {
    playPanelOpenSound()
    setRace((r) => ({ ...r, lane: wrap(r.lane + delta) }))
  }

  useEffect(() => {
    if (!running) return
    function key(event: KeyboardEvent) {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
      event.preventDefault()
      move(event.key === 'ArrowLeft' ? -1 : 1)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [running])

  useGameInterval(
    () => {
      if (elapsed + 20 < duration(gate)) {
        setElapsed(elapsed + 20)
        return
      }
      const next = cross(race, track[gate])
      if (next.life < life) playIncorrectSound()
      else if (next.chain || next.gate === finish) playCorrectSound()
      setRace(next)
      setElapsed(0)
      if ((!next.life || next.gate === finish) && next.score > best) {
        setBest(next.score)
        try {
          localStorage.setItem('eclipse-best', String(next.score))
        } catch {
          /* session only */
        }
      }
    },
    running ? 20 : null,
  )

  return (
    <section className="drift">
      <header>
        <GameBackButton to="/" onBack={intro ? undefined : () => setTrack([])} />
        <h1>ECLIPSE DRIFT</h1>
        <button onClick={toggle}>音 {sound ? 'ON' : 'OFF'}</button>
      </header>
      <div className="orbit">
        <Tunnel
          lane={intro ? 0 : lane}
          gates={intro || done ? [1, 3] : track.slice(gate, gate + 2)}
          progress={intro || done ? 0.84 : elapsed / duration(gate)}
        />
        {!intro && (
          <aside>
            GATE {gate}/{finish}　
            <span>
              {'◆'.repeat(life)}
              {'◇'.repeat(3 - life)}
            </span>
            <br />
            {score} PTS　×{chain || 1}
          </aside>
        )}
        {(paused || done) && !intro && (
          <strong>
            {paused ? 'PAUSED' : life ? 'TOTAL ECLIPSE' : 'SIGNAL LOST'}
            <br />
            {score} PTS
          </strong>
        )}
      </div>
      <footer>
        {intro || done ? (
          <>
            <div>{intro ? '赤い壁を回避　金の結晶で連鎖' : 'BEST　' + best}</div>
            <button onClick={begin}>{intro ? '出走する' : '再挑戦'}　▶</button>
          </>
        ) : (
          <>
            <button disabled={paused} onClick={() => move(1)}>
              ◀ 左
            </button>
            <button onClick={() => setPaused(!paused)}>{paused ? '再開' : '停止'}</button>
            <button disabled={paused} onClick={() => move(-1)}>
              右 ▶
            </button>
          </>
        )}
      </footer>
    </section>
  )
}
