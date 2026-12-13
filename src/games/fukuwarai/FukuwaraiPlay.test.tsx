import { act, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { isSoundEnabled } from '../../audio/sound'
import FukuwaraiPlay from './FukuwaraiPlay'
import { FACES, REVEAL_STEP_MS, REVEAL_TAIL_MS, SPIN_PERIOD_MS, findFace, type Face } from './fukuwaraiGame'
import * as sounds from './sounds'

const kuma = findFace('kuma')!
const usagi = findFace('usagi')!
const neko = findFace('neko')!
/** テストで つかう かおの ばんの おおきさ[px]。viewBox 100 が 200px に なる。 */
const BOARD_PX = 200

beforeEach(() => {
  vi.useFakeTimers()
  localStorage.clear()
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

function renderPlay() {
  return render(
    <MemoryRouter>
      <FukuwaraiPlay />
    </MemoryRouter>,
  )
}

function advance(ms: number) {
  act(() => {
    vi.advanceTimersByTime(ms)
  })
}

function selectFace(face: Face) {
  fireEvent.click(screen.getByRole('button', { name: `${face.name} ${face.hint}` }))
  const board = screen.getByRole('application', { name: `${face.name}の かお` })
  vi.spyOn(board, 'getBoundingClientRect').mockReturnValue({
    left: 0, top: 0, width: BOARD_PX, height: BOARD_PX, right: BOARD_PX, bottom: BOARD_PX, x: 0, y: 0, toJSON: () => ({}),
  })
  return board
}

/** ゆびで おして、すこし うごかして はなす。x, y は かおの viewBox の いち。 */
function drop(board: HTMLElement, x: number, y: number) {
  const at = (vx: number, vy: number) => ({ clientX: (vx / 100) * BOARD_PX, clientY: (vy / 100) * BOARD_PX, pointerId: 1, isPrimary: true, button: 0 })
  fireEvent.pointerDown(board, at(x - 5, y - 5))
  fireEvent.pointerMove(board, at(x, y))
  fireEvent.pointerUp(board, at(x, y))
}

function placeAllExactly(board: HTMLElement, face: Face) {
  for (const part of face.parts) drop(board, part.x, part.y)
}

const placedParts = (board: HTMLElement) => board.querySelectorAll('[data-part]')

/** おいた ぶひんの いちと むき（transform="translate(x y) rotate(a)"）。 */
function placementOf(part: Element) {
  const [x, y, angle] = (part.getAttribute('transform')!.match(/-?[\d.]+/g) ?? []).map(Number)
  return { x: x!, y: y!, angle: angle! }
}

describe('FukuwaraiPlay', () => {
  test('初期表示: タイトル・もどる・かおの えらぶ ボタンが でる', () => {
    renderPlay()
    expect(screen.getByRole('heading', { name: 'ぺたぺた ふくわらい' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'もどる' })).toBeInTheDocument()
    for (const face of FACES) {
      expect(screen.getByRole('button', { name: `${face.name} ${face.hint}` })).toBeInTheDocument()
    }
  })

  test('かおを えらぶと 1こめの ぶひんを もち、BGM が はじまる。もどると えらぶ がめんへ', () => {
    const stop = vi.fn()
    const bgm = vi.spyOn(sounds, 'startBgm').mockReturnValue(stop)
    renderPlay()
    selectFace(kuma)
    expect(screen.getByText('つぎは').textContent).toContain('め')
    expect(screen.getByRole('list', { name: `0こ おいた（ぜんぶで ${kuma.parts.length}こ）` })).toBeInTheDocument()
    expect(bgm).toHaveBeenCalledTimes(1)

    fireEvent.click(screen.getByRole('button', { name: 'もどる' }))
    expect(stop).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('button', { name: `${kuma.name} ${kuma.hint}` })).toBeInTheDocument()
  })

  test('はなした ところに ぶひんが つき、ひとつ もどせる', () => {
    const stick = vi.spyOn(sounds, 'playStick')
    const undoSound = vi.spyOn(sounds, 'playUndo')
    renderPlay()
    const board = selectFace(kuma)
    const undo = screen.getByRole('button', { name: '↩ ひとつ もどす' })
    expect(undo).toBeDisabled()

    drop(board, 30, 40)
    expect(stick).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('list', { name: `1こ おいた（ぜんぶで ${kuma.parts.length}こ）` })).toBeInTheDocument()
    const parts = placedParts(board)
    expect(parts).toHaveLength(1)
    const placed = placementOf(parts[0]!)
    expect(placed.x).toBeCloseTo(30)
    expect(placed.y).toBeCloseTo(40)
    expect(placed.angle).toBe(0)
    expect(screen.getByText('つぎは').textContent).toContain('め')

    fireEvent.click(undo)
    expect(undoSound).toHaveBeenCalledTimes(1)
    expect(placedParts(board)).toHaveLength(0)
    expect(undo).toBeDisabled()
  })

  test('かおの そとで はなすと おかずに てに もどる', () => {
    renderPlay()
    const board = selectFace(kuma)
    fireEvent.pointerDown(board, { clientX: 100, clientY: 100, pointerId: 1, isPrimary: true, button: 0 })
    fireEvent.pointerMove(board, { clientX: 260, clientY: 100, pointerId: 1, isPrimary: true, button: 0 })
    fireEvent.pointerUp(board, { clientX: 260, clientY: 100, pointerId: 1, isPrimary: true, button: 0 })
    expect(placedParts(board)).toHaveLength(0)
    // とちゅうで キャンセルされた ゆびも おかない。
    fireEvent.pointerDown(board, { clientX: 100, clientY: 100, pointerId: 2, isPrimary: true, button: 0 })
    fireEvent.pointerCancel(board, { pointerId: 2, isPrimary: true })
    fireEvent.pointerUp(board, { clientX: 100, clientY: 100, pointerId: 2, isPrimary: true, button: 0 })
    expect(placedParts(board)).toHaveLength(0)
  })

  test('みながらの かおを ぴったりに つくると そっくりで ★3、えらぶ カードに きろくが のこる', () => {
    const result = vi.spyOn(sounds, 'playResult')
    renderPlay()
    const board = selectFace(kuma)
    placeAllExactly(board, kuma)
    expect(placedParts(board)).toHaveLength(kuma.parts.length)

    fireEvent.click(screen.getByRole('button', { name: '🎉 できあがり！' }))
    expect(screen.getByRole('status').textContent).toContain('そっくり')
    expect(screen.getByText(/ぴったり 4こ \/ 4こ/)).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'ほし 3こ' })).toBeInTheDocument()
    expect(result).toHaveBeenCalledWith('perfect')
    expect(screen.getByRole('img', { name: `できあがった ${kuma.name}の かお` })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'かおを かえる' }))
    expect(screen.getByRole('img', { name: 'クリアずみ ほし 3こ' })).toBeInTheDocument()
  })

  test('めかくしの かおは おいた ぶひんが みえず、めかくしを とると ひとつずつ でてくる', () => {
    const reveal = vi.spyOn(sounds, 'playReveal')
    const pop = vi.spyOn(sounds, 'playPop')
    const result = vi.spyOn(sounds, 'playResult')
    renderPlay()
    const board = selectFace(neko)
    // ひげを いれかえて おくと、そこだけ ぴったりで ない。
    for (const [index, part] of neko.parts.entries()) {
      const target = index === 4 ? neko.parts[5]! : index === 5 ? neko.parts[4]! : part
      drop(board, target.x, target.y)
    }
    expect(placedParts(board)).toHaveLength(0)

    fireEvent.click(screen.getByRole('button', { name: '🙈 めかくしを とる！' }))
    expect(reveal).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('status').textContent).toContain('どんな かおかな')

    advance(REVEAL_STEP_MS + 40)
    expect(pop).toHaveBeenCalledTimes(1)
    expect(placedParts(board)).toHaveLength(1)
    advance(neko.parts.length * REVEAL_STEP_MS + REVEAL_TAIL_MS)
    expect(pop).toHaveBeenCalledTimes(neko.parts.length)
    expect(placedParts(board)).toHaveLength(neko.parts.length)
    expect(result).toHaveBeenCalledTimes(1)
    expect(result).toHaveBeenCalledWith('good')
    expect(screen.getByRole('status').textContent).toContain('にてる')
    expect(screen.getByRole('img', { name: 'ほし 2こ' })).toBeInTheDocument()
    // けっかの あとは すすまない（でてくる おとも けっかの おとも くりかえさない）。
    advance(5_000)
    expect(pop).toHaveBeenCalledTimes(neko.parts.length)
    expect(result).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('button', { name: 'もういちど' })).toHaveFocus()
  })

  test('くるくるの ぶひんは まわり、はなした ときの むきで つく', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0)
    renderPlay()
    const board = selectFace(usagi)
    const hand = () => (document.querySelector('[style*="rotate"]') as HTMLElement).style.transform
    expect(hand()).toBe('rotate(60deg)')
    // 520ms は ひとまわりの 1/5 なので 72度 まわる。
    advance(SPIN_PERIOD_MS / 5)
    expect(hand()).toBe('rotate(132deg)')

    drop(board, 40, 58)
    const placed = placementOf(placedParts(board)[0]!)
    expect(placed.y).toBeCloseTo(58)
    expect(placed.angle).toBeCloseTo(132)
    // つぎの ぶひんは また ななめから まわりはじめる。
    expect(hand()).toBe('rotate(60deg)')
  })

  test('キーボードで しるしを うごかして おき、さいごは できあがりの ボタンへ うつる', () => {
    renderPlay()
    const board = selectFace(kuma)
    board.focus()
    fireEvent.keyDown(board, { key: 'ArrowLeft' })
    fireEvent.keyDown(board, { key: 'ArrowLeft' })
    fireEvent.keyDown(board, { key: 'ArrowLeft', shiftKey: true })
    fireEvent.keyDown(board, { key: 'Enter' })
    expect(placementOf(placedParts(board)[0]!)).toEqual({ x: 41, y: 50, angle: 0 })
    for (let i = 1; i < kuma.parts.length; i++) fireEvent.keyDown(board, { key: ' ' })
    expect(placedParts(board)).toHaveLength(kuma.parts.length)
    expect(screen.getByRole('button', { name: '🎉 できあがり！' })).toHaveFocus()
  })

  test('もういちどで おなじ かおを はじめから あそべる', () => {
    renderPlay()
    let board = selectFace(kuma)
    for (let i = 0; i < kuma.parts.length; i++) drop(board, 10, 10)
    fireEvent.click(screen.getByRole('button', { name: '🎉 できあがり！' }))
    expect(screen.getByRole('status').textContent).toContain('おもしろい')
    expect(screen.getByRole('img', { name: 'ほし 1こ' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'もういちど' }))
    board = screen.getByRole('application', { name: `${kuma.name}の かお` })
    expect(placedParts(board)).toHaveLength(0)
    expect(screen.getByRole('list', { name: `0こ おいた（ぜんぶで ${kuma.parts.length}こ）` })).toBeInTheDocument()
  })

  test('きろくを ほぞんできなくても けっかを みられる', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota')
    })
    renderPlay()
    const board = selectFace(kuma)
    placeAllExactly(board, kuma)
    fireEvent.click(screen.getByRole('button', { name: '🎉 できあがり！' }))
    expect(screen.getByText('きろくを ほぞんできませんでした。いまは このまま あそべるよ。')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'ほし 3こ' })).toBeInTheDocument()
  })

  test('中断中は まわらず、もどったり たいしゅつすると タイマーが かたづく', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0)
    const { unmount } = renderPlay()
    selectFace(usagi)
    expect(vi.getTimerCount()).toBeGreaterThan(0)
    act(() => window.dispatchEvent(new Event('blur')))
    advance(SPIN_PERIOD_MS)
    expect((document.querySelector('[style*="rotate"]') as HTMLElement).style.transform).toBe('rotate(60deg)')
    act(() => window.dispatchEvent(new Event('focus')))

    fireEvent.click(screen.getByRole('button', { name: 'もどる' }))
    expect(vi.getTimerCount()).toBe(0)
    selectFace(usagi)
    expect(vi.getTimerCount()).toBeGreaterThan(0)
    unmount()
    expect(vi.getTimerCount()).toBe(0)
  })

  test('おとボタンで ON/OFF でき、画面を離れると ON に戻る', () => {
    const { unmount } = renderPlay()
    fireEvent.click(screen.getByRole('button', { name: 'おとを けす' }))
    expect(screen.getByRole('button', { name: 'おとを だす' })).toBeInTheDocument()
    expect(isSoundEnabled()).toBe(false)
    unmount()
    expect(isSoundEnabled()).toBe(true)
  })
})
