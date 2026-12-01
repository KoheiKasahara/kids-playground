import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import FrogChorusGame from './FrogChorusGame'
import { playFrog } from './sounds'

vi.mock('./sounds')

function openPond() {
  return render(<MemoryRouter><FrogChorusGame /></MemoryRouter>)
}

const button = (name: string) => screen.getByRole('button', { name })
const tap = (name: string) => fireEvent.click(button(name))

function advanceBeat() {
  act(() => { vi.advanceTimersByTime(560) })
}

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.clearAllMocks()
})

it('places a singer on an empty leaf, swaps voices, removes it and undoes the edit', () => {
  openPond()
  expect(button('ひとつ もどす')).toBeDisabled()
  tap('ミの かえる')
  tap('2ばんの はっぱ、あいている')
  tap('ソの かえる')
  tap('2ばんの はっぱ、ミの かえる')
  tap('2ばんの はっぱ、ソの かえる')
  expect(button('2ばんの はっぱ、あいている')).toBeInTheDocument()
  tap('ひとつ もどす')
  expect(button('2ばんの はっぱ、ソの かえる')).toBeInTheDocument()
})

it('sings each occupied beat, rests on empty leaves and loops until stopped', () => {
  openPond()
  tap('えんそうする')
  expect(vi.mocked(playFrog).mock.calls).toEqual([['meadow']])
  advanceBeat()
  advanceBeat()
  expect(playFrog).toHaveBeenCalledTimes(1)
  advanceBeat()
  expect(playFrog).toHaveBeenLastCalledWith('sunny')
  advanceBeat()
  advanceBeat()
  expect(playFrog).toHaveBeenLastCalledWith('sky')
  advanceBeat()
  advanceBeat()
  advanceBeat()
  expect(vi.mocked(playFrog).mock.calls).toEqual([['meadow'], ['sunny'], ['sky'], ['meadow']])

  tap('とめる')
  expect(button('えんそうする')).toBeInTheDocument()
  act(() => { vi.advanceTimersByTime(10_000) })
  expect(playFrog).toHaveBeenCalledTimes(4)
})

it('plays live edits at the new tempo and shows the active leaf with sound switched off', () => {
  openPond()
  tap('えんそうする')
  tap('ソの かえる')
  tap('2ばんの はっぱ、あいている')
  tap('はやい')
  vi.mocked(playFrog).mockClear()

  act(() => { vi.advanceTimersByTime(360) })
  expect(playFrog).toHaveBeenCalledOnce()
  expect(playFrog).toHaveBeenCalledWith('sky')
  expect(button('2ばんの はっぱ、ソの かえる')).toHaveAttribute('aria-current', 'step')
  tap('おと')
  expect(button('おと')).toHaveAttribute('aria-pressed', 'false')
  act(() => { vi.advanceTimersByTime(360) })
  expect(button('3ばんの はっぱ、あいている')).toHaveAttribute('aria-current', 'step')
})

it('resumes on the next beat after a hidden tab and cancels playback on exit', () => {
  const { unmount } = openPond()
  tap('えんそうする')
  advanceBeat()
  advanceBeat()

  const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
  fireEvent(document, new Event('visibilitychange'))
  act(() => { vi.advanceTimersByTime(10_000) })
  expect(playFrog).toHaveBeenCalledTimes(1)
  hidden.mockReturnValue(false)
  fireEvent(document, new Event('visibilitychange'))
  advanceBeat()
  expect(vi.mocked(playFrog).mock.calls).toEqual([['meadow'], ['sunny']])
  unmount()
  expect(vi.getTimerCount()).toBe(0)
  act(() => { vi.advanceTimersByTime(10_000) })
  expect(playFrog).toHaveBeenCalledTimes(2)
})
it('auditions the full scale in ascending order', () => {
  openPond()
  for (const note of ['ド', 'レ', 'ミ', 'ファ', 'ソ', 'ラ', 'シ', '高いド']) tap(note + 'の かえる')
  expect(vi.mocked(playFrog).mock.calls.flat()).toEqual(['meadow', 'reed', 'sunny', 'lily', 'sky', 'dusk', 'peach', 'dawn'])
})

it('turns the page in time, finishes the song and keeps the custom rhythm', () => {
  openPond()
  tap('高いドの かえる')
  tap('2ばんの はっぱ、あいている')
  const select = screen.getByRole('combobox', { name: 'きょくを えらぶ' })
  fireEvent.change(select, { target: { value: 'きらきらぼし' } })
  tap('えんそうする')
  for (let i = 0; i < 9; i++) advanceBeat()
  expect(button('9ばんの はっぱ、ファの かえる')).toHaveAttribute('aria-current', 'step')
  fireEvent.change(select, { target: { value: 'かえるの がっしょう' } })
  tap('えんそうする')
  for (let i = 0; i < 64; i++) act(() => { vi.advanceTimersByTime(280) })
  expect(button('えんそうする')).toBeInTheDocument()
  fireEvent.change(select, { target: { value: '' } })
  expect(button('2ばんの はっぱ、高いドの かえる')).toBeInTheDocument()
})
