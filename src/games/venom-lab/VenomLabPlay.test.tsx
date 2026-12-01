import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import VenomLabPlay from './VenomLabPlay'
import App from '../../app/App'
import { isSoundEnabled } from '../../audio/sound'
import { HABITATS, SPECIES } from './data'
import { EXTRA_MOVES } from './extra'
import { HABITS, SIGNATURE_MOVES } from './motion'

beforeEach(() => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
  Object.defineProperty(HTMLDialogElement.prototype, 'showModal', { configurable: true, value: function (this: HTMLDialogElement) { this.open = true } })
  Object.defineProperty(HTMLDialogElement.prototype, 'close', { configurable: true, value: function (this: HTMLDialogElement) { this.open = false } })
  localStorage.clear(); vi.spyOn(window, 'scrollTo').mockImplementation(() => {}) })
afterEach(() => {
  cleanup(); vi.restoreAllMocks()
  Reflect.deleteProperty(HTMLDialogElement.prototype, 'showModal')
  Reflect.deleteProperty(HTMLDialogElement.prototype, 'close')
})

const openLab = () => render(<MemoryRouter><VenomLabPlay /></MemoryRouter>)
const closePanel = () => {
  const close = screen.queryByRole('button', { name: /とじる/ })
  if (close) fireEvent.click(close)
}
const area = () => { closePanel(); return screen.getByRole('group', { name: 'かんさつエリア' }) }
const addButton = (name: string) => {
  closePanel()
  fireEvent.click(screen.getByRole('button', { name: /なかまを よぶ/ }))
  return screen.getByRole('button', { name })
}
const animalButtons = () => within(area()).getAllByRole('button')

describe('どくの いきものラボ', () => {
  test('optional panels close without losing selection and restore scrolling', () => {
    openLab()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    fireEvent.click(animalButtons()[0])
    expect(screen.getByRole('dialog', { name: 'いきものの かいせつ' })).toBeVisible()
    expect(document.body.style.overflow).toBe('hidden')
    fireEvent(screen.getByRole('dialog'), new Event('cancel', { cancelable: true }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(document.body.style.overflow).toBe('')
    fireEvent.click(screen.getByRole('button', { name: /▤ かいせつ/ }))
    expect(screen.getByRole('heading', { name: SPECIES[0].name })).toBeVisible()
    closePanel()
    closePanel()
    fireEvent.click(screen.getByRole('button', { name: /AREA 02/ }))
    expect(screen.getByRole('button', { name: /▤ かいせつ/ })).toBeDisabled()
  })

  test('observe, add another of the same species, remove one, and preserve each habitat', () => {
    openLab()
    expect(animalButtons()).toHaveLength(3)
    fireEvent.click(animalButtons()[0])
    expect(screen.getByRole('heading', { name: 'ヒョウモンダコのなかま' })).toBeVisible()
    expect(screen.getByLabelText('かんさつずかん 1 / 40')).toBeVisible()
    fireEvent.click(screen.getByText('くわしく しる'))
    fireEvent.click(screen.getByText('毒のひみつ・出典をみる'))
    expect(screen.getByRole('link', { name: /海洋科学研究所/ })).toHaveAttribute('href', SPECIES[0].source.url)
    fireEvent.click(addButton('ヒョウモンダコのなかまを ふやす'))
    expect(animalButtons()).toHaveLength(4)
    fireEvent.click(animalButtons()[3])
    expect(screen.getByLabelText('かんさつずかん 1 / 40')).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: /この1ぴきを もどす/ }))
    expect(animalButtons()).toHaveLength(3)
    closePanel()
    fireEvent.click(screen.getByRole('button', { name: /AREA 02 あめのもり/ }))
    expect(animalButtons().every(button => button.getAttribute('aria-label')?.includes('ガエル'))).toBe(true)
    fireEvent.click(addButton('モウドクフキヤガエルを ふやす'))
    closePanel()
    fireEvent.click(screen.getByRole('button', { name: /AREA 01 サンゴのうみ/ }))
    expect(animalButtons()).toHaveLength(3)
    closePanel()
    fireEvent.click(screen.getByRole('button', { name: /AREA 02 あめのもり/ }))
    expect(animalButtons()).toHaveLength(4)
  })

  test('tapping a creature shows its own signature move and everyday habit, which can be replayed', () => {
    openLab()
    closePanel()
    fireEvent.click(screen.getByRole('button', { name: /AREA 03 世界のさばく/ }))
    fireEvent.click(within(area()).getByRole('button', { name: /ニシダイヤガラガラヘビを かんさつ/ }))
    expect(screen.getByText(SIGNATURE_MOVES.rattlesnake)).toBeVisible()
    const replay = screen.getByRole('button', { name: 'ニシダイヤガラガラヘビの とくいわざを みる' })
    fireEvent.click(replay)
    expect(replay).toBeEnabled()
    // くらしの ようすも べつに みられる。
    expect(screen.getByText(HABITS.rattlesnake)).toBeVisible()
    const habit = screen.getByRole('button', { name: 'ニシダイヤガラガラヘビの くらしの ようすを みる' })
    fireEvent.click(habit)
    expect(habit).toBeEnabled()
    expect(screen.getByText(EXTRA_MOVES.rattlesnake.label)).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: 'ニシダイヤガラガラヘビの もうひとつの うごきを みる' }))
    fireEvent.click(within(area()).getByRole('button', { name: /アメリカドクトカゲを かんさつ/ }))
    expect(screen.getByText(SIGNATURE_MOVES.gila)).toBeVisible()
    expect(screen.getByText(HABITS.gila)).toBeVisible()
    expect(screen.queryByText(SIGNATURE_MOVES.rattlesnake)).not.toBeInTheDocument()
    expect(screen.queryByText(HABITS.rattlesnake)).not.toBeInTheDocument()
    // うごく いきものも、ふつうの ボタンとして えらべる。
    expect(within(area()).getAllByRole('button').every(button => button.tagName === 'BUTTON')).toBe(true)
  })

  test('capacity prevents adding, and removing the selected animal opens a place', () => {
    openLab()
    const add = addButton('ヒョウモンダコのなかまを ふやす')
    for (let i = 0; i < 8; i++) fireEvent.click(add)
    expect(animalButtons()).toHaveLength(9)
    expect(addButton('ヒョウモンダコのなかまを ふやす')).toBeDisabled()
    fireEvent.click(animalButtons()[0])
    fireEvent.click(screen.getByRole('button', { name: /この1ぴきを もどす/ }))
    const reopened = addButton('ヒョウモンダコのなかまを ふやす')
    expect(reopened).toBeEnabled()
    fireEvent.click(reopened)
    expect(animalButtons()).toHaveLength(9)
  })

  test('ranking explains its limits and opens the right habitat and facts', () => {
    openLab()
    closePanel()
    fireEvent.click(screen.getByRole('button', { name: /毒のつよさランキング/ }))
    expect(screen.getByText(/科学的な順位ではありません/)).toBeVisible()
    const entries = screen.getAllByRole('button', { name: /の かいせつをみる/ })
    expect(entries).toHaveLength(SPECIES.length)
    fireEvent.click(screen.getByRole('button', { name: 'アメリカドクトカゲの かいせつをみる' }))
    expect(screen.getByRole('heading', { name: '世界のさばく' })).toBeVisible()
    expect(screen.getByRole('heading', { name: 'アメリカドクトカゲ' })).toBeVisible()
    expect(screen.getByLabelText('かんさつずかん 1 / 40')).toBeVisible()
  })

  test('all eight habitats are available and each retains multiple resident kinds', () => {
    openLab()
    for (const habitat of HABITATS) {
      fireEvent.click(screen.getByRole('button', { name: `AREA ${habitat.number} ${habitat.name}` }))
      expect(animalButtons()).toHaveLength(3)
      expect(screen.getByRole('heading', { name: habitat.name })).toBeVisible()
    }
  })

  test('different snakes and repeated individuals can share the Japanese exhibit', () => {
    openLab()
    closePanel()
    fireEvent.click(screen.getByRole('button', { name: /AREA 04 日本のさとやま/ }))
    fireEvent.click(addButton('ニホンマムシを ふやす'))
    fireEvent.click(addButton('ヤマカガシを ふやす'))
    expect(within(area()).getAllByRole('button', { name: /ニホンマムシを かんさつ/ })).toHaveLength(2)
    expect(within(area()).getAllByRole('button', { name: /ヤマカガシを かんさつ/ })).toHaveLength(2)
    expect(animalButtons()).toHaveLength(5)
    for (const button of animalButtons()) fireEvent.click(button)
    expect(screen.getByText('「＋」で アカハライモリを よんでみよう')).toBeVisible()
  })

  test('ranking filters domestic animals and families, retaining filter on return', () => {
    openLab()
    closePanel()
    fireEvent.click(screen.getByRole('button', { name: /毒のつよさランキング/ }))
    fireEvent.click(screen.getByRole('button', { name: '日本にもいる17' }))
    expect(screen.getAllByRole('button', { name: /の かいせつをみる/ })).toHaveLength(17)
    expect(screen.queryByRole('button', { name: 'ブラックマンバの かいせつをみる' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'ヘビ21' }))
    expect(screen.getAllByRole('button', { name: /の かいせつをみる/ })).toHaveLength(21)
    fireEvent.click(screen.getByRole('button', { name: 'ガンガサヘビの かいせつをみる' }))
    expect(screen.getByRole('heading', { name: 'アジアのもり' })).toBeVisible()
    expect(screen.getByRole('heading', { name: 'ガンガサヘビ' })).toBeVisible()
    closePanel()
    fireEvent.click(screen.getByRole('button', { name: /毒のつよさランキング/ }))
    expect(screen.getByRole('button', { name: 'ヘビ21' })).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(screen.getByRole('button', { name: 'サソリ3' }))
    expect(screen.getAllByRole('button', { name: /の かいせつをみる/ })).toHaveLength(3)
  })

  test('existing discoveries survive expansion, and the last added species completes the notebook', () => {
    localStorage.setItem('venom-lab-observed-v1', JSON.stringify(SPECIES.slice(0, -1).map(s => s.id)))
    const view = openLab()
    expect(screen.getByLabelText('かんさつずかん 39 / 40')).toBeVisible()
    closePanel()
    fireEvent.click(screen.getByRole('button', { name: /AREA 08 アジアのもり/ }))
    expect(screen.queryByText('ずかん かんせい')).not.toBeInTheDocument()
    fireEvent.click(addButton('マングローブクサリヘビを ふやす'))
    fireEvent.click(within(area()).getByRole('button', { name: /マングローブクサリヘビを かんさつ/ }))
    expect(screen.getByRole('status')).toHaveTextContent('ずかん かんせい')
    view.unmount()
    openLab()
    expect(screen.getByLabelText('かんさつずかん 40 / 40')).toBeVisible()
  })

  test('empty exhibit can be repopulated, and pause and mute are controllable', () => {
    const view = openLab()
    for (let i = 0; i < 3; i++) {
      fireEvent.click(animalButtons()[0])
      fireEvent.click(screen.getByRole('button', { name: /この1ぴきを もどす/ }))
    }
    expect(within(area()).queryAllByRole('button')).toHaveLength(0)
    fireEvent.click(addButton('オニダルマオコゼを ふやす'))
    expect(animalButtons()).toHaveLength(1)
    fireEvent.click(screen.getByRole('button', { name: /とめてみる/ }))
    expect(area()).toHaveAttribute('data-paused', 'true')
    fireEvent.click(screen.getByRole('button', { name: /うごかす/ }))
    expect(area()).toHaveAttribute('data-paused', 'false')
    fireEvent.click(screen.getByRole('button', { name: 'おと' }))
    expect(isSoundEnabled()).toBe(false)
    view.unmount()
    expect(isSoundEnabled()).toBe(true)
  })

  test('damaged or unavailable storage does not prevent observation', () => {
    localStorage.setItem('venom-lab-observed-v1', '{broken')
    const view = openLab()
    expect(screen.getByLabelText('かんさつずかん 0 / 40')).toBeVisible()
    view.unmount()
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked') })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked') })
    openLab()
    fireEvent.click(animalButtons()[0])
    expect(screen.getByLabelText('かんさつずかん 1 / 40')).toBeVisible()
  })

  test('direct route has one back button and returns to the home catalog', async () => {
    render(<MemoryRouter initialEntries={['/games/venom-lab']}><App /></MemoryRouter>)
    expect(await screen.findByRole('heading', { name: 'どくの いきものラボ' })).toBeVisible()
    expect(screen.getAllByRole('button', { name: 'もどる' })).toHaveLength(1)
    fireEvent.click(screen.getByRole('button', { name: 'もどる' }))
    expect(await screen.findByRole('heading', { name: 'こどもミニゲーム' })).toBeVisible()
    expect(screen.getByRole('link', { name: 'どくの いきものラボ' })).toHaveAttribute('href', '/games/venom-lab')
  })
})
