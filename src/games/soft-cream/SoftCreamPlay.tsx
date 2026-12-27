import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react'
import GameBackButton from '../../components/GameBackButton'
import GamePlaySurface from '../../components/GamePlaySurface'
import { useGameIntroPlaying } from '../../components/gameIntroState'
import { primeAudio } from '../../audio/sound'
import { useSoundToggle } from '../../audio/useSoundToggle'
import { observeGameActivity } from '../../utils/gameActivity'
import { vibrate } from '../../utils/haptics'
import {
  biteCream,
  clampConePosition,
  computeSwirlTurns,
  creamHeight,
  evaluateSoftCream,
  EXTRUDE_STEP_SEC,
  extrudeCreamStep,
  finishCreamTip,
  MAX_CONE_OFFSET,
  MAX_NODES,
  MIN_NODES_FOR_DONE,
  type CreamNode,
} from './creamSim'
import { CONES, FLAVORS, TOPPINGS, type ConeId, type FlavorId, type ToppingId } from './data'
import { createSoftCreamScene, type SceneMode, type SoftCreamSceneHandle } from './softCreamScene'
import {
  playBiteSound,
  playDoneSound,
  playLeverSound,
  playSelectSound,
  playSwirlChime,
  playTipSound,
  playToppingSound,
  startCreamFlowSound,
} from './sounds'
import styles from './SoftCreamPlay.module.css'

const TITLE = 'くるくる ソフトクリーム'

export default function SoftCreamPlay() {
  const [soundEnabled, toggleSound] = useSoundToggle()

  const [flavorId, setFlavorId] = useState<FlavorId>('vanilla')
  const [coneId, setConeId] = useState<ConeId>('waffle')
  const [nodes, setNodes] = useState<CreamNode[]>([])
  const [conePos, setConePos] = useState<{ x: number; z: number }>({ x: 0, z: 0 })
  const [leverOn, setLeverOn] = useState(false)
  const [guideEnabled, setGuideEnabled] = useState(true)
  const [mode, setMode] = useState<SceneMode>('swirl')
  const [toppings, setToppings] = useState<ToppingId[]>([])
  const [eatenAll, setEatenAll] = useState(false)

  // 初期状態（クリームを出す前）は GameIntro を表示し、巻き始めたらプレイに集中する
  useGameIntroPlaying(leverOn || nodes.length > 0 || mode !== 'swirl')

  const canvasHostRef = useRef<HTMLDivElement | null>(null)
  const sceneRef = useRef<SoftCreamSceneHandle | null>(null)
  const stopFlowSoundRef = useRef<(() => void) | null>(null)
  const conePosRef = useRef(conePos)
  useEffect(() => {
    conePosRef.current = conePos
  }, [conePos])
  const lastTurnMilestoneRef = useRef(0)
  const dragPointerRef = useRef<{ id: number; lastX: number } | null>(null)

  const stopFlowSound = useCallback(() => {
    if (stopFlowSoundRef.current) {
      stopFlowSoundRef.current()
      stopFlowSoundRef.current = null
    }
  }, [])

  // Three.js シーンの初期化とクリーンアップ
  useEffect(() => {
    const host = canvasHostRef.current
    if (!host) return
    const handle = createSoftCreamScene(host, {
      nodes: [],
      flavorId: 'vanilla',
      coneId: 'waffle',
      toppings: [],
      coneX: 0,
      coneZ: 0,
      leverOn: false,
      guideEnabled: true,
      mode: 'swirl',
    })
    sceneRef.current = handle
    return () => {
      handle.dispose()
      sceneRef.current = null
    }
  }, [])

  // シーンへの状態同期
  useEffect(() => {
    sceneRef.current?.sync({
      nodes,
      flavorId,
      coneId,
      toppings,
      coneX: conePos.x,
      coneZ: conePos.z,
      leverOn,
      guideEnabled,
      mode,
    })
  }, [nodes, flavorId, coneId, toppings, conePos, leverOn, guideEnabled, mode])

  // 画面非表示・フォーカス喪失時は安全にレバーを止める
  useEffect(() => {
    return observeGameActivity((active) => {
      if (!active) {
        setLeverOn(false)
        stopFlowSound()
      }
    })
  }, [stopFlowSound])

  // 退出時の連続音停止
  useEffect(() => () => stopFlowSound(), [stopFlowSound])

  // レバーON中のクリーム押し出しループ（固定レートでフレームレート非依存に絞る）
  useEffect(() => {
    if (!leverOn || mode !== 'swirl') {
      stopFlowSound()
      return
    }
    stopFlowSound()
    stopFlowSoundRef.current = startCreamFlowSound()

    let cancelled = false
    let rafId = 0
    let last = performance.now()
    let accumulator = EXTRUDE_STEP_SEC

    const step = (now: number) => {
      if (cancelled) return
      const dt = Math.min(0.08, Math.max(0, (now - last) / 1000))
      last = now
      accumulator += dt

      if (accumulator >= EXTRUDE_STEP_SEC) {
        const steps = Math.min(3, Math.floor(accumulator / EXTRUDE_STEP_SEC))
        accumulator -= steps * EXTRUDE_STEP_SEC

        setNodes((prev) => {
          if (prev.length >= MAX_NODES) {
            return prev
          }
          const next = extrudeCreamStep(
            prev,
            conePosRef.current.x,
            conePosRef.current.z,
            steps * EXTRUDE_STEP_SEC,
          )
          const turns = Math.floor(computeSwirlTurns(next))
          if (turns > lastTurnMilestoneRef.current) {
            lastTurnMilestoneRef.current = turns
            playSwirlChime(turns)
            vibrate('tap')
          }
          if (next.length >= MAX_NODES) {
            setLeverOn(false)
            playTipSound()
            return finishCreamTip(next)
          }
          return next
        })
      }

      rafId = window.requestAnimationFrame(step)
    }

    rafId = window.requestAnimationFrame(step)
    return () => {
      cancelled = true
      window.cancelAnimationFrame(rafId)
      stopFlowSound()
    }
  }, [leverOn, mode, stopFlowSound])

  const evaluation = useMemo(() => evaluateSoftCream(nodes), [nodes])
  const currentHeightCm = useMemo(() => Math.round(creamHeight(nodes) * 7.2), [nodes])
  const canFinish = nodes.length >= MIN_NODES_FOR_DONE
  const isLocked = nodes.length > 0 || leverOn

  const toggleLever = useCallback(() => {
    primeAudio()
    vibrate('tap')
    if (leverOn) {
      setLeverOn(false)
      playLeverSound(false)
      setNodes((prev) => {
        if (prev.length >= 3 && !prev[prev.length - 1].isTip) {
          playTipSound()
          return finishCreamTip(prev)
        }
        return prev
      })
    } else if (nodes.length < MAX_NODES) {
      setLeverOn(true)
      playLeverSound(true)
    }
  }, [leverOn, nodes.length])

  const handleFinish = useCallback(() => {
    primeAudio()
    setLeverOn(false)
    stopFlowSound()
    setNodes((prev) => finishCreamTip(prev))
    setMode('done')
    playDoneSound()
    vibrate('celebrate')
  }, [stopFlowSound])

  const handleReset = useCallback(() => {
    primeAudio()
    setLeverOn(false)
    stopFlowSound()
    setNodes([])
    setConePos({ x: 0, z: 0 })
    setToppings([])
    setMode('swirl')
    setEatenAll(false)
    lastTurnMilestoneRef.current = 0
    playSelectSound(0)
    vibrate('tap')
  }, [stopFlowSound])

  const handleToggleTopping = useCallback((id: ToppingId) => {
    primeAudio()
    playToppingSound()
    vibrate('tap')
    setToppings((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]))
  }, [])

  const handleStartEating = useCallback(() => {
    primeAudio()
    setMode('eating')
    playSelectSound(3)
    vibrate('tap')
  }, [])

  const handleBite = useCallback(() => {
    if (eatenAll) return
    primeAudio()
    playBiteSound()
    vibrate('impact')
    sceneRef.current?.triggerBiteBurst()
    setNodes((prev) => {
      const { remaining, eatenAll: done } = biteCream(prev)
      if (done) {
        setEatenAll(true)
        playDoneSound()
        vibrate('celebrate')
      }
      return remaining
    })
  }, [eatenAll])

  // くるくるパッドのポインタ操作
  const updateConeFromPad = useCallback((clientX: number, clientY: number, rect: DOMRect) => {
    const nx = ((clientX - rect.left) / rect.width) * 2 - 1
    const ny = ((clientY - rect.top) / rect.height) * 2 - 1
    const clamped = clampConePosition(nx * MAX_CONE_OFFSET, ny * MAX_CONE_OFFSET)
    setConePos(clamped)
  }, [])

  const onPadPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    primeAudio()
    e.currentTarget.setPointerCapture?.(e.pointerId)
    updateConeFromPad(e.clientX, e.clientY, e.currentTarget.getBoundingClientRect())
  }

  const onPadPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.buttons === 0 && e.pointerType === 'mouse') return
    updateConeFromPad(e.clientX, e.clientY, e.currentTarget.getBoundingClientRect())
  }

  // 3Dステージ上の直接操作（巻き中はコーン移動、完成後は360度回転、食べる中はタップでぱくっ）
  const onStagePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    primeAudio()
    if (mode === 'eating') {
      handleBite()
      return
    }
    e.currentTarget.setPointerCapture?.(e.pointerId)
    dragPointerRef.current = { id: e.pointerId, lastX: e.clientX }
    if (mode === 'swirl') {
      const rect = e.currentTarget.getBoundingClientRect()
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1
      const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1
      setConePos(clampConePosition(nx * MAX_CONE_OFFSET * 1.15, ny * MAX_CONE_OFFSET * 1.15))
    }
  }

  const onStagePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragPointerRef.current || dragPointerRef.current.id !== e.pointerId) return
    if (mode === 'swirl') {
      const rect = e.currentTarget.getBoundingClientRect()
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1
      const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1
      setConePos(clampConePosition(nx * MAX_CONE_OFFSET * 1.15, ny * MAX_CONE_OFFSET * 1.15))
    } else if (mode === 'done') {
      const dx = e.clientX - dragPointerRef.current.lastX
      dragPointerRef.current.lastX = e.clientX
      sceneRef.current?.orbitBy(dx * 0.015)
    }
  }

  const onStagePointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (dragPointerRef.current?.id === e.pointerId) {
      dragPointerRef.current = null
    }
  }

  // キーボード操作（矢印キーでコーン移動、Spaceでレバー切替）
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (mode !== 'swirl') return
    const step = 0.14
    if (e.key === 'ArrowLeft' || e.key === 'a') {
      e.preventDefault()
      setConePos((p) => clampConePosition(p.x - step, p.z))
    } else if (e.key === 'ArrowRight' || e.key === 'd') {
      e.preventDefault()
      setConePos((p) => clampConePosition(p.x + step, p.z))
    } else if (e.key === 'ArrowUp' || e.key === 'w') {
      e.preventDefault()
      setConePos((p) => clampConePosition(p.x, p.z - step))
    } else if (e.key === 'ArrowDown' || e.key === 's') {
      e.preventDefault()
      setConePos((p) => clampConePosition(p.x, p.z + step))
    } else if (e.key === ' ') {
      e.preventDefault()
      toggleLever()
    }
  }

  const thumbLeftPct = 50 + (conePos.x / MAX_CONE_OFFSET) * 38
  const thumbTopPct = 50 + (conePos.z / MAX_CONE_OFFSET) * 38

  return (
    <div className={styles.page} onKeyDown={onKeyDown}>
      <header className={styles.header}>
        <GameBackButton to="/" reserveSpace />
        <h1 className={styles.title}>{TITLE}</h1>
        <div className={styles.headerActions}>
          <button
            type="button"
            className={styles.iconBtn}
            onClick={toggleSound}
            aria-pressed={soundEnabled}
            aria-label={soundEnabled ? 'おとを けす' : 'おとを つける'}
          >
            <span aria-hidden="true">{soundEnabled ? '🔊' : '🔇'}</span> おと
          </button>
        </div>
      </header>

      <main className={styles.main}>
        <GamePlaySurface>
          <div
            className={styles.stageWrap}
            onPointerDown={onStagePointerDown}
            onPointerMove={onStagePointerMove}
            onPointerUp={onStagePointerUp}
            onPointerCancel={onStagePointerUp}
            role="application"
            aria-label={
              mode === 'swirl'
                ? 'ソフトクリームマシン。ドラッグで コーンを くるくる まわせます'
                : mode === 'eating'
                  ? 'タップして ソフトクリームを たべられます'
                  : 'かんせいした ソフトクリーム。よこに ドラッグで まわして みられます'
            }
          >
            <div ref={canvasHostRef} className={styles.canvasHost} />

            <div className={styles.stageOverlayTop}>
              <div>
                {nodes.length > 0 && (
                  <span className={styles.meterPill}>
                    📏 {currentHeightCm}cm
                  </span>
                )}
              </div>
              {mode === 'swirl' && (
                <button
                  type="button"
                  className={`${styles.stageGuideBtn} ${guideEnabled ? styles.stageGuideBtnActive : ''}`}
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation()
                    primeAudio()
                    setGuideEnabled((g) => !g)
                    playSelectSound(2)
                  }}
                  aria-pressed={guideEnabled}
                  aria-label="くるくるガイド"
                >
                  <span aria-hidden="true">🎯</span> ガイド
                </button>
              )}
            </div>

            {mode === 'swirl' && !leverOn && nodes.length === 0 && (
              <div className={styles.guideHint}>👇 レバーを おして くるくる まこう！</div>
            )}
            {mode === 'done' && (
              <div className={styles.guideHint}>👆 よこに なぞると ぐるぐる みられるよ</div>
            )}
            {mode === 'eating' && !eatenAll && (
              <div className={styles.guideHint}>😋 ソフトを タップして ぱくっ！</div>
            )}
          </div>
        </GamePlaySurface>

        <section className={styles.controls} aria-label="そうさパネル">
          {mode === 'swirl' ? (
            <>
              <div className={styles.swirlRow}>
                <div className={styles.padCard}>
                  <span className={styles.padLabel}>🌀 コーンを くるくる</span>
                  <div
                    className={styles.swirlPad}
                    onPointerDown={onPadPointerDown}
                    onPointerMove={onPadPointerMove}
                    role="slider"
                    tabIndex={0}
                    aria-label="コーンを くるくる まわす パッド"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.round((Math.hypot(conePos.x, conePos.z) / MAX_CONE_OFFSET) * 100)}
                  >
                    <div className={styles.swirlPadRing} aria-hidden="true" />
                    <div
                      className={styles.swirlPadThumb}
                      style={{ left: `${thumbLeftPct}%`, top: `${thumbTopPct}%` }}
                      aria-hidden="true"
                    >
                      🍦
                    </div>
                  </div>
                </div>

                <div className={styles.actionColumn}>
                  <button
                    type="button"
                    className={`${styles.leverBtn} ${leverOn ? styles.leverBtnOn : ''}`}
                    onClick={toggleLever}
                    aria-pressed={leverOn}
                  >
                    <span>{leverOn ? '✋ とめる' : '⬇️ だす！'}</span>
                    <span className={styles.leverSub}>
                      {leverOn ? 'レバーを もどす' : 'レバーを おろす'}
                    </span>
                  </button>

                  <button
                    type="button"
                    className={styles.doneBtn}
                    onClick={handleFinish}
                    disabled={!canFinish}
                  >
                    ✨ できあがり！
                  </button>

                  {nodes.length > 0 && (
                    <button type="button" className={styles.resetBtn} onClick={handleReset}>
                      🔄 やりなおす
                    </button>
                  )}
                </div>
              </div>

              {!isLocked && (
                <>
                  <div className={styles.pickerCard}>
                    <h2 className={styles.pickerTitle}>🍦 あじを えらぶ</h2>
                    <div className={styles.chipGrid}>
                      {FLAVORS.map((f, idx) => (
                        <button
                          key={f.id}
                          type="button"
                          className={`${styles.flavorChip} ${flavorId === f.id ? styles.chipSelected : ''}`}
                          onClick={() => {
                            primeAudio()
                            setFlavorId(f.id)
                            playSelectSound(idx)
                            vibrate('tap')
                          }}
                          aria-pressed={flavorId === f.id}
                        >
                          <span
                            className={styles.swatch}
                            style={{
                              background: f.mix
                                ? `linear-gradient(135deg, ${f.colorA} 50%, ${f.colorB} 50%)`
                                : f.colorA,
                            }}
                            aria-hidden="true"
                          />
                          {f.name}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className={styles.pickerCard}>
                    <h2 className={styles.pickerTitle}>🧇 うつわを えらぶ</h2>
                    <div className={styles.chipGrid}>
                      {CONES.map((c, idx) => (
                        <button
                          key={c.id}
                          type="button"
                          className={`${styles.coneChip} ${coneId === c.id ? styles.chipSelected : ''}`}
                          onClick={() => {
                            primeAudio()
                            setConeId(c.id)
                            playSelectSound(idx + 3)
                            vibrate('tap')
                          }}
                          aria-pressed={coneId === c.id}
                        >
                          <span aria-hidden="true">{c.emoji}</span> {c.name}
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </>
          ) : (
            <>
              <div className={styles.resultCard}>
                <div className={styles.stars} role="img" aria-label={`ほし ${evaluation.stars}こ`}>
                  {[0, 1, 2].map((i) => (
                    <span key={i} className={i < evaluation.stars ? styles.starOn : styles.starOff} aria-hidden="true">
                      ★
                    </span>
                  ))}
                </div>
                <h2 className={styles.awardTitle}>
                  <span aria-hidden="true">{evaluation.emoji}</span> {evaluation.title}
                </h2>
                <p className={styles.awardComment}>{evaluation.comment}</p>
              </div>

              {mode === 'done' && (
                <div className={styles.pickerCard}>
                  <h2 className={styles.pickerTitle}>✨ トッピングを かざる</h2>
                  <div className={styles.chipGrid}>
                    {TOPPINGS.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        className={`${styles.toppingChip} ${toppings.includes(t.id) ? styles.chipSelected : ''}`}
                        onClick={() => handleToggleTopping(t.id)}
                        aria-pressed={toppings.includes(t.id)}
                      >
                        <span aria-hidden="true">{t.emoji}</span> {t.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {eatenAll && (
                <div className={styles.eatenBanner}>🎉 ごちそうさま！おいしかったね！</div>
              )}

              <div className={styles.doneActions}>
                {mode === 'done' ? (
                  <button type="button" className={styles.eatBtn} onClick={handleStartEating}>
                    😋 たべる！
                  </button>
                ) : !eatenAll ? (
                  <button type="button" className={styles.eatBtn} onClick={handleBite}>
                    😋 ぱくっ！
                  </button>
                ) : (
                  <button type="button" className={styles.eatBtn} onClick={handleReset}>
                    🍦 つぎを つくる！
                  </button>
                )}
                <button type="button" className={styles.againBtn} onClick={handleReset}>
                  🔄 もういっかい
                </button>
              </div>
            </>
          )}
        </section>
      </main>
    </div>
  )
}
