import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import BatoenPlay from './BatoenPlay'

vi.mock('./pencilRenderer', () => ({ drawPencil: vi.fn() }))
vi.mock('./sounds', () => ({ playBatoenSound: vi.fn() }))

function openGame() {
  return render(
    <MemoryRouter initialEntries={['/games/batoen']}>
      <Routes>
        <Route path="/games/batoen" element={<BatoenPlay />} />
        <Route path="/" element={<h1>ホーム</h1>} />
      </Routes>
    </MemoryRouter>,
  )
}

const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }))

describe('バトエンの画面', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.spyOn(Math, 'random').mockReturnValue(.999)
    Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
      configurable: true, value(this: HTMLDialogElement) { this.open = true },
    })
    Object.defineProperty(HTMLDialogElement.prototype, 'close', {
      configurable: true, value(this: HTMLDialogElement) { this.open = false },
    })
  })

  afterEach(() => {
    cleanup()
    vi.useRealTimers()
    vi.restoreAllMocks()
    Reflect.deleteProperty(HTMLDialogElement.prototype, 'showModal')
    Reflect.deleteProperty(HTMLDialogElement.prototype, 'close')
  })

  it('六面と変身後の技を確認し、4人戦からキャラ選択とホームへ戻る', () => {
    openGame()
    click('6つのわざ')
    const details = screen.getByRole('dialog', { name: '月喰いの幼竜の 6つのわざ' })
    expect(within(details).getAllByRole('listitem')).toHaveLength(6)
    click('へんしんの あと')
    expect(within(details).getByText('あいて全員に2')).toBeVisible()
    click('とじる')

    click('4人たいせん')
    const arena = screen.getByRole('region', { name: '4人たいせん' })
    expect(within(arena).getAllByRole('button', { name: /HP/ })).toHaveLength(4)
    click('もどる')
    expect(screen.getByRole('heading', { name: 'きみの キャラ' })).toBeVisible()
    click('4人たいせん')
    expect(screen.getByRole('button', { name: /きみ.*HP 11\/11/ })).toBeVisible()
    click('もどる')
    click('もどる')
    expect(screen.getByRole('heading', { name: 'ホーム' })).toBeVisible()
  })

  it('ミュート中もスキップで確定した技を表示し、単体の対象を選んでCPUの手番へ進む', async () => {
    openGame()
    click('おと')
    expect(screen.getByRole('button', { name: 'おと' })).toHaveAttribute('aria-pressed', 'false')
    click('4人たいせん')
    vi.mocked(Math.random).mockReturnValueOnce(.24)
    click('えんぴつを ふる')
    expect(screen.getByRole('dialog')).toBeVisible()
    click('スキップ')
    expect(within(screen.getByRole('dialog')).getByText('あいて1体に1')).toBeVisible()
    expect(screen.getByRole('button', { name: /CPU 1.*HP 12\/12/, hidden: true })).toBeDisabled()
    click('たいせんへ')
    const target = screen.getByRole('button', { name: /CPU 1.*HP 12\/12/ })
    expect(target).toBeEnabled()
    fireEvent.click(target)
    expect(screen.getByRole('button', { name: /CPU 1.*HP 11\/12/ })).toBeDisabled()

    await act(async () => { await vi.advanceTimersByTimeAsync(700) })
    await act(async () => { await vi.advanceTimersByTimeAsync(450) })
    const cpuRoll = screen.getByRole('dialog')
    expect(within(cpuRoll).getByText('燈騎士')).toBeVisible()
    click('スキップ')
    click('たいせんへ')
    click('もどる')
    await act(async () => { await vi.advanceTimersByTimeAsync(3000) })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'きみの キャラ' })).toBeVisible()
  })
})
