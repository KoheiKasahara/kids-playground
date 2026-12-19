import { afterEach, expect, test, vi } from 'vitest'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import BorgBattle from './BorgBattle'
import { initializeRapier } from '../../physics/rapierLoader'

const dispose = vi.fn()
vi.mock('./arena', () => ({ arena: () => ({ draw: vi.fn(), dispose, toScreen: () => ({ x: 10, y: 20 }) }) }))
afterEach(() => vi.unstubAllGlobals())

test('選択・発進・ダメージ表示・決着・再戦・選び直しと退出で描画を解放する', async () => {
  await initializeRapier()
  let frame: FrameRequestCallback = () => {}
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
    frame = cb
    return 42
  })
  const cancel = vi.fn()
  vi.stubGlobal('cancelAnimationFrame', cancel)
  const view = render(
    <MemoryRouter>
      <BorgBattle />
    </MemoryRouter>,
  )
  const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }))
  click('つぎの ボーグ')
  expect(screen.getByText('アクアクワガタ')).toBeInTheDocument()
  await act(async () => {
    click('これにする')
  })
  const tire = screen.getByRole('button', { name: 'タイヤを こする' })
  fireEvent.keyDown(tire, { key: 'ArrowRight' })
  expect(screen.getByRole('meter', { name: 'チャージ' })).toHaveAttribute('aria-valuenow', '7')
  fireEvent.blur(window)
  fireEvent.focus(window)
  expect(screen.getByRole('meter', { name: 'チャージ' })).toHaveAttribute('aria-valuenow', '0')
  fireEvent.keyDown(tire, { key: 'ArrowLeft' })
  fireEvent.keyUp(tire, { key: 'ArrowLeft' })
  act(() => frame(100))
  expect(screen.getByText('また こすって ためよう！')).toBeInTheDocument()
  expect(screen.getByRole('status')).toHaveTextContent('ゴー！')
  const life = screen.getByRole('meter', { name: 'きみの たいりょく' })
  expect(life).toHaveAttribute('aria-valuenow', '100')
  // 何もしないと あいての突進を受けて体力が減り、当たった文字とダメージが出る。
  let n = 2
  while (life.getAttribute('aria-valuenow') === '100' && n < 400) act(() => frame(n++ * 100))
  expect(Number(life.getAttribute('aria-valuenow'))).toBeLessThan(100)
  expect(screen.getAllByText(/^-\d+$/)[0]).toBeInTheDocument()
  act(() => {
    for (; n < 700; n++) frame(n * 100)
  })
  expect(screen.getByRole('status')).toHaveTextContent('あいての かち！')
  await act(async () => {
    click('もういちど')
  })
  expect(screen.getByText('タイヤを こすって パワーを ためよう！')).toBeInTheDocument()
  click('もどる')
  expect(screen.getByText('アクアクワガタ')).toBeInTheDocument()
  view.unmount()
  expect(dispose).toHaveBeenCalledTimes(6)
  expect(cancel).toHaveBeenCalledWith(42)
})

test('自分以外の相手を指名でき、同じ機体に切り替えるとおまかせに戻る', async () => {
  await initializeRapier()
  render(
    <MemoryRouter>
      <BorgBattle />
    </MemoryRouter>,
  )
  const rival = () => screen.getByRole('combobox', { name: 'あいて' })
  const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }))
  expect(rival()).toHaveDisplayValue('おまかせ')
  expect(screen.queryByRole('option', { name: 'ブレイズカブト' })).not.toBeInTheDocument()
  click('つぎの ボーグ')
  fireEvent.change(rival(), { target: { value: '0' } })
  await act(async () => {
    click('これにする')
  })
  expect(screen.getByText('あいて ブレイズカブト')).toBeInTheDocument()
  click('もどる')
  expect(rival()).toHaveDisplayValue('ブレイズカブト')
  click('まえの ボーグ')
  expect(rival()).toHaveDisplayValue('おまかせ')
})
