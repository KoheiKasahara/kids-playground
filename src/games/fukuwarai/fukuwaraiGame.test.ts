import { describe, expect, test } from 'vitest'
import {
  ANGLE_TOLERANCE,
  BOARD_MARGIN,
  FACES,
  POSITION_TOLERANCE,
  REVEAL_STEP_MS,
  REVEAL_TAIL_MS,
  SPIN_PERIOD_MS,
  advance,
  angleError,
  createInitialState,
  currentPart,
  findFace,
  handTurn,
  judgeFace,
  normalizeAngle,
  placePart,
  resultKind,
  scoreStars,
  startReveal,
  undoPart,
  visibleCount,
  type Face,
  type FukuwaraiState,
  type Placement,
} from './fukuwaraiGame'

const fixed = (value: number) => () => value
const kuma = findFace('kuma')!
const usagi = findFace('usagi')!
const neko = findFace('neko')!

/** ぶひんを ぜんぶ ただしい ばしょへ おく。 */
function placeAll(state: FukuwaraiState, at: (index: number) => [number, number] = (i) => [state.face.parts[i]!.x, state.face.parts[i]!.y]) {
  let next = state
  for (let i = 0; i < state.face.parts.length; i++) next = placePart(next, ...at(i), fixed(0))
  return next
}

const exact = (face: Face): Placement[] => face.parts.map((part) => ({ x: part.x, y: part.y, angle: 0 }))

describe('かおの データ', () => {
  test('かおの id が かさならず、findFace で ひける', () => {
    expect(new Set(FACES.map((face) => face.id)).size).toBe(FACES.length)
    for (const face of FACES) expect(findFace(face.id)).toBe(face)
    expect(findFace('nope')).toBeUndefined()
  })

  test('ぶひんは かおの えの なかに あり、ペアは おなじ かたちの 2こ', () => {
    for (const face of FACES) {
      expect(face.parts.length, face.id).toBeGreaterThanOrEqual(3)
      for (const part of face.parts) {
        expect(part.x, `${face.id} ${part.name}`).toBeGreaterThanOrEqual(BOARD_MARGIN + POSITION_TOLERANCE)
        expect(part.x, `${face.id} ${part.name}`).toBeLessThanOrEqual(100 - BOARD_MARGIN - POSITION_TOLERANCE)
        expect(part.y, `${face.id} ${part.name}`).toBeGreaterThanOrEqual(BOARD_MARGIN + POSITION_TOLERANCE)
        expect(part.y, `${face.id} ${part.name}`).toBeLessThanOrEqual(100 - BOARD_MARGIN - POSITION_TOLERANCE)
      }
      const pairs = new Map<string, typeof face.parts[number][]>()
      for (const part of face.parts) if (part.pair) pairs.set(part.pair, [...(pairs.get(part.pair) ?? []), part])
      for (const [pair, members] of pairs) {
        expect(members, `${face.id} ${pair}`).toHaveLength(2)
        expect(members[0]!.art).toBe(members[1]!.art)
        expect(members[0]!.symmetry).toBe(members[1]!.symmetry)
      }
    }
  })

  test('ちがう ぶひんの ただしい ばしょは かさならない', () => {
    for (const face of FACES) {
      face.parts.forEach((a, i) => face.parts.forEach((b, j) => {
        if (j <= i) return
        expect(Math.hypot(a.x - b.x, a.y - b.y), `${face.id} ${i}-${j}`).toBeGreaterThan(POSITION_TOLERANCE)
      }))
    }
  })

  test('みながら → くるくる → めかくし → めかくし＋くるくる の じゅんに むずかしくなる', () => {
    expect(FACES.map((face) => [face.blind, face.spin])).toEqual([[false, false], [false, true], [true, false], [true, true]])
  })
})

describe('ぶひんを おく', () => {
  test('はじめは 1こめの ぶひんを もち、なにも おいていない', () => {
    const state = createInitialState(kuma)
    expect(state.phase).toBe('placing')
    expect(state.placements).toEqual([])
    expect(currentPart(state)).toBe(kuma.parts[0])
    expect(handTurn(state)).toBe(0)
  })

  test('おくと ばしょと むきが のこり、つぎの ぶひんを もつ', () => {
    const next = placePart(createInitialState(kuma), 40, 52)
    expect(next.placements).toEqual([{ x: 40, y: 52, angle: 0 }])
    expect(currentPart(next)).toBe(kuma.parts[1])
  })

  test('かおの えの そとは はしに よせ、すうじで ない いちは むしする', () => {
    const state = createInitialState(kuma)
    expect(placePart(state, -20, 140).placements[0]).toEqual({ x: BOARD_MARGIN, y: 100 - BOARD_MARGIN, angle: 0 })
    expect(placePart(state, Number.NaN, 50)).toBe(state)
    expect(placePart(state, 50, Number.POSITIVE_INFINITY)).toBe(state)
  })

  test('ぜんぶ おくと ready になり、それより おけない', () => {
    const done = placeAll(createInitialState(kuma))
    expect(done.phase).toBe('ready')
    expect(currentPart(done)).toBeUndefined()
    expect(placePart(done, 50, 50)).toBe(done)
  })

  test('ひとつ もどすと さいごの ぶひんを もちなおす。なにも ないときや けっかでは もどせない', () => {
    const initial = createInitialState(kuma)
    expect(undoPart(initial)).toBe(initial)
    const done = placeAll(initial)
    const undone = undoPart(done)
    expect(undone.phase).toBe('placing')
    expect(undone.placements).toHaveLength(kuma.parts.length - 1)
    expect(currentPart(undone)).toBe(kuma.parts[kuma.parts.length - 1])
    const result = startReveal(done)
    expect(undoPart(result)).toBe(result)
  })
})

describe('くるくる', () => {
  test('くるくるの ぶひんは まっすぐで ない むきから じかんと ともに まわる', () => {
    const state = createInitialState(usagi, fixed(0))
    expect(handTurn(state)).toBe(60)
    const later = advance(state, SPIN_PERIOD_MS / 4).state
    expect(handTurn(later)).toBeCloseTo(150)
    // ひょうじが ぎゃくまわりしないよう、ひとまわりしても へらさない。
    expect(handTurn(advance(state, SPIN_PERIOD_MS * 2).state)).toBeCloseTo(60 + 720)
    expect(handTurn(advance(createInitialState(kuma), 1000).state)).toBe(0)
  })

  test('はなした ときの むきで おかれ、つぎの ぶひんは あらたに まわりはじめる', () => {
    let state = createInitialState(usagi, fixed(0.5))
    state = advance(state, SPIN_PERIOD_MS / 2).state // 180 + 180 = 360 → 0
    state = placePart(state, 38, 58, fixed(1))
    expect(state.placements[0]!.angle).toBeCloseTo(0)
    expect(handTurn(state)).toBe(300)
  })

  test('むきは -180〜180 に そろえる', () => {
    expect(normalizeAngle(370)).toBeCloseTo(10)
    expect(normalizeAngle(-190)).toBeCloseTo(170)
    expect(normalizeAngle(180)).toBe(180)
    expect(normalizeAngle(540)).toBe(180)
  })
})

describe('めかくしを とる', () => {
  test('みながらの かおは おいた ぶひんが みえて、すぐ けっかに なる', () => {
    const one = placePart(createInitialState(kuma), 37, 50)
    expect(visibleCount(one)).toBe(1)
    const result = startReveal(placeAll(createInitialState(kuma)))
    expect(result.phase).toBe('result')
  })

  test('めかくしの かおは ぶひんが みえず、とると ひとつずつ でてきて けっかに なる', () => {
    const done = placeAll(createInitialState(neko))
    expect(visibleCount(done)).toBe(0)
    expect(startReveal(createInitialState(neko)).phase).toBe('placing')

    let state = startReveal(done)
    expect(state.phase).toBe('revealing')
    const popped: number[] = []
    let finishedAt = -1
    for (let t = 0; t < 10_000 && state.phase !== 'result'; t += 50) {
      const step = advance(state, 50)
      state = step.state
      popped.push(...step.popped)
      if (step.finished) finishedAt = state.clockMs - done.clockMs
    }
    expect(popped).toEqual(neko.parts.map((_, i) => i))
    expect(visibleCount(state)).toBe(neko.parts.length)
    expect(finishedAt).toBe(Math.ceil((neko.parts.length * REVEAL_STEP_MS + REVEAL_TAIL_MS) / 50) * 50)
  })
})

describe('はんてい', () => {
  test('ただしい ばしょと むきなら ぜんぶ ぴったりで ★3', () => {
    for (const face of FACES) {
      expect(judgeFace(face, exact(face)).every((item) => item.pittari), face.id).toBe(true)
      expect(scoreStars(face, exact(face))).toBe(3)
    }
  })

  test('ばしょが ずれたり むきが ちがったりすると ぴったりで ない', () => {
    const placements = exact(neko)
    placements[2] = { x: neko.parts[2]!.x + POSITION_TOLERANCE + 1, y: neko.parts[2]!.y, angle: 0 }
    placements[3] = { x: neko.parts[3]!.x, y: neko.parts[3]!.y, angle: ANGLE_TOLERANCE + 5 }
    const judgements = judgeFace(neko, placements)
    expect(judgements.map((item) => item.pittari)).toEqual([true, true, false, false, true, true])
    expect(scoreStars(neko, placements)).toBe(2)
  })

  test('むきの ずれは かたちの たいしょうせいを かんがえる', () => {
    expect(angleError(170, 0)).toBe(0)
    expect(angleError(180, 2)).toBe(0)
    expect(angleError(100, 2)).toBe(80)
    expect(angleError(180, 1)).toBe(180)
    expect(angleError(-20, 1)).toBe(20)
    expect(angleError(350, 1)).toBeCloseTo(10)
  })

  test('おなじ かたちの ペアは いれかわっても ぴったり', () => {
    const placements = exact(kuma)
    ;[placements[0], placements[1]] = [placements[1]!, placements[0]!]
    expect(judgeFace(kuma, placements).every((item) => item.pittari)).toBe(true)
  })

  test('かたちが ちがう ひげは いれかえると ぴったりで ない', () => {
    const placements = exact(neko)
    ;[placements[4], placements[5]] = [placements[5]!, placements[4]!]
    expect(judgeFace(neko, placements).filter((item) => item.pittari)).toHaveLength(4)
  })

  test('どこに おいても できあがれば ★1 いじょう', () => {
    const far = kuma.parts.map(() => ({ x: 5, y: 5, angle: 90 }))
    expect(scoreStars(kuma, far)).toBe(1)
    expect(resultKind(1)).toBe('funny')
    expect(resultKind(2)).toBe('good')
    expect(resultKind(3)).toBe('perfect')
  })

  test('はんぶん ぴったりで ★2', () => {
    const placements = exact(kuma).map((placement, i) => (i < 2 ? placement : { x: 90, y: 90, angle: 0 }))
    expect(scoreStars(kuma, placements)).toBe(2)
  })
})
