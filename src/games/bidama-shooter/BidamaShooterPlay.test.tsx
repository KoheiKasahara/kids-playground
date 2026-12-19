import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import BidamaShooterPlay from './BidamaShooterPlay'
import { LEVELS, MUZZLE } from './levels'
import { MIN_INTERVAL, RAPID_WINDOW } from './rapid'
import { makeView } from './render'
import { playClearSound, playDownSound, playFailSound, playFeverSound, playShootSound } from './sounds'
import { isSoundEnabled } from '../../audio/sound'

vi.mock('./sounds', async importOriginal => {
  const actual = await importOriginal<typeof import('./sounds')>()
  return Object.fromEntries(Object.keys(actual).map(key => [key, vi.fn()]))
})

const W = 800, H = 500
let frame: FrameRequestCallback | null
let time = 0
const store = new Map<string, string>()
beforeEach(() => {
  time = 0
  frame = null
  store.clear()
  vi.clearAllMocks()
  vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => { store.set(k, v) } })
  vi.stubGlobal('requestAnimationFrame', vi.fn((cb: FrameRequestCallback) => { frame = cb; return 1 }))
  vi.stubGlobal('cancelAnimationFrame', vi.fn())
  vi.stubGlobal('PointerEvent', class extends MouseEvent {
    pointerId: number
    isPrimary: boolean
    pointerType: string
    constructor(type: string, init: PointerEventInit = {}) { super(type, init); this.pointerId = init.pointerId ?? 1; this.isPrimary = init.isPrimary ?? true; this.pointerType = init.pointerType ?? 'touch' }
  })
  // jsdom は canvas を かけないので、絵は かかずに 物理と 画面の 文字だけ たしかめる。
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
  vi.spyOn(HTMLCanvasElement.prototype, 'getBoundingClientRect').mockReturnValue({ x: 0, y: 0, left: 0, top: 0, width: W, height: H, right: W, bottom: H, toJSON() {} })
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

function advance(n: number) {
  act(() => { for (let i = 0; i < n; i++) { time += 1000 / 60; frame?.(time) } })
}

function open(name: RegExp) {
  render(<MemoryRouter><BidamaShooterPlay /></MemoryRouter>)
  expect(screen.getByRole('heading', { name: 'ビーだまシューター' })).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name }))
  return { canvas: screen.getByLabelText(/ポン！ボタンを おすと/), button: screen.getByRole('button', { name: /ポン！/ }) }
}

/** degrees の ほうを ゆびで なぞる。 */
function aim(canvas: HTMLElement, degrees: number) {
  const view = makeView(W, H)
  const a = degrees * Math.PI / 180
  const x = view.ox + (MUZZLE.x + Math.cos(a) * 300) * view.scale
  const y = view.oy + (MUZZLE.y - Math.sin(a) * 300) * view.scale
  fireEvent.pointerDown(canvas, { clientX: x, clientY: y, button: 0 })
  fireEvent.pointerUp(canvas, { clientX: x, clientY: y })
}

/** ポン！ボタンを times かい れんだする。 */
function mash(button: HTMLElement, times: number, gap = MIN_INTERVAL + 1) {
  for (let i = 0; i < times; i++) {
    fireEvent.pointerDown(button, { button: 0 })
    advance(gap)
  }
}

describe('bidama-shooter play', () => {
  test('select → aim → mash the button → bottles fall → clear with stars → next → back', () => {
    const { canvas, button } = open(/^1 ならんだ ビン/)
    advance(2)
    expect(screen.getByLabelText('のこりの ビーだま 10こ')).toBeInTheDocument()
    expect(screen.getByLabelText('のこりの まと 4こ')).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('れんしゃ')
    // なぞるだけでは うたない。
    aim(canvas, 20)
    advance(5)
    expect(playShootSound).not.toHaveBeenCalled()
    mash(button, 3)
    expect(playShootSound).toHaveBeenCalledTimes(3)
    expect(screen.getByLabelText('のこりの ビーだま 7こ')).toBeInTheDocument()
    expect(Number(screen.getByRole('meter', { name: 'れんしゃ ゲージ' }).getAttribute('aria-valuenow'))).toBeGreaterThan(0)
    advance(400)
    expect(playDownSound).toHaveBeenCalled()
    expect(screen.getByLabelText('のこりの まと 0こ')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'クリア！' })).toBeInTheDocument()
    expect(screen.getByLabelText('ほし 3こ')).toBeInTheDocument()
    expect(playClearSound).toHaveBeenCalledOnce()
    expect(JSON.parse(store.get('bidama-shooter-progress-v1')!)).toEqual({ 0: 3 })
    fireEvent.click(screen.getByRole('button', { name: 'つぎへ →' }))
    expect(screen.getByText('かんの かべ')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'もどる' }))
    expect(screen.getByRole('button', { name: '1 ならんだ ビン ほし3こ' })).toBeInTheDocument()
    expect(screen.getByLabelText(`あつめた ほし 3 / ${LEVELS.length * 3}`)).toBeInTheDocument()
    expect(cancelAnimationFrame).toHaveBeenCalled()
  })

  test('mashing fast reaches fever; presses closer than the minimum gap are ignored', () => {
    const { button } = open(/^2 かんの かべ/)
    advance(2)
    fireEvent.pointerDown(button, { button: 0 })
    fireEvent.pointerDown(button, { button: 0 })
    advance(1)
    expect(playShootSound).toHaveBeenCalledTimes(1)
    advance(MIN_INTERVAL)
    mash(button, 6)
    expect(playFeverSound).toHaveBeenCalledOnce()
    expect(screen.getByRole('meter', { name: 'れんしゃ ゲージ' })).toHaveAttribute('aria-valuenow', '100')
    expect(screen.getByRole('status')).toHaveTextContent('フィーバー！')
  })

  test('slow presses stay weak; using every marble without a win offers a retry', () => {
    const { canvas, button } = open(/^1 ならんだ ビン/)
    advance(2)
    aim(canvas, 70)
    // ゆっくり おすと ゲージが たまらず、たかく うっても ちかくに おちる。
    mash(button, LEVELS[0].marbles, RAPID_WINDOW + 2)
    expect(screen.getByRole('meter', { name: 'れんしゃ ゲージ' })).toHaveAttribute('aria-valuenow', '0')
    expect(button).toBeDisabled()
    advance(600)
    expect(screen.getByRole('heading', { name: 'おしい！' })).toBeInTheDocument()
    expect(playFailSound).toHaveBeenCalledOnce()
    fireEvent.click(screen.getByRole('button', { name: '↻ もういちど' }))
    expect(screen.queryByRole('heading', { name: 'おしい！' })).not.toBeInTheDocument()
    expect(screen.getByLabelText(`のこりの ビーだま ${LEVELS[0].marbles}こ`)).toBeInTheDocument()
  })

  test('keyboard: arrows aim and each space press shoots once (holding does not auto-fire)', () => {
    const { canvas } = open(/^1 ならんだ ビン/)
    advance(2)
    fireEvent.keyDown(canvas, { key: 'ArrowUp' })
    fireEvent.keyDown(canvas, { key: ' ' })
    advance(MIN_INTERVAL + 1)
    fireEvent.keyDown(canvas, { key: ' ', repeat: true })
    fireEvent.keyDown(canvas, { key: ' ', repeat: true })
    advance(MIN_INTERVAL + 1)
    expect(playShootSound).toHaveBeenCalledOnce()
    expect(screen.getByLabelText(`のこりの ビーだま ${LEVELS[0].marbles - 1}こ`)).toBeInTheDocument()
  })

  test('the sound button mutes and the game turns sound back on when leaving', () => {
    open(/^1 ならんだ ビン/)
    fireEvent.click(screen.getByRole('button', { name: 'おとを けす' }))
    expect(isSoundEnabled()).toBe(false)
    expect(screen.getByRole('button', { name: 'おとを だす' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'もどる' }))
    expect(isSoundEnabled()).toBe(true)
  })

  test('the stage list shows every stage and cleared badges', () => {
    store.set('bidama-shooter-progress-v1', JSON.stringify({ 1: 2 }))
    render(<MemoryRouter><BidamaShooterPlay /></MemoryRouter>)
    for (const [i, level] of LEVELS.entries()) expect(screen.getByRole('button', { name: new RegExp(`^${i + 1} ${level.name}`) })).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'クリアずみ ほし 2こ' })).toBeInTheDocument()
  })
})
