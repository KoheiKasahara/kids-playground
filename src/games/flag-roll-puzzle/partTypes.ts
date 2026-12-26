import { CELL_SIZE } from './boardLayout'
import type { GridCell, Point } from './grid'

/** 盤面へ保存する向きまで含めたパーツ種類。置き場にはこのうち基本向きだけを出す。 */
export type PartTypeId =
  | 'slopeLeft'
  | 'slopeRight'
  | 'curveLeft'
  | 'curveLeft90'
  | 'curveLeft180'
  | 'curveLeft270'
  | 'curveRight'
  | 'curveRight90'
  | 'curveRight180'
  | 'curveRight270'
  | 'bumper'
  | 'guideLeft'
  | 'guideRight'
  /** 右向きが基本向き。反転した向きは盤面上の回転専用ID。 */
  | 'jumpRampRight'
  | 'jumpRampLeft'
  /** 右向きが基本向き。残りの7方向は盤面上の回転専用ID。 */
  | 'cannon'
  | 'cannonDownRight'
  | 'cannonDown'
  | 'cannonDownLeft'
  | 'cannonLeft'
  | 'cannonUpLeft'
  | 'cannonUp'
  | 'cannonUpRight'
  /** 時計回りが基本の向き。逆回しは盤面上の回転専用ID。 */
  | 'spinner'
  | 'spinnerReverse'
  /** 2×2マスを占有する大きい回転盤。回転操作は1マス版と同じく逆回しへの切り替え。 */
  | 'spinnerLarge'
  | 'spinnerLargeReverse'
  /** 右向きが基本向き。残りの3方向は盤面上の回転専用ID。 */
  | 'conveyorRight'
  | 'conveyorDown'
  | 'conveyorLeft'
  | 'conveyorUp'
  /** 中央支点で動くため、横向き固定の物理ギミック。 */
  | 'seesaw'
  /** 台座を下に保ったまま、左右へミラーする2方向だけを持つ。 */
  | 'fanRight' | 'fanLeft'
  | 'bubbleLift' | 'warpIn' | 'warpOut'

/** パーツを構成する長方形。アンカーセルの中心を原点とした相対位置(px)で表す。 */
export type PartSegment = {
  readonly offsetX: number
  readonly offsetY: number
  readonly width: number
  readonly height: number
  /** 時計回りが正。CSS rotate / Matter.js の angle と同じ画面座標系 */
  readonly angleDeg: number
  /** 円形の物理Bodyとして扱うセグメント。見た目は width / height の円で描画する。 */
  readonly kind?: 'circle'
  /** 特殊パーツの見た目を構成する役割。物理形状は専用ファクトリで作る。 */
  readonly role?: 'chamber' | 'barrel' | 'muzzle' | 'blade' | 'deck' | 'support' | 'base' | 'pivot'
}

/** 木の板以外も、役割を文字に頼らず見分けられるようにするための見た目の種類。 */
export type PartAppearance = 'fan' | 'bubbleLift' | 'warpIn' | 'warpOut' | 'wood' | 'curve' | 'bumper' | 'guide' | 'jumpRamp' | 'cannon' | 'spinner' | 'conveyor' | 'seesaw'

/**
 * 円弧のレール。アンカーセルの中心を原点とした中心・半径と、角度の範囲（画面座標で
 * +x から時計回りが正）で表す。見た目の描画と物理形状の両方をこの1つから作る。
 */
export type PartArc = {
  readonly centerX: number
  readonly centerY: number
  readonly radius: number
  readonly startDeg: number
  readonly endDeg: number
  readonly thickness: number
}

export type PartDefinition = {
  readonly id: PartTypeId
  readonly label: string
  /** パーツ置き場へ出す基本向きか。回転後の向きは盤面専用にする。 */
  readonly inTray: boolean
  readonly appearance: PartAppearance
  /** アンカーセルからの相対で占有するマス */
  readonly cells: readonly GridCell[]
  /** 描画と物理Bodyで共通に使う形 */
  readonly segments: readonly PartSegment[]
  /** 円弧のレール。あるときは見た目をなめらかな円弧で描き、segments はその近似にする。 */
  readonly arc?: PartArc
  readonly restitution: number
  readonly friction: number
  /** パーツを選んだときに表示する短い遊び方。 */
  readonly hint?: string
  /** 置き場だけで使う縮小率。盤面の描画・物理・占有マスには一切影響しない。 */
  readonly previewScale?: number
}

const SINGLE_CELL: readonly GridCell[] = [{ col: 0, row: 0 }]
const TWO_BY_TWO_CELLS: readonly GridCell[] = [
  { col: 0, row: 0 }, { col: 1, row: 0 },
  { col: 0, row: 1 }, { col: 1, row: 1 },
]

/** 占有マス全体の広がりと中心。中心はアンカーセル中心を原点とした相対px。 */
export type PartFootprint = {
  readonly cols: number
  readonly rows: number
  readonly center: Point
}

/**
 * 複数マスのパーツは、アンカーセル（左上）の中心と、占有マス全体の中心がずれる。
 * 形・回転軸・置き場の見本はこの中心を基準にそろえる。
 */
export function partFootprint(cells: readonly GridCell[]): PartFootprint {
  const cols = cells.map((cell) => cell.col)
  const rows = cells.map((cell) => cell.row)
  const minCol = Math.min(...cols)
  const maxCol = Math.max(...cols)
  const minRow = Math.min(...rows)
  const maxRow = Math.max(...rows)
  return {
    cols: maxCol - minCol + 1,
    rows: maxRow - minRow + 1,
    center: {
      x: ((minCol + maxCol) / 2) * CELL_SIZE,
      y: ((minRow + maxRow) / 2) * CELL_SIZE,
    },
  }
}

const DEG_TO_RAD = Math.PI / 180
const RAIL_THICKNESS = 12
const SLOPE_ANGLE_DEG = 30
const SLOPE_LENGTH = 62
const JUMP_RAMP_ANGLE_DEG = 24
const JUMP_RAMP_LENGTH = 54
const JUMP_RAMP_THICKNESS = 14
const CONVEYOR_LENGTH = 58
const CONVEYOR_THICKNESS = 16
/** 1マス内に収める、中央支点付きの横長デッキ。 */
const SEESAW_LENGTH = 54
const SEESAW_THICKNESS = 10

/**
 * カーブは「ほんとうに曲がる」4分の1円のレール。基本向き（カーブ ひだり）は、上から落ちてきた
 * ボールを右上の縦の壁で受け、マスの左下で横向きにして左のマスへ送り出す（╯の形）。
 * 斜め板とは「落ちる向きを横向きへ変える」点で役割を分ける。
 *
 * 円の中心をマスの角（からわずかに内側）に置き、レールの外側がマスからはみ出さない最大の半径にしている。
 * そうすると、真上のマスの中心から落ちてきたボールがちょうど縦の壁の内側へ入る。
 */
const CURVE_CORNER_INSET = 0.5
const CURVE_ARC: PartArc = {
  centerX: -CELL_SIZE / 2 + CURVE_CORNER_INSET,
  centerY: -CELL_SIZE / 2 + CURVE_CORNER_INSET,
  radius: 55,
  startDeg: 0,
  endDeg: 90,
  thickness: 8,
}
/** 物理形状は短い板の並びで近似する。数を増やすほど、内側をなめらかに転がる。 */
const CURVE_SEGMENT_COUNT = 8
/** 隣り合う板の端をわずかに重ね、継ぎ目にボールが引っかからないようにする。 */
const CURVE_SEGMENT_OVERLAP = 1.5

/**
 * 円弧を、弦にそった短い長方形の並びへ変える。見た目の円弧と同じ定義から作る。
 * 継ぎ目だけを重ね、レールの両端は円弧の端から先へ伸ばさない（隣のマスへはみ出さない）。
 */
function arcSegments(arc: PartArc): readonly PartSegment[] {
  const step = (arc.endDeg - arc.startDeg) / CURVE_SEGMENT_COUNT
  const point = (deg: number) => ({
    x: arc.centerX + arc.radius * Math.cos(deg * DEG_TO_RAD),
    y: arc.centerY + arc.radius * Math.sin(deg * DEG_TO_RAD),
  })
  return Array.from({ length: CURVE_SEGMENT_COUNT }, (_, index) => {
    const from = point(arc.startDeg + step * index)
    const to = point(arc.startDeg + step * (index + 1))
    const chord = Math.hypot(to.x - from.x, to.y - from.y)
    const extendStart = index > 0 ? CURVE_SEGMENT_OVERLAP / 2 : 0
    const extendEnd = index < CURVE_SEGMENT_COUNT - 1 ? CURVE_SEGMENT_OVERLAP / 2 : 0
    const shift = (extendEnd - extendStart) / 2 / chord
    return {
      offsetX: (from.x + to.x) / 2 + (to.x - from.x) * shift,
      offsetY: (from.y + to.y) / 2 + (to.y - from.y) * shift,
      width: chord + extendStart + extendEnd,
      height: arc.thickness,
      angleDeg: Math.atan2(to.y - from.y, to.x - from.x) / DEG_TO_RAD,
    }
  })
}

/** 円弧を90度単位で回す。中心を回し、角度の範囲も同じだけずらす。 */
function rotateArc(arc: PartArc, quarterTurns: number): PartArc {
  const turns = ((quarterTurns % 4) + 4) % 4
  let { centerX, centerY } = arc
  for (let turn = 0; turn < turns; turn += 1) {
    ;[centerX, centerY] = [-centerY, centerX]
  }
  return { ...arc, centerX, centerY, startDeg: arc.startDeg + turns * 90, endDeg: arc.endDeg + turns * 90 }
}

/** 左右を入れかえた円弧。角度の範囲は小さい方から大きい方の順に保つ。 */
function mirrorArc(arc: PartArc): PartArc {
  return { ...arc, centerX: -arc.centerX, startDeg: 180 - arc.endDeg, endDeg: 180 - arc.startDeg }
}

const CURVE_LEFT_ARC = CURVE_ARC
/** カーブ みぎ は、ボールを右へ送り出す左右反転の形（╰の形）。 */
const CURVE_RIGHT_ARC = mirrorArc(CURVE_ARC)

/** キャノンは右向きを基本向きとし、回転後は盤面専用の向きIDとして保存する。 */
export const CANNON_TYPE_IDS = [
  'cannon',
  'cannonDownRight',
  'cannonDown',
  'cannonDownLeft',
  'cannonLeft',
  'cannonUpLeft',
  'cannonUp',
  'cannonUpRight',
] as const

export const CANNON_DIRECTION_ANGLES: Readonly<Record<(typeof CANNON_TYPE_IDS)[number], number>> = {
  cannon: 0,
  cannonDownRight: 45,
  cannonDown: 90,
  cannonDownLeft: 135,
  cannonLeft: 180,
  cannonUpLeft: 225,
  cannonUp: 270,
  cannonUpRight: 315,
}

/** 任意の角度でセグメントを回し、キャノンの見た目と向きを一致させる。 */
function rotateSegmentsByAngle(segments: readonly PartSegment[], angleDeg: number): readonly PartSegment[] {
  const angle = angleDeg * Math.PI / 180
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  return segments.map((segment) => ({
    ...segment,
    offsetX: segment.offsetX * cos - segment.offsetY * sin,
    offsetY: segment.offsetX * sin + segment.offsetY * cos,
    angleDeg: segment.angleDeg + angleDeg,
  }))
}

const CANNON_SEGMENTS: readonly PartSegment[] = [
  { offsetX: -8, offsetY: 0, width: 18, height: 18, angleDeg: 0, kind: 'circle', role: 'chamber' },
  { offsetX: 9, offsetY: 0, width: 28, height: 10, angleDeg: 0, role: 'barrel' },
  { offsetX: 25, offsetY: 0, width: 8, height: 14, angleDeg: 0, kind: 'circle', role: 'muzzle' },
]

function cannonDefinition(
  id: (typeof CANNON_TYPE_IDS)[number],
  angleDeg: number,
  inTray = false,
): PartDefinition {
  return {
    id,
    // 置き場に出るのは基本向きだけなので、向きは名前ではなく筒の向きで見せる。
    label: 'たいほう',
    inTray,
    appearance: 'cannon',
    cells: SINGLE_CELL,
    segments: rotateSegmentsByAngle(CANNON_SEGMENTS, angleDeg),
    restitution: 0.2,
    friction: 0.02,
    hint: 'ドーンと とばすよ！ まわすと むきが かわるよ',
  }
}

/**
 * 回転盤は時計回りが基本で、回転操作では向きではなく「回る向き」を逆にする。
 * 逆回し向きのIDは盤面専用にし、置き場へは基本向きだけを出す。
 */
export const SPINNER_TYPE_IDS = ['spinner', 'spinnerReverse', 'spinnerLarge', 'spinnerLargeReverse'] as const
export type SpinnerTypeId = (typeof SPINNER_TYPE_IDS)[number]

/** 回転盤の羽根の寸法。1マス版と2×2版で、この3つの値だけが変わる。 */
const SPINNER_SIZES = {
  small: { cells: SINGLE_CELL, radius: 24, bladeThickness: 10, hubSize: 16 },
  large: { cells: TWO_BY_TWO_CELLS, radius: 50, bladeThickness: 14, hubSize: 24 },
} as const

type SpinnerSizeId = keyof typeof SPINNER_SIZES

/** 回る向きは見た目では変わらないため、順回し・逆回しで同じ十字を使う。 */
function spinnerSegments(sizeId: SpinnerSizeId): readonly PartSegment[] {
  const { cells, radius, bladeThickness, hubSize } = SPINNER_SIZES[sizeId]
  const { center } = partFootprint(cells)
  const bladeLength = radius * 2
  return [
    { offsetX: center.x, offsetY: center.y, width: bladeLength, height: bladeThickness, angleDeg: 0, role: 'blade' },
    { offsetX: center.x, offsetY: center.y, width: bladeThickness, height: bladeLength, angleDeg: 0, role: 'blade' },
    { offsetX: center.x, offsetY: center.y, width: hubSize, height: hubSize, angleDeg: 0, kind: 'circle', role: 'chamber' },
  ]
}

function spinnerDefinition(id: SpinnerTypeId, sizeId: SpinnerSizeId, reverse: boolean): PartDefinition {
  const large = sizeId === 'large'
  return {
    id,
    label: large ? 'おおきい かいてんばん' : 'かいてんばん',
    // 逆回しは「まわす」でしか出てこない向きなので、置き場には基本向きだけを並べる。
    inTray: !reverse,
    appearance: 'spinner',
    cells: SPINNER_SIZES[sizeId].cells,
    segments: spinnerSegments(sizeId),
    restitution: 0.55,
    friction: 0.03,
    hint: large
      ? 'おおきく くるくる！ 4マスぶん ばしょが いるよ'
      : 'くるくる まわって はじくよ！ まわすと むきが かわるよ',
  }
}

const SPINNER_DEFINITIONS: readonly PartDefinition[] = [
  spinnerDefinition('spinner', 'small', false),
  spinnerDefinition('spinnerReverse', 'small', true),
  spinnerDefinition('spinnerLarge', 'large', false),
  spinnerDefinition('spinnerLargeReverse', 'large', true),
]

export const CONVEYOR_TYPE_IDS = ['conveyorRight', 'conveyorDown', 'conveyorLeft', 'conveyorUp'] as const

function conveyorDefinition(
  id: (typeof CONVEYOR_TYPE_IDS)[number],
  quarterTurns: number,
  inTray = false,
): PartDefinition {
  return {
    id,
    label: 'ベルト コンベア',
    inTray,
    appearance: 'conveyor',
    cells: SINGLE_CELL,
    segments: rotateSegments([{ offsetX: 0, offsetY: 0, width: CONVEYOR_LENGTH, height: CONVEYOR_THICKNESS, angleDeg: 0 }], quarterTurns),
    restitution: 0.2,
    friction: 0.04,
    hint: 'のせると はこぶよ！ まわすと むきが かわるよ',
  }
}

const SEESAW_SEGMENTS: readonly PartSegment[] = [
  { offsetX: 0, offsetY: 0, width: SEESAW_LENGTH, height: SEESAW_THICKNESS, angleDeg: 0, role: 'deck' },
  // 支点はデッキの下に置き、ボールが乗るデッキと見た目が重なるようにする。
  { offsetX: 0, offsetY: 10, width: 22, height: 20, angleDeg: 0, role: 'support' },
  { offsetX: 0, offsetY: 22, width: 28, height: 6, angleDeg: 0, role: 'base' },
  { offsetX: 0, offsetY: 0, width: 14, height: 14, angleDeg: 0, kind: 'circle', role: 'pivot' },
]

/** セグメントの集合を90度単位で回す。曲線の見た目と物理形状を必ず同じ向きへ回す。 */
function rotateSegments(segments: readonly PartSegment[], quarterTurns: number): readonly PartSegment[] {
  const turns = ((quarterTurns % 4) + 4) % 4
  return segments.map((segment) => {
    let { offsetX, offsetY } = segment
    for (let turn = 0; turn < turns; turn += 1) {
      ;[offsetX, offsetY] = [-offsetY, offsetX]
    }
    return { ...segment, offsetX, offsetY, angleDeg: segment.angleDeg + turns * 90 }
  })
}

function curveDefinition(
  id: PartTypeId,
  label: string,
  baseArc: PartArc,
  quarterTurns: number,
  inTray = false,
): PartDefinition {
  const arc = rotateArc(baseArc, quarterTurns)
  return {
    id,
    label,
    inTray,
    appearance: 'curve',
    cells: SINGLE_CELL,
    segments: arcSegments(arc),
    arc,
    restitution: 0.12,
    friction: 0.01,
    hint: 'よこへ まがるよ！ まわすと むきが かわるよ',
  }
}

export const FAN_ANGLES = { fanRight: 0, fanLeft: 180 } as const
export function isAirToy(id: PartTypeId): boolean {
  return id in FAN_ANGLES || id === 'bubbleLift' || id === 'warpIn' || id === 'warpOut'
}
const AIR_TOYS: readonly PartDefinition[] = [
  ...Object.entries(FAN_ANGLES).map(([id, angleDeg]): PartDefinition => ({
    id: id as PartTypeId, label: 'せんぷうき', inTray: id === 'fanRight', appearance: 'fan',
    cells: SINGLE_CELL, segments: [{ offsetX: 0, offsetY: 0, width: 48, height: 48, angleDeg }],
    restitution: 0, friction: 0, hint: 'かぜで おすよ！ まわすと むきが かわるよ',
  })),
  ...(['bubbleLift', 'warpIn', 'warpOut'] as const).map((id): PartDefinition => ({
    id, label: { bubbleLift: 'あわリフト', warpIn: 'ワープ いりぐち', warpOut: 'ワープ でぐち' }[id],
    inTray: true, appearance: id, cells: SINGLE_CELL,
    segments: [{ offsetX: 0, offsetY: 0, width: 48, height: 48, angleDeg: 0 }],
    restitution: 0, friction: 0,
    hint: id === 'bubbleLift' ? 'あわで うえへ！ うえを あけて おこう' : 'あおから オレンジへ！ でぐちは 1こ おこう',
  })),
]

const JUMP_RAMP_HINT = 'ぴょーんと とぶよ！ まわすと むきが かわるよ'

export const PART_DEFINITIONS: readonly PartDefinition[] = [
  {
    id: 'slopeLeft', label: 'ひだりへ', inTray: true, appearance: 'wood', cells: SINGLE_CELL,
    segments: [{ offsetX: 0, offsetY: 0, width: SLOPE_LENGTH, height: RAIL_THICKNESS, angleDeg: -SLOPE_ANGLE_DEG }],
    restitution: 0.2, friction: 0.03,
  },
  {
    id: 'slopeRight', label: 'みぎへ', inTray: true, appearance: 'wood', cells: SINGLE_CELL,
    segments: [{ offsetX: 0, offsetY: 0, width: SLOPE_LENGTH, height: RAIL_THICKNESS, angleDeg: SLOPE_ANGLE_DEG }],
    restitution: 0.2, friction: 0.03,
  },

  curveDefinition('curveLeft', 'カーブ ひだり', CURVE_LEFT_ARC, 0, true),
  curveDefinition('curveLeft90', 'カーブ ひだり', CURVE_LEFT_ARC, 1),
  curveDefinition('curveLeft180', 'カーブ ひだり', CURVE_LEFT_ARC, 2),
  curveDefinition('curveLeft270', 'カーブ ひだり', CURVE_LEFT_ARC, 3),
  curveDefinition('curveRight', 'カーブ みぎ', CURVE_RIGHT_ARC, 0, true),
  curveDefinition('curveRight90', 'カーブ みぎ', CURVE_RIGHT_ARC, 1),
  curveDefinition('curveRight180', 'カーブ みぎ', CURVE_RIGHT_ARC, 2),
  curveDefinition('curveRight270', 'カーブ みぎ', CURVE_RIGHT_ARC, 3),

  {
    id: 'bumper', label: 'バンパー', inTray: true, appearance: 'bumper', cells: SINGLE_CELL,
    // 円形Bodyなので、どの方向から当たっても自然に外向きへ弾ける。
    segments: [{ offsetX: 0, offsetY: 0, width: 42, height: 42, angleDeg: 0, kind: 'circle' }],
    restitution: 0.98, friction: 0.01,
  },

  {
    id: 'guideLeft', label: 'ひだりへ おす', inTray: true, appearance: 'guide',
    // 「<」の矢印形。上側の斜面で受けて左へ流し、既存の長い斜め板とは役割を分ける。
    segments: [
      { offsetX: 8, offsetY: -12, width: 34, height: 10, angleDeg: -42 },
      { offsetX: 8, offsetY: 12, width: 34, height: 10, angleDeg: 42 },
    ],
    cells: SINGLE_CELL, restitution: 0.3, friction: 0.02,
  },
  {
    id: 'guideRight', label: 'みぎへ おす', inTray: true, appearance: 'guide',
    // 「>」の矢印形。guideLeftの180度回転と同じ形なので、回転操作でも相互に切り替わる。
    segments: [
      { offsetX: -8, offsetY: -12, width: 34, height: 10, angleDeg: 42 },
      { offsetX: -8, offsetY: 12, width: 34, height: 10, angleDeg: -42 },
    ],
    cells: SINGLE_CELL, restitution: 0.3, friction: 0.02,
  },

  {
    // ジャンプ台固有の向きへ球を飛ばす短い斜面。実際のジャンプ補正は
    // usePuzzleEngine 側で接触方向にかかわらず適用し、台の向きを発射方向として優先する。
    id: 'jumpRampRight', label: 'ジャンプ台', inTray: true, appearance: 'jumpRamp', cells: SINGLE_CELL,
    segments: [{ offsetX: 0, offsetY: 0, width: JUMP_RAMP_LENGTH, height: JUMP_RAMP_THICKNESS, angleDeg: -JUMP_RAMP_ANGLE_DEG }],
    restitution: 0.25, friction: 0.015,
    hint: JUMP_RAMP_HINT,
  },
  {
    id: 'jumpRampLeft', label: 'ジャンプ台', inTray: false, appearance: 'jumpRamp', cells: SINGLE_CELL,
    segments: [{ offsetX: 0, offsetY: 0, width: JUMP_RAMP_LENGTH, height: JUMP_RAMP_THICKNESS, angleDeg: JUMP_RAMP_ANGLE_DEG }],
    restitution: 0.25, friction: 0.015,
    hint: JUMP_RAMP_HINT,
  },

  cannonDefinition('cannon', 0, true),
  cannonDefinition('cannonDownRight', 45),
  cannonDefinition('cannonDown', 90),
  cannonDefinition('cannonDownLeft', 135),
  cannonDefinition('cannonLeft', 180),
  cannonDefinition('cannonUpLeft', 225),
  cannonDefinition('cannonUp', 270),
  cannonDefinition('cannonUpRight', 315),

  ...SPINNER_DEFINITIONS,

  ...AIR_TOYS,

  conveyorDefinition('conveyorRight', 0, true),
  conveyorDefinition('conveyorDown', 1),
  conveyorDefinition('conveyorLeft', 2),
  conveyorDefinition('conveyorUp', 3),

  {
    id: 'seesaw', label: 'シーソー', inTray: true, appearance: 'seesaw', cells: SINGLE_CELL,
    segments: SEESAW_SEGMENTS,
    restitution: 0.08, friction: 0.08,
    hint: 'のった ほうへ かたむくよ！',
  },
]

/** 実際のパーツ置き場へ出すのは、各パーツの基本向きだけ。 */
export const TRAY_PART_DEFINITIONS = PART_DEFINITIONS.filter((definition) => definition.inTray)

const definitionsById = new Map(PART_DEFINITIONS.map((definition) => [definition.id, definition]))

export function partDefinition(id: PartTypeId): PartDefinition {
  const definition = definitionsById.get(id)
  if (!definition) throw new Error(`flag-roll-puzzle: 不明なパーツ種類です: ${id}`)
  return definition
}

/** パーツごとに意味のある固定向きだけを循環する。 */
const NEXT_ROTATION_TYPE: Readonly<Partial<Record<PartTypeId, PartTypeId>>> = {
  fanRight: 'fanLeft', fanLeft: 'fanRight',
  slopeLeft: 'slopeRight', slopeRight: 'slopeLeft',
  curveLeft: 'curveLeft90', curveLeft90: 'curveLeft180', curveLeft180: 'curveLeft270', curveLeft270: 'curveLeft',
  curveRight: 'curveRight90', curveRight90: 'curveRight180', curveRight180: 'curveRight270', curveRight270: 'curveRight',
  guideLeft: 'guideRight', guideRight: 'guideLeft',
  jumpRampRight: 'jumpRampLeft', jumpRampLeft: 'jumpRampRight',
  cannon: 'cannonDownRight',
  cannonDownRight: 'cannonDown',
  cannonDown: 'cannonDownLeft',
  cannonDownLeft: 'cannonLeft',
  cannonLeft: 'cannonUpLeft',
  cannonUpLeft: 'cannonUp',
  cannonUp: 'cannonUpRight',
  cannonUpRight: 'cannon',
  // 回転盤だけは向きではなく回る向きを切り替える（時計回り ⇄ 逆回し）。
  spinner: 'spinnerReverse', spinnerReverse: 'spinner',
  spinnerLarge: 'spinnerLargeReverse', spinnerLargeReverse: 'spinnerLarge',
  conveyorRight: 'conveyorDown',
  conveyorDown: 'conveyorLeft',
  conveyorLeft: 'conveyorUp',
  conveyorUp: 'conveyorRight',
}

export function nextRotationType(id: PartTypeId): PartTypeId | null {
  return NEXT_ROTATION_TYPE[id] ?? null
}

export function isRotatablePart(id: PartTypeId): boolean {
  return NEXT_ROTATION_TYPE[id] !== undefined
}

export function isCannonPart(id: PartTypeId): id is (typeof CANNON_TYPE_IDS)[number] {
  return (CANNON_TYPE_IDS as readonly string[]).includes(id)
}

export function isSpinnerPart(id: PartTypeId): id is SpinnerTypeId {
  return (SPINNER_TYPE_IDS as readonly string[]).includes(id)
}

export function isJumpRampPart(id: string): id is 'jumpRampRight' | 'jumpRampLeft' {
  return id === 'jumpRampRight' || id === 'jumpRampLeft'
}

export function isConveyorPart(id: string): id is (typeof CONVEYOR_TYPE_IDS)[number] {
  return (CONVEYOR_TYPE_IDS as readonly string[]).includes(id)
}

export function isSeesawPart(id: string): id is 'seesaw' {
  return id === 'seesaw'
}
