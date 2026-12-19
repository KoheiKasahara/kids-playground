import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type RefObject } from 'react'
import { primeAudio } from '../../audio/sound'
import { useSoundToggle } from '../../audio/useSoundToggle'
import GameBackButton from '../../components/GameBackButton'
import GamePlaySurface from '../../components/GamePlaySurface'
import { useGameIntroPlaying } from '../../components/gameIntroState'
import { observeGameActivity } from '../../utils/gameActivity'
import { CHARACTER_ART } from './art'
import { chooseTarget, cpuTool, createBattle, nextTurn, resolveRoll, startRoll, targetsFor, type Battle, type BattleEffect, type Fighter, type Seat, type Tool } from './battle'
import { CHARACTERS, ERASER_KINDS, ERASERS, faceLabel, PICKABLE_CHARACTERS, RECOMMENDED_ERASER, type CharacterId, type EraserKind, type Mark, type Move, type PickableCharacter } from './characters'
import { lacquer } from './pencilColors'
import PencilRollDialog from './PencilRollDialog'
import { playBatoenSound, type BatoenSound } from './sounds'
import { strikesOf, type Strike } from './strikes'
import styles from './BatoenPlay.module.css'

const MOTION_QUERY = '(prefers-reduced-motion: reduce)'
const CPU_TURN_NOTICE_MS = 1400
const EFFECT_MS = 690
/** こうげきは ふみこみ → 線と たま → あたる の順に 見せるので 長めに とる。 */
const ATTACK_EFFECT_MS = 1200
type Speed = 'slow' | 'fast'
type CpuMode = 'auto' | 'tap'

const readMotion = () => window.matchMedia?.(MOTION_QUERY).matches ?? false
function subscribeMotion(listener: () => void) {
  const query = window.matchMedia?.(MOTION_QUERY)
  query?.addEventListener('change', listener)
  return () => query?.removeEventListener('change', listener)
}

const seatLabel = (seat: Seat) => seat === 0 ? 'きみ' : `CPU ${seat}`
const turnLabel = (seat: Seat) => `${seatLabel(seat)}の ばん`

function CpuModePicker({ mode, onChange, compact = false }: { mode: CpuMode; onChange: (mode: CpuMode) => void; compact?: boolean }) {
  return (
    <div className={styles.cpuMode} data-compact={compact} role="group" aria-labelledby="batoen-cpu-mode">
      <span id="batoen-cpu-mode">{compact ? 'CPU' : 'CPUの すすみかた'}</span>
      <div className={styles.cpuModeButtons}>
        <button type="button" aria-pressed={mode === 'auto'} onClick={() => onChange('auto')}>オート</button>
        <button type="button" aria-pressed={mode === 'tap'} onClick={() => onChange('tap')}>タップ</button>
      </div>
    </div>
  )
}

function SpeedPicker({ speed, onChange, compact = false }: { speed: Speed; onChange: (speed: Speed) => void; compact?: boolean }) {
  return (
    <div className={styles.cpuMode} data-compact={compact} role="group" aria-label="はやさ">
      <span>はやさ</span>
      <div className={styles.cpuModeButtons}>
        <button type="button" aria-pressed={speed === 'slow'} onClick={() => onChange('slow')}>ゆっくり</button>
        <button type="button" aria-pressed={speed === 'fast'} onClick={() => onChange('fast')}>はやい</button>
      </div>
    </div>
  )
}

function EraserPicker({ kind, recommended, onChange }: {
  kind: EraserKind
  recommended: EraserKind
  onChange: (kind: EraserKind) => void
}) {
  return (
    <div className={styles.eraserPicker} role="group" aria-labelledby="batoen-eraser-kind">
      <span id="batoen-eraser-kind">けしごむ <small>1かいだけ つかえる</small></span>
      <div>
        {ERASER_KINDS.map(option => (
          <button key={option} type="button" aria-pressed={option === kind} onClick={() => onChange(option)}>
            <span className={styles.eraserChip} data-kind={option} aria-hidden="true" />
            {ERASERS[option].short}
            {option === recommended && <>{' '}<small>おすすめ</small></>}
          </button>
        ))}
      </div>
    </div>
  )
}

function FighterStatus({ fighter }: { fighter: Fighter }) {
  return (
    <span className={styles.health}>
      <span className={styles.seat}>{seatLabel(fighter.seat)}</span>
      <span className={styles.mark} data-mark={fighter.mark}>{fighter.mark}</span>
      <span>{fighter.hp}/{fighter.maxHp}</span>
      {fighter.guard > 0 && <span className={styles.guard} aria-label={`ガード ${fighter.guard}`}>◇{fighter.guard}</span>}
      {fighter.hp > 0 && <FighterConditions fighter={fighter} />}
      {fighter.eraser && fighter.hp > 0 && <span className={styles.eraserChip} data-kind={fighter.eraserKind} aria-hidden="true" />}
      <span className={styles.meter} style={{ width: `${fighter.hp / fighter.maxHp * 100}%` }} aria-hidden="true" />
    </span>
  )
}

function FighterConditions({ fighter }: { fighter: Fighter }) {
  const items = [
    fighter.poison > 0 && { key: 'poison', text: `どく${fighter.poison}`, label: `どく のこり${fighter.poison}かい` },
    fighter.asleep && { key: 'sleep', text: 'Zz', label: 'ねむり' },
    fighter.charged && { key: 'charge', text: '×2', label: 'ちからため' },
    fighter.reflect && { key: 'reflect', text: '↩', label: 'はねかえし' },
    fighter.awake > 0 && { key: 'awake', text: `⚡${fighter.awake}`, label: `かくせい のこり${fighter.awake}かい` },
  ].filter(item => item !== false)
  return items.map(item => (
    <span key={item.key} className={styles.condition} data-condition={item.key} aria-label={item.label}>{item.text}</span>
  ))
}

function actionNotice(battle: Battle): string | undefined {
  const { phase } = battle
  if (phase.kind === 'targeting') {
    const what = phase.roll.move.kind === 'mimic' ? 'まねる あいてを えらぶ' : 'あいてを えらぶ'
    return `${phase.roll.critical ? 'かいしん！ ' : ''}${phase.roll.move.name} ・ ${what}`
  }
  if (phase.kind === 'effect') {
    const { move, impacts, critical, status, standing } = phase.effect
    const awakened = impacts.filter(impact => impact.awakened).map(impact => seatLabel(impact.seat))
    const awakening = awakened.length > 0 ? ` ・ ${awakened.join('・')}が かくせい！` : ''
    if (status) return `${move.name}${awakening}`
    if (move.kind === 'attack' && impacts.length === 0) return 'あいてが いない'
    if (move.kind === 'reverse') return `${move.name} ・ じゅんばんが ぎゃくに なった！`
    if (move.kind === 'heal' && impacts[0]?.delta === 0) return 'HPは まんたん'
    if (move.kind === 'again') return `${move.name} ・ もういちど ふれる！`
    if (move.kind === 'mimic') return `${move.name} ・ ${CHARACTERS[battle.fighters[battle.turn].character].name}に なった`
    const reflected = impacts.some(impact => impact.reflected)
    const actor = standing ? `${seatLabel(battle.turn)}の だいこうげき` : `${seatLabel(battle.turn)}の ${move.name}`
    const hitSeats = impacts.filter(impact => impact.seat !== battle.turn).map(impact => impact.seat)
    const targets = move.kind === 'attack' && move.target === 'all' && hitSeats.length > 1 ? 'みんな' : hitSeats.map(seatLabel).join('・')
    const line = move.kind === 'attack' && targets ? `${actor} ➜ ${targets}` : actor
    const recoil = move.kind === 'attack' && move.effect === 'recoil' ? -(impacts.find(impact => impact.seat === battle.turn)?.delta ?? 0) : 0
    const opening = standing ? 'えんぴつが たった！ ' : critical ? 'かいしんの いちげき！ ' : ''
    return `${opening}${line}${reflected ? ' ・ はねかえされた！' : ''}${recoil > 0 ? ` ・ じぶんにも ${recoil}` : ''}${awakening}`
  }
  return undefined
}

const conditionPopup = { poison: 'どく', sleep: 'Zz' } as const

type Point = { x: number; y: number }
type Geometry = { strikes: readonly Strike[]; width: number; height: number; points: Partial<Record<Seat, Point>> }

/** こうげきの 時間に しめる 割合。こうげきの 線が とどく ときに あいてが のけぞる。 */
const IMPACT_AT = .4
const RETURN_IMPACT_AT = .66
const LUNGE_SHARE = .3
const LUNGE_LIMIT = 80
const KNOCK = 14
const ARC_SHARE = .22
const ARC_LIMIT = 90

const px = (value: number) => `${Math.round(value)}px`
function towards(from: Point, to: Point, length: number): Point {
  const dx = to.x - from.x
  const dy = to.y - from.y
  const distance = Math.hypot(dx, dy)
  return distance < 1 ? { x: 0, y: 0 } : { x: dx / distance * length, y: dy / distance * length }
}
const average = (points: readonly Point[]): Point => ({
  x: points.reduce((sum, point) => sum + point.x, 0) / points.length,
  y: points.reduce((sum, point) => sum + point.y, 0) / points.length,
})

/** こうげきした側が ふみこむ むきと、うけた側が のけぞる むき。 */
function fighterMotionStyle(seat: Seat, battle: Battle, geometry: Geometry | null): CSSProperties | undefined {
  if (!geometry) return undefined
  const { strikes, points } = geometry
  const self = points[seat]
  if (!self) return undefined
  const style: Record<string, string | number> = {}
  const aimed = strikes.filter(strike => strike.from === seat && strike.kind !== 'return')
    .map(strike => points[strike.to]).filter(point => point !== undefined)
  if (aimed.length > 0) {
    const goal = average(aimed)
    const lunge = towards(self, goal, Math.min(LUNGE_LIMIT, Math.hypot(goal.x - self.x, goal.y - self.y) * LUNGE_SHARE))
    style['--lunge-x'] = px(lunge.x)
    style['--lunge-y'] = px(lunge.y)
  }
  const incoming = strikes.find(strike => strike.to === seat && (strike.kind === 'hit' || strike.kind === 'return'))
  const source = incoming && points[incoming.from]
  if (source) {
    const knock = towards(source, self, KNOCK)
    style['--knock-x'] = px(knock.x)
    style['--knock-y'] = px(knock.y)
  }
  if (strikes.some(strike => strike.to === seat && strike.kind !== 'return')) style['--impact-at'] = IMPACT_AT
  else if (seat === battle.turn && strikes.length > 0) {
    // The attacker is hurt by a returned attack or heals from a drain after the hit lands.
    style['--impact-at'] = strikes.some(strike => strike.kind === 'return') ? RETURN_IMPACT_AT : IMPACT_AT
  }
  return style as CSSProperties
}

function StrikeLayer({ geometry }: { geometry: Geometry }) {
  const { strikes, width, height, points } = geometry
  const lines = strikes.flatMap((strike, index) => {
    const from = points[strike.from]
    const to = points[strike.to]
    if (!from || !to) return []
    const distance = Math.hypot(to.x - from.x, to.y - from.y)
    if (distance < 1) return []
    // Arc upward so the beam does not run across fighters standing between the two.
    const normal = { x: (to.y - from.y) / distance, y: -(to.x - from.x) / distance }
    const up = normal.y > 0 || (normal.y === 0 && normal.x > 0) ? -1 : 1
    const lift = Math.min(distance * ARC_SHARE, ARC_LIMIT) * up
    const control = { x: (from.x + to.x) / 2 + normal.x * lift, y: (from.y + to.y) / 2 + normal.y * lift }
    // Keep both fighters visible by stopping the beam short of their bodies.
    const trim = Math.min(distance * .18, 48)
    const start = towards(from, control, trim)
    const end = towards(to, control, trim)
    const a = { x: from.x + start.x, y: from.y + start.y }
    const b = { x: to.x + end.x, y: to.y + end.y }
    const mid = { x: (a.x + b.x) / 4 + control.x / 2, y: (a.y + b.y) / 4 + control.y / 2 }
    const angle = (p: Point, q: Point) => `${Math.atan2(q.y - p.y, q.x - p.x)}rad`
    return [{
      key: `${strike.kind}-${strike.from}-${strike.to}-${index}`,
      strike,
      d: `M${a.x} ${a.y}Q${control.x} ${control.y} ${b.x} ${b.y}`,
      flight: {
        '--from-x': px(a.x), '--from-y': px(a.y), '--mid-x': px(mid.x), '--mid-y': px(mid.y), '--to-x': px(b.x), '--to-y': px(b.y),
        '--angle-from': angle(a, control), '--angle-mid': angle(a, b), '--angle-to': angle(control, b),
      } as CSSProperties,
      to,
    }]
  })
  const tone = (strike: Strike) => strike.kind === 'return' ? 'return' : strike.from === 0 ? 'player' : 'cpu'
  return (
    <>
      <svg className={styles.strikes} viewBox={`0 0 ${width} ${height}`} width={width} height={height} aria-hidden="true">
        <defs>
          {(['player', 'cpu', 'return'] as const).map(name => (
            <marker key={name} id={`batoen-arrow-${name}`} viewBox="0 0 10 10" refX="7" refY="5"
              markerWidth="4" markerHeight="4" orient="auto-start-reverse">
              <path d="M0 0 10 5 0 10z" className={styles.arrowHead} data-tone={name} />
            </marker>
          ))}
        </defs>
        {lines.map(({ key, strike, d }) => (
          <g key={key}>
            <path className={styles.beam} data-tone={tone(strike)} data-kind={strike.kind} d={d} pathLength={1} />
            {/* The arrowhead sits on its own path so it appears only once the beam arrives. */}
            <path className={styles.beamTip} data-kind={strike.kind} d={d} markerEnd={`url(#batoen-arrow-${tone(strike)})`} />
          </g>
        ))}
      </svg>
      {lines.map(({ key, strike, flight, to }) => (
        <span key={key} aria-hidden="true">
          <span className={styles.projectile} data-tone={tone(strike)} data-kind={strike.kind} style={flight} />
          {strike.kind !== 'return' && (
            <span className={styles.reticle} data-tone={tone(strike)} style={{ left: px(to.x), top: px(to.y) }} />
          )}
        </span>
      ))}
    </>
  )
}

function useStrikeGeometry(arena: RefObject<HTMLDivElement | null>, strikes: readonly Strike[]) {
  const [geometry, setGeometry] = useState<Geometry | null>(null)
  useLayoutEffect(() => {
    if (strikes.length === 0) return
    const measure = () => {
      const element = arena.current
      const box = element?.getBoundingClientRect()
      if (!element || !box || box.width < 1 || box.height < 1) return
      const points: Partial<Record<Seat, Point>> = {}
      for (const fighter of element.querySelectorAll<HTMLElement>('button[data-seat]')) {
        const art = fighter.querySelector('img')?.getBoundingClientRect()
        if (!art || art.width < 1) continue
        points[Number(fighter.dataset.seat) as Seat] = {
          x: art.left + art.width / 2 - box.left,
          y: art.top + art.height * .48 - box.top,
        }
      }
      setGeometry({ strikes, width: box.width, height: box.height, points })
    }
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [arena, strikes])
  return geometry?.strikes === strikes ? geometry : null
}

function Arena({ battle, onTarget }: { battle: Battle; onTarget: (seat: Seat) => void }) {
  const { phase } = battle
  const targets = phase.kind === 'targeting' ? targetsFor(battle, phase.roll.move) : []
  const effect = phase.kind === 'effect' ? phase.effect : null
  const detail = actionNotice(battle)
  const arena = useRef<HTMLDivElement>(null)
  const strikes = useMemo(() => strikesOf(battle), [battle])
  const geometry = useStrikeGeometry(arena, strikes)
  return (
    <div ref={arena} className={styles.arena} aria-label="たいせんの ば">
      {phase.kind !== 'finished' && (
        <div id="batoen-turn" className={styles.turnBanner} data-player={battle.turn === 0} role="status">
          <strong>{turnLabel(battle.turn)}</strong>
          <span>{CHARACTERS[battle.fighters[battle.turn].character].name}</span>
          {battle.direction < 0 && <span className={styles.direction}>↺ はんたいまわり</span>}
        </div>
      )}
      {battle.fighters.map(fighter => {
        const target = targets.includes(fighter.seat)
        const current = fighter.seat === battle.turn && phase.kind !== 'finished'
        const impact = effect?.impacts.find(item => item.seat === fighter.seat)
        const selfMove = current && !effect?.status ? effect?.move.kind : undefined
        const motion = impact && impact.delta < 0 ? 'hit'
          : impact && impact.delta > 0 ? 'heal'
            : impact && (impact.blocked > 0 || impact.reflected) ? 'guard'
              : current && effect?.status === 'sleep' ? 'sleep'
                : selfMove === 'attack' && effect && effect.impacts.length > 0 ? 'strike'
                  : selfMove === 'transform' || selfMove === 'mimic' ? 'transform'
                    : selfMove === 'guard' || selfMove === 'reflect' || selfMove === 'charge' || selfMove === 'again' ? 'guard'
                      : undefined
        const role = strikes.some(strike => strike.from === fighter.seat && strike.kind !== 'return') ? 'attacker'
          : strikes.some(strike => strike.to === fighter.seat && strike.kind !== 'return') ? 'target'
            : undefined
        const label = `${seatLabel(fighter.seat)} ${CHARACTERS[fighter.character].name} ${fighter.mark} HP ${fighter.hp}/${fighter.maxHp}${fighter.eraser ? ` ${ERASERS[fighter.eraserKind].name} あり` : ''}`
        return (
          <button
            key={fighter.seat}
            type="button"
            className={styles.fighter}
            data-seat={fighter.seat}
            data-active={current}
            data-defeated={fighter.hp === 0}
            data-motion={motion}
            data-role={role}
            data-awake={fighter.awake > 0 && fighter.hp > 0}
            style={fighterMotionStyle(fighter.seat, battle, geometry)}
            disabled={!target}
            aria-label={label}
            onClick={() => onTarget(fighter.seat)}
          >
            <img src={CHARACTER_ART[fighter.character]} width="140" height="140" alt="" draggable={false} />
            <span className={styles.turnBase} aria-hidden="true" />
            {current && <span className={styles.turnTag}>いまの ばん</span>}
            {target && <span className={styles.targetTag} aria-hidden="true">えらぶ</span>}
            {effect?.move.kind === 'attack' && impact && <span className={styles.attackFlash} data-blocked={impact.delta === 0} aria-hidden="true" />}
            <FighterStatus fighter={fighter} />
            {impact && (impact.delta !== 0 || impact.blocked > 0 || impact.reflected) && (
              <span className={styles.damage} data-heal={impact.delta > 0} data-critical={effect?.critical && impact.delta < 0} aria-hidden="true">
                {impact.delta > 0 ? `+${impact.delta}` : impact.delta < 0 ? `−${-impact.delta}` : impact.reflected ? '↩' : '◇'}
              </span>
            )}
            {impact?.condition && (
              <span className={styles.conditionPopup} data-condition={impact.condition} aria-hidden="true">
                {conditionPopup[impact.condition]}
              </span>
            )}
            {impact?.awakened && (
              <span className={styles.conditionPopup} data-condition="awake" aria-hidden="true">かくせい！</span>
            )}
          </button>
        )
      })}
      {geometry && <StrikeLayer geometry={geometry} />}
      {phase.kind === 'finished' && <h2 className={styles.result} role="status">{phase.won ? 'かち！' : 'まけ'}</h2>}
      {detail && <p className={styles.notice} role="status">{detail}</p>}
    </div>
  )
}

function effectSounds(effect: BattleEffect): BatoenSound[] {
  const sounds = moveSounds(effect)
  return effect.impacts.some(impact => impact.awakened) ? [...sounds, 'awaken'] : sounds
}

function moveSounds({ move, impacts, critical, status, standing }: BattleEffect): BatoenSound[] {
  if (status) return [status]
  if (impacts.some(impact => impact.reflected)) return ['reflect']
  if (move.kind === 'attack') {
    if (impacts.length === 0) return []
    const hit: BatoenSound = standing ? 'stand' : critical ? 'critical' : 'attack'
    return move.effect === 'poison' || move.effect === 'sleep' ? [hit, move.effect] : [hit]
  }
  switch (move.kind) {
    case 'heal': case 'guard': case 'transform': case 'charge': case 'again': case 'reverse': return [move.kind]
    case 'mimic': return ['transform']
    case 'reflect': return ['guard']
    case 'miss': return []
  }
}

type Inspection = {
  id: CharacterId
  eraser: EraserKind
  fighters?: readonly Fighter[]
  seat?: Seat
}

type MoveVisual = {
  tone: 'attack' | 'heal' | 'guard' | 'reflect' | 'charge' | 'special' | 'tempo' | 'miss'
  icon: string
  badge?: string
  mark?: Mark
  effectTag?: { key: string; text: string }
}

const EFFECT_TAGS = {
  poison: { key: 'poison', text: 'どく' },
  sleep: { key: 'sleep', text: 'ねむり' },
  drain: { key: 'drain', text: 'HPすう' },
  critical: { key: 'critical', text: 'かいしん' },
  recoil: { key: 'recoil', text: 'はんどう' },
} as const

function moveVisual(move: Move): MoveVisual {
  switch (move.kind) {
    case 'attack':
      return {
        tone: 'attack',
        icon: move.target === 'all' ? '✦' : '⚔',
        badge: move.power > 0 ? `${move.power}` : undefined,
        mark: move.target === '○' || move.target === '△' || move.target === '■' ? move.target : undefined,
        effectTag: move.effect ? EFFECT_TAGS[move.effect] : undefined,
      }
    case 'heal': return { tone: 'heal', icon: '♥', badge: `+${move.power}` }
    case 'guard': return { tone: 'guard', icon: '◇', badge: `◇${move.power}` }
    case 'reflect': return { tone: 'reflect', icon: '↩' }
    case 'charge': return { tone: 'charge', icon: '×2' }
    case 'transform': return { tone: 'special', icon: '★' }
    case 'mimic': return { tone: 'special', icon: '◎' }
    case 'again': return { tone: 'tempo', icon: '↻' }
    case 'reverse': return { tone: 'tempo', icon: '↺' }
    case 'miss': return { tone: 'miss', icon: '×' }
  }
}

function MoveList({ faces, compact = false }: { faces: readonly Move[]; compact?: boolean }) {
  return (
    <ol className={styles.moveList} data-compact={compact}>
      {faces.map((face, index) => {
        const visual = moveVisual(face)
        return (
          <li key={index} className={styles.moveCard} data-tone={visual.tone}>
            <span className={styles.moveIndex} aria-hidden="true">{index + 1}</span>
            <span className={styles.moveIcon} aria-hidden="true">{visual.icon}</span>
            <span className={styles.moveContent}>
              <span className={styles.moveTitleRow}>
                <strong>{face.name}</strong>
                {visual.mark && <span className={styles.mark} data-mark={visual.mark} aria-hidden="true">{visual.mark}</span>}
                {visual.effectTag && (
                  <span className={styles.moveTag} data-effect={visual.effectTag.key} aria-hidden="true">
                    {visual.effectTag.text}
                  </span>
                )}
              </span>
              <span className={styles.moveDesc}>{faceLabel(face)}</span>
            </span>
            {visual.badge && <span className={styles.movePower} aria-hidden="true">{visual.badge}</span>}
          </li>
        )
      })}
    </ol>
  )
}

function FacesDialog({ id, eraser: initialEraser, fighters, seat: initialSeat, onClose }: Inspection & { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [selectedSeat, setSelectedSeat] = useState<Seat | undefined>(initialSeat)
  const activeFighter = fighters && selectedSeat !== undefined ? fighters[selectedSeat] : undefined
  const baseId = activeFighter ? activeFighter.character : id
  const eraserKind = activeFighter ? activeFighter.eraserKind : initialEraser
  const [form, setForm] = useState<CharacterId>(baseId)
  const [eraser, setEraser] = useState(false)
  const base = CHARACTERS[baseId]
  const character = CHARACTERS[form]
  const transformation = base.faces.find(move => move.kind === 'transform')
  const faces = eraser ? ERASERS[eraserKind].faces : character.faces

  useLayoutEffect(() => {
    const element = dialog.current
    element?.showModal()
    return () => element?.close()
  }, [])

  function selectFighter(fighter: Fighter) {
    setSelectedSeat(fighter.seat)
    setForm(fighter.character)
  }

  return (
    <dialog
      ref={dialog} className={styles.facesDialog} aria-labelledby="batoen-faces-title"
      onCancel={event => { event.preventDefault(); onClose() }}
    >
      <header className={styles.dialogHeader}>
        <h2 id="batoen-faces-title">{eraser ? `${ERASERS[eraserKind].name}の 6つのわざ` : `${character.name}の 6つのわざ`}</h2>
        <span>{eraser ? '1かいだけ つかえる' : `${character.mark} HP ${character.maxHp}`}</span>
      </header>
      {fighters && (
        <div className={styles.fighterTabs} role="group" aria-label="みる キャラを えらぶ">
          {fighters.map(fighter => (
            <button
              key={fighter.seat}
              type="button"
              className={styles.fighterTab}
              aria-pressed={fighter.seat === selectedSeat}
              data-defeated={fighter.hp === 0}
              onClick={() => selectFighter(fighter)}
            >
              <span>{seatLabel(fighter.seat)}</span>
              <small>{CHARACTERS[fighter.character].name}</small>
            </button>
          ))}
        </div>
      )}
      <div className={styles.facesBody}>
        <div className={styles.facesArt}>
          {eraser ? <span className={styles.eraserPicture} data-kind={eraserKind} aria-hidden="true" />
            : <img src={CHARACTER_ART[form]} width="140" height="140" alt="" />}
        </div>
        <MoveList faces={faces} />
      </div>
      <footer className={styles.facesFooter}>
        <button type="button" className={styles.secondary} aria-pressed={eraser} onClick={() => setEraser(!eraser)}>
          けしごむ
        </button>
        {transformation && !eraser && (
          <button type="button" className={styles.secondary} onClick={() => setForm(form === baseId ? transformation.form : baseId)}>
            {form === baseId ? 'へんしんの あと' : 'へんしんの まえ'}
          </button>
        )}
        <button type="button" className={styles.secondary} onClick={onClose} autoFocus>とじる</button>
      </footer>
    </dialog>
  )
}

export default function BatoenPlay() {
  const [picked, setPicked] = useState<PickableCharacter>('whelp')
  const [eraser, setEraser] = useState<EraserKind>(RECOMMENDED_ERASER.whelp)
  const [speed, setSpeed] = useState<Speed>('slow')
  const timeScale = speed === 'slow' ? 2 : 1
  const [cpuMode, setCpuMode] = useState<CpuMode>('auto')
  const [battle, setBattle] = useState<Battle | null>(null)
  const [inspecting, setInspecting] = useState<Inspection | null>(null)
  const [active, setActive] = useState(true)
  const [sound, toggleSound] = useSoundToggle()
  const reducedMotion = useSyncExternalStore(subscribeMotion, readMotion, () => false)
  const game = useRef<HTMLElement>(null)
  const phase = battle?.phase
  const playerTurn = battle?.turn === 0
  const autoRoll = phase?.kind === 'ready' && !playerTurn && cpuMode === 'auto'
  const ongoing = battle !== null && phase?.kind !== 'finished'
  useGameIntroPlaying(battle !== null)
  useEffect(() => observeGameActivity(setActive), [])

  useEffect(() => {
    if (!battle || !active || inspecting) return
    if (!autoRoll && battle.phase.kind !== 'effect') return

    const delay = (autoRoll ? CPU_TURN_NOTICE_MS : strikesOf(battle).length > 0 ? ATTACK_EFFECT_MS : EFFECT_MS) * timeScale
    const timer = window.setTimeout(() => {
      const next = autoRoll ? startRoll(battle, Math.random(), Math.random(), cpuTool(battle), Math.random()) : nextTurn(battle)
      setBattle(latest => latest === battle ? next : latest)
    }, delay)
    return () => window.clearTimeout(timer)
  }, [active, autoRoll, battle, inspecting, timeScale])

  const soundTimeScale = useRef(timeScale)
  useEffect(() => { soundTimeScale.current = timeScale }, [timeScale])
  useEffect(() => {
    if (phase?.kind === 'finished') playBatoenSound(phase.won ? 'win' : 'lose')
    if (phase?.kind !== 'effect') return
    const sounds = effectSounds(phase.effect)
    const play = () => sounds.forEach(sound => playBatoenSound(sound))
    const { move, impacts, status } = phase.effect
    if (move.kind !== 'attack' || status || impacts.length === 0) return play()
    // Attack sounds wait for the beam to reach the target.
    const timer = window.setTimeout(play, IMPACT_AT * 1000 * soundTimeScale.current)
    return () => window.clearTimeout(timer)
  }, [phase])

  const finishRoll = useCallback(() => {
    const sample = Math.random()
    setBattle(current => current ? resolveRoll(current, sample) : current)
  }, [])

  function begin() {
    primeAudio()
    playBatoenSound('start')
    setBattle(createBattle(picked, Math.random, eraser))
    game.current?.scrollIntoView?.({ block: 'start' })
  }

  function roll(tool: Tool = 'pencil') {
    primeAudio()
    if (tool === 'eraser') playBatoenSound('eraser')
    const sample = Math.random()
    const criticalSample = Math.random()
    const standSample = Math.random()
    setBattle(current => {
      if (!current) return current
      if (current.turn === 0) return startRoll(current, sample, criticalSample, tool, standSample)
      return cpuMode === 'tap' ? startRoll(current, sample, criticalSample, cpuTool(current), standSample) : current
    })
  }

  function selectTarget(seat: Seat) {
    setBattle(current => current ? chooseTarget(current, seat) : current)
  }

  function showSelection() {
    setBattle(null)
    game.current?.scrollIntoView?.({ block: 'start' })
  }

  const canRoll = phase?.kind === 'ready' && (playerTurn || cpuMode === 'tap')
  const rollButton = useRef<HTMLButtonElement>(null)
  const targetFocus = useRef(false)
  useEffect(() => {
    if (phase?.kind === 'targeting') {
      game.current?.querySelector<HTMLButtonElement>('button[data-seat]:enabled')?.focus({ preventScroll: true })
      targetFocus.current = true
    }
    if (canRoll && (targetFocus.current || document.activeElement === document.body)) {
      rollButton.current?.focus({ preventScroll: true })
      targetFocus.current = false
    }
  }, [canRoll, phase?.kind])

  const pickedCharacter = CHARACTERS[picked]
  const pickedHasTransform = pickedCharacter.faces.some(move => move.kind === 'transform')

  const battleScreen = battle && (
    <section className={styles.battle} aria-label="4人たいせん">
      {phase?.kind !== 'finished' && (
        <div className={styles.battleSettings}>
          <CpuModePicker mode={cpuMode} onChange={setCpuMode} compact />
          <SpeedPicker speed={speed} onChange={setSpeed} compact />
        </div>
      )}
      <Arena battle={battle} onTarget={selectTarget} />
      <div className={styles.dock} data-finished={phase?.kind === 'finished'} data-targeting={phase?.kind === 'targeting'}>
        {phase?.kind === 'finished' ? (
          <div className={styles.dockFinished}>
            <button type="button" className={styles.primary} onClick={begin}>もういちど</button>
            <button type="button" className={styles.secondary} onClick={showSelection}>キャラを えらぶ</button>
          </div>
        ) : (
          <>
            {phase?.kind === 'targeting' && (
              <p className={styles.targetGuide}>あいてを タップして えらぼう</p>
            )}
            <div className={styles.dockPrimary}>
              <button type="button" ref={rollButton} className={styles.primary}
                onClick={() => roll()} disabled={!canRoll} aria-describedby="batoen-turn">
                {playerTurn ? 'えんぴつを ふる' : cpuMode === 'tap' ? 'つぎへ' : 'オートで すすむ'}
              </button>
            </div>
            <div className={styles.dockSub} data-has-eraser={battle.fighters[0].eraser}>
              {battle.fighters[0].eraser && (
                <button type="button" className={styles.eraserButton} aria-label={`${ERASERS[battle.fighters[0].eraserKind].name}を ふる 1かいだけ`}
                  onClick={() => roll('eraser')} disabled={!canRoll || !playerTurn}>
                  <span className={styles.eraserChip} data-kind={battle.fighters[0].eraserKind} aria-hidden="true" />
                  <span className={styles.eraserButtonText}>
                    <span>けしごむを ふる</span>
                    <small>{ERASERS[battle.fighters[0].eraserKind].short} ・ 1かいだけ</small>
                  </span>
                </button>
              )}
              <button type="button" className={styles.secondary} onClick={() => {
                const fighter = battle.fighters[battle.turn]
                setInspecting({ id: fighter.character, eraser: fighter.eraserKind, fighters: battle.fighters, seat: battle.turn })
              }}>
                6つのわざ
              </button>
            </div>
          </>
        )}
      </div>
    </section>
  )

  return (
    <main ref={game} className={styles.game} data-battle={battle !== null} style={{ '--effect-time': `${timeScale}s` } as CSSProperties}>
      <header className={styles.header}>
        <GameBackButton to="/" onBack={battle ? showSelection : undefined} />
        <h1>バトエン</h1>
        <button type="button" className={styles.sound} aria-label="おと" aria-pressed={sound} onClick={toggleSound}>
          <span aria-hidden="true">{sound ? '♫' : '♪'}</span>
        </button>
      </header>
      {battle ? ongoing ? <GamePlaySurface>{battleScreen}</GamePlaySurface> : battleScreen : (
        <section className={styles.selection} aria-label="キャラえらび">
          <div className={styles.selectionMain}>
            <h2>きみの キャラ</h2>
            <div className={styles.roster}>
              {PICKABLE_CHARACTERS.map(id => {
                const character = CHARACTERS[id]
                return (
                  <button
                    key={id} type="button" className={styles.card} aria-pressed={id === picked}
                    onClick={() => { setPicked(id); setEraser(RECOMMENDED_ERASER[id]); playBatoenSound('pick') }}
                  >
                    <span className={styles.cardVisual} aria-hidden="true">
                      <span className={styles.pencilSample} style={{
                        '--barrel': lacquer[id][0], '--cap': lacquer[id][1],
                      } as CSSProperties}>
                        <i>{character.mark}</i>
                        <span className={styles.pencilBody} />
                        <b>{character.name}</b>
                        <small>{character.maxHp}</small>
                      </span>
                      <img className={styles.cardPortrait} src={CHARACTER_ART[id]} width="140" height="140" alt="" />
                    </span>
                    <strong className={styles.cardName}>{character.name}</strong>
                    <span className={styles.cardMeta}><b className={styles.mark} data-mark={character.mark}>{character.mark}</b> HP {character.maxHp}</span>
                  </button>
                )
              })}
            </div>
            <div className={styles.selectionSetup}>
              <EraserPicker kind={eraser} recommended={RECOMMENDED_ERASER[picked]} onChange={kind => { setEraser(kind); playBatoenSound('pick') }} />
              <div className={styles.selectionSettings}>
                <CpuModePicker mode={cpuMode} onChange={setCpuMode} />
                <SpeedPicker speed={speed} onChange={setSpeed} />
              </div>
            </div>
          </div>
          <aside className={styles.selectionAside} aria-label="えらんだ キャラの しょうさい">
            <div className={styles.selectionPreview}>
              <div className={styles.previewHead}>
                <img src={CHARACTER_ART[picked]} width="96" height="96" alt="" />
                <div>
                  <h3>{pickedCharacter.name}</h3>
                  <p>
                    <b className={styles.mark} data-mark={pickedCharacter.mark}>{pickedCharacter.mark}</b>
                    <span>HP {pickedCharacter.maxHp}</span>
                    {pickedHasTransform && <span className={styles.previewBadge}>★ へんしんあり</span>}
                  </p>
                </div>
              </div>
              <MoveList faces={pickedCharacter.faces} compact />
            </div>
            <div className={styles.selectionActions}>
              <div className={styles.pickedSummary}>
                <strong>{pickedCharacter.name}</strong>
                <span><b className={styles.mark} data-mark={pickedCharacter.mark}>{pickedCharacter.mark}</b> HP {pickedCharacter.maxHp}</span>
              </div>
              <button type="button" className={styles.secondary} onClick={() => setInspecting({ id: picked, eraser })}>6つのわざ</button>
              <button type="button" className={styles.primary} onClick={begin}>4人たいせん</button>
            </div>
          </aside>
        </section>
      )}
      {inspecting && <FacesDialog {...inspecting} onClose={() => setInspecting(null)} />}
      {battle && phase?.kind === 'rolling' && (
        <PencilRollDialog
          characterId={battle.fighters[battle.turn].character} tool={phase.roll.tool} faceIndex={phase.roll.faceIndex} critical={phase.roll.critical}
          standing={phase.roll.standing}
          turnLabel={turnLabel(battle.turn)} human={playerTurn}
          active={active} timeScale={timeScale} reducedMotion={reducedMotion} onFinish={finishRoll}
        />
      )}
    </main>
  )
}
