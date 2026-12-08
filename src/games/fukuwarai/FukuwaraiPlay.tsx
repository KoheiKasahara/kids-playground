import { useEffect, useRef, useState } from 'react'
import GameBackButton from '../../components/GameBackButton'
import GamePlaySurface from '../../components/GamePlaySurface'
import { useGameIntroPlaying } from '../../components/gameIntroState'
import StageClearBadge from '../../components/StageClearBadge'
import { primeAudio } from '../../audio/sound'
import { useSoundToggle } from '../../audio/useSoundToggle'
import { vibrate } from '../../utils/haptics'
import { useGameInterval } from '../../utils/useGameInterval'
import { createStageProgressStore } from '../shared/progress/stageProgress'
import { FacePicture, PartIcon } from './FaceArt'
import FaceBoard from './FaceBoard'
import {
  FACES,
  advance,
  createInitialState,
  currentPart,
  findFace,
  handTurn,
  judgeFace,
  placePart,
  resultKind,
  scoreStars,
  startReveal,
  undoPart,
  type Face,
  type FukuwaraiState,
  type ResultKind,
} from './fukuwaraiGame'
import { playPop, playReady, playResult, playReveal, playSelect, playStick, playUndo, startBgm } from './sounds'
import styles from './FukuwaraiPlay.module.css'

/** かおごとの いちばん よい ★。 */
const fukuwaraiProgress = createStageProgressStore('fukuwarai-progress-v1', (id) => findFace(id) !== undefined)

/** くるくると めかくしを とる えんしゅつの きざみ[ms]。 */
const TICK_MS = 40

const RESULT_TEXT: Record<ResultKind, { emoji: string; message: string }> = {
  perfect: { emoji: '🎉', message: 'そっくり！ じょうずに できたね！' },
  good: { emoji: '😊', message: 'にてる にてる！ もうすこしで そっくり！' },
  funny: { emoji: '🤣', message: 'わっはっは！ おもしろい かお！' },
}

/** えらぶ カードに そえる、あそびかたの しるし（もじが よめなくても わかるように）。 */
function modeMark(face: Face): string {
  if (face.blind && face.spin) return '🙈🌀'
  if (face.blind) return '🙈'
  return face.spin ? '🌀' : '👀'
}

export default function FukuwaraiPlay() {
  const [face, setFace] = useState<Face | null>(null)
  const [sound, toggleSound] = useSoundToggle()
  const [progress, setProgress] = useState(fukuwaraiProgress.read)
  const [persisted, setPersisted] = useState(true)
  const [announce, setAnnounce] = useState('')
  // 描画用のstateと、進行の正となるrefを同じ初期値から持つ（刻みとタッチが同じrefを読み書きする）。
  const [play, setPlay] = useState<FukuwaraiState>(() => createInitialState(FACES[0]!))
  const playRef = useRef<FukuwaraiState>(play)
  const revealRef = useRef<HTMLButtonElement>(null)
  const retryRef = useRef<HTMLButtonElement>(null)
  /** キーボードで さいごの ぶひんを おいたら、めかくしを とる ボタンへ うつる。 */
  const focusReveal = useRef(false)

  const started = face !== null
  const { phase } = play
  const part = currentPart(play)

  useGameIntroPlaying(started)

  const commit = (next: FukuwaraiState) => {
    playRef.current = next
    setPlay(next)
  }

  const finish = (state: FukuwaraiState) => {
    const stars = scoreStars(state.face, state.placements)
    const saved = fukuwaraiProgress.recordWithStatus(state.face.id, stars)
    setProgress(saved.progress)
    setPersisted(saved.persisted)
    vibrate('celebrate')
    playResult(resultKind(stars))
  }

  const ticking = started && ((play.face.spin && phase === 'placing') || phase === 'revealing')
  useGameInterval(() => {
    const { state, popped, finished } = advance(playRef.current, TICK_MS)
    commit(state)
    for (const index of popped) playPop(index)
    if (finished) finish(state)
  }, ticking ? TICK_MS : null)

  // ぶひんを おいている あいだだけ BGM。めかくしを とる ときは とめて、おとを きかせる。
  const bgmOn = sound && started && (phase === 'placing' || phase === 'ready')
  useEffect(() => {
    if (!bgmOn) return undefined
    return startBgm()
  }, [bgmOn])

  // キーボードで あそぶ ひとが ボタンを さがさなくて よいように、つぎに おす ボタンへ うつる。
  useEffect(() => {
    const active = document.activeElement
    if (phase === 'ready' && focusReveal.current) revealRef.current?.focus()
    // めかくしを とる ボタンは きえるので、フォーカスが どこにも ない ときは「もういちど」へ。
    if (phase === 'result' && (active === null || active === document.body)) retryRef.current?.focus()
    focusReveal.current = false
  }, [phase])

  const startGame = (next: Face) => {
    primeAudio()
    playSelect()
    commit(createInitialState(next))
    setFace(next)
    setPersisted(true)
    setAnnounce('')
  }

  const backToSelect = () => {
    playSelect()
    setFace(null)
  }

  const place = (x: number, y: number, keyboard: boolean) => {
    const current = playRef.current
    const holding = currentPart(current)
    if (!holding) return
    primeAudio()
    const next = placePart(current, x, y)
    if (next === current) return
    focusReveal.current = keyboard && next.phase === 'ready'
    commit(next)
    vibrate('tap')
    playStick()
    if (next.phase === 'ready') playReady()
    setAnnounce(`${holding.name}を おいたよ`)
  }

  const undo = () => {
    const current = playRef.current
    const next = undoPart(current)
    if (next === current) return
    primeAudio()
    commit(next)
    vibrate('tap')
    playUndo()
    setAnnounce(`${currentPart(next)?.name ?? ''}を もどしたよ`)
  }

  const reveal = () => {
    const current = playRef.current
    const next = startReveal(current)
    if (next === current) return
    primeAudio()
    commit(next)
    if (next.phase === 'result') {
      finish(next)
    } else {
      vibrate('impact')
      playReveal()
    }
  }

  const placed = play.placements.length
  const total = play.face.parts.length
  const judgements = phase === 'result' ? judgeFace(play.face, play.placements) : undefined
  const pittari = judgements?.filter((item) => item.pittari).length ?? 0
  const stars = scoreStars(play.face, play.placements)
  const result = RESULT_TEXT[resultKind(stars)]

  const page = (
    <main className={`${styles.page} ${started ? styles.pagePlaying : ''}`}>
      <header className={styles.header}>
        {started ? <GameBackButton onBack={backToSelect} /> : <GameBackButton to="/" />}
        <h1 className={styles.title}>
          <span aria-hidden="true">😆</span> ぺたぺた ふくわらい
        </h1>
      </header>

      {!face ? (
        <>
          <p id="fukuwarai-instruction" className={styles.instruction}>
            かおを えらんでね
          </p>
          <div className={styles.faceGrid} role="group" aria-labelledby="fukuwarai-instruction">
            {FACES.map((option) => (
              <button
                key={option.id}
                type="button"
                className={styles.faceButton}
                aria-label={`${option.name} ${option.hint}`}
                onClick={() => startGame(option)}
              >
                <FacePicture face={option} className={styles.facePreview} />
                <span className={styles.faceText}>
                  <span className={styles.faceName}>{option.name}</span>
                  <span className={styles.faceHint}>
                    <span aria-hidden="true">{modeMark(option)} </span>
                    {option.hint}
                  </span>
                </span>
                <StageClearBadge stars={progress[option.id] ?? 0} corner />
              </button>
            ))}
          </div>
        </>
      ) : (
        <div className={styles.playArea} data-phase={phase}>
          <div className={styles.boardBox}>
            <FaceBoard state={play} judgements={judgements} onPlace={place} describedBy="fukuwarai-hand" />
          </div>

          <div className={styles.side}>
            <div className={styles.hud}>
              <figure className={styles.model}>
                <FacePicture face={face} className={styles.modelPicture} />
                <figcaption className={styles.modelCaption}>おてほん</figcaption>
              </figure>
              <ol className={styles.tray} aria-label={`${placed}こ おいた（ぜんぶで ${total}こ）`}>
                {play.face.parts.map((item, index) => (
                  <li
                    key={index}
                    className={`${styles.trayItem} ${index < placed ? styles.trayDone : ''} ${index === placed && part ? styles.trayNow : ''}`}
                    aria-hidden="true"
                  >
                    <PartIcon art={item.art} className={styles.trayIcon} />
                    {index < placed ? <span className={styles.trayCheck}>✓</span> : null}
                  </li>
                ))}
              </ol>
            </div>

            {part ? (
              <div className={styles.hand}>
                <span className={styles.handPart} aria-hidden="true">
                  <span className={styles.handSpin} style={{ transform: `rotate(${handTurn(play)}deg)` }}>
                    <PartIcon art={part.art} className={styles.handIcon} />
                  </span>
                </span>
                <p id="fukuwarai-hand" className={styles.handText}>
                  <span>
                    つぎは <strong className={styles.handName}>{part.name}</strong>
                  </span>
                  <span className={styles.handHint}>
                    {play.face.blind ? 'みえないけど ぺたっと おこう' : 'かおに ぺたっと おこう'}
                  </span>
                </p>
              </div>
            ) : null}

            {phase === 'ready' ? (
              <button ref={revealRef} type="button" className={`${styles.button} ${styles.reveal}`} onClick={reveal}>
                {play.face.blind ? '🙈 めかくしを とる！' : '🎉 できあがり！'}
              </button>
            ) : null}

            {phase === 'revealing' ? (
              <p className={styles.revealing} role="status">
                どんな かおかな…？
              </p>
            ) : null}

            {phase === 'result' ? (
              <div className={styles.result}>
                <p className={styles.resultMessage} role="status">
                  <span className={styles.resultEmoji} aria-hidden="true">{result.emoji}</span>
                  {result.message}
                </p>
                <div className={styles.resultScore}>
                  <p className={styles.resultPittari}>
                    <span aria-hidden="true">✨</span> ぴったり {pittari}こ / {total}こ
                  </p>
                  <p className={styles.resultStars} role="img" aria-label={`ほし ${stars}こ`}>
                    {Array.from({ length: 3 }, (_, i) => (
                      <span key={i} className={i < stars ? styles.starOn : styles.starOff} aria-hidden="true">★</span>
                    ))}
                  </p>
                </div>
                {!persisted && <p role="status">きろくを ほぞんできませんでした。いまは このまま あそべるよ。</p>}
              </div>
            ) : null}

            <div className={styles.actions}>
              {phase === 'placing' || phase === 'ready' ? (
                <button type="button" className={`${styles.button} ${styles.sub}`} onClick={undo} disabled={placed === 0}>
                  ↩ ひとつ もどす
                </button>
              ) : null}
              {phase === 'result' ? (
                <>
                  <button ref={retryRef} type="button" className={`${styles.button} ${styles.start}`} onClick={() => startGame(face)}>
                    もういちど
                  </button>
                  <button type="button" className={`${styles.button} ${styles.sub}`} onClick={backToSelect}>
                    かおを かえる
                  </button>
                </>
              ) : null}
            </div>
          </div>
          <p className={styles.srOnly} aria-live="polite">
            {announce}
          </p>
        </div>
      )}

      <button
        type="button"
        className={styles.soundToggle}
        aria-label={sound ? 'おとを けす' : 'おとを だす'}
        onClick={toggleSound}
      >
        <span aria-hidden="true">{sound ? '🔊' : '🔇'}</span>
      </button>
    </main>
  )

  // 選択画面には長押しメニュー抑制をかけず、プレイ中・結果表示だけをGamePlaySurfaceで包む。
  return started ? <GamePlaySurface>{page}</GamePlaySurface> : page
}
