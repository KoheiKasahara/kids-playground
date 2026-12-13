/** ステージの データ。座標は 物理の せかいの ピクセル（y は したむきが プラス）。 */

export type Point = { x: number; y: number }

/** せかいの ひろさ。テーブルの うえで あそぶ。 */
export const WORLD = { w: 800, h: 800 } as const
/** テーブルの うえの めん。 */
export const TABLE_Y = 640
/** テーブルの みぎの はし。ここから おちた ものは たおれた ことに なる。 */
export const TABLE_RIGHT = 780
/** ころまるの からだの まんなかと 大きさ。 */
export const SHOOTER = { x: 96, y: TABLE_Y - 50, r: 50 } as const
/** ビーだまが とびだす ところ（ころまるの おなかの まんなか）。 */
export const MUZZLE: Point = { x: SHOOTER.x + 8, y: SHOOTER.y + 6 }
/** ビーだまの おおきさ。 */
export const MARBLE_R = 11
export const SHELF_H = 14

export type TargetKind = 'bottle' | 'can' | 'duck'
/** まとの おおきさ（はば・たかさ）。 */
export const TARGET_SIZE: Record<TargetKind, { w: number; h: number }> = {
  bottle: { w: 24, h: 72 },
  can: { w: 34, h: 44 },
  duck: { w: 44, h: 40 },
}

export type Piece =
  /** たおす まと。x は まんなか、y は そこの たかさ（のっている めん）。 */
  | { type: 'target'; kind: TargetKind; x: number; y: number }
  /** うごく つみき。x, y は まんなか。 */
  | { type: 'block'; x: number; y: number; w: number; h: number }
  /** うごかない たな。y は うえの めん。 */
  | { type: 'shelf'; x: number; y: number; w: number }
  /** うごかない かべ。x, y は まんなか。 */
  | { type: 'wall'; x: number; y: number; w: number; h: number }

export type Level = {
  name: string
  /** はじめに だす ひとこと。 */
  hint: string
  /** つかえる ビーだまの かず。 */
  marbles: number
  /** この かず いかで クリアすると ほし3つ。 */
  par: number
  pieces: Piece[]
}

const T = TABLE_Y
const target = (kind: TargetKind, x: number, y = T): Piece => ({ type: 'target', kind, x, y })
const block = (x: number, bottom: number, w: number, h: number): Piece => ({ type: 'block', x, y: bottom - h / 2, w, h })

export const LEVELS: Level[] = [
  {
    name: 'ならんだ ビン',
    hint: 'ポン！ボタンを どんどん おすと れんしゃ できるよ',
    marbles: 10,
    par: 4,
    pieces: [target('bottle', 470), target('bottle', 540), target('bottle', 610), target('bottle', 680)],
  },
  {
    name: 'かんの かべ',
    hint: 'はやく おすほど ビーだまが つよく なるよ',
    marbles: 14,
    par: 8,
    pieces: [0, 1, 2].flatMap(row => [0, 1, 2, 3].map(col => target('can', 560 + col * 36, T - row * 44))),
  },
  {
    name: 'たなの うえの ビン',
    hint: 'ゆびで なぞって うえを ねらおう',
    marbles: 14,
    par: 6,
    pieces: [
      { type: 'shelf', x: 620, y: 470, w: 240 },
      target('bottle', 530, 470), target('bottle', 590, 470), target('bottle', 650, 470), target('bottle', 710, 470),
      target('can', 560), target('can', 680),
    ],
  },
  {
    name: 'つみきの とりで',
    hint: 'あしの つみきを ねらうと アヒルが おちるよ',
    marbles: 12,
    par: 6,
    pieces: [
      block(520, T, 20, 100), block(580, T, 20, 100), block(640, T, 20, 100),
      block(550, T - 100, 76, 18), block(610, T - 100, 76, 18),
      target('duck', 550, T - 118), target('duck', 610, T - 118),
      target('can', 700),
    ],
  },
  {
    name: 'かべの むこう',
    hint: 'うえを ねらって、かべを こえるように とばそう',
    marbles: 20,
    par: 12,
    pieces: [
      { type: 'wall', x: 330, y: T - 60, w: 26, h: 120 },
      target('can', 520), target('can', 556), target('can', 592),
      target('can', 538, T - 44), target('can', 574, T - 44),
      target('can', 556, T - 88),
    ],
  },
  {
    name: 'だいしゅうごう',
    hint: 'フィーバーで いっきに たおそう',
    marbles: 22,
    par: 12,
    pieces: [
      { type: 'shelf', x: 660, y: 430, w: 170 },
      target('can', 620, 430), target('can', 660, 430), target('can', 700, 430),
      { type: 'shelf', x: 450, y: 530, w: 120 },
      target('bottle', 420, 530), target('bottle', 480, 530),
      target('duck', 640), target('bottle', 700), target('can', 740),
    ],
  },
]

/** つかった ビーだまの かずで ほしが きまる。 */
export function starsFor(level: Level, used: number): 1 | 2 | 3 {
  if (used <= level.par) return 3
  if (used <= level.par + 1) return 2
  return 1
}

export function targetCount(level: Level) {
  return level.pieces.filter(p => p.type === 'target').length
}
