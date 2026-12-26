import type { CSSProperties } from 'react'
import AirToyShape from './AirToyShape'
import { isAirToy, partDefinition, type PartAppearance, type PartArc, type PartDefinition, type PartSegment, type PartTypeId } from './partTypes'
import { spinnerSpec } from './spinnerPhysics'
import styles from './PartShape.module.css'

/**
 * キャノンの太さは見た目だけを控えめに調整する。
 * 物理Bodyは partTypes の寸法をそのまま使うため、挙動・当たり判定は変わらない。
 */
const CANNON_CHAMBER_SCALE = 1.05
const CANNON_BARREL_THICKNESS_SCALE = 1.12
const CANNON_MUZZLE_THICKNESS_SCALE = 1.08

function visualTransform(segment: PartSegment, appearance: PartAppearance) {
  const visualScale =
    appearance !== 'cannon'
      ? ''
      : segment.role === 'barrel'
        ? ` scaleY(${CANNON_BARREL_THICKNESS_SCALE})`
        : segment.role === 'muzzle'
          ? ` scaleY(${CANNON_MUZZLE_THICKNESS_SCALE})`
          : segment.role === 'chamber'
            ? ` scale(${CANNON_CHAMBER_SCALE})`
            : ''

  return `translate(-50%, -50%) translate(${segment.offsetX}px, ${segment.offsetY}px) rotate(${segment.angleDeg}deg)${visualScale}`
}

/** ジャンプ台の土台とばねの見た目の寸法(px)。物理形状は踏み切り板だけなので挙動は変わらない。 */
const JUMP_RAMP_BASE_Y = 22
const JUMP_RAMP_BASE_WIDTH = 50
const JUMP_RAMP_BASE_HEIGHT = 8
/** ばねの中心x（高い側）と上端y。上端は踏み切り板の裏へ少し潜らせる。 */
const JUMP_RAMP_SPRING_X = 13
const JUMP_RAMP_SPRING_TOP = -4
const JUMP_RAMP_SPRING_WIDTH = 12

type PartShapeVariant = 'placed' | 'selected' | 'dragging' | 'ghost'

/** パーツ定義の長方形をそのまま並べる、すべての見た目に共通の下地。 */
function segmentSpans(definition: PartDefinition, variant: PartShapeVariant) {
  return definition.segments.map((segment, index) => (
    <span
      key={index}
      className={`${styles.segment} ${styles[variant]} ${styles[definition.appearance]} ${segment.role ? styles[segment.role] : ''}`}
      style={{
        width: segment.width,
        height: segment.height,
        transform: visualTransform(segment, definition.appearance),
      }}
    />
  ))
}

/** 円弧の両端を結ぶSVGパス。角度は小さい方から大きい方へ並ぶので、常に時計回りに描く。 */
function arcPath(arc: PartArc, radius = arc.radius) {
  const point = (deg: number) => {
    const angle = (deg * Math.PI) / 180
    return `${arc.centerX + radius * Math.cos(angle)} ${arc.centerY + radius * Math.sin(angle)}`
  }
  const largeArc = arc.endDeg - arc.startDeg > 180 ? 1 : 0
  return `M ${point(arc.startDeg)} A ${radius} ${radius} 0 ${largeArc} 1 ${point(arc.endDeg)}`
}

/** 見本の箱（1マス）より少し広く描けるようにする、SVGの片側の大きさ(px)。 */
const ARC_VIEW_HALF = 40

/**
 * カーブは物理形状こそ短い板の並びだが、見た目は1本のなめらかなレールとして描く。
 * 板の継ぎ目を見せると、ボールが引っかかりそうな「つぶつぶ」に見えてしまうため。
 */
function ArcRail({ arc, variant }: { arc: PartArc; variant: PartShapeVariant }) {
  const size = ARC_VIEW_HALF * 2
  return (
    <svg
      className={styles.arcRail}
      data-variant={variant}
      data-testid="part-arc-rail"
      width={size}
      height={size}
      viewBox={`${-ARC_VIEW_HALF} ${-ARC_VIEW_HALF} ${size} ${size}`}
      aria-hidden="true"
    >
      <path className={styles.arcRailOutline} d={arcPath(arc)} strokeWidth={arc.thickness + 3} />
      <path className={styles.arcRailBody} d={arcPath(arc)} strokeWidth={arc.thickness - 1} />
      <path className={styles.arcRailShine} d={arcPath(arc, arc.radius - arc.thickness * 0.18)} strokeWidth={1.6} />
    </svg>
  )
}

type PartShapeProps = {
  typeId: PartTypeId
  /**
   * 見た目の状態。置いたパーツ・選んでいるパーツ・ドラッグ中の分身・
   * 置ける位置の下書き で色を変える。
   */
  variant?: PartShapeVariant
  /** 実行中に物理Bodyの角度を書き込む対象。シーソーのデッキだけを回す。 */
  motionRef?: (element: HTMLSpanElement | null) => void
}

/**
 * パーツの見た目。パーツ定義のセグメント（長方形の並び）をそのまま描く。
 * 物理Body（usePuzzleEngine の partBodies）も同じセグメントから作るため、
 * 見た目と当たり判定がずれない。パーツ置き場・盤面・ドラッグ中の分身の
 * すべてがこの1つの部品を使うので、新しいパーツを足しても描画側の変更は要らない。
 *
 * 位置は「アンカーセルの中心」を原点とした相対配置。呼び出し側は、この部品を
 * 1マスぶんの大きさのボックスへ入れるだけでよい。
 */
export default function PartShape({ typeId, variant = 'placed', motionRef }: PartShapeProps) {
  const definition = partDefinition(typeId)
  if (isAirToy(typeId)) {
    return <AirToyShape typeId={typeId} variant={variant} />
  }
  if (definition.arc) {
    return <ArcRail arc={definition.arc} variant={variant} />
  }
  if (definition.appearance === 'jumpRamp') {
    const [deck] = definition.segments
    const direction = typeId === 'jumpRampRight' ? 1 : -1
    const deckStyle = {
      width: deck.width,
      height: deck.height,
      transform: `translate(-50%, -50%) translate(${deck.offsetX}px, ${deck.offsetY}px) rotate(${deck.angleDeg}deg)`,
    }
    // 土台とばねは踏み切り板と一緒に傾けず、床に置いた台として水平・垂直に描く。
    // ばねは踏み切り板の高い側の下に入れ、「ここで はねる」向きを形から読めるようにする。
    const uprightStyle = (offsetX: number, offsetY: number, width: number, height: number) => ({
      width,
      height,
      transform: `translate(-50%, -50%) translate(${offsetX}px, ${offsetY}px)`,
    })
    const directionClass = typeId === 'jumpRampRight' ? styles.jumpRampRight : styles.jumpRampLeft
    return (
      <>
        <span
          className={`${styles.segment} ${styles[variant]} ${styles.jumpRampBase}`}
          style={uprightStyle(deck.offsetX, JUMP_RAMP_BASE_Y, JUMP_RAMP_BASE_WIDTH, JUMP_RAMP_BASE_HEIGHT)}
        />
        <span
          className={`${styles.segment} ${styles[variant]} ${styles.jumpRampSpring}`}
          style={uprightStyle(
            deck.offsetX + direction * JUMP_RAMP_SPRING_X,
            (JUMP_RAMP_SPRING_TOP + JUMP_RAMP_BASE_Y) / 2,
            JUMP_RAMP_SPRING_WIDTH,
            JUMP_RAMP_BASE_Y - JUMP_RAMP_SPRING_TOP,
          )}
        />
        <span
          className={`${styles.segment} ${styles[variant]} ${styles.jumpRamp} ${styles.jumpRampDeck} ${directionClass}`}
          style={deckStyle}
        />
      </>
    )
  }

  if (definition.appearance === 'seesaw') {
    const deck = definition.segments.find((segment) => segment.role === 'deck')
    if (!deck) return null
    const staticSegments = definition.segments.filter((segment) => segment !== deck)
    const styleFor = (segment: typeof deck) => ({
      width: segment.width,
      height: segment.height,
      transform: `translate(-50%, -50%) translate(${segment.offsetX}px, ${segment.offsetY}px) rotate(${segment.angleDeg}deg)`,
    })
    return (
      <>
        {staticSegments.map((segment, index) => (
          <span
            key={`seesaw-static-${index}`}
            className={`${styles.segment} ${styles[variant]} ${segment.role ? styles[segment.role] : ''}`}
            style={styleFor(segment)}
          />
        ))}
        <span ref={motionRef} className={styles.seesawDeckMotion}>
          <span
            className={`${styles.segment} ${styles[variant]} ${styles.seesawDeck}`}
            style={styleFor(deck)}
          />
        </span>
      </>
    )
  }

  if (definition.appearance === 'spinner') {
    const { angularVelocity, bladeThickness, center, radius } = spinnerSpec(typeId)
    // 回る向きは、止まっているあいだも矢印で分かるようにする。羽根といっしょに回るので、
    // 動き出したあとも「そっちへ進む」という手がかりがそのまま残る。
    const reverse = angularVelocity < 0
    return (
      <>
        {segmentSpans(definition, variant)}
        <span
          className={`${styles.spinArrow} ${reverse ? styles.spinArrowReverse : ''}`}
          data-variant={variant}
          data-spin={reverse ? 'reverse' : 'forward'}
          style={{
            '--spin-arrow-x': `${center.x}px`,
            '--spin-arrow-y': `${center.y - radius * 0.55}px`,
            '--spin-arrow-half': `${bladeThickness * 0.55}px`,
            '--spin-arrow-length': `${bladeThickness}px`,
          } as CSSProperties}
        />
      </>
    )
  }

  return <>{segmentSpans(definition, variant)}</>
}
