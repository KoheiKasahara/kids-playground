import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'
import Play from './Play'

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

it('rotates, resets and releases its simulation when leaving and re-entering', () => {
  vi.useFakeTimers()
  render(<MemoryRouter><Play /></MemoryRouter>)
  const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }))
  const before = vi.getTimerCount()
  click('あそぶ！')
  const board = screen.getByRole('img', { name: 'すなば' })
  expect(board.firstElementChild?.firstElementChild).toHaveAttribute('data-cell', '0')
  click('まわす ↷')
  expect(board.firstElementChild?.firstElementChild).toHaveAttribute('data-cell', '210')
  click('ちょうちょ')
  expect(board.querySelector('[data-butterfly]')).toBeTruthy()
  expect(screen.getByRole('button', { name: 'ちょうちょ' })).toBeDisabled()
  click('たね')
  const cell = board.querySelector('[data-cell="112"]')!
  Object.defineProperty(board, 'setPointerCapture', { value: vi.fn() })
  const press = new Event('pointerdown', { bubbles: true })
  Object.assign(press, { isPrimary: true, button: 0, pointerId: 1 })
  fireEvent(cell, press)
  expect(cell.querySelector('ellipse')).toBeTruthy()
  const dialog = document.querySelector('dialog')!
  dialog.showModal = () => { dialog.open = true }
  dialog.addEventListener('submit', event => event.preventDefault())
  click('ぜんぶけす')
  click('けすよ')
  expect(board.querySelector('[data-butterfly]')).toBeNull()
  expect(cell.querySelector('ellipse')).toBeNull()
  click('もどる')
  expect(vi.getTimerCount()).toBe(before)
  click('あそぶ！')
  expect(vi.getTimerCount()).toBe(before + 1)
})
