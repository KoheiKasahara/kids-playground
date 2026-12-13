/**
 * ぺたぺた ふくわらい の進行ロジック（純粋関数）。
 * かおの ぶひん（め・はな・くち など）を ひとつずつ てに もち、かおの うえの はなした ところへ おく。
 * 「めかくし」の かおでは おいた ぶひんが みえず、ぜんぶ おいてから めかくしを とると できあがりが わかる。
 * 「くるくる」の かおでは てに もった ぶひんが まわりつづけ、はなした ときの むきの まま おかれる。
 * どこに おいても しっぱいには ならない。ぴったりの ばしょに おけた かずで ★が ふえる。
 *
 * 座標は かおの え（viewBox 0〜100 の ましかく）の なかの いち。むきは 度で、0 が ただしい むき。
 */

export type FaceId = 'kuma' | 'usagi' | 'neko' | 'otafuku'

/** ぶひんの え。FaceArt.tsx が この なまえごとに かく。 */
export type PartArtId =
  | 'kuma-eye'
  | 'kuma-nose'
  | 'kuma-mouth'
  | 'usagi-eye'
  | 'usagi-nose'
  | 'usagi-mouth'
  | 'usagi-cheek'
  | 'neko-eye'
  | 'neko-nose'
  | 'neko-mouth'
  | 'neko-whisker-left'
  | 'neko-whisker-right'
  | 'otafuku-brow'
  | 'otafuku-eye'
  | 'otafuku-nose'
  | 'otafuku-mouth'

export type FacePart = {
  /** がめんに だす なまえ（ひらがな）。 */
  name: string
  art: PartArtId
  /** ただしい ばしょ。 */
  x: number
  y: number
  /**
   * まわしたときの みえかた。1 = まわすと ちがって みえる、2 = さかさまでも おなじ（だえんなど）、
   * 0 = どう まわしても おなじ（まる）。むきの はんていに つかう。
   */
  symmetry: 0 | 1 | 2
  /** おなじ かたちの ぶひん（りょうほうの め など）は、いれかわっても ぴったりと みなす。 */
  pair?: string
}

export type Face = {
  id: FaceId
  name: string
  hint: string
  /** めかくし: おいた ぶひんが みえない。 */
  blind: boolean
  /** くるくる: てに もった ぶひんが まわる。 */
  spin: boolean
  /** おく じゅんばん（うえから した）。 */
  parts: readonly FacePart[]
}

export const FACES: readonly Face[] = [
  {
    id: 'kuma',
    name: 'くまさん',
    hint: 'みながら おけるよ',
    blind: false,
    spin: false,
    parts: [
      { name: 'め', art: 'kuma-eye', x: 37, y: 50, symmetry: 0, pair: 'eye' },
      { name: 'め', art: 'kuma-eye', x: 63, y: 50, symmetry: 0, pair: 'eye' },
      { name: 'はな', art: 'kuma-nose', x: 50, y: 62, symmetry: 1 },
      { name: 'くち', art: 'kuma-mouth', x: 50, y: 72, symmetry: 1 },
    ],
  },
  {
    id: 'usagi',
    name: 'うさぎさん',
    hint: 'ぶひんが くるくる まわるよ',
    blind: false,
    spin: true,
    parts: [
      { name: 'め', art: 'usagi-eye', x: 38, y: 58, symmetry: 0, pair: 'eye' },
      { name: 'め', art: 'usagi-eye', x: 62, y: 58, symmetry: 0, pair: 'eye' },
      { name: 'はな', art: 'usagi-nose', x: 50, y: 67, symmetry: 1 },
      { name: 'くち', art: 'usagi-mouth', x: 50, y: 76, symmetry: 1 },
      { name: 'ほっぺ', art: 'usagi-cheek', x: 30, y: 72, symmetry: 2, pair: 'cheek' },
      { name: 'ほっぺ', art: 'usagi-cheek', x: 70, y: 72, symmetry: 2, pair: 'cheek' },
    ],
  },
  {
    id: 'neko',
    name: 'ねこさん',
    hint: 'めかくしで おくよ',
    blind: true,
    spin: false,
    parts: [
      { name: 'め', art: 'neko-eye', x: 37, y: 55, symmetry: 2, pair: 'eye' },
      { name: 'め', art: 'neko-eye', x: 63, y: 55, symmetry: 2, pair: 'eye' },
      { name: 'はな', art: 'neko-nose', x: 50, y: 64, symmetry: 1 },
      { name: 'くち', art: 'neko-mouth', x: 50, y: 73, symmetry: 1 },
      { name: 'ひだりの ひげ', art: 'neko-whisker-left', x: 25, y: 68, symmetry: 1 },
      { name: 'みぎの ひげ', art: 'neko-whisker-right', x: 75, y: 68, symmetry: 1 },
    ],
  },
  {
    id: 'otafuku',
    name: 'おたふく',
    hint: 'めかくしで くるくる！',
    blind: true,
    spin: true,
    parts: [
      { name: 'まゆげ', art: 'otafuku-brow', x: 38, y: 42, symmetry: 2, pair: 'brow' },
      { name: 'まゆげ', art: 'otafuku-brow', x: 62, y: 42, symmetry: 2, pair: 'brow' },
      { name: 'め', art: 'otafuku-eye', x: 37, y: 55, symmetry: 1, pair: 'eye' },
      { name: 'め', art: 'otafuku-eye', x: 63, y: 55, symmetry: 1, pair: 'eye' },
      { name: 'はな', art: 'otafuku-nose', x: 50, y: 65, symmetry: 1 },
      { name: 'くち', art: 'otafuku-mouth', x: 50, y: 77, symmetry: 2 },
    ],
  },
]

export function findFace(id: string): Face | undefined {
  return FACES.find((face) => face.id === id)
}

/** ぶひんが ひとまわりする じかん。 */
export const SPIN_PERIOD_MS = 2600
/** ただしい ばしょから これいない なら ぴったり（viewBox の たんい）。 */
export const POSITION_TOLERANCE = 8
/** ただしい むきから これいない なら ぴったり [度]。 */
export const ANGLE_TOLERANCE = 30
/** かおの えの はしに よせすぎない ための よはく。 */
export const BOARD_MARGIN = 4
/** めかくしを とったあと、ぶひんが ひとつずつ でてくる かんかく。 */
export const REVEAL_STEP_MS = 280
/** さいごの ぶひんが でてから けっかを だすまでの ま。 */
export const REVEAL_TAIL_MS = 700

export type Placement = { x: number; y: number; angle: number }

/**
 * placing: ぶひんを おいている / ready: ぜんぶ おいた（めかくしを とる まえ）/
 * revealing: めかくしを とって ぶひんが でてくる ところ / result: できあがり
 */
export type Phase = 'placing' | 'ready' | 'revealing' | 'result'

export type FukuwaraiState = {
  face: Face
  placements: Placement[]
  phase: Phase
  /** あそびの なかで すすんだ じかん [ms]。くるくると めかくしを とる えんしゅつに つかう。 */
  clockMs: number
  /** いま もっている ぶひんを もった じこく。 */
  handSinceMs: number
  /** いま もっている ぶひんの はじめの むき [度]。 */
  handStartDeg: number
  /** めかくしを とった じこく。 */
  revealSinceMs: number | null
}

type Random = () => number

/** くるくるの ぶひんは まっすぐ でない むきから まわりはじめる。 */
function startDeg(face: Face, random: Random): number {
  return face.spin ? 60 + random() * 240 : 0
}

export function createInitialState(face: Face, random: Random = Math.random): FukuwaraiState {
  return {
    face,
    placements: [],
    phase: 'placing',
    clockMs: 0,
    handSinceMs: 0,
    handStartDeg: startDeg(face, random),
    revealSinceMs: null,
  }
}

/** いま てに もっている ぶひん。ぜんぶ おいたら undefined。 */
export function currentPart(state: FukuwaraiState): FacePart | undefined {
  return state.phase === 'placing' ? state.face.parts[state.placements.length] : undefined
}

/** てに もっている ぶひんの むき。ひょうじで ぎゃくまわりしないよう、360度を こえても そのまま かえす。 */
export function handTurn(state: FukuwaraiState): number {
  if (!state.face.spin) return 0
  return state.handStartDeg + ((state.clockMs - state.handSinceMs) / SPIN_PERIOD_MS) * 360
}

/** むきを -180 より おおきく 180 いかに そろえる。 */
export function normalizeAngle(deg: number): number {
  const turned = ((deg % 360) + 360) % 360
  return turned > 180 ? turned - 360 : turned
}

export function clampToBoard(value: number): number {
  return Math.min(100 - BOARD_MARGIN, Math.max(BOARD_MARGIN, value))
}

/** (x, y) へ いま もっている ぶひんを おく。くるくるの ときは いまの むきの まま おく。 */
export function placePart(state: FukuwaraiState, x: number, y: number, random: Random = Math.random): FukuwaraiState {
  const part = currentPart(state)
  if (!part || !Number.isFinite(x) || !Number.isFinite(y)) return state
  const placements = [...state.placements, { x: clampToBoard(x), y: clampToBoard(y), angle: normalizeAngle(handTurn(state)) }]
  return {
    ...state,
    placements,
    phase: placements.length >= state.face.parts.length ? 'ready' : 'placing',
    handSinceMs: state.clockMs,
    handStartDeg: startDeg(state.face, random),
  }
}

/** さいごに おいた ぶひんを てに もどす。めかくしを とったあとは もどせない。 */
export function undoPart(state: FukuwaraiState, random: Random = Math.random): FukuwaraiState {
  if ((state.phase !== 'placing' && state.phase !== 'ready') || state.placements.length === 0) return state
  return {
    ...state,
    placements: state.placements.slice(0, -1),
    phase: 'placing',
    handSinceMs: state.clockMs,
    handStartDeg: startDeg(state.face, random),
  }
}

/** ぜんぶ おいたら できあがりを みる。めかくしの かおは ぶひんが ひとつずつ でてくる。 */
export function startReveal(state: FukuwaraiState): FukuwaraiState {
  if (state.phase !== 'ready') return state
  if (!state.face.blind) return { ...state, phase: 'result' }
  return { ...state, phase: 'revealing', revealSinceMs: state.clockMs }
}

/** みえている ぶひんの かず（おいた じゅんに まえから）。 */
export function visibleCount(state: FukuwaraiState): number {
  const placed = state.placements.length
  if (state.phase === 'result' || !state.face.blind) return placed
  if (state.phase !== 'revealing' || state.revealSinceMs === null) return 0
  return Math.min(placed, Math.floor((state.clockMs - state.revealSinceMs) / REVEAL_STEP_MS))
}

/** めかくしを とってから けっかを だすまでの じかん。 */
export function revealDurationMs(state: FukuwaraiState): number {
  return state.placements.length * REVEAL_STEP_MS + REVEAL_TAIL_MS
}

/**
 * じかんを すすめる。くるくるの ぶひんが まわり、めかくしを とったあとは ぶひんが ひとつずつ でてくる。
 * popped は この きざみで でてきた ぶひんの ばんごう、finished は けっかに なった ときに true。
 */
export function advance(state: FukuwaraiState, deltaMs: number): { state: FukuwaraiState; popped: number[]; finished: boolean } {
  const before = visibleCount(state)
  let next: FukuwaraiState = { ...state, clockMs: state.clockMs + deltaMs }
  let finished = false
  if (next.phase === 'revealing' && next.revealSinceMs !== null && next.clockMs - next.revealSinceMs >= revealDurationMs(next)) {
    next = { ...next, phase: 'result' }
    finished = true
  }
  const after = visibleCount(next)
  const popped = Array.from({ length: Math.max(0, after - before) }, (_, i) => before + i)
  return { state: next, popped, finished }
}

export type PartJudgement = {
  /** おいた ぶひんの ばんごう。 */
  index: number
  /** ただしい ばしょ（ペアは いれかえた さき）からの きょり。 */
  distance: number
  /** ただしい むきからの ずれ [度]。 */
  angleError: number
  pittari: boolean
}

/** かたちの たいしょうせいを かんがえた むきの ずれ [度]。 */
export function angleError(angle: number, symmetry: FacePart['symmetry']): number {
  if (symmetry === 0) return 0
  const period = 360 / symmetry
  const turned = ((angle % period) + period) % period
  return Math.min(turned, period - turned)
}

function judge(index: number, target: FacePart, placement: Placement): PartJudgement {
  const distance = Math.hypot(placement.x - target.x, placement.y - target.y)
  const error = angleError(placement.angle, target.symmetry)
  return { index, distance, angleError: error, pittari: distance <= POSITION_TOLERANCE && error <= ANGLE_TOLERANCE }
}

/** ぴったりの かずを おおく、きょりを みじかく みる。 */
function better(a: readonly PartJudgement[], b: readonly PartJudgement[]): boolean {
  const pittari = (list: readonly PartJudgement[]) => list.filter((item) => item.pittari).length
  const distance = (list: readonly PartJudgement[]) => list.reduce((sum, item) => sum + item.distance, 0)
  if (pittari(a) !== pittari(b)) return pittari(a) > pittari(b)
  return distance(a) < distance(b)
}

/** おいた ぶひんごとの はんてい。おなじ かたちの ペアは、いれかえたほうが よければ いれかえて みる。 */
export function judgeFace(face: Face, placements: readonly Placement[]): PartJudgement[] {
  const judgements = face.parts.map((part, index) => {
    const placement = placements[index]
    return placement ? judge(index, part, placement) : { index, distance: Infinity, angleError: 180, pittari: false }
  })
  face.parts.forEach((part, i) => {
    if (!part.pair) return
    const j = face.parts.findIndex((other, k) => k > i && other.pair === part.pair)
    const first = placements[i]
    const second = placements[j]
    if (j < 0 || !first || !second) return
    const swapped = [judge(i, face.parts[j]!, first), judge(j, part, second)]
    if (better(swapped, [judgements[i]!, judgements[j]!])) {
      judgements[i] = swapped[0]!
      judgements[j] = swapped[1]!
    }
  })
  return judgements
}

export type ResultKind = 'perfect' | 'good' | 'funny'

/** ぜんぶ ぴったりで ★3、はんぶん いじょうで ★2。どんな かおでも できあがれば ★1。 */
export function scoreStars(face: Face, placements: readonly Placement[]): 1 | 2 | 3 {
  const pittari = judgeFace(face, placements).filter((item) => item.pittari).length
  if (pittari >= face.parts.length) return 3
  if (pittari * 2 >= face.parts.length) return 2
  return 1
}

export function resultKind(stars: 1 | 2 | 3): ResultKind {
  if (stars === 3) return 'perfect'
  return stars === 2 ? 'good' : 'funny'
}
