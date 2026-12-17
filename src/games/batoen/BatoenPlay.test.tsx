import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import BatoenPlay from './BatoenPlay'
import { drawPencil } from './pencilRenderer'
import { playBatoenSound } from './sounds'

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
/** こうげきの 演出が おわって つぎの 手番へ うつるまで（はやい）。 */
const ATTACK_MS = 1200
const waitForPlay = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms) })

describe('バトエンの画面', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.useFakeTimers()
    vi.spyOn(Math, 'random').mockReturnValue(.999)
    Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
      configurable: true, value(this: HTMLDialogElement) { this.open = true },
    })
    Object.defineProperty(HTMLDialogElement.prototype, 'close', {
      configurable: true, value(this: HTMLDialogElement) { this.open = false },
    })
  })

  it('えんぴつが静止する間を置き、転がったら技を表示する', async () => {
    openGame()
    click('はやい')
    click('4人たいせん')
    vi.mocked(Math.random).mockReturnValueOnce(.24)
    click('えんぴつを ふる')

    await waitForPlay(300)
    const dialog = screen.getByRole('dialog')
    const result = within(dialog).getByRole('status')
    expect(result).toBeEmptyDOMElement()
    expect(drawPencil).toHaveBeenCalled()
    expect(vi.mocked(drawPencil).mock.calls.every(call => call[5] === 0)).toBe(true)
    expect(playBatoenSound).not.toHaveBeenCalledWith('roll')

    await waitForPlay(100)
    expect(vi.mocked(drawPencil).mock.lastCall?.[5]).toBeGreaterThan(0)
    expect(playBatoenSound).toHaveBeenCalledWith('roll')
    expect(result).toBeEmptyDOMElement()

    await waitForPlay(1600)
    expect(result).toHaveTextContent('しっぽうち、あいて1体に1')
    expect(vi.mocked(drawPencil).mock.lastCall?.slice(4)).toEqual([1, 1, 1, 'pencil'])
    expect(vi.mocked(drawPencil).mock.lastCall?.[3][1]).toEqual({ name: 'しっぽうち', effect: 'あいて1体に1' })
    expect(within(dialog).getByRole('heading', { name: 'でた わざ' })).toBeVisible()
    expect(vi.mocked(playBatoenSound).mock.calls.filter(([sound]) => sound === 'roll')).toHaveLength(1)
  })

  afterEach(() => {
    cleanup()
    vi.useRealTimers()
    vi.restoreAllMocks()
    Reflect.deleteProperty(HTMLDialogElement.prototype, 'showModal')
    Reflect.deleteProperty(HTMLDialogElement.prototype, 'close')
  })

  it('最初はゆっくり進み、速度を変えても手番と攻撃結果を保つ', async () => {
    openGame()
    expect(screen.getByRole('button', { name: 'ゆっくり' })).toHaveAttribute('aria-pressed', 'true')
    click('4人たいせん')
    expect(screen.getAllByText('いまの ばん')).toHaveLength(1)
    vi.mocked(Math.random).mockReturnValueOnce(.24)
    click('えんぴつを ふる')
    click('スキップ')
    click('たいせんへ')
    fireEvent.click(screen.getByRole('button', { name: /CPU 1.*HP 12\/12/ }))
    const hit = screen.getByRole('button', { name: /CPU 1.*HP 11\/12/ })
    expect(hit).toHaveAttribute('data-motion', 'hit')
    expect(hit).toHaveAttribute('data-role', 'target')
    expect(screen.getByRole('button', { name: /きみ.*HP/ })).toHaveAttribute('data-role', 'attacker')
    expect(screen.getByText('きみの しっぽうち ➜ CPU 1')).toBeVisible()
    await waitForPlay(ATTACK_MS)
    expect(screen.getByText('きみの ばん')).toBeVisible()
    click('はやい')
    expect(hit).toHaveAttribute('data-motion', 'hit')
    await waitForPlay(ATTACK_MS - 10)
    expect(screen.getByText('きみの ばん')).toBeVisible()
    await waitForPlay(10)
    expect(screen.getByText('CPU 1の ばん')).toBeVisible()
    expect(screen.getAllByText('いまの ばん')).toHaveLength(1)
    expect(screen.getByRole('button', { name: /CPU 1.*HP 11\/12/ })).toHaveAttribute('data-active', 'true')
    click('ゆっくり')
    await waitForPlay(1400)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    await waitForPlay(1400)
    expect(screen.getByRole('dialog')).toBeVisible()
  })

  it('けしごむはキャラのおすすめから選び直せ、えらんだ種類を1かいだけ振れる', async () => {
    openGame()
    click('はやい')
    const eraserPicker = screen.getByRole('group', { name: /けしごむ/ })
    expect(within(eraserPicker).getByRole('button', { name: 'まもり おすすめ' })).toHaveAttribute('aria-pressed', 'true')
    click(/燈騎士/)
    expect(within(eraserPicker).getByRole('button', { name: 'こうげき おすすめ' })).toHaveAttribute('aria-pressed', 'true')
    click(/月喰いの幼竜/)
    click('こうげき')
    expect(within(eraserPicker).getByRole('button', { name: 'こうげき' })).toHaveAttribute('aria-pressed', 'true')
    expect(within(eraserPicker).getByRole('button', { name: 'まもり おすすめ' })).toHaveAttribute('aria-pressed', 'false')
    click('4人たいせん')
    expect(screen.getByRole('button', { name: /きみ.*HP 11\/11 こうげきけしごむ あり/ })).toBeVisible()
    vi.mocked(Math.random).mockReturnValueOnce(.5)
    click(/けしごむを ふる/)
    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByRole('heading', { name: 'けしごむを ころがす' })).toBeVisible()
    expect(playBatoenSound).toHaveBeenCalledWith('eraser')
    expect(screen.queryByRole('button', { name: /けしごむを ふる/ })).not.toBeInTheDocument()
    click('スキップ')
    expect(within(dialog).getByRole('status')).toHaveTextContent('けしくず、あいて全員に3')
    expect(vi.mocked(drawPencil).mock.lastCall?.[7]).toBe('attack')
    click('たいせんへ')
    expect(screen.getByRole('button', { name: /きみ.*HP 11\/11$/ })).toBeDisabled()
    expect(screen.getByRole('button', { name: /CPU 1.*HP 9\/12/ })).toHaveAttribute('data-motion', 'hit')
  })

  it('六面と変身後の技を確認し、4人戦からキャラ選択とホームへ戻る', () => {
    openGame()
    click('はやい')
    click('6つのわざ')
    const details = screen.getByRole('dialog', { name: '月喰いの幼竜の 6つのわざ' })
    expect(within(details).getAllByRole('listitem')).toHaveLength(6)
    click('へんしんの あと')
    expect(within(details).getByText('つきかげブレス')).toBeVisible()
    expect(within(details).getByText('あいて全員に2')).toBeVisible()
    click('けしごむ')
    expect(within(details).getByRole('heading', { name: 'まもりけしごむの 6つのわざ' })).toBeVisible()
    expect(within(details).getByText('ガード 5')).toBeVisible()
    expect(within(details).queryByRole('button', { name: /へんしん/ })).not.toBeInTheDocument()
    click('けしごむ')
    expect(within(details).getByRole('heading', { name: '月蝕竜の 6つのわざ' })).toBeVisible()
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

  it('ミュートで単体技を選び、オートでもCPUの手番を表示してから振る', async () => {
    openGame()
    click('はやい')
    expect(screen.getByRole('button', { name: 'オート' })).toHaveAttribute('aria-pressed', 'true')
    click('おと')
    expect(screen.getByRole('button', { name: 'おと' })).toHaveAttribute('aria-pressed', 'false')
    click('4人たいせん')
    expect(screen.getByText('きみの ばん')).toBeVisible()
    vi.mocked(Math.random).mockReturnValueOnce(.24)
    click('えんぴつを ふる')
    expect(screen.getByRole('dialog')).toBeVisible()
    click('スキップ')
    expect(within(screen.getByRole('dialog')).getByRole('status')).toHaveTextContent('しっぽうち、あいて1体に1')
    expect(screen.getByRole('button', { name: /CPU 1.*HP 12\/12/, hidden: true })).toBeDisabled()
    click('たいせんへ')
    const target = screen.getByRole('button', { name: /CPU 1.*HP 12\/12/ })
    expect(target).toBeEnabled()
    fireEvent.click(target)
    expect(screen.getByRole('button', { name: /CPU 1.*HP 11\/12/ })).toBeDisabled()

    await waitForPlay(ATTACK_MS)
    const turn = screen.getByRole('status')
    expect(within(turn).getByText('CPU 1の ばん')).toBeVisible()
    expect(within(turn).getByText('燈騎士')).toBeVisible()
    expect(screen.getByRole('button', { name: 'オートで すすむ' })).toBeDisabled()
    await waitForPlay(1000)
    expect(screen.getByText('CPU 1の ばん')).toBeVisible()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    await waitForPlay(400)
    const cpuRoll = screen.getByRole('dialog')
    expect(within(cpuRoll).getByText('燈騎士')).toBeVisible()
    expect(within(cpuRoll).getByText('CPU 1の ばん')).toBeVisible()
    click('スキップ')
    click('たいせんへ')
    click('もどる')
    await waitForPlay(3000)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'きみの キャラ' })).toBeVisible()
  })

  it('タップを選ぶとCPUごとに操作を待ち、対戦中の切り替えで自動の待ち時間も切り替わる', async () => {
    openGame()
    click('はやい')
    click('タップ')
    vi.mocked(Math.random).mockReturnValue(0)
    click('4人たいせん')
    vi.mocked(Math.random).mockReturnValue(.999)

    expect(screen.getByRole('button', { name: 'タップ' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText('CPU 1の ばん')).toBeVisible()
    await waitForPlay(3500)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    click('つぎへ')
    expect(within(screen.getByRole('dialog')).getByText('CPU 1の ばん')).toBeVisible()
    click('スキップ')
    click('たいせんへ')
    await waitForPlay(700)
    expect(screen.getByText('CPU 2の ばん')).toBeVisible()
    expect(screen.getByRole('button', { name: 'つぎへ' })).toBeEnabled()

    click('オート')
    await waitForPlay(1000)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    click('タップ')
    await waitForPlay(3500)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByText('CPU 2の ばん')).toBeVisible()

    click('オート')
    await waitForPlay(1400)
    expect(within(screen.getByRole('dialog')).getByText('CPU 2の ばん')).toBeVisible()
  })

  it('かいしんと どくを 文字と バッジで しめし、新しい キャラも えらべる', async () => {
    openGame()
    click('はやい')
    expect(screen.getByRole('button', { name: /影写し/ })).toBeVisible()
    click(/真鍮蜘蛛/)
    click('4人たいせん')
    vi.mocked(Math.random).mockReturnValueOnce(.25).mockReturnValueOnce(0)
    click('えんぴつを ふる')
    click('スキップ')
    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByText('かいしん！')).toBeVisible()
    expect(within(dialog).getByRole('status')).toHaveTextContent('かいしん！ どくばり、あいて1体に1 ＋どく')
    click('たいせんへ')
    expect(screen.getByText('かいしん！ どくばり ・ あいてを えらぶ')).toBeVisible()
    const target = screen.getAllByRole('button', { name: /CPU 1/ })[0]
    const before = Number(/HP (\d+)\//.exec(target.getAttribute('aria-label') ?? '')?.[1])
    fireEvent.click(target)
    const hit = screen.getByRole('button', { name: new RegExp(`CPU 1.*HP ${before - 2}/`) })
    expect(within(hit).getByLabelText('どく のこり3かい')).toBeVisible()
    expect(screen.getByText('かいしんの いちげき！ きみの どくばり ➜ CPU 1')).toBeVisible()
    // The hit sound waits until the beam reaches the target.
    await waitForPlay(390)
    expect(playBatoenSound).not.toHaveBeenCalledWith('critical')
    await waitForPlay(10)
    expect(playBatoenSound).toHaveBeenCalledWith('critical')
    expect(playBatoenSound).toHaveBeenCalledWith('poison')
    await waitForPlay(ATTACK_MS - 400)
    expect(screen.getByText('どくの ダメージ')).toBeVisible()
    expect(screen.getByRole('button', { name: new RegExp(`CPU 1.*HP ${before - 3}/`) })).toBeVisible()
  })
})
