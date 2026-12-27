import { AWARDS, type AwardId } from './data'

export type CreamNode = {
  readonly x: number
  readonly y: number
  readonly z: number
  readonly radius: number
  readonly twist: number
  readonly isTip?: boolean
}

export type GuideTarget = {
  readonly radius: number
  readonly y: number
  readonly progress: number
}

export type SoftCreamEvaluation = {
  readonly stars: 1 | 2 | 3
  readonly awardId: AwardId
  readonly title: string
  readonly emoji: string
  readonly comment: string
  readonly turns: number
  readonly heightCm: number
}

export const CONE_MOUTH_RADIUS = 0.78
export const MAX_CONE_OFFSET = 0.62
export const BASE_CREAM_RADIUS = 0.31
export const MAX_NODES = 150
export const MIN_NODES_FOR_DONE = 8
export const IDEAL_HEIGHT = 1.95
/** 1ノードを追加する固定間隔（秒）。フレームレートに依存せず一定の速さで絞れる。 */
export const EXTRUDE_STEP_SEC = 0.055

/** コーンの移動位置を安全範囲にソフトクランプする。 */
export function clampConePosition(x: number, z: number): { x: number; z: number } {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return { x: 0, z: 0 }
  const dist = Math.hypot(x, z)
  if (dist <= MAX_CONE_OFFSET) return { x, z }
  const scale = MAX_CONE_OFFSET / dist
  return { x: x * scale, z: z * scale }
}

/** 既存のクリーム列の上に乗る高さを計算する。 */
function computeSupportY(nodes: readonly CreamNode[], x: number, z: number, radius: number): number {
  let support = radius * 0.55
  // 直近の連続セグメントは同じ段とみなし、それより前のノードを土台として参照する
  const ignoreTail = 10
  const checkCount = Math.max(0, nodes.length - ignoreTail)
  for (let i = 0; i < checkCount; i++) {
    const n = nodes[i]
    const dx = x - n.x
    const dz = z - n.z
    const dist = Math.hypot(dx, dz)
    const contact = (n.radius + radius) * 1.1
    if (dist < contact) {
      const overlap = 1 - dist / contact
      const top = n.y + (n.radius + radius) * (0.48 + 0.28 * overlap)
      if (top > support) support = top
    }
  }
  return support
}

/** 現在のクリーム最高到達高さ。 */
export function creamHeight(nodes: readonly CreamNode[]): number {
  let maxY = 0
  for (const n of nodes) {
    const top = n.y + n.radius * 0.7
    if (top > maxY) maxY = top
  }
  return maxY
}

/**
 * レバーON中の1ステップ分（dt秒）のクリーム押し出しを計算し、新しいノード列を返す。
 * コーンを (coneX, coneZ) に動かすと、固定ノズルから落ちたクリームはコーン座標系で (-coneX, -coneZ) に積もる。
 */
export function extrudeCreamStep(
  nodes: readonly CreamNode[],
  coneX: number,
  coneZ: number,
  dt: number,
): CreamNode[] {
  if (nodes.length >= MAX_NODES || dt <= 0) return [...nodes]

  const clamped = clampConePosition(coneX, coneZ)
  const targetX = -clamped.x
  const targetZ = -clamped.z

  // すでにツノが付いている場合はツノを除去して再開する
  const baseNodes = nodes.filter((n) => !n.isTip)
  const next = [...baseNodes]

  // dt に応じて追加するノード数（EXTRUDE_STEP_SEC ごとに1ノード）
  const stepCount = Math.max(1, Math.min(3, Math.round(dt / EXTRUDE_STEP_SEC)))

  for (let s = 0; s < stepCount; s++) {
    if (next.length >= MAX_NODES) break
    const prev = next[next.length - 1]
    const currentH = creamHeight(next)
    // 高くなるほど少しずつ締まって細くなる自然な見た目
    const taper = Math.max(0.62, 1 - currentH * 0.11)

    if (!prev) {
      const radius = BASE_CREAM_RADIUS * taper
      const dist = Math.hypot(targetX, targetZ)
      const limitedDist = Math.min(dist, MAX_CONE_OFFSET * 0.85)
      const ratio = dist > 0.0001 ? limitedDist / dist : 0
      next.push({
        x: targetX * ratio,
        y: radius * 0.55,
        z: targetZ * ratio,
        radius,
        twist: 0,
      })
      continue
    }

    // 滑らかな粘性追従で角張らずに丸い渦巻きを描く
    const dx = targetX - prev.x
    const dz = targetZ - prev.z
    const horizontalDist = Math.hypot(dx, dz)
    const maxStepDist = 0.2
    const moveFactor = horizontalDist > maxStepDist ? maxStepDist / horizontalDist : 0.48
    const nx = prev.x + dx * moveFactor
    const nz = prev.z + dz * moveFactor

    // 同じ場所で留まると少し太くこんもりする
    const isDwelling = horizontalDist < 0.055
    const radius = BASE_CREAM_RADIUS * taper * (isDwelling ? 1.1 : 1)

    // コーンからはみ出しすぎないように軽く引き戻す
    const rFromCenter = Math.hypot(nx, nz)
    const maxAllowedR = Math.max(0.16, MAX_CONE_OFFSET - currentH * 0.08)
    const radialScale = rFromCenter > maxAllowedR ? maxAllowedR / rFromCenter : 1
    const fx = nx * radialScale
    const fz = nz * radialScale

    const supportY = computeSupportY(next, fx, fz, radius)
    // 移動中は極力水平に巻き、下の段と重なったときだけ自然に持ち上がる
    const dwellLift = isDwelling ? 0.022 : 0.004
    let fy = Math.max(supportY, prev.y + dwellLift)
    const maxRise = 0.075
    if (fy > prev.y + maxRise) fy = prev.y + maxRise
    if (fy < prev.y - 0.02) fy = prev.y - 0.02

    // 異常に高くなりすぎない上限（約 26cm 相当ののっぽタワーまで）
    if (fy > 3.1) fy = 3.1

    const stepTravel = Math.hypot(fx - prev.x, fy - prev.y, fz - prev.z)
    const twist = prev.twist + stepTravel * 2.0 + 0.1

    next.push({
      x: fx,
      y: fy,
      z: fz,
      radius,
      twist,
    })
  }

  return next
}

/**
 * レバーを止めた瞬間の「ぴょこん！」と立つ先端のツノを追加する。
 */
export function finishCreamTip(nodes: readonly CreamNode[]): CreamNode[] {
  if (nodes.length < 3) return [...nodes]
  if (nodes[nodes.length - 1].isTip) return [...nodes]

  const result = [...nodes]
  const last = result[result.length - 1]
  const tipSteps = [
    { dy: 0.11, rMul: 0.78, pull: 0.25 },
    { dy: 0.22, rMul: 0.54, pull: 0.5 },
    { dy: 0.33, rMul: 0.32, pull: 0.72 },
    { dy: 0.43, rMul: 0.14, pull: 0.85 },
    { dy: 0.5, rMul: 0.04, pull: 0.92 },
  ] as const

  for (let i = 0; i < tipSteps.length; i++) {
    const step = tipSteps[i]
    // 少しだけ内側に巻き込んで可愛いツノのカーブを作る
    const curlX = last.x * (1 - step.pull) + Math.cos(last.twist + i * 0.4) * 0.03 * (i / 4)
    const curlZ = last.z * (1 - step.pull) + Math.sin(last.twist + i * 0.4) * 0.03 * (i / 4)
    result.push({
      x: curlX,
      y: last.y + step.dy,
      z: curlZ,
      radius: Math.max(0.015, last.radius * step.rMul),
      twist: last.twist + (i + 1) * 0.28,
      isTip: true,
    })
  }
  return result
}

/** 現在の高さに対する「くるくるガイド」のおすすめ円半径と高さ。 */
export function guideTargetForNodes(nodes: readonly CreamNode[]): GuideTarget {
  const h = creamHeight(nodes)
  const progress = Math.min(1, h / IDEAL_HEIGHT)
  // 下段は広め(0.50)、上段になるほど細く(0.10)していくガイド
  const radius = Math.max(0.1, 0.52 * (1 - progress * 0.8))
  return {
    radius,
    y: Math.max(0.12, h + 0.05),
    progress,
  }
}

/** クリームの巻き具合（累積回転数）を計算する。 */
export function computeSwirlTurns(nodes: readonly CreamNode[]): number {
  const body = nodes.filter((n) => !n.isTip)
  if (body.length < 4) return 0

  let totalAngle = 0
  let prevAngle: number | null = null
  for (const n of body) {
    const r = Math.hypot(n.x, n.z)
    if (r < 0.09) {
      prevAngle = null
      continue
    }
    const angle = Math.atan2(n.z, n.x)
    if (prevAngle !== null) {
      let delta = angle - prevAngle
      while (delta > Math.PI) delta -= Math.PI * 2
      while (delta < -Math.PI) delta += Math.PI * 2
      totalAngle += delta
    }
    prevAngle = angle
  }
  return Math.abs(totalAngle) / (Math.PI * 2)
}

/** 完成したソフトクリームをやさしく評価して称号と★を返す（失敗はなし）。 */
export function evaluateSoftCream(nodes: readonly CreamNode[]): SoftCreamEvaluation {
  const body = nodes.filter((n) => !n.isTip)
  const h = creamHeight(nodes)
  const heightCm = Math.max(2, Math.round(h * 7.2))
  const turns = computeSwirlTurns(body)

  if (body.length < 22 || h < 0.75) {
    const award = AWARDS.cute
    return {
      stars: 1,
      awardId: award.id,
      title: award.title,
      emoji: award.emoji,
      comment: award.comment,
      turns,
      heightCm,
    }
  }

  // 下半分と上半分の広がり（平均半径）を比べて先細り具合を見る
  const mid = Math.floor(body.length / 2)
  const lower = body.slice(0, mid)
  const upper = body.slice(mid)
  const avgR = (arr: readonly CreamNode[]) =>
    arr.reduce((sum, n) => sum + Math.hypot(n.x, n.z), 0) / Math.max(1, arr.length)
  const lowerR = avgR(lower)
  const upperR = avgR(upper)

  // 重心の中心からのズレ
  const cx = body.reduce((s, n) => s + n.x, 0) / body.length
  const cz = body.reduce((s, n) => s + n.z, 0) / body.length
  const centerOffset = Math.hypot(cx, cz)

  // すごく高く巻けた場合はタワー称号（★★★）
  if (h >= 2.85 && turns >= 2.2) {
    const award = AWARDS.tower
    return {
      stars: 3,
      awardId: award.id,
      title: award.title,
      emoji: award.emoji,
      comment: award.comment,
      turns,
      heightCm,
    }
  }

  // バランスよく2周以上巻いていて、下が広く上が細い → めいじん（★★★）
  const nicelyTapered = lowerR >= 0.2 && upperR <= lowerR * 0.92
  const wellCentered = centerOffset <= 0.24
  if (turns >= 2.1 && nicelyTapered && wellCentered) {
    const award = AWARDS.master
    return {
      stars: 3,
      awardId: award.id,
      title: award.title,
      emoji: award.emoji,
      comment: award.comment,
      turns,
      heightCm,
    }
  }

  // あまり回さず中央にこんもり積んだ → ふわふわまんまる
  if (turns < 1.1 && lowerR < 0.24) {
    const award = AWARDS.fluffy
    return {
      stars: 2,
      awardId: award.id,
      title: award.title,
      emoji: award.emoji,
      comment: award.comment,
      turns,
      heightCm,
    }
  }

  // それ以外はユニークなアート（2周以上なら★★★、それ以外は★★）
  const award = turns >= 2.0 && wellCentered ? AWARDS.master : AWARDS.art
  return {
    stars: turns >= 2.0 && wellCentered ? 3 : 2,
    awardId: award.id,
    title: award.title,
    emoji: award.emoji,
    comment: award.comment,
    turns,
    heightCm,
  }
}

/** 食べる操作：上端からノードを削り、残りと完食フラグを返す。 */
export function biteCream(
  nodes: readonly CreamNode[],
  biteCount = 16,
): { remaining: CreamNode[]; eatenAll: boolean } {
  if (nodes.length <= biteCount) {
    return { remaining: [], eatenAll: true }
  }
  return {
    remaining: nodes.slice(0, nodes.length - biteCount),
    eatenAll: false,
  }
}
