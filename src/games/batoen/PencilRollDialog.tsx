import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { facesFor, STAND_MOVE, type RolledItem } from './battle'
import { CHARACTERS, faceLabel, type CharacterId } from './characters'
import { CHARACTER_ART } from './art'
import { drawPencil } from './pencilRenderer'
import { playBatoenSound } from './sounds'
import styles from './BatoenPlay.module.css'

type Props = {
  characterId: CharacterId
  tool: RolledItem
  faceIndex: number
  critical: boolean
  /** えんぴつが たった。面の アップの かわりに えんぴつを たてて 見せる。 */
  standing?: boolean
  turnLabel: string
  human: boolean
  timeScale: number
  active: boolean
  reducedMotion: boolean
  onFinish: () => void
}

export default function PencilRollDialog({ characterId, tool, faceIndex, critical, standing = false, turnLabel, human, active, timeScale, reducedMotion, onFinish }: Props) {
  const character = CHARACTERS[characterId]
  const portrait = useRef<HTMLImageElement | null>(null)
  useEffect(() => {
    const image = new Image()
    image.src = CHARACTER_ART[characterId]
    portrait.current = image
    return () => { portrait.current = null }
  }, [characterId])
  const dialog = useRef<HTMLDialogElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const elapsed = useRef(0)
  const rollStarted = useRef(false)
  const shown = useRef(false)
  const [revealed, setRevealed] = useState(false)
  const labels = useMemo(() => facesFor(characterId, tool).map(move => ({ name: move.name, effect: faceLabel(move) })), [characterId, tool])
  const result = standing ? { name: STAND_MOVE.name, effect: faceLabel(STAND_MOVE) } : labels[faceIndex]
  const windupTime = human ? 320 : 240
  const rollTime = human ? 1120 : 700
  const zoomTime = human ? 410 : 290
  const motionTime = windupTime + rollTime + zoomTime
  const endTime = motionTime + (human ? 1000 : 650)

  useLayoutEffect(() => {
    const element = dialog.current
    element?.showModal()
    return () => element?.close()
  }, [])

  const reveal = useCallback(() => {
    if (shown.current) return
    shown.current = true
    setRevealed(true)
    playBatoenSound('face')
  }, [])

  useEffect(() => {
    if (!active || !canvas.current) return
    const element = canvas.current
    if (reducedMotion) elapsed.current = Math.max(elapsed.current, motionTime)
    let previous: number | undefined
    let request = requestAnimationFrame(frame)
    function frame(now: number) {
      // Backgrounded tabs and layout changes never advance an unseen turn.
      elapsed.current += previous === undefined ? 0 : (now - previous) / timeScale
      previous = now
      const rollElapsed = Math.max(0, elapsed.current - windupTime)
      if (rollElapsed > 0 && !reducedMotion && !shown.current && !rollStarted.current) {
        rollStarted.current = true
        playBatoenSound('roll')
      }
      const progress = Math.min(1, rollElapsed / rollTime)
      const zoom = Math.max(0, Math.min(1, (rollElapsed - rollTime) / zoomTime))
      // A standing pencil keeps the wide view; the table stands it up once it stops.
      const closeUp = standing ? 0 : zoom * zoom * (3 - 2 * zoom)
      drawPencil(element, characterId, portrait.current, labels, faceIndex, 1 - (1 - progress) ** 2.35, closeUp, tool)
      if (zoom === 1) reveal()
      if (elapsed.current >= endTime) onFinish()
      else request = requestAnimationFrame(frame)
    }
    return () => cancelAnimationFrame(request)
  }, [active, characterId, endTime, faceIndex, labels, motionTime, onFinish, reducedMotion, reveal, rollTime, standing, timeScale, tool, windupTime, zoomTime])

  function advance() {
    if (shown.current) {
      onFinish()
      return
    }
    elapsed.current = motionTime
    if (canvas.current) drawPencil(canvas.current, characterId, portrait.current, labels, faceIndex, 1, standing ? 0 : 1, tool)
    reveal()
  }

  return (
    <dialog
      ref={dialog}
      className={styles.rollDialog}
      aria-labelledby="batoen-roll-title"
      aria-describedby="batoen-roll-actor"
      onCancel={event => { event.preventDefault(); advance() }}
    >
      <header className={styles.dialogHeader}>
        <h2 id="batoen-roll-title">{revealed ? 'でた わざ' : tool === 'pencil' ? 'えんぴつを ころがす' : 'けしごむを ころがす'}</h2>
        <span id="batoen-roll-actor" className={styles.rollActor}>
          <strong>{turnLabel}</strong>
          <span>{character.name}</span>
        </span>
      </header>
      <div
        className={styles.rollTable}
        data-revealed={revealed}
        data-standing={standing && revealed}
        onClick={advance}
      >
        <canvas ref={canvas} aria-hidden="true" />
        {revealed && critical && <strong className={styles.criticalBadge} aria-hidden="true">かいしん！</strong>}
        {revealed && standing && <strong className={styles.criticalBadge} data-standing="true" aria-hidden="true">えんぴつが たった！</strong>}
        <output aria-live="polite" className={styles.srOnly}>
          {revealed ? `${critical ? 'かいしん！ ' : ''}${result.name}、${result.effect}` : ''}
        </output>
      </div>
      <footer className={styles.rollFooter}>
        <span className={styles.rollHint} aria-hidden="true">
          {revealed ? 'タップで つぎへ' : 'タップで スキップ'}
        </span>
        <button type="button" className={styles.secondary} onClick={advance} autoFocus>
          {revealed ? 'たいせんへ' : 'スキップ'}
        </button>
      </footer>
    </dialog>
  )
}
