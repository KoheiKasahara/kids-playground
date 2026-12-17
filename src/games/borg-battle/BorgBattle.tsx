import { useEffect, useRef, useState } from 'react'
import GameBackButton from '../../components/GameBackButton'
import GamePlaySurface from '../../components/GamePlaySurface'
import { useGameIntroPlaying } from '../../components/gameIntroState'
import { primeAudio } from '../../audio/sound'
import { initializeRapier } from '../../physics/rapierLoader'
import { observeGameActivity } from '../../utils/gameActivity'
import { vibrate } from '../../utils/haptics'
import { arena } from './arena'
import { bugs, createMatch, step, type Result, type Match } from './match'
import { borgSound } from './sounds'
import css from './BorgBattle.module.css'

function Showcase({ id }: { id: number }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let view: ReturnType<typeof arena>
    try {
      view = arena(canvas.current!, [id], true)
    } catch {
      queueMicrotask(() => setFailed(true))
      return
    }
    let raf = 0
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    function frame(now: number) {
      view.draw(undefined, 0, still ? 0 : now / 1000)
      raf = requestAnimationFrame(frame)
    }
    const stop = observeGameActivity((active) => {
      if (active) raf = requestAnimationFrame(frame)
      else cancelAnimationFrame(raf)
    })
    return () => {
      stop()
      cancelAnimationFrame(raf)
      view.dispose()
    }
  }, [id])
  return failed ? (
    <p>3Dを つかえる ブラウザで あそんでね</p>
  ) : (
    <canvas aria-label={bugs[id].name} ref={canvas} />
  )
}

function Round({ player, cpu, finish }: { player: number; cpu: number; finish: (r: Result) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const control = useRef({ charge: 0, release: false, pointer: -1, x: 0, key: '' })
  const [phase, setPhase] = useState<'loading' | 'ready' | 'running' | 'error'>('loading')
  const [charge, setCharge] = useState(0)
  const [energy, setEnergy] = useState([100, 100])
  useEffect(() => {
    const input = control.current
    let disposed = false
    let view: ReturnType<typeof arena> | undefined
    let match: Match | undefined
    let raf = 0,
      prev = 0,
      elapsed = 0,
      flash = 0,
      delay = 0
    let active = false,
      started = false
    function frame(now: number) {
      if (!match || !view) return
      elapsed += prev ? Math.min(0.1, (now - prev) / 1000) : 0
      prev = now
      if (input.release && !match.result()) {
        match.dash(input.charge)
        input.charge = 0
        input.release = false
        setCharge(0)
        borgSound('dash')
        vibrate('tap')
        started = true
        setPhase('running')
      }
      while (elapsed >= step) {
        elapsed -= step
        if (!started) continue
        if (match.result()) {
          delay += step
          continue
        }
        if (match.tick()) {
          flash = 0.14
          borgSound('hit')
          vibrate('impact')
        }
        flash -= step
        const levels = match.cars.map((c) => Math.ceil(c.energy * 20) * 5)
        setEnergy((old) => (old[0] === levels[0] && old[1] === levels[1] ? old : levels))
      }
      view.draw(match, input.charge, now / 1000, flash)
      const result = match.result()
      if (result && delay > 0.72) {
        borgSound(result.outcome === 'win' ? 'win' : 'end')
        if (result.outcome === 'win') vibrate('celebrate')
        finish(result)
        return
      }
      raf = requestAnimationFrame(frame)
    }
    const stop = observeGameActivity((on) => {
      active = on
      prev = 0
      if (active && match) raf = requestAnimationFrame(frame)
      if (!on) {
        cancelAnimationFrame(raf)
        input.pointer = -1
        input.key = ''
        input.charge = 0
        input.release = false
        setCharge(0)
      }
    })
    initializeRapier()
      .then(() => {
        if (disposed) return
        view = arena(canvas.current!, [player, cpu], false)
        match = createMatch([player, cpu])
        setPhase('ready')
        if (active) raf = requestAnimationFrame(frame)
      })
      .catch(() => {
        if (!disposed) setPhase('error')
      })
    return () => {
      disposed = true
      stop()
      cancelAnimationFrame(raf)
      view?.dispose()
      match?.free()
    }
  }, [player, cpu, finish])

  function add(distance: number) {
    const c = control.current
    if (c.release) return
    const prior = c.charge
    c.charge = Math.min(1, c.charge + distance / 520)
    if (Math.floor(prior * 4) !== Math.floor(c.charge * 4)) borgSound('charge')
    setCharge(c.charge)
  }
  function release() {
    const c = control.current
    c.pointer = -1
    c.key = ''
    if (c.charge > 0) c.release = true
  }
  function cancel() {
    const c = control.current
    c.pointer = -1
    c.key = ''
    c.charge = 0
    c.release = false
    setCharge(0)
  }

  return (
    <GamePlaySurface>
      <div className={css.round}>
        <div className={css.field}>
          <div className={css.hud}>
            {[player, cpu].map((id, i) => (
              <div key={id}>
                {i ? 'あいて' : 'きみ'} {bugs[id].name}
                <div className={css.meter}>
                  <span style={{ background: bugs[id].color, width: energy[i] + '%' }} />
                </div>
              </div>
            ))}
          </div>
          <canvas ref={canvas} aria-label="たいせん リング" />
        </div>
        <div className={css.pad}>
          <strong aria-live="polite">
            {phase === 'error'
              ? '3Dを よみこめなかったよ。もどってね'
              : phase === 'loading'
                ? 'じゅんびちゅう…'
                : charge === 1
                  ? 'まんタン！ はなそう！'
                  : charge
                    ? 'はなして とっしん！'
                    : phase === 'ready'
                      ? 'タイヤを こすってね'
                      : 'また ためよう！'}
          </strong>
          <div
            className={css.meter}
            role="meter"
            aria-label="チャージ"
            aria-valuenow={Math.round(charge * 100)}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <span style={{ width: charge * 100 + '%' }} />
          </div>
          <button
            className={css.tire}
            aria-label="タイヤを こする"
            disabled={phase === 'loading' || phase === 'error'}
            style={{ backgroundPositionX: charge * 220 + 'px' }}
            onPointerDown={(e) => {
              const c = control.current
              if (c.pointer !== -1 || c.key || e.button !== 0) return
              primeAudio()
              e.currentTarget.setPointerCapture(e.pointerId)
              c.pointer = e.pointerId
              c.x = e.clientX
            }}
            onPointerMove={(e) => {
              const c = control.current
              if (c.pointer !== e.pointerId) return
              add(Math.abs(e.clientX - c.x))
              c.x = e.clientX
            }}
            onPointerUp={(e) => {
              if (control.current.pointer === e.pointerId) release()
            }}
            onLostPointerCapture={(e) => {
              if (control.current.pointer === e.pointerId) cancel()
            }}
            onPointerCancel={cancel}
            onKeyDown={(e) => {
              if (
                !['ArrowLeft', 'ArrowRight', ' ', 'Enter'].includes(e.key) ||
                control.current.pointer !== -1
              )
                return
              e.preventDefault()
              control.current.key = e.key
              add(65)
            }}
            onKeyUp={(e) => {
              if (control.current.key === e.key) release()
            }}
            onBlur={() => {
              if (control.current.key) cancel()
            }}
          >
            ←&emsp;→
          </button>
          <small>よこに こする ・ ← → キー</small>
        </div>
      </div>
    </GamePlaySurface>
  )
}

export default function BorgBattle() {
  const [player, pick] = useState(0)
  const [cpu, setCpu] = useState<number>()
  const [result, finish] = useState<Result>()
  useGameIntroPlaying(cpu !== undefined)
  const bug = bugs[player]
  function select() {
    setCpu(undefined)
    finish(undefined)
  }
  function cycle(n: number) {
    pick((player + n + bugs.length) % bugs.length)
    borgSound('charge')
  }
  return (
    <main className={css.page}>
      <header>
        <GameBackButton to="/" onBack={cpu === undefined ? undefined : select} />
        <h1>ボーグバトル</h1>
      </header>
      {cpu === undefined ? (
        <div className={css.panel}>
          <div className={css.preview}>
            <Showcase id={player} />
            <button aria-label="まえの ボーグ" onClick={() => cycle(-1)}>
              ❮
            </button>
            <button aria-label="つぎの ボーグ" onClick={() => cycle(1)}>
              ❯
            </button>
          </div>
          <div className={css.info}>
            <small>きみの ボーグを えらんでね</small>
            <h2 aria-live="polite">{bug.name}</h2>
            {(
              [
                ['ちから', bug.power],
                ['はやさ', bug.speed],
                ['おもさ', bug.weight],
              ] as const
            ).map(([label, n]) => (
              <div key={label} className={css.stat}>
                {label}
                <span aria-label={n + ' / 5'}>
                  {[1, 2, 3, 4, 5].map((k) => (
                    <i key={k} data-on={k <= n} />
                  ))}
                </span>
              </div>
            ))}
            <button
              className={css.action}
              onClick={() => {
                primeAudio()
                setCpu((player + 1 + Math.floor(Math.random() * 2)) % 3)
              }}
            >
              これにする
            </button>
          </div>
        </div>
      ) : result ? (
        <div className={css.panel}>
          <div className={css.preview}>
            <Showcase id={result.outcome === 'loss' ? cpu : player} />
          </div>
          <div className={css.info}>
            <h2 role="status">
              {{ win: 'きみの かち！', loss: 'あいての かち！', draw: 'ひきわけ！' }[result.outcome]}
            </h2>
            <strong>
              {{ out: 'リングアウト！', flip: 'てんとう！', time: 'じかんぎれ' }[result.reason]}
            </strong>
            <button className={css.action} onClick={() => finish(undefined)}>
              もういちど
            </button>
            <button className={css.action} onClick={select}>
              えらびなおす
            </button>
          </div>
        </div>
      ) : (
        <Round player={player} cpu={cpu} finish={finish} />
      )}
    </main>
  )
}
