import { useRef, type CSSProperties, type PointerEvent } from 'react'
import PartShape from './PartShape'
import { partFootprint, TRAY_PART_DEFINITIONS, type PartDefinition, type PartTypeId } from './partTypes'
import styles from './PartTray.module.css'

type PartTrayProps = {
  /** 選んでいるパーツ（タップで選んで、盤面をタップして置く操作のとき） */
  selectedTypeId: PartTypeId | null
  /** 置ける状態か。実行中は操作させない */
  disabled: boolean
  /** 横画面の右ペインでは縦スクロール、左向きドラッグで盤面へ出す */
  isLandscapeLayout: boolean
  availablePartTypeIds?: readonly PartTypeId[]
  /** 置き場を並べる側（親のレイアウト）から足すclass */
  className?: string
  onPartPointerDown: (typeId: PartTypeId, event: PointerEvent<HTMLButtonElement>) => void
  onPartPointerMove: (event: PointerEvent<HTMLButtonElement>) => void
  onPartPointerUp: (event: PointerEvent<HTMLButtonElement>) => void
  onPartPointerCancel: (event: PointerEvent<HTMLButtonElement>) => void
  onPartClick: (typeId: PartTypeId) => void
}

/**
 * 見本の中での形の置き方。複数マスのパーツは占有マス全体の中心を見本の中心へ合わせ、
 * 広がったぶんだけ形を縮める。ただし1マスぶんまで縮めると1マスのパーツと同じ大きさに
 * 見えてしまうため、少し大きめに残して「これは大きい」と形だけで分かるようにする。
 */
const PREVIEW_MULTI_CELL_EMPHASIS = 1.2

function previewShapeStyle(definition: PartDefinition): CSSProperties {
  const { cols, rows, center } = partFootprint(definition.cells)
  return {
    '--preview-shape-scale': Math.min(1, PREVIEW_MULTI_CELL_EMPHASIS / Math.max(cols, rows)),
    '--preview-shape-x': `${-center.x}px`,
    '--preview-shape-y': `${-center.y}px`,
  } as CSSProperties
}

/**
 * パーツ置き場。パーツ定義の一覧をそのまま並べるので、種類が増えても
 * ここを書き足す必要はない。
 *
 * 幼児がスマホの指で扱えるよう、1つ1つをタップの目安以上の大きさに取り、
 * 見本は盤面に置いたときと同じ形（PartShape）で見せる。
 * Phase 1では使える数に制限を設けないので、何度でも同じパーツを取り出せる。
 */
export default function PartTray({
  selectedTypeId,
  disabled,
  isLandscapeLayout,
  availablePartTypeIds,
  className,
  onPartPointerDown,
  onPartPointerMove,
  onPartPointerUp,
  onPartPointerCancel,
  onPartClick,
}: PartTrayProps) {
  const gestureRef = useRef<{
    pointerId: number
    typeId: PartTypeId
    startX: number
    startY: number
    mode: 'pending' | 'scroll' | 'drag'
  } | null>(null)
  const suppressClickRef = useRef(false)

  const handlePointerDown = (typeId: PartTypeId, event: PointerEvent<HTMLButtonElement>) => {
    if (gestureRef.current?.mode === 'drag') return
    gestureRef.current = {
      pointerId: event.pointerId,
      typeId,
      startX: event.clientX,
      startY: event.clientY,
      mode: 'pending',
    }
  }

  const handlePointerMove = (event: PointerEvent<HTMLButtonElement>) => {
    const gesture = gestureRef.current
    if (!gesture || gesture.pointerId !== event.pointerId) return

    if (gesture.mode === 'pending') {
      const dx = event.clientX - gesture.startX
      const dy = event.clientY - gesture.startY
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 8) return

      const scrolling = isLandscapeLayout ? Math.abs(dy) > Math.abs(dx) || dx >= 0 : Math.abs(dx) > Math.abs(dy)
      // 縦画面は横スワイプ、横画面の右ペインは縦スワイプをブラウザ標準の
      // スクロールへ渡す。横画面では左向きだけを「盤面へ持ち出す」と解釈するので、
      // 一覧をスクロールしながら誤ってパーツを置かない。
      if (scrolling) {
        gesture.mode = 'scroll'
        return
      }

      gesture.mode = 'drag'
      onPartPointerDown(gesture.typeId, event)
      return
    }

    if (gesture.mode === 'drag') onPartPointerMove(event)
  }

  const handlePointerUp = (event: PointerEvent<HTMLButtonElement>) => {
    const gesture = gestureRef.current
    if (!gesture || gesture.pointerId !== event.pointerId) return
    if (gesture.mode === 'drag') onPartPointerUp(event)
    if (gesture.mode === 'scroll') suppressClickRef.current = true
    gestureRef.current = null
  }

  const handlePointerCancel = (event: PointerEvent<HTMLButtonElement>) => {
    const gesture = gestureRef.current
    if (!gesture || gesture.pointerId !== event.pointerId) return
    if (gesture.mode === 'drag') onPartPointerCancel(event)
    gestureRef.current = null
  }

  const handleClick = (typeId: PartTypeId) => {
    if (suppressClickRef.current) {
      suppressClickRef.current = false
      return
    }
    onPartClick(typeId)
  }

  return (
    <section
      className={[styles.tray, className].filter(Boolean).join(' ')}
      aria-label="パーツおきば"
      data-testid="part-tray"
      data-layout={isLandscapeLayout ? 'landscape' : 'portrait'}
    >
      {TRAY_PART_DEFINITIONS.filter((definition) => availablePartTypeIds?.includes(definition.id) ?? true).map((definition) => (
        <button
          key={definition.id}
          type="button"
          className={styles.part}
          data-part-type={definition.id}
          aria-pressed={selectedTypeId === definition.id}
          disabled={disabled}
          onPointerDown={(event) => handlePointerDown(definition.id, event)}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerCancel}
          onLostPointerCapture={handlePointerCancel}
          onClick={() => handleClick(definition.id)}
        >
          <span
            className={styles.preview}
            aria-hidden="true"
            data-preview-scale={definition.previewScale ?? 1.1}
            style={{ '--preview-scale': definition.previewScale ?? 1.1 } as CSSProperties}
          >
            <span className={styles.previewShape} style={previewShapeStyle(definition)}>
              <PartShape typeId={definition.id} />
            </span>
          </span>
          <span className={styles.label}>{definition.label}</span>
        </button>
      ))}
    </section>
  )
}
