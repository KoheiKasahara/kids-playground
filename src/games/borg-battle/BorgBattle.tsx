import { useEffect, useRef, useState } from 'react'
import GameBackButton from '../../components/GameBackButton'
import GamePlaySurface from '../../components/GamePlaySurface'
import { useGameIntroPlaying } from '../../components/gameIntroState'
import { primeAudio } from '../../audio/sound'
import { initializeRapier } from '../../physics/rapierLoader'
import { observeGameActivity } from '../../utils/gameActivity'
import { vibrate } from '../../utils/haptics'
import { arena, type Effects } from './arena'
import {
  bugs,
  chargeLevel,
  createMatch,
  maxHp,
  opponent,
  radius,
  step,
  timeLimit,
  type Hit,
  type Result,
  type Match,
} from './match'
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

const popWords = [
  { weak: 'いてっ！', good: 'うわっ！', super: 'うわああ！' },
  { weak: 'ガツン！', good: 'ドカッ！', super: 'ドッカーン！' },
]
const reasonWords = { out: 'リングアウト！', flip: 'てんとう！', ko: 'ノックアウト！', time: 'タイムアップ！' }
const chargeWords = [
  'タイヤを こすって パワーを ためよう！',
  'もっと こすって！',
  'いいぞ！ はなすと とっしん！',
  'ひっさつ OK！ はなせ！',
]
type Pop = {
  id: number
  x: number
  y: number
  text: string
  damage: number
  power: Hit['power']
  target: number
  counter: boolean
}
type Banner = { id: number; text: string; kind: 'go' | 'special' | 'end' }
type Drama = { id: number; kind: 'special' | 'super' | 'damage' }

function Round({ player, cpu, finish }: { player: number; cpu: number; finish: (r: Result) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const warn = useRef<HTMLDivElement>(null)
  const control = useRef({ charge: 0, release: false, pointer: -1, x: 0, key: '', rev: 0 })
  const [phase, setPhase] = useState<'loading' | 'ready' | 'running' | 'error'>('loading')
  const [charge, setCharge] = useState(0)
  const [roll, setRoll] = useState(0)
  const [hp, setHp] = useState([maxHp, maxHp])
  const [left, setLeft] = useState(timeLimit)
  const [pops, setPops] = useState<Pop[]>([])
  const [banner, setBanner] = useState<Banner>()
  const [drama, setDrama] = useState<Drama>()
  const [combo, setCombo] = useState(0)
  const [edgeWarn, setEdgeWarn] = useState(false)
  useEffect(() => {
    const input = control.current
    const still = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    let disposed = false
    let view: ReturnType<typeof arena> | undefined
    let match: Match | undefined
    let raf = 0,
      prev = 0,
      elapsed = 0,
      freeze = 0,
      delay = 0,
      ids = 0,
      streak = 0
    let active = false,
      started = false,
      ended = false,
      lastEdgeWarn = false
    const fx: Effects = {
      spark: 0,
      power: 'weak',
      hurt: [0, 0],
      shake: 0,
      x: 0,
      z: 0,
      hitId: 0,
      koTarget: -1,
      koReason: undefined,
      koTime: 0,
      reducedMotion: still,
    }
    function show(text: string, kind: Banner['kind']) {
      setBanner({ id: ++ids, text, kind })
    }
    function triggerDrama(kind: Drama['kind']) {
      setDrama({ id: ++ids, kind })
    }
    function frame(now: number) {
      if (!match || !view) return
      elapsed += prev ? Math.min(0.1, (now - prev) / 1000) : 0
      prev = now
      if (input.release && !match.result()) {
        const special = input.charge >= 1
        match.dash(input.charge)
        input.charge = 0
        input.release = false
        setCharge(0)
        if (special) {
          borgSound('special')
          vibrate('impact')
          show('ひっさつ とっしん！', 'special')
          triggerDrama('special')
        } else {
          borgSound('dash')
          vibrate('tap')
          if (!started) show('ゴー！', 'go')
        }
        started = true
        setPhase('running')
      }
      while (elapsed >= step) {
        elapsed -= step
        fx.spark = Math.max(0, fx.spark - step)
        fx.shake = Math.max(0, fx.shake - step * 1.6)
        fx.hurt = fx.hurt.map((v) => Math.max(0, v - step))
        if (!started) continue
        if (match.result()) {
          delay += step
          fx.koTime = delay
          continue
        }
        // あたった しゅんかんに すこし止めて、ちからの つよさを感じさせる。
        if (freeze > 0) {
          freeze -= step
          continue
        }
        const hit = match.tick()
        if (hit) {
          const strong = hit.power !== 'weak'
          Object.assign(fx, {
            spark: 0.4,
            power: hit.power,
            x: hit.x,
            z: hit.z,
            hitId: fx.hitId + 1,
            shake: still ? 0 : hit.power === 'super' ? 0.62 : strong ? 0.3 : 0.12,
          })
          fx.hurt[hit.target] = 0.45
          freeze = hit.power === 'super' ? 0.22 : strong ? 0.1 : 0.04
          borgSound(strong ? 'smash' : 'hit')
          vibrate(strong ? 'impact' : 'tap')
          if (hit.power === 'super') triggerDrama('super')
          else if (hit.target === 0 && strong) triggerDrama('damage')
          if (hit.target === 1) {
            streak += 1
            setCombo(streak)
          } else {
            streak = 0
            setCombo(0)
          }
          const at = view.toScreen(hit.x, 1.7, hit.z)
          const pop: Pop = {
            id: ++ids,
            ...at,
            text: popWords[hit.target][hit.power],
            damage: hit.damage,
            power: hit.power,
            target: hit.target,
            counter: hit.counter,
          }
          setPops((old) => [...old.slice(-3), pop])
        }
        const levels = match.cars.map((c) => c.hp)
        setHp((old) => (old[0] === levels[0] && old[1] === levels[1] ? old : levels))
        setLeft(Math.max(0, Math.ceil(timeLimit - match.time())))
      }
      const playerPos = match.cars[0].body.translation()
      const nearEdge = !match.result() && Math.hypot(playerPos.x, playerPos.z) > radius * 0.74
      if (nearEdge !== lastEdgeWarn) {
        lastEdgeWarn = nearEdge
        setEdgeWarn(nearEdge)
      }
      const enemy = match.cars[1]
      if (warn.current) {
        warn.current.hidden = !(enemy.charge > 0) || !!match.result()
        const p = enemy.body.translation()
        const at = view.toScreen(p.x, 2.3, p.z)
        // 上の端でも 見切れないよう、マークは ステージの中に おさめる。
        warn.current.style.transform = `translate(${at.x}px, ${Math.max(70, at.y)}px)`
      }
      const result = match.result()
      if (result && !ended) {
        ended = true
        fx.koReason = result.reason
        fx.koTarget = result.outcome === 'win' ? 1 : result.outcome === 'loss' ? 0 : -1
        fx.shake = still ? 0 : 0.45
        borgSound('ko')
        vibrate('impact')
        show(reasonWords[result.reason], 'end')
      }
      view.draw(match, input.charge, now / 1000, fx)
      if (result && delay > 1.6) {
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

  function add(distance: number, direction: number) {
    const c = control.current
    if (c.release) return
    const prior = chargeLevel(c.charge)
    c.charge = Math.min(1, c.charge + distance / 900)
    const level = chargeLevel(c.charge)
    // こするたびに エンジン音、段が上がったら ファンファーレ。
    c.rev += distance
    if (level > prior && level >= 2) {
      borgSound(level === 3 ? 'level' : 'charge')
      vibrate('tap')
    } else if (c.rev >= 60) {
      c.rev = 0
      borgSound('rev', c.charge)
    }
    setCharge(c.charge)
    setRoll((r) => r + distance * direction)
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
  const level = chargeLevel(charge)

  return (
    <GamePlaySurface>
      <div className={css.round}>
        <div className={css.field}>
          <div className={css.hud}>
            {[player, cpu].map((id, i) => (
              <div key={id} data-low={hp[i] <= 30}>
                <span key={hp[i]} className={css.name}>
                  {i ? 'あいて' : 'きみ'} {bugs[id].name}
                </span>
                <div
                  className={css.life}
                  role="meter"
                  aria-label={(i ? 'あいて' : 'きみ') + 'の たいりょく'}
                  aria-valuenow={hp[i]}
                  aria-valuemin={0}
                  aria-valuemax={maxHp}
                >
                  <span className={css.trail} style={{ width: hp[i] + '%' }} />
                  <span style={{ background: bugs[id].color, width: hp[i] + '%' }} />
                  <b>{hp[i]}</b>
                </div>
              </div>
            ))}
            <div className={css.clock} aria-label={`のこり ${left} びょう`}>
              {left}
            </div>
          </div>
          <div className={css.stage} data-edge={edgeWarn}>
            <canvas ref={canvas} aria-label="たいせん リング" />
            {drama && <div key={drama.id} className={css.drama} data-kind={drama.kind} aria-hidden />}
            {combo >= 2 && (
              <div key={combo} className={css.combo} aria-hidden>
                {combo}れんぞく！
              </div>
            )}
            {edgeWarn && (
              <div className={css.edge} aria-hidden>
                はしっこ あぶない！
              </div>
            )}
            <div ref={warn} className={css.warn} hidden aria-hidden>
              <b>!</b>
              くるぞ！
            </div>
            {pops.map((p) => (
              <div
                key={p.id}
                className={css.pop}
                data-power={p.power}
                data-target={p.target}
                style={{ left: p.x, top: p.y }}
                aria-hidden
              >
                {p.counter && p.target === 1 && <em className={css.counter}>カウンター！</em>}
                {p.text}
                <small>-{p.damage}</small>
              </div>
            ))}
            {banner && (
              <div key={banner.id} className={css.banner} data-kind={banner.kind} role="status">
                {banner.text}
              </div>
            )}
          </div>
        </div>
        <div className={css.pad}>
          <strong aria-live="polite" data-level={level}>
            {phase === 'error'
              ? '3Dを よみこめなかったよ。もどってね'
              : phase === 'loading'
                ? 'じゅんびちゅう…'
                : phase === 'running' && !charge
                  ? 'また こすって ためよう！'
                  : chargeWords[level]}
          </strong>
          <div
            className={css.charge}
            data-level={level}
            role="meter"
            aria-label="チャージ"
            aria-valuenow={Math.round(charge * 100)}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <span style={{ width: charge * 100 + '%' }} />
            <i>1</i>
            <i>2</i>
            <b>{level === 3 ? 'ひっさつ！' : '★'}</b>
          </div>
          <button
            className={css.tire}
            data-level={level}
            aria-label="タイヤを こする"
            disabled={phase === 'loading' || phase === 'error'}
            style={{ backgroundPositionX: roll + 'px' }}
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
              add(Math.abs(e.clientX - c.x), Math.sign(e.clientX - c.x))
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
              add(65, e.key === 'ArrowLeft' ? -1 : 1)
            }}
            onKeyUp={(e) => {
              if (control.current.key === e.key) release()
            }}
            onBlur={() => {
              if (control.current.key) cancel()
            }}
          >
            ←&emsp;→
            {phase === 'ready' && !charge && (
              <span className={css.hand} aria-hidden>
                👆
              </span>
            )}
          </button>
          <small>よこに ゴシゴシ → はなすと とっしん！ ・ ← → キー</small>
        </div>
      </div>
    </GamePlaySurface>
  )
}

export default function BorgBattle() {
  const [player, pick] = useState(0)
  const [rival, setRival] = useState<number>()
  const [cpu, setCpu] = useState<number>()
  const [result, finish] = useState<Result>()
  useGameIntroPlaying(cpu !== undefined)
  const bug = bugs[player]
  function select() {
    setCpu(undefined)
    finish(undefined)
  }
  function cycle(n: number) {
    const next = (player + n + bugs.length) % bugs.length
    if (next === rival) setRival(undefined)
    pick(next)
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
            <label className={css.rival}>
              あいて
              <select
                value={rival ?? ''}
                onChange={(e) => {
                  setRival(e.target.value === '' ? undefined : Number(e.target.value))
                  borgSound('charge')
                }}
              >
                <option value="">おまかせ</option>
                {bugs.map((other, id) =>
                  id === player ? null : <option key={id} value={id}>{other.name}</option>,
                )}
              </select>
            </label>
            <button
              className={css.action}
              onClick={() => {
                primeAudio()
                setCpu(rival ?? opponent(player, Math.random()))
              }}
            >
              これにする
            </button>
          </div>
        </div>
      ) : result ? (
        <div className={css.panel}>
          <div className={css.preview} data-outcome={result.outcome}>
            <Showcase id={result.outcome === 'loss' ? cpu : player} />
          </div>
          <div className={css.info}>
            <h2 role="status">
              {{ win: 'きみの かち！', loss: 'あいての かち！', draw: 'ひきわけ！' }[result.outcome]}
            </h2>
            <strong>{reasonWords[result.reason]}</strong>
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
