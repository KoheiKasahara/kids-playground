import { afterEach, expect, test, vi } from 'vitest'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import BorgBattle from './BorgBattle'
import { initializeRapier } from '../../physics/rapierLoader'

const dispose = vi.fn()
vi.mock('./arena', () => ({ arena: () => ({ draw: vi.fn(), dispose }) }))
afterEach(() => vi.unstubAllGlobals())

test('選択・発進・決着・再戦・選び直しと退出で描画を解放する', async () => {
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
  expect(screen.getByRole('meter')).toHaveAttribute('aria-valuenow', '13')
  fireEvent.blur(window)
  fireEvent.focus(window)
  expect(screen.getByRole('meter')).toHaveAttribute('aria-valuenow', '0')
  fireEvent.keyDown(tire, { key: 'ArrowLeft' })
  fireEvent.keyUp(tire, { key: 'ArrowLeft' })
  act(() => frame(100))
  expect(screen.getByText('また ためよう！')).toBeInTheDocument()
  act(() => {
    for (let n = 2; n < 625; n++) frame(n * 100)
  })
  await act(async () => {
    click('もういちど')
  })
  expect(screen.getByText('タイヤを こすってね')).toBeInTheDocument()
  click('もどる')
  expect(screen.getByText('アクアクワガタ')).toBeInTheDocument()
  view.unmount()
  expect(dispose).toHaveBeenCalledTimes(6)
  expect(cancel).toHaveBeenCalledWith(42)
})
