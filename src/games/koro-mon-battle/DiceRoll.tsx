import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ORIENTATIONS, diceStyleById, type DiceStyleId, type EnergyFace, type MonsterId, type Orientation, type TypeId } from './data'
import { Icon } from './icons'
import { MonsterSprite } from './MonsterSprite'
import { playBounce, playDon, playSpinTick, playStop, playThrow } from './sounds'
import styles from './KoroMonBattlePlay.module.css'

export type DiceSpec =
  | { mode: 'move'; monster: MonsterId; evolved: boolean; type: TypeId; styleId: DiceStyleId; count: number }
  | { mode: 'evolve'; hitFaces: number }

export type DiceOutcome =
  | { mode: 'move'; energy: number[]; orientation: Orientation }
  | { mode: 'evolve'; roll: number }

type Props = {
  spec: DiceSpec
  /** とまった ときに よばれ、出目を きめて かえす（えんしゅつは 出目を かえない）。 */
  roll: () => DiceOutcome
  onLanded: (outcome: DiceOutcome) => void
  /** CPU の ばんは じぶんで とまる。 */
  auto: boolean
  reducedMotion: boolean
}

/** じどうで とまるまでの じかん。 */
const AUTO_STOP_PLAYER = 3200
const AUTO_STOP_CPU = 1100
const DROP_MS = 900
const POP_STEP = 140
const AFTER_STAMP = 500
const LIFT = -62

type Phase = 'spin' | 'drop' | 'land'
type Display = { energy: number[]; orientation: Orientation; evolve: number }

const randomIndex = (n: number) => Math.floor(Math.random() * n)

export function EnergyFaceView({ face, type }: { face: EnergyFace; type: TypeId }) {
  const marks = [...Array<TypeId | 'star'>(face.own).fill(type), ...Array<'star'>(face.star).fill('star')]
  return (
    <span className={`${styles.face} ${marks.length > 1 ? styles.faceTwo : ''}`}>
      {marks.length === 0 ? <Icon kind="blank" className={styles.faceIcon} /> : marks.map((k, i) => <Icon key={i} kind={k} className={styles.faceIcon} />)}
    </span>
  )
}

export function EvolveFaceView({ hit }: { hit: boolean }) {
  return (
    <span className={`${styles.face} ${hit ? styles.faceHit : ''}`}>
      <Icon kind={hit ? 'evo' : 'miss'} className={styles.faceIcon} />
    </span>
  )
}

/** すごろくゲームの ような ころがす えんしゅつ。とびだす→まわる→とめる→はねて おちる→ドン！ */
export function DiceRoll({ spec, roll, onLanded, auto, reducedMotion }: Props) {
  const count = spec.mode === 'move' ? spec.count + 1 : 1
  const styleFaces = spec.mode === 'move' ? diceStyleById(spec.styleId).faces : []
  const randomDisplay = (): Display => ({
    energy: spec.mode === 'move' ? Array.from({ length: spec.count }, () => randomIndex(styleFaces.length)) : [],
    orientation: ORIENTATIONS[randomIndex(ORIENTATIONS.length)],
    evolve: randomIndex(6),
  })
  const [display, setDisplay] = useState<Display>(randomDisplay)
  const [phase, setPhase] = useState<Phase>(reducedMotion ? 'land' : 'spin')
  const [stamp, setStamp] = useState(false)
  const zones = useRef<(HTMLDivElement | null)[]>([])
  const state = useRef({ phase: (reducedMotion ? 'land' : 'spin') as Phase, stopAsked: false, t0: -1, last: 0, ticks: 0, bounces: 0, settled: false, outcome: null as DiceOutcome | null })
  const callbacks = useRef({ roll, onLanded })
  useLayoutEffect(() => {
    callbacks.current = { roll, onLanded }
  })

  const showOutcome = (o: DiceOutcome) => {
    setDisplay(d => o.mode === 'move' ? { ...d, energy: o.energy, orientation: o.orientation } : { ...d, evolve: o.roll })
  }

  const stop = () => {
    const s = state.current
    if (s.phase !== 'spin' || s.stopAsked) return
    s.stopAsked = true
    s.outcome = callbacks.current.roll()
    playStop()
  }

  useEffect(() => {
    const timers: number[] = []
    const later = (fn: () => void, ms: number) => { timers.push(window.setTimeout(fn, ms)) }
    const s = state.current
    const land = () => {
      const outcome = s.outcome
      if (!outcome) return
      s.phase = 'land'
      setPhase('land')
      showOutcome(outcome)
      zones.current.forEach(z => { if (z) z.style.transform = '' })
      if (reducedMotion) {
        later(() => callbacks.current.onLanded(outcome), 250)
        return
      }
      later(() => { setStamp(true); playDon() }, count * POP_STEP)
      later(() => callbacks.current.onLanded(outcome), count * POP_STEP + AFTER_STAMP)
    }

    if (reducedMotion) {
      s.outcome = callbacks.current.roll()
      land()
      return () => timers.forEach(t => window.clearTimeout(t))
    }

    playThrow()
    later(stop, auto ? AUTO_STOP_CPU : AUTO_STOP_PLAYER)
    const place = (y: number, rot: number, scale: number, i: number) => {
      const z = zones.current[i]
      if (z) z.style.transform = `translateY(${y}px) rotate(${rot}deg) scale(${scale})`
    }
    let raf = 0
    let start = -1
    const frame = (t: number) => {
      if (start < 0) start = t
      if (s.phase === 'spin') {
        for (let i = 0; i < count; i++) place(LIFT + Math.sin(t / 120 + i * 1.7) * 8, ((t - start) * .7 + i * 90) % 360, 1.3, i)
        if (t - s.last > 70) {
          s.last = t
          s.ticks += 1
          setDisplay(randomDisplay())
          if (s.ticks % 2 === 0) playSpinTick(s.ticks)
        }
        if (s.stopAsked) {
          s.phase = 'drop'
          setPhase('drop')
          s.t0 = t
        }
        raf = requestAnimationFrame(frame)
        return
      }
      if (s.phase === 'drop') {
        const p = Math.min(1, (t - s.t0) / DROP_MS)
        const h = Math.abs(Math.cos(p * Math.PI * 2.5)) * (1 - p) ** 2
        for (let i = 0; i < count; i++) place(LIFT * h, (1 - p) ** 2 * (400 + i * 60), 1 + .3 * (1 - p), i)
        if (p < .7 && t - s.last > 70 + p * 260) {
          s.last = t
          setDisplay(randomDisplay())
        } else if (p >= .7 && !s.settled && s.outcome) {
          s.settled = true
          showOutcome(s.outcome)
        }
        const bounceAt = [.2, .6]
        if (s.bounces < bounceAt.length && p >= bounceAt[s.bounces]) {
          playBounce(1 - s.bounces * .4)
          s.bounces += 1
        }
        if (p >= 1) {
          land()
          return
        }
        raf = requestAnimationFrame(frame)
      }
    }
    raf = requestAnimationFrame(frame)
    return () => {
      cancelAnimationFrame(raf)
      timers.forEach(t => window.clearTimeout(t))
    }
    // さいしょに 1かいだけ うごかす。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const landed = phase === 'land'
  const zone = (i: number, child: React.ReactNode, label: string) => (
    <div
      key={i}
      ref={el => { zones.current[i] = el }}
      className={`${styles.diceZone} ${landed && !reducedMotion ? styles.pop : ''}`}
      style={landed && !reducedMotion ? { animationDelay: `${i * POP_STEP}ms` } : undefined}
      aria-label={label}
    >
      {child}
    </div>
  )

  let dice: React.ReactNode
  let resultText = ''
  if (spec.mode === 'move') {
    const energyLabel = (i: number) => {
      const f = styleFaces[display.energy[i]]
      if (!f) return ''
      return f.own + f.star === 0 ? 'からっぽ' : [f.own ? `タイプ${f.own}` : '', f.star ? `ほし${f.star}` : ''].filter(Boolean).join('と')
    }
    dice = [
      zone(0, <MonsterSprite id={spec.monster} evolved={spec.evolved} orientation={display.orientation} className={styles.charaDie} />, 'キャラダイス'),
      ...display.energy.map((fi, i) => zone(i + 1, <EnergyFaceView face={styleFaces[fi]} type={spec.type} />, `エネルギーダイス ${landed ? energyLabel(i) : ''}`)),
    ]
    if (landed) resultText = display.energy.map(energyLabel).join('、')
  } else {
    const hit = display.evolve < spec.hitFaces
    dice = [zone(0, <EvolveFaceView hit={hit} />, 'しんかダイス')]
    if (landed) resultText = hit ? 'しんか' : 'はずれ'
  }

  const spinning = phase === 'spin'
  return (
    <div className={styles.rollArea}>
      <div
        className={`${styles.diceMat} ${phase !== 'land' ? styles.diceMatDark : ''}`}
        onClick={spinning && !auto ? stop : undefined}
        data-phase={phase}
        data-testid="dice-mat"
      >
        {dice}
        {stamp && <span className={styles.stamp} aria-hidden="true">ドン！</span>}
      </div>
      <p className={styles.srOnly} aria-live="polite">{landed ? `でた！ ${resultText}` : ''}</p>
      {!auto && (
        <button type="button" className={styles.stopButton} onClick={stop} disabled={!spinning}>
          {spinning ? 'とめる！' : '…'}
        </button>
      )}
    </div>
  )
}
