import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from 'react'
import { primeAudio } from '../../audio/sound'
import { useSoundToggle } from '../../audio/useSoundToggle'
import GameBackButton from '../../components/GameBackButton'
import GamePlaySurface from '../../components/GamePlaySurface'
import { useGameIntroPlaying } from '../../components/gameIntroState'
import { observeGameActivity } from '../../utils/gameActivity'
import { CHARACTER_ART } from './art'
import { chooseTarget, createBattle, nextTurn, resolveRoll, startRoll, targetsFor, type Battle, type Fighter, type Seat } from './battle'
import { CHARACTERS, faceLabel, PICKABLE_CHARACTERS, type CharacterId, type PickableCharacter } from './characters'
import { lacquer } from './pencilColors'
import PencilRollDialog from './PencilRollDialog'
import { playBatoenSound } from './sounds'
import styles from './BatoenPlay.module.css'

const MOTION_QUERY = '(prefers-reduced-motion: reduce)'
const CPU_TURN_NOTICE_MS = 1400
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

function CpuModePicker({ mode, onChange }: { mode: CpuMode; onChange: (mode: CpuMode) => void }) {
  return (
    <div className={styles.cpuMode} role="group" aria-labelledby="batoen-cpu-mode">
      <span id="batoen-cpu-mode">CPUの すすみかた</span>
      <div className={styles.cpuModeButtons}>
        <button type="button" aria-pressed={mode === 'auto'} onClick={() => onChange('auto')}>オート</button>
        <button type="button" aria-pressed={mode === 'tap'} onClick={() => onChange('tap')}>タップ</button>
      </div>
    </div>
  )
}

function SpeedPicker({ speed, onChange }: { speed: Speed; onChange: (speed: Speed) => void }) {
  return (
    <div className={styles.cpuMode} role="group" aria-label="はやさ">
      <span>はやさ</span>
      <div className={styles.cpuModeButtons}>
        <button type="button" aria-pressed={speed === 'slow'} onClick={() => onChange('slow')}>ゆっくり</button>
        <button type="button" aria-pressed={speed === 'fast'} onClick={() => onChange('fast')}>はやい</button>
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
      <span className={styles.meter} style={{ width: `${fighter.hp / fighter.maxHp * 100}%` }} aria-hidden="true" />
    </span>
  )
}

function actionNotice(phase: Battle['phase']): string | undefined {
  if (phase.kind === 'targeting') return `${faceLabel(phase.roll.move)} ・ あいてを えらぶ`
  if (phase.kind === 'effect') {
    const { move, impacts } = phase.effect
    if (move.kind === 'attack' && impacts.length === 0) return 'あいてが いない'
    if (move.kind === 'heal' && impacts[0]?.delta === 0) return 'HPは まんたん'
    return faceLabel(move)
  }
  return undefined
}

function Arena({ battle, onTarget }: { battle: Battle; onTarget: (seat: Seat) => void }) {
  const { phase } = battle
  const targets = phase.kind === 'targeting' ? targetsFor(battle, phase.roll.move) : []
  const effect = phase.kind === 'effect' ? phase.effect : null
  const detail = actionNotice(phase)
  return (
    <div className={styles.arena} aria-label="たいせんの ば">
      {phase.kind !== 'finished' && (
        <div id="batoen-turn" className={styles.turnBanner} data-player={battle.turn === 0} role="status">
          <strong>{turnLabel(battle.turn)}</strong>
          <span>{CHARACTERS[battle.fighters[battle.turn].character].name}</span>
        </div>
      )}
      {battle.fighters.map(fighter => {
        const target = targets.includes(fighter.seat)
        const current = fighter.seat === battle.turn && phase.kind !== 'finished'
        const impact = effect?.impacts.find(item => item.seat === fighter.seat)
        const motion = impact && impact.delta < 0 ? 'hit'
          : impact && impact.delta > 0 ? 'heal'
            : impact && impact.blocked > 0 ? 'guard'
              : current && effect?.move.kind === 'attack' && effect.impacts.length > 0 ? 'strike'
                : current && (effect?.move.kind === 'transform' || effect?.move.kind === 'guard') ? effect.move.kind
                  : undefined
        const label = `${seatLabel(fighter.seat)} ${CHARACTERS[fighter.character].name} ${fighter.mark} HP ${fighter.hp}/${fighter.maxHp}`
        return (
          <button
            key={fighter.seat}
            type="button"
            className={styles.fighter}
            data-seat={fighter.seat}
            data-active={current}
            data-defeated={fighter.hp === 0}
            data-motion={motion}
            disabled={!target}
            aria-label={label}
            onClick={() => onTarget(fighter.seat)}
          >
            <img src={CHARACTER_ART[fighter.character]} width="140" height="140" alt="" draggable={false} />
            <span className={styles.turnBase} aria-hidden="true" />
            {current && <span className={styles.turnTag}>いまの ばん</span>}
            {effect?.move.kind === 'attack' && impact && <span className={styles.attackFlash} data-blocked={impact.delta === 0} aria-hidden="true" />}
            <FighterStatus fighter={fighter} />
            {impact && (impact.delta !== 0 || impact.blocked > 0) && (
              <span className={styles.damage} data-heal={impact.delta > 0} aria-hidden="true">
                {impact.delta > 0 ? `+${impact.delta}` : impact.delta < 0 ? `−${-impact.delta}` : '◇'}
              </span>
            )}
          </button>
        )
      })}
      {phase.kind === 'finished' && <h2 className={styles.result} role="status">{phase.won ? 'かち！' : 'まけ'}</h2>}
      {detail && <p className={styles.notice} role="status">{detail}</p>}
    </div>
  )
}

function FacesDialog({ id, onClose }: { id: CharacterId; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [form, setForm] = useState(id)
  const base = CHARACTERS[id]
  const character = CHARACTERS[form]
  const transformation = base.faces.find(move => move.kind === 'transform')

  useLayoutEffect(() => {
    const element = dialog.current
    element?.showModal()
    return () => element?.close()
  }, [])

  return (
    <dialog
      ref={dialog} className={styles.facesDialog} aria-labelledby="batoen-faces-title"
      onCancel={event => { event.preventDefault(); onClose() }}
    >
      <header className={styles.dialogHeader}>
        <h2 id="batoen-faces-title">{character.name}の 6つのわざ</h2>
        <span>{character.mark} HP {character.maxHp}</span>
      </header>
      <div className={styles.facesBody}>
        <img src={CHARACTER_ART[form]} width="140" height="140" alt="" />
        <ol>{character.faces.map((face, index) => <li key={index}>{faceLabel(face)}</li>)}</ol>
      </div>
      <footer className={styles.facesFooter}>
        {transformation && (
          <button type="button" className={styles.secondary} onClick={() => setForm(form === id ? transformation.form : id)}>
            {form === id ? 'へんしんの あと' : 'へんしんの まえ'}
          </button>
        )}
        <button type="button" className={styles.secondary} onClick={onClose} autoFocus>とじる</button>
      </footer>
    </dialog>
  )
}

export default function BatoenPlay() {
  const [picked, setPicked] = useState<PickableCharacter>('whelp')
  const [speed, setSpeed] = useState<Speed>('slow')
  const timeScale = speed === 'slow' ? 2 : 1
  const [cpuMode, setCpuMode] = useState<CpuMode>('auto')
  const [battle, setBattle] = useState<Battle | null>(null)
  const [inspecting, setInspecting] = useState<CharacterId | null>(null)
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

    const delay = (autoRoll ? CPU_TURN_NOTICE_MS : 690) * timeScale
    const timer = window.setTimeout(() => {
      const next = autoRoll ? startRoll(battle, Math.random()) : nextTurn(battle)
      setBattle(latest => latest === battle ? next : latest)
    }, delay)
    return () => window.clearTimeout(timer)
  }, [active, autoRoll, battle, inspecting, timeScale])

  useEffect(() => {
    if (phase?.kind === 'rolling' && !reducedMotion) playBatoenSound('roll')
    if (phase?.kind === 'finished') playBatoenSound(phase.won ? 'win' : 'lose')
    if (phase?.kind === 'effect') {
      const { move, impacts } = phase.effect
      if (move.kind === 'attack' && impacts.length > 0) playBatoenSound('attack')
      if (move.kind === 'heal' || move.kind === 'guard' || move.kind === 'transform') playBatoenSound(move.kind)
    }
  }, [phase, reducedMotion])

  const finishRoll = useCallback(() => {
    const sample = Math.random()
    setBattle(current => current ? resolveRoll(current, sample) : current)
  }, [])

  function begin() {
    primeAudio()
    playBatoenSound('start')
    setBattle(createBattle(picked))
    game.current?.scrollIntoView?.({ block: 'start' })
  }

  function roll() {
    primeAudio()
    const sample = Math.random()
    setBattle(current => current && (current.turn === 0 || cpuMode === 'tap') ? startRoll(current, sample) : current)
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

  const battleScreen = battle && (
    <section className={styles.battle} aria-label="4人たいせん">
      <Arena battle={battle} onTarget={selectTarget} />
      <div className={styles.dock}>
        {phase?.kind === 'finished' ? (
          <>
            <button type="button" className={styles.primary} onClick={begin}>もういちど</button>
            <button type="button" className={styles.secondary} onClick={showSelection}>キャラを えらぶ</button>
          </>
        ) : (
          <>
            <CpuModePicker mode={cpuMode} onChange={setCpuMode} />
            <SpeedPicker speed={speed} onChange={setSpeed} />
            <button type="button" ref={rollButton} className={styles.primary}
              onClick={roll} disabled={!canRoll} aria-describedby="batoen-turn">
              {playerTurn ? 'えんぴつを ふる' : cpuMode === 'tap' ? 'つぎへ' : 'オートで すすむ'}
            </button>
            <button type="button" className={styles.secondary} onClick={() => setInspecting(battle.fighters[battle.turn].character)}>
              6つのわざ
            </button>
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
          <h2>きみの キャラ</h2>
          <div className={styles.roster}>
            {PICKABLE_CHARACTERS.map(id => {
              const character = CHARACTERS[id]
              return (
                <button
                  key={id} type="button" className={styles.card} aria-pressed={id === picked}
                  onClick={() => { setPicked(id); playBatoenSound('pick') }}
                >
                  <span className={styles.pencilSample} aria-hidden="true" style={{
                    '--barrel': lacquer[id][0], '--cap': lacquer[id][1],
                  } as CSSProperties}>
                    <i>{character.mark}</i>
                    <img src={CHARACTER_ART[id]} alt="" />
                    <b>{character.name}</b><small>HP {character.maxHp}</small>
                  </span>
                  <strong>{character.name}</strong>
                  <span><b className={styles.mark} data-mark={character.mark}>{character.mark}</b> HP {character.maxHp}</span>
                </button>
              )
            })}
          </div>
          <div className={styles.selectionActions}>
            <CpuModePicker mode={cpuMode} onChange={setCpuMode} />
            <SpeedPicker speed={speed} onChange={setSpeed} />
            <button type="button" className={styles.secondary} onClick={() => setInspecting(picked)}>6つのわざ</button>
            <button type="button" className={styles.primary} onClick={begin}>4人たいせん</button>
          </div>
        </section>
      )}
      {inspecting && <FacesDialog id={inspecting} onClose={() => setInspecting(null)} />}
      {battle && phase?.kind === 'rolling' && (
        <PencilRollDialog
          characterId={battle.fighters[battle.turn].character} faceIndex={phase.roll.faceIndex}
          turnLabel={turnLabel(battle.turn)} human={playerTurn}
          active={active} timeScale={timeScale} reducedMotion={reducedMotion} onFinish={finishRoll}
        />
      )}
    </main>
  )
}
