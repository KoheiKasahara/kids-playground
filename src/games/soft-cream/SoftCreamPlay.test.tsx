import { act, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { isSoundEnabled, setSoundEnabled } from '../../audio/sound'
import SoftCreamPlay from './SoftCreamPlay'

const disposeSpy = vi.fn()
const syncSpy = vi.fn()
const biteBurstSpy = vi.fn()

vi.mock('./softCreamScene', () => ({
  createSoftCreamScene: vi.fn(() => ({
    sync: syncSpy,
    orbitBy: vi.fn(),
    triggerBiteBurst: biteBurstSpy,
    dispose: disposeSpy,
  })),
}))

function renderGame() {
  return render(
    <MemoryRouter initialEntries={['/games/soft-cream']}>
      <SoftCreamPlay />
    </MemoryRouter>,
  )
}

describe('SoftCreamPlay', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    disposeSpy.mockClear()
    syncSpy.mockClear()
    biteBurstSpy.mockClear()
    setSoundEnabled(true)
  })

  afterEach(() => {
    vi.useRealTimers()
    setSoundEnabled(true)
  })

  it('初期画面に見出し・戻るボタン・味とうつわ選択が表示され、選んで巻き始められる', () => {
    renderGame()
    expect(screen.getByRole('heading', { level: 1, name: 'くるくる ソフトクリーム' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'もどる' })).toBeInTheDocument()

    // 味とうつわを選択
    const mixBtn = screen.getByRole('button', { name: 'いちごミックス' })
    fireEvent.click(mixBtn)
    expect(mixBtn).toHaveAttribute('aria-pressed', 'true')

    const cupBtn = screen.getByRole('button', { name: /カップ/ })
    fireEvent.click(cupBtn)
    expect(cupBtn).toHaveAttribute('aria-pressed', 'true')

    // 巻き始める前はできあがりボタンは無効
    const doneBtn = screen.getByRole('button', { name: /できあがり/ })
    expect(doneBtn).toBeDisabled()

    // レバーを下げて数フレーム進める
    const leverBtn = screen.getByRole('button', { name: /だす/ })
    fireEvent.click(leverBtn)
    expect(leverBtn).toHaveAttribute('aria-pressed', 'true')

    act(() => {
      vi.advanceTimersByTime(600)
    })

    // クリームが出てできあがりボタンが有効になる
    expect(doneBtn).not.toBeDisabled()

    // レバーを止めて完成へ進む
    fireEvent.click(screen.getByRole('button', { name: /とめる/ }))
    fireEvent.click(doneBtn)

    expect(screen.getByRole('heading', { name: /トッピングを かざる/ })).toBeInTheDocument()

    // トッピングを付ける
    const cherryBtn = screen.getByRole('button', { name: /さくらんぼ/ })
    fireEvent.click(cherryBtn)
    expect(cherryBtn).toHaveAttribute('aria-pressed', 'true')

    // 食べるモードに入り、完食まで食べる
    fireEvent.click(screen.getByRole('button', { name: /たべる/ }))
    for (let i = 0; i < 6; i++) {
      const biteBtn = screen.queryByRole('button', { name: /ぱくっ/ })
      if (!biteBtn) break
      fireEvent.click(biteBtn)
    }
    expect(screen.getByText(/ごちそうさま/)).toBeInTheDocument()
    expect(biteBurstSpy).toHaveBeenCalled()

    // もういっかいで初期状態に戻る
    fireEvent.click(screen.getByRole('button', { name: /もういっかい/ }))
    expect(screen.getByRole('heading', { name: /あじを えらぶ/ })).toBeInTheDocument()
  })

  it('おとボタンでミュートを切り替え、退出時にONに戻りシーンが解放される', () => {
    const { unmount } = renderGame()
    const soundBtn = screen.getByRole('button', { name: 'おとを けす' })
    fireEvent.click(soundBtn)
    expect(isSoundEnabled()).toBe(false)

    unmount()
    expect(disposeSpy).toHaveBeenCalledTimes(1)
    expect(isSoundEnabled()).toBe(true)
  })
})
