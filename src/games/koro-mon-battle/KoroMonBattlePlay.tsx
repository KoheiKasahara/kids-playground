import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import GameBackButton from '../../components/GameBackButton'
import GamePlaySurface from '../../components/GamePlaySurface'
import { useGameIntroPlaying } from '../../components/gameIntroState'
import { primeAudio } from '../../audio/sound'
import { useSoundToggle } from '../../audio/useSoundToggle'
import { vibrate } from '../../utils/haptics'
import {
  DICE_STYLES, MONSTERS, ORIENTATION_LABEL, TYPE_LABEL, WEAKNESS, diceStyleById, monsterById,
  type DiceStyleId, type Monster, type MonsterId, type Move, type TypeId,
} from './data'
import { CPU_LEVELS, CPU_LEVEL_LABEL, chooseCpuAction, chooseCpuDiceStyle, type CpuAction } from './cpu'
import { DiceRoll, EnergyFaceView, EvolveFaceView, type DiceOutcome, type DiceSpec } from './DiceRoll'
import { Icon } from './icons'
import { effectText, orientationText } from './text'
import { MonsterSprite } from './MonsterSprite'
import {
  canEvolve, createBattle, currentForm, energyDiceCount, evolveChance, evolveHitFaces, moveChance, other, resolveEvolve, resolveMove,
  rollEnergy, rollEvolveDie, rollOrientation, usableMoves,
  type Battle, type EvolveResult, type Fighter, type MoveResult, type Side,
} from './rules'
import {
  playEvolve, playEvolveCharge, playGuard, playHeal, playHit, playLose, playMiss, playSelect, playSuccess, playWin,
} from './sounds'
import { readSave, writeSave, type KoroSave } from './storage'
import styles from './KoroMonBattlePlay.module.css'

const TITLE = 'コロコロ・モンバトル'

const CPU_THINK_MS = 900
const HIT_DELAY_MS = 380
const ROULETTE_STEP_MS = 110
const ROULETTE_SPIN_MS = 1400
const ROULETTE_HOLD_MS = 900

type Screen = 'title' | 'pickMe' | 'pickCpu' | 'dice' | 'battle' | 'result'
type Phase =
  | { kind: 'roulette' }
  | { kind: 'choose' }
  | { kind: 'cpuThink'; action: CpuAction }
  | { kind: 'roll'; side: Side; action: CpuAction }
  | { kind: 'outcome'; result: MoveResult | EvolveResult }

type Fx = { id: number; side: Side; kind: 'hit' | 'heal' | 'guard' | 'evolve'; text: string }

function reducedMotion() {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
}

const rng = () => Math.random()

function chanceStars(p: number) {
  const n = p >= .8 ? 3 : p >= .5 ? 2 : 1
  return { text: '★'.repeat(n) + '☆'.repeat(3 - n), label: n === 3 ? 'きまりやすい' : n === 2 ? 'ときどき きまる' : 'きまりにくい' }
}

function CostIcons({ move, type }: { move: Move; type: TypeId }) {
  const marks = [...Array<TypeId | 'star'>(move.own).fill(type), ...Array<'star'>(move.star).fill('star')]
  const label = [move.own ? `${TYPE_LABEL[type]} ${move.own}` : '', move.star ? `ほし ${move.star}` : ''].filter(Boolean).join('、')
  return (
    <span className={styles.cost} role="img" aria-label={`いる マーク ${label}`}>
      {marks.map((k, i) => <Icon key={i} kind={k} decorative className={styles.costIcon} />)}
    </span>
  )
}

function TypeTag({ type, prefix }: { type: TypeId; prefix?: string }) {
  return (
    <span className={styles.tag}>
      {prefix && <span>{prefix}</span>}
      <Icon kind={type} decorative className={styles.tagIcon} />
      {TYPE_LABEL[type]}
    </span>
  )
}

function MoveDetail({ move, type }: { move: Move; type: TypeId }) {
  return (
    <>
      <span className={styles.moveTop}>
        <b className={styles.moveName}>{move.name}</b>
        <CostIcons move={move} type={type} />
      </span>
      <span className={styles.moveInfo}>
        <span className={styles.moveDamage}>{move.damage > 0 ? `ダメージ ${move.damage}` : 'ダメージ なし'}</span>
        {move.base && <span>いつも：{effectText(move.base)}</span>}
        <span>{orientationText(move)}：{effectText(move.bonus)}</span>
      </span>
    </>
  )
}

function HpBar({ fighter }: { fighter: Fighter }) {
  const ratio = fighter.hp / fighter.maxHp
  const tone = ratio > .5 ? styles.hpHigh : ratio > .25 ? styles.hpMid : styles.hpLow
  return (
    <div className={styles.hpRow}>
      <span className={styles.hpLabel}>HP</span>
      <span className={styles.hpTrack} role="meter" aria-valuemin={0} aria-valuemax={fighter.maxHp} aria-valuenow={fighter.hp} aria-label="HP">
        <span className={`${styles.hpFill} ${tone}`} style={{ width: `${Math.max(0, ratio) * 100}%` }} />
      </span>
      <span className={styles.hpNumber}>{fighter.hp}/{fighter.maxHp}</span>
    </div>
  )
}

type Setup = { player: MonsterId; cpu: MonsterId | 'random'; diceStyle: DiceStyleId }

export default function KoroMonBattlePlay() {
  const [save, setSave] = useState<KoroSave>(() => readSave())
  const [screen, setScreen] = useState<Screen>('title')
  const [picked, setPicked] = useState<MonsterId>(() => save.monster ?? 'hinokoro')
  const [setup, setSetup] = useState<Setup>(() => ({ player: save.monster ?? 'hinokoro', cpu: 'random', diceStyle: save.diceStyle }))
  const [battle, setBattle] = useState<Battle | null>(null)
  const [phase, setPhase] = useState<Phase>({ kind: 'roulette' })
  const [selectedMove, setSelectedMove] = useState<number | null>(null)
  const [message, setMessage] = useState('')
  const [fx, setFx] = useState<Fx[]>([])
  const [rouletteSide, setRouletteSide] = useState<Side>('player')
  const [rouletteDone, setRouletteDone] = useState(false)
  const [sound, toggleSound] = useSoundToggle()
  const fxId = useRef(0)
  const timers = useRef<number[]>([])
  const playing = screen !== 'title'
  useGameIntroPlaying(playing)

  const later = useCallback((fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms))
  }, [])
  const clearTimers = useCallback(() => {
    timers.current.forEach(t => window.clearTimeout(t))
    timers.current = []
  }, [])
  useEffect(() => clearTimers, [clearTimers])

  const updateSave = useCallback((patch: Partial<KoroSave>) => {
    setSave(prev => {
      const next = { ...prev, ...patch }
      writeSave(next)
      return next
    })
  }, [])

  const tap = () => {
    primeAudio()
    playSelect()
    vibrate('tap')
  }

  const goTitle = () => {
    tap()
    clearTimers()
    setBattle(null)
    setFx([])
    setScreen('title')
  }

  const startBattle = (s: Setup) => {
    clearTimers()
    const cpuMonster = s.cpu === 'random' ? MONSTERS[Math.floor(rng() * MONSTERS.length)].id : s.cpu
    const first: Side = rng() < .5 ? 'player' : 'cpu'
    const style = save.easy ? 'antei' : s.diceStyle
    setBattle(createBattle(
      { monster: s.player, diceStyle: style, allowRepeat: save.easy },
      { monster: cpuMonster, diceStyle: chooseCpuDiceStyle(cpuMonster, save.level) },
      first,
    ))
    setSelectedMove(null)
    setFx([])
    setPhase({ kind: 'roulette' })
    setRouletteDone(false)
    setMessage('どっちが さきかな？')
    setScreen('battle')
  }

  // ---------------- バトルの すすみかた ----------------

  const nameOf = (b: Battle, side: Side) => currentForm(b.fighters[side]).name
  const whose = (side: Side) => side === 'player' ? 'あなたの' : 'CPUの'

  const beginTurn = useCallback((b: Battle) => {
    if (b.turn === 'player') {
      setPhase({ kind: 'choose' })
      setSelectedMove(null)
      const few = energyDiceCount(b, 'player') < 3 ? '（さいしょの ばんは エネルギーダイスが 2こ）' : ''
      setMessage(`あなたの ばん！ ワザを えらんでね${few}`)
      return
    }
    const action = chooseCpuAction(b, save.level, rng)
    setPhase({ kind: 'cpuThink', action })
    const name = currentForm(b.fighters.cpu).name
    setMessage(action.kind === 'evolve' ? `CPUの ${name}は しんかに チャレンジ！` : `CPUの ${name}は 「${currentForm(b.fighters.cpu).moves[action.index].name}」を つかう！`)
  }, [save.level])

  // 先攻を きめる ルーレット。
  useEffect(() => {
    if (screen !== 'battle' || phase.kind !== 'roulette' || !battle || rouletteDone) return
    const finish = () => {
      setRouletteSide(battle.first)
      setRouletteDone(true)
      setMessage(battle.first === 'player' ? 'あなたが さき！' : 'CPUが さき！')
      later(() => beginTurn(battle), ROULETTE_HOLD_MS)
    }
    if (reducedMotion()) {
      finish()
      return
    }
    let side: Side = 'player'
    const id = window.setInterval(() => {
      side = other(side)
      setRouletteSide(side)
    }, ROULETTE_STEP_MS)
    const stop = window.setTimeout(() => {
      window.clearInterval(id)
      finish()
    }, ROULETTE_SPIN_MS)
    return () => {
      window.clearInterval(id)
      window.clearTimeout(stop)
    }
  }, [screen, phase.kind, battle, rouletteDone, beginTurn, later])

  // CPU が かんがえてから ころがす。
  useEffect(() => {
    if (phase.kind !== 'cpuThink') return
    const id = window.setTimeout(() => {
      if (phase.action.kind === 'evolve') playEvolveCharge()
      setPhase({ kind: 'roll', side: 'cpu', action: phase.action })
    }, CPU_THINK_MS)
    return () => window.clearTimeout(id)
  }, [phase])

  const pushFx = (side: Side, kind: Fx['kind'], text: string) => {
    fxId.current += 1
    const item = { id: fxId.current, side, kind, text }
    setFx(list => [...list.filter(f => f.side !== side || f.kind !== kind), item])
  }

  const rollDice = (): DiceOutcome => {
    if (!battle || phase.kind !== 'roll') return { mode: 'evolve', roll: 0 }
    const f = battle.fighters[phase.side]
    if (phase.action.kind === 'evolve') return { mode: 'evolve', roll: rollEvolveDie(rng) }
    return { mode: 'move', energy: rollEnergy(f.diceStyle, energyDiceCount(battle, phase.side), rng), orientation: rollOrientation(currentForm(f).odds, rng) }
  }

  const onLanded = (outcome: DiceOutcome) => {
    if (!battle || phase.kind !== 'roll') return
    const side = phase.side
    const foe = other(side)
    if (outcome.mode === 'evolve') {
      const before = nameOf(battle, side)
      const { battle: next, result } = resolveEvolve(battle, outcome.roll)
      setBattle(next)
      setPhase({ kind: 'outcome', result })
      if (result.success) {
        playEvolve()
        vibrate('celebrate')
        pushFx(side, 'evolve', `+${result.healed}`)
        setMessage(`${whose(side)} ${before}は ${nameOf(next, side)}に しんかした！ HPが ${result.healed} ふえた！`)
        if (side === 'player') updateSave({ evolved: [...new Set([...save.evolved, next.fighters.player.monster])] })
      } else {
        playMiss()
        vibrate('error')
        setMessage(`しんか ならず… つぎは しんかの 面が ふえるよ`)
      }
      return
    }
    const moveIndex = phase.action.kind === 'move' ? phase.action.index : 0
    const { battle: next, result } = resolveMove(battle, moveIndex, outcome.energy, outcome.orientation)
    setBattle(next)
    setPhase({ kind: 'outcome', result })
    const name = nameOf(battle, side)
    if (!result.success) {
      playMiss()
      vibrate('error')
      setMessage(`${whose(side)} ${name}の 「${result.move.name}」… マークが たりなかった`)
      return
    }
    playSuccess()
    const parts = [`${whose(side)} ${name}の 「${result.move.name}」が きまった！`]
    if (result.bonus) {
      const ori = ORIENTATION_LABEL[result.orientation]
      parts.push(result.move.bonus.kind === 'recoil' ? `${ori}で はんどう…` : `${ori}で おまけ（${effectText(result.move.bonus)}）！`)
    }
    if (result.weak) parts.push('こうか ばつぐん！')
    if (result.damage > 0 || result.blocked > 0) parts.push(`${nameOf(next, foe)}に ${result.damage} ダメージ${result.blocked ? `（ガードで ${result.blocked} へった）` : ''}`)
    if (result.healed > 0) parts.push(`HPが ${result.healed} もどった`)
    if (result.guarded > 0) parts.push(`つぎに うける ダメージが ${result.guarded} へる`)
    if (result.recoil > 0) parts.push(`じぶんも ${result.recoil} ダメージ`)
    setMessage(parts.join(' '))
    later(() => {
      if (result.damage > 0) {
        playHit(result.weak)
        vibrate('impact')
        pushFx(foe, 'hit', `-${result.damage}`)
      }
      if (result.healed > 0) {
        playHeal()
        pushFx(side, 'heal', `+${result.healed}`)
      }
      if (result.guarded > 0) {
        playGuard()
        pushFx(side, 'guard', 'ガード')
      }
      if (result.recoil > 0) pushFx(side, 'hit', `-${result.recoil}`)
    }, HIT_DELAY_MS)
  }

  const nextTurn = () => {
    tap()
    if (!battle) return
    setFx([])
    if (battle.winner) {
      const won = battle.winner === 'player'
      if (won && !save.wins.includes(save.level)) updateSave({ wins: CPU_LEVELS.filter(l => l === save.level || save.wins.includes(l)) })
      if (won) {
        playWin()
        vibrate('celebrate')
      } else {
        playLose()
      }
      setScreen('result')
      return
    }
    beginTurn(battle)
  }

  const rollMove = () => {
    if (!battle || selectedMove === null) return
    primeAudio()
    vibrate('tap')
    setMessage('くるくる… タップで とめよう！')
    setPhase({ kind: 'roll', side: 'player', action: { kind: 'move', index: selectedMove } })
  }

  const tryEvolve = () => {
    if (!battle) return
    primeAudio()
    playEvolveCharge()
    vibrate('tap')
    setMessage('しんかダイス！ タップで とめよう！')
    setPhase({ kind: 'roll', side: 'player', action: { kind: 'evolve' } })
  }

  // ---------------- がめん ----------------

  const header = (
    <header className={styles.header}>
      <GameBackButton to="/" onBack={playing ? goTitle : undefined} />
      <h1 className={styles.title}>{TITLE}</h1>
      <button type="button" className={styles.soundButton} aria-label={sound ? 'おとを けす' : 'おとを だす'} aria-pressed={sound} onClick={toggleSound}>
        <span aria-hidden="true">{sound ? '🔊' : '🔇'}</span>
      </button>
    </header>
  )

  let body: ReactNode
  if (screen === 'title') body = renderTitle()
  else if (screen === 'pickMe') body = renderPick('me')
  else if (screen === 'pickCpu') body = renderPick('cpu')
  else if (screen === 'dice') body = renderDice()
  else if (screen === 'battle' && battle) body = renderBattle(battle)
  else if (screen === 'result' && battle) body = renderResult(battle)

  const content = <main className={styles.page} data-screen={screen}>{header}{body}</main>
  return playing ? <GamePlaySurface>{content}</GamePlaySurface> : content

  function renderTitle() {
    return (
      <section className={styles.titleScreen} aria-label="はじめる まえの せってい">
        <div className={styles.titleArt} aria-hidden="true">
          <MonsterSprite id="hinokoro" className={styles.titleSprite} />
          <span className={styles.vs}>VS</span>
          <MonsterSprite id="mizupon" className={styles.titleSprite} />
        </div>
        <p className={styles.lead}>モンスターの ダイスを ころがして、ワザで たたかおう！</p>
        <fieldset className={styles.panel}>
          <legend>CPUの つよさ</legend>
          <div className={styles.choiceRow}>
            {CPU_LEVELS.map(l => (
              <button key={l} type="button" className={`${styles.choice} ${save.level === l ? styles.choiceOn : ''}`} aria-pressed={save.level === l}
                onClick={() => { tap(); updateSave({ level: l }) }}>
                {CPU_LEVEL_LABEL[l]}
                <span className={styles.winStar} aria-label={save.wins.includes(l) ? 'かった ことが ある' : 'まだ かって いない'}>{save.wins.includes(l) ? '★' : '☆'}</span>
              </button>
            ))}
          </div>
        </fieldset>
        <button type="button" className={`${styles.toggle} ${save.easy ? styles.choiceOn : ''}`} aria-pressed={save.easy}
          onClick={() => { tap(); updateSave({ easy: !save.easy }) }}>
          <b>かんたん せってい：{save.easy ? 'オン' : 'オフ'}</b>
          <small>きまりやすさを ★で 見せる・ダイスは あんてい・おなじ ワザを つづけて つかえる</small>
        </button>
        <button type="button" className={styles.primary} onClick={() => { tap(); setPicked(setup.player); setScreen('pickMe') }}>はじめる</button>
      </section>
    )
  }

  function monsterCard(m: Monster, selected: boolean, onPick: () => void) {
    return (
      <button key={m.id} type="button" className={`${styles.monCard} ${selected ? styles.monCardOn : ''}`} aria-pressed={selected} onClick={onPick}>
        <MonsterSprite id={m.id} className={styles.cardSprite} />
        <b>{m.name}</b>
        <span className={styles.cardTags}>
          <TypeTag type={m.type} />
          <span className={styles.weakTag}><span>よわい</span><Icon kind={WEAKNESS[m.type]} decorative className={styles.tagIcon} />{TYPE_LABEL[WEAKNESS[m.type]]}</span>
        </span>
      </button>
    )
  }

  function renderPick(who: 'me' | 'cpu') {
    const cpuRandom = who === 'cpu' && setup.cpu === 'random'
    const current = who === 'me' ? picked : setup.cpu === 'random' ? null : setup.cpu
    const detail = current ? monsterById(current) : null
    const confirm = () => {
      tap()
      if (who === 'me') {
        setSetup(s => ({ ...s, player: picked }))
        updateSave({ monster: picked })
        setScreen('pickCpu')
        return
      }
      if (save.easy) startBattle(setup)
      else setScreen('dice')
    }
    return (
      <section className={styles.pickScreen} aria-labelledby="pick-heading">
        <h2 id="pick-heading" className={styles.stepTitle}>{who === 'me' ? 'あなたの モンスターを えらぼう' : 'CPUの モンスターを えらぼう'}</h2>
        <div className={styles.monGrid}>
          {who === 'cpu' && (
            <button type="button" className={`${styles.monCard} ${styles.randomCard} ${cpuRandom ? styles.monCardOn : ''}`} aria-pressed={cpuRandom}
              onClick={() => { tap(); setSetup(s => ({ ...s, cpu: 'random' })) }}>
              <span className={styles.randomMark} aria-hidden="true">？</span>
              <b>おまかせ</b>
            </button>
          )}
          {MONSTERS.map(m => monsterCard(m, current === m.id, () => {
            tap()
            if (who === 'me') setPicked(m.id)
            else setSetup(s => ({ ...s, cpu: m.id }))
          }))}
        </div>
        {detail ? (
          <div className={styles.detail}>
            <p className={styles.detailLead}><b>{detail.name}</b> {detail.description}</p>
            <p className={styles.detailShape}>キャラダイス：{detail.shape}</p>
            <ul className={styles.moveList} aria-label={`${detail.name}の ワザ`}>
              {detail.moves.map(mv => <li key={mv.name} className={styles.moveRow}><MoveDetail move={mv} type={detail.type} /></li>)}
            </ul>
          </div>
        ) : (
          <div className={styles.detail}><p className={styles.detailLead}>CPUが どの モンスターに するかは、バトルまで ひみつ！</p></div>
        )}
        <div className={styles.bottomBar}>
          <button type="button" className={styles.primary} onClick={confirm}>
            {who === 'me' ? `${monsterById(picked).name}に きめた！` : 'これで たたかう！'}
          </button>
        </div>
      </section>
    )
  }

  function renderDice() {
    const type = monsterById(setup.player).type
    return (
      <section className={styles.pickScreen} aria-labelledby="dice-heading">
        <h2 id="dice-heading" className={styles.stepTitle}>エネルギーダイスの かたを えらぼう</h2>
        <div className={styles.styleList}>
          {DICE_STYLES.map(st => (
            <button key={st.id} type="button" className={`${styles.styleCard} ${setup.diceStyle === st.id ? styles.monCardOn : ''}`} aria-pressed={setup.diceStyle === st.id}
              onClick={() => { tap(); setSetup(s => ({ ...s, diceStyle: st.id })); updateSave({ diceStyle: st.id }) }}>
              <b>{st.name}</b>
              <span className={styles.styleFaces} aria-hidden="true">
                {st.faces.map((f, i) => <EnergyFaceView key={i} face={f} type={type} />)}
              </span>
              <small>{st.description}</small>
            </button>
          ))}
        </div>
        <div className={styles.bottomBar}>
          <button type="button" className={styles.primary} onClick={() => { tap(); startBattle(setup) }}>バトル スタート！</button>
        </div>
      </section>
    )
  }

  function fighterView(b: Battle, side: Side) {
    const f = b.fighters[side]
    const m = monsterById(f.monster)
    const form = currentForm(f)
    const myFx = fx.filter(x => x.side === side)
    const hit = myFx.some(x => x.kind === 'hit')
    const evolving = myFx.some(x => x.kind === 'evolve')
    const roulette = phase.kind === 'roulette'
    const lit = roulette && rouletteSide === side
    const turnNow = !roulette && b.turn === side && !b.winner
    return (
      <section className={`${styles.fighter} ${side === 'cpu' ? styles.fighterCpu : styles.fighterPlayer} ${lit ? styles.rouletteLit : ''}`}
        aria-label={`${side === 'player' ? 'あなた' : 'CPU'}：${form.name}`} data-side={side}>
        <div className={styles.status}>
          <div className={styles.statusTop}>
            <span className={styles.who}>{side === 'player' ? 'あなた' : 'CPU'}</span>
            <b className={styles.monName}>{form.name}</b>
            {turnNow && <span className={styles.turnBadge}>ばん</span>}
          </div>
          <div className={styles.cardTags}>
            <TypeTag type={m.type} />
            {f.evolved && <span className={styles.evoTag}><Icon kind="evo" decorative className={styles.tagIcon} />しんか</span>}
            {f.guard > 0 && <span className={styles.guardTag}>ガード -{f.guard}</span>}
          </div>
          <HpBar fighter={f} />
        </div>
        <div className={`${styles.spriteBox} ${hit ? styles.shake : ''} ${evolving ? styles.evolving : ''}`}>
          <MonsterSprite key={`${f.monster}-${f.evolved}`} id={f.monster} evolved={f.evolved} className={f.evolved ? styles.battleSpriteBig : styles.battleSprite} />
          {myFx.map(x => <span key={x.id} className={`${styles.fxPop} ${styles[`fx_${x.kind}`]}`} aria-hidden="true">{x.text}</span>)}
        </div>
      </section>
    )
  }

  function renderPanel(b: Battle) {
    if (phase.kind === 'roulette') {
      return <div className={styles.panelBox}><p className={styles.panelNote}>{rouletteDone ? (b.first === 'player' ? 'あなたが さきこう！' : 'CPUが さきこう！') : 'ルーレット…'}</p></div>
    }
    if (phase.kind === 'roll') {
      const f = b.fighters[phase.side]
      const spec: DiceSpec = phase.action.kind === 'evolve'
        ? { mode: 'evolve', hitFaces: evolveHitFaces(f) }
        : { mode: 'move', monster: f.monster, evolved: f.evolved, type: monsterById(f.monster).type, styleId: f.diceStyle, count: energyDiceCount(b, phase.side) }
      return (
        <div className={styles.panelBox}>
          {phase.action.kind === 'evolve' && (
            <p className={styles.panelNote}>
              <span className={styles.evoFaces} aria-label={`6つの うち ${evolveHitFaces(f)}つが しんかの 面`}>
                {Array.from({ length: 6 }, (_, i) => <EvolveFaceView key={i} hit={i < evolveHitFaces(f)} />)}
              </span>
            </p>
          )}
          <DiceRoll key={`${phase.side}-${b.fighters[phase.side].turnsTaken}`} spec={spec} roll={rollDice} onLanded={onLanded} auto={phase.side === 'cpu'} reducedMotion={reducedMotion()} />
        </div>
      )
    }
    if (phase.kind === 'cpuThink') {
      return <div className={styles.panelBox}><p className={styles.panelNote}>CPUが かんがえ中…</p></div>
    }
    if (phase.kind === 'outcome') {
      const r = phase.result
      const f = b.fighters[r.side]
      return (
        <div className={styles.panelBox}>
          {r.kind === 'move' ? (
            <div className={styles.outcomeDice} aria-hidden="true">
              <MonsterSprite id={f.monster} evolved={f.evolved} orientation={r.orientation} className={styles.outcomeChara} />
              {r.energy.map((fi, i) => <EnergyFaceView key={i} face={diceStyleById(f.diceStyle).faces[fi]} type={monsterById(f.monster).type} />)}
            </div>
          ) : (
            <div className={styles.outcomeDice} aria-hidden="true"><EvolveFaceView hit={r.success} /></div>
          )}
          <div className={styles.bottomBar}>
            <button type="button" className={styles.primary} onClick={nextTurn}>{b.winner ? 'けっかを 見る' : 'つぎへ'}</button>
          </div>
        </div>
      )
    }
    // じぶんの ばん：ワザ えらび
    const me = b.fighters.player
    const form = currentForm(me)
    const type = monsterById(me.monster).type
    const usable = usableMoves(me)
    const evolvable = canEvolve(me)
    return (
      <div className={styles.panelBox}>
        <div className={styles.moveGrid} role="group" aria-label="ワザ">
          {form.moves.map((mv, i) => {
            const ok = usable.includes(i)
            const stars = chanceStars(moveChance(b, 'player', i))
            return (
              <button key={mv.name} type="button" className={`${styles.moveCard} ${selectedMove === i ? styles.moveCardOn : ''}`} disabled={!ok} aria-pressed={selectedMove === i}
                onClick={() => { tap(); setSelectedMove(i) }}>
                <MoveDetail move={mv} type={type} />
                {save.easy && <span className={styles.chance} aria-label={stars.label}>{stars.text}</span>}
                {!ok && <span className={styles.noRepeat}>つづけて つかえない</span>}
              </button>
            )
          })}
        </div>
        <div className={styles.actionRow}>
          <button type="button" className={styles.evolveButton} disabled={!evolvable} onClick={tryEvolve}>
            <Icon kind="evo" decorative className={styles.tagIcon} />
            {me.evolved ? 'しんか ずみ' : evolvable ? `しんか チャレンジ（6つの うち ${evolveHitFaces(me)}）` : 'しんかは つぎの ばんから'}
            {save.easy && evolvable && <span className={styles.chance}>{chanceStars(evolveChance(me)).text}</span>}
          </button>
          <button type="button" className={styles.rollButton} disabled={selectedMove === null} onClick={rollMove}>ころがす！</button>
        </div>
      </div>
    )
  }

  function renderBattle(b: Battle) {
    return (
      <section className={styles.battle} aria-label="バトル">
        <div className={styles.field}>
          {fighterView(b, 'cpu')}
          {fighterView(b, 'player')}
        </div>
        <div className={styles.side}>
          <p className={styles.message} aria-live="polite">{message}</p>
          {renderPanel(b)}
        </div>
      </section>
    )
  }

  function renderResult(b: Battle) {
    const won = b.winner === 'player'
    const winner = b.fighters[b.winner ?? 'player']
    return (
      <section className={styles.resultScreen} aria-labelledby="result-heading">
        <h2 id="result-heading" className={styles.resultTitle}>{won ? 'かった！' : 'まけちゃった…'}</h2>
        <div className={`${styles.resultArt} ${won ? styles.cheer : ''}`}>
          <MonsterSprite id={winner.monster} evolved={winner.evolved} className={winner.evolved ? styles.battleSpriteBig : styles.battleSprite} />
        </div>
        <p className={styles.lead}>
          {won ? `${currentForm(b.fighters.player).name}の かち！ CPU「${CPU_LEVEL_LABEL[save.level]}」に かったよ` : `CPUの ${currentForm(b.fighters.cpu).name}の かち。もう いちど チャレンジ！`}
        </p>
        <p className={styles.starLine} aria-label="かった つよさ">
          {CPU_LEVELS.map(l => <span key={l}>{CPU_LEVEL_LABEL[l]} {save.wins.includes(l) ? '★' : '☆'}</span>)}
        </p>
        <div className={styles.resultButtons}>
          <button type="button" className={styles.primary} onClick={() => { tap(); startBattle(setup) }}>もういちど</button>
          <button type="button" className={styles.secondary} onClick={() => { tap(); setPicked(setup.player); setScreen('pickMe') }}>モンスターを かえる</button>
          <button type="button" className={styles.secondary} onClick={goTitle}>タイトルへ</button>
        </div>
      </section>
    )
  }
}
