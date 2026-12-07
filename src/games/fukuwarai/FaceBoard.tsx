import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { FaceBase, PartArt, PlacedPart } from './FaceArt'
import {
  clampToBoard,
  currentPart,
  handTurn,
  visibleCount,
  type FukuwaraiState,
  type PartJudgement,
} from './fukuwaraiGame'
import styles from './FukuwaraiPlay.module.css'

/**
 * ふくわらいの かおの ばん。ゆびで おして うごかし、はなした ところに ぶひんを おく。
 * キーボードでは やじるしで しるしを うごかし、Enter か スペースで おく。
 */

type Point = { x: number; y: number }
/** inside: ばんの うえに ゆびが ある。そとで はなすと おかずに てに もどす。 */
type Drag = Point & { pointerId: number; inside: boolean }

/** やじるし 1かいで うごく はば（Shift を おすと こまかく）。 */
const KEY_STEP = 4
const FINE_KEY_STEP = 1
const ARROWS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }

type Props = {
  state: FukuwaraiState
  /** できあがりの はんてい。ぴったりの ぶひんに きらきらを つける。 */
  judgements?: readonly PartJudgement[]
  /** keyboard は キーボードで おいた とき（さいごの ぶひんの あと、つぎの ボタンへ フォーカスを うつす）。 */
  onPlace: (x: number, y: number, keyboard: boolean) => void
  describedBy?: string
}

export default function FaceBoard({ state, judgements, onPlace, describedBy }: Props) {
  const boardRef = useRef<HTMLDivElement>(null)
  const [drag, setDrag] = useState<Drag | null>(null)
  const [cursor, setCursor] = useState<Point>({ x: 50, y: 50 })
  const [keyboard, setKeyboard] = useState(false)
  const { face, phase, placements } = state
  const part = currentPart(state)
  const placing = part !== undefined
  const shown = visibleCount(state)
  const turn = handTurn(state)
  const covered = face.blind && (phase === 'placing' || phase === 'ready')
  const last = placements.length > 0 ? placements[placements.length - 1]! : null

  /** ゆびの いち（かおの えの viewBox）。ばんの そとなら inside が false。 */
  function pointAt(event: PointerEvent): (Point & { inside: boolean }) | null {
    const rect = boardRef.current?.getBoundingClientRect()
    if (!rect || rect.width <= 0 || rect.height <= 0) return null
    const x = ((event.clientX - rect.left) / rect.width) * 100
    const y = ((event.clientY - rect.top) / rect.height) * 100
    return { x: clampToBoard(x), y: clampToBoard(y), inside: x >= 0 && x <= 100 && y >= 0 && y <= 100 }
  }

  function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
    if (!placing || drag || !event.isPrimary || event.button !== 0) return
    const at = pointAt(event)
    if (!at) return
    event.preventDefault()
    try {
      event.currentTarget.setPointerCapture?.(event.pointerId)
    } catch {
      // つかめなくても、ばんの うえで はなせば おける。
    }
    setKeyboard(false)
    setDrag({ ...at, pointerId: event.pointerId })
  }

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    if (!drag || event.pointerId !== drag.pointerId) return
    const at = pointAt(event)
    if (at) setDrag({ ...at, pointerId: drag.pointerId })
  }

  function handlePointerUp(event: PointerEvent<HTMLDivElement>) {
    if (!drag || event.pointerId !== drag.pointerId) return
    const at = pointAt(event) ?? drag
    setDrag(null)
    if (placing && at.inside) onPlace(at.x, at.y, false)
  }

  function cancelDrag(event: PointerEvent<HTMLDivElement>) {
    if (drag && event.pointerId === drag.pointerId) setDrag(null)
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (!placing) return
    const arrow = ARROWS[event.key]
    if (arrow) {
      event.preventDefault()
      const step = event.shiftKey ? FINE_KEY_STEP : KEY_STEP
      setKeyboard(true)
      setCursor((at) => ({ x: clampToBoard(at.x + arrow[0] * step), y: clampToBoard(at.y + arrow[1] * step) }))
      return
    }
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      setKeyboard(true)
      onPlace(cursor.x, cursor.y, true)
    }
  }

  // ゆびで もっている ところ、または キーボードの しるし。
  const hold: Point | null = !placing ? null : drag ? (drag.inside ? drag : null) : keyboard ? cursor : null

  return (
    <div
      ref={boardRef}
      className={`${styles.board} ${covered ? styles.boardCovered : ''} ${placing ? styles.boardPlacing : ''}`}
      data-face={face.id}
      data-phase={phase}
      role={placing ? 'application' : 'img'}
      aria-label={placing ? `${face.name}の かお` : `できあがった ${face.name}の かお`}
      aria-describedby={placing ? describedBy : undefined}
      tabIndex={placing ? 0 : undefined}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={cancelDrag}
      onLostPointerCapture={cancelDrag}
      onKeyDown={handleKeyDown}
      onBlur={() => setKeyboard(false)}
    >
      <svg className={styles.boardSvg} viewBox="0 0 100 100" aria-hidden="true" focusable="false">
        <g className={styles.faceBase}>
          <FaceBase id={face.id} />
        </g>
        {placements.slice(0, shown).map((placement, index) => (
          <PlacedPart
            key={`${index}:${placement.x.toFixed(2)},${placement.y.toFixed(2)}`}
            art={face.parts[index]!.art}
            x={placement.x}
            y={placement.y}
            angle={placement.angle}
            className={phase === 'revealing' ? styles.partReveal : phase === 'result' ? undefined : styles.partStick}
          />
        ))}
        {judgements?.filter((judgement) => judgement.pittari).map((judgement) => {
          const placement = placements[judgement.index]!
          return (
            <text key={judgement.index} className={styles.sparkle} x={placement.x + 6} y={placement.y - 4}>
              ✨
            </text>
          )
        })}
        {covered && last ? (
          <circle key={placements.length} className={styles.ripple} cx={last.x} cy={last.y} r={6} />
        ) : null}
        {hold && part ? (
          face.blind ? (
            <circle className={styles.holdRing} cx={hold.x} cy={hold.y} r={5} />
          ) : (
            <g className={styles.ghost} transform={`translate(${hold.x} ${hold.y}) rotate(${turn})`}>
              <PartArt art={part.art} />
            </g>
          )
        ) : null}
        {keyboard && placing ? (
          <g className={styles.cursor} transform={`translate(${cursor.x} ${cursor.y})`}>
            <circle r={7} />
            <path d="M-11 0 H-8 M8 0 H11 M0 -11 V-8 M0 8 V11" />
          </g>
        ) : null}
      </svg>
      <span className={styles.blindfold} aria-hidden="true" />
      {covered ? (
        <p className={styles.blindLabel} aria-hidden="true">
          🙈 めかくし ちゅう
        </p>
      ) : null}
    </div>
  )
}
