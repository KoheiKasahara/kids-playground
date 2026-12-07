import { act, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { isSoundEnabled } from '../../audio/sound'
import { GAME_CATALOG } from '../gameCatalog'
import { ToolIcon, TileArt, TownPreview } from './PartArt'
import { isBuildingTool, isGroundTool, PARTS, type TilePart } from './parts'
import { createMapTown, createTown, findMap, MAPS, type MapId } from './maps'
import { LEGACY_SAVE_KEY, readSlot, saveStamp, slotKey } from './saves'
import { applyTool, CENTER_INDEX, COLS, createEmptyTown, encodeTown, populationOf } from './town'
import { createWorld } from './worlds'
import { playTownSound } from './sounds'
import { createTownScene, type TownSceneCallbacks, type VehicleCounts } from './three/townScene'
import TownBuilderPlay from './TownBuilderPlay'

vi.mock('./sounds', async (importOriginal) => ({ ...await importOriginal<typeof import('./sounds')>(), playTownSound: vi.fn() }))

// 3D は WebGL を つかうので、がめんの テストでは うごきを まねる ものに かえる。
const scene3d = vi.hoisted(() => ({
  counts: { car: 2, train: 1 } as VehicleCounts,
  fail: false,
  callbacks: null as TownSceneCallbacks | null,
  handle: {
    setNight: () => {}, setWeather: () => {}, fireworks: () => true, setTour: () => {}, turn: () => {}, zoom: () => {}, ride: () => true, land: () => {}, dispose: () => {},
  } as Record<string, (...args: never[]) => unknown>,
}))
vi.mock('./three/townScene', () => ({
  createTownScene: vi.fn((_host: HTMLDivElement, _town: unknown, _night: boolean, callbacks: TownSceneCallbacks) => {
    scene3d.callbacks = callbacks
    if (scene3d.fail) callbacks.error()
    else callbacks.ready(scene3d.counts)
    return scene3d.handle
  }),
}))

// jsdom は canvas に かけないので、ちずに かいた いろを おぼえる にせものを わたす。
const painted: string[] = []
const fakeContext = { fillStyle: '', fillRect() { painted.push(this.fillStyle) } }

beforeEach(() => {
  painted.length = 0
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(fakeContext as unknown as CanvasRenderingContext2D)
  localStorage.clear()
  vi.mocked(playTownSound).mockClear()
  vi.mocked(createTownScene).mockClear()
  scene3d.fail = false
  for (const key of Object.keys(scene3d.handle)) scene3d.handle[key] = vi.fn(key === 'ride' || key === 'fireworks' ? () => true : () => {})
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

function mount() {
  return render(<MemoryRouter><TownBuilderPlay /></MemoryRouter>)
}

const tile = (name: string) => screen.getByRole('button', { name })
const mapName = (id: MapId) => MAPS.find((map) => map.id === id)!.name
const ROWS_TO_EDGE = 26
/** 1から かぞえた れつ・ぎょうの マス（がめんの なまえと おなじ かぞえかた）。 */
const at = (col: number, row: number) => (row - 1) * COLS + col - 1
const mapTiles = (container: HTMLElement) => [...container.querySelectorAll<HTMLElement>('[data-index]')]

/** ちずを えらぶ がめんから その ちずを ひらく。 */
async function open(user: ReturnType<typeof userEvent.setup>, id: MapId) {
  await user.click(screen.getByRole('button', { name: new RegExp(`^${mapName(id)}`) }))
  expect(screen.getByRole('group', { name: /まちの ちず/ })).toBeInTheDocument()
}

it('is listed in the menu and starts on a map choice with a big card for every map and world', async () => {
  const user = userEvent.setup()
  const entry = GAME_CATALOG.find((game) => game.id === 'town-builder')
  expect(entry).toBeDefined()
  mount()
  expect(screen.getByRole('heading', { name: entry?.title })).toBeInTheDocument()
  expect(screen.queryByRole('group', { name: /まちの ちず/ })).not.toBeInTheDocument()
  const list = screen.getByRole('list', { name: 'どの まちで あそぶ？' })
  const choices = within(list).getAllByRole('button')
  expect(choices).toHaveLength(MAPS.length)
  expect(choices[0]).toHaveAccessibleName('はじめの まち')
  expect(choices[1]).toHaveAccessibleName('まっさら')
  for (const map of MAPS) expect(within(list).getByRole('button', { name: map.name })).toBeInTheDocument()
  // てがきの ちずも、たねから つくる せかいも ならぶ。
  expect(within(list).getByRole('button', { name: 'うみべの まち' })).toBeInTheDocument()
  expect(within(list).getByRole('button', { name: 'さばくの オアシス' })).toBeInTheDocument()

  await open(user, 'seaside')
  expect(screen.getByRole('heading', { name: /うみべの まち/ })).toBeInTheDocument()
  expect(playTownSound).toHaveBeenLastCalledWith('view')
  // ひらいたら ひろい ちずの まんなかの マスに フォーカスが ある。
  expect(document.activeElement).toHaveAttribute('data-index', String(CENTER_INDEX))
})

it('recalls the last part in each category, including after erasing', async () => {
  const user = userEvent.setup()
  mount()
  await open(user, 'empty')
  const button = (name: string) => screen.getByRole('button', { name })
  await user.click(button('あおい おうち'))
  await user.click(button('みちと じめん'))
  await user.click(button('せんろ'))
  await user.click(button('おうち'))
  expect(button('あおい おうち')).toHaveAttribute('aria-pressed', 'true')
  await user.click(button('けす'))
  await user.click(button('みちと じめん'))
  expect(button('せんろ')).toHaveAttribute('aria-pressed', 'true')
})

it('keeps the chosen time of day while switching maps', async () => {
  const user = userEvent.setup()
  mount()
  await open(user, 'empty')
  const click = (name: string) => user.click(screen.getByRole('button', { name }))
  await click('よるに する')
  await click('ちずを えらぶ')
  await open(user, 'marina')
  expect(screen.getByRole('button', { name: 'ひるに する' })).toHaveAttribute('aria-pressed', 'true')
  await click('ひるに する')
  await click('ちずを えらぶ')
  await open(user, 'empty')
  expect(screen.getByRole('button', { name: 'よるに する' })).toHaveAttribute('aria-pressed', 'false')
})

it('moves from each search field to its first match with ArrowDown', async () => {
  const user = userEvent.setup()
  mount()
  const maps = screen.getByRole('searchbox')
  await user.click(maps)
  fireEvent.change(maps, { target: { value: 'まち' } })
  await user.keyboard('{ArrowDown}')
  expect(within(screen.getByRole('list')).getAllByRole('button')[0]).toHaveFocus()
  await user.keyboard('{Escape}')
  expect(maps).toHaveFocus()
  expect(maps).toHaveValue('まち')
  await user.keyboard('{ArrowDown}{Enter}')
  const parts = screen.getByRole('searchbox', { name: 'パーツを さがす' })
  await user.click(parts)
  fireEvent.change(parts, { target: { value: 'や' } })
  fireEvent.keyDown(parts, { key: 'ArrowDown', isComposing: true })
  expect(parts).toHaveFocus()
  await user.keyboard('{ArrowDown}')
  const matches = within(screen.getByRole('group', { name: 'さがした パーツ' })).getAllByRole('button')
  expect(matches[0]).toHaveFocus()
  await user.keyboard('{ArrowDown}')
  expect(matches[1]).toHaveFocus()
  await user.keyboard('{ArrowUp}{ArrowUp}')
  expect(parts).toHaveFocus()
  await user.keyboard('{ArrowDown}')
  await user.keyboard('{Escape}')
  expect(parts).toHaveFocus()
  expect(parts).toHaveValue('や')
})

it('confirms a unique palette result with Enter after IME composition and places it on the map', async () => {
  const user = userEvent.setup()
  mount()
  await open(user, 'empty')
  const search = screen.getByRole('searchbox', { name: 'パーツを さがす' })
  await user.click(search)
  fireEvent.change(search, { target: { value: 'みちしるべ' } })
  fireEvent.keyDown(search, { key: 'Enter', isComposing: true })
  expect(search).toHaveFocus()
  await user.keyboard('{Enter}')
  expect(tile('25-25 くさはら')).toHaveFocus()
  await user.keyboard('{Enter}')
  expect(tile('25-25 みちしるべ')).toHaveFocus()
})

it('selects a part by kana across categories and keeps it selected after clearing the search', async () => {
  const user = userEvent.setup()
  mount()
  await open(user, 'empty')
  const search = screen.getByRole('searchbox', { name: 'パーツを さがす' })
  fireEvent.change(search, { target: { value: 'ヤオヤ' } })
  const stall = screen.getByRole('button', { name: 'やおやの やたい' })
  await user.click(stall)
  await user.clear(search)
  expect(screen.getByRole('button', { name: 'やおやの やたい' })).toHaveAttribute('aria-pressed', 'true')
})

it('puts an exact kana match first among partial palette search results', async () => {
  const user = userEvent.setup()
  mount()
  await open(user, 'empty')
  const search = screen.getByRole('searchbox', { name: 'パーツを さがす' })
  fireEvent.change(search, { target: { value: 'べんち' } })
  const results = within(screen.getByRole('group', { name: 'さがした パーツ' }))
  expect(results.getAllByRole('button')[0]).toHaveAccessibleName('ベンチ')
  expect(results.getByRole('button', { name: 'えきの まちあいベンチ' })).toBeInTheDocument()
  fireEvent.keyDown(search, { key: 'ArrowDown' })
  expect(results.getByRole('button', { name: 'ベンチ' })).toHaveFocus()
  await user.click(search)
  fireEvent.keyDown(search, { key: 'Enter', isComposing: true })
  expect(search).toHaveValue('べんち')
  await user.keyboard('{Enter}')
  expect(screen.getByRole('button', { name: 'ベンチ' })).toHaveAttribute('aria-pressed', 'true')
  expect(search).toHaveValue('')
})

it('finds all three boarding places by kana or kanji', async () => {
  const user = userEvent.setup()
  mount()
  await open(user, 'empty')
  const search = screen.getByRole('searchbox', { name: 'パーツを さがす' })
  for (const query of ['ノリバ', '乗り場', '乗場']) {
    fireEvent.change(search, { target: { value: query } })
    const results = within(screen.getByRole('group', { name: 'さがした パーツ' }))
    expect(results.getAllByRole('button')).toHaveLength(3)
    for (const label of ['えき', 'バスてい', 'タクシーのりば']) {
      expect(results.getByRole('button', { name: label })).toBeInTheDocument()
    }
  }
})

it('finds station equipment in saves and the palette using kanji or kana', async () => {
  const town = createEmptyTown()
  localStorage.setItem(slotKey('empty'), encodeTown([{ ground: 'grass', part: 'ticket-gate' }, ...town.slice(1)]))
  const user = userEvent.setup()
  mount()
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'まっさら 駅' } })
  await user.click(screen.getByRole('button', { name: 'まっさら・つづきから' }))
  const search = screen.getByRole('searchbox', { name: 'パーツを さがす' })
  fireEvent.change(search, { target: { value: 'エキ' } })
  const results = within(screen.getByRole('group', { name: 'さがした パーツ' }))
  expect(results.getByRole('button', { name: 'えきべんやさん' })).toBeInTheDocument()
  expect(results.getByRole('button', { name: 'えきの スタンプだい' })).toBeInTheDocument()
  expect(results.getByRole('button', { name: 'わすれものばこ' })).toBeInTheDocument()
  expect(results.getByRole('button', { name: 'かいさつぐち' })).toBeInTheDocument()
  fireEvent.change(search, { target: { value: '駅 きっぷ' } })
  expect(results.getByRole('button', { name: 'きっぷの けんばいき' })).toBeInTheDocument()
})

it('finds playable music parts and a saved town with a street piano', async () => {
  const town = applyTool(createEmptyTown(), CENTER_INDEX, 'street-piano')
  localStorage.setItem(slotKey('empty'), encodeTown(town))
  const user = userEvent.setup()
  mount()
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'まっさら 音楽' } })
  await user.click(screen.getByRole('button', { name: 'まっさら・つづきから' }))
  fireEvent.change(screen.getByRole('searchbox', { name: 'パーツを さがす' }), { target: { value: 'オンガク' } })
  const results = within(screen.getByRole('group', { name: 'さがした パーツ' }))
  expect(results.getByRole('button', { name: 'ストリートピアノ' })).toBeInTheDocument()
  expect(results.getByRole('button', { name: 'がっきやさん' })).toBeInTheDocument()
})

it('finds the festival lantern, drum and shaved ice by the festival theme', async () => {
  const user = userEvent.setup()
  mount()
  await open(user, 'summer-festival')
  const search = screen.getByRole('searchbox', { name: 'パーツを さがす' })
  fireEvent.change(search, { target: { value: 'おまつり' } })
  const results = within(screen.getByRole('group', { name: 'さがした パーツ' }))
  for (const name of ['まつりの ちょうちん', 'たいこ', 'かきごおりやさん', 'りんごあめやさん', 'ヨーヨーつり', 'えまかけ']) {
    expect(results.getByRole('button', { name })).toBeInTheDocument()
  }
  fireEvent.change(search, { target: { value: '夏祭り 音楽' } })
  expect(results.getByRole('button', { name: 'たいこ' })).toBeInTheDocument()
  expect(results.queryByRole('button', { name: 'ストリートピアノ' })).not.toBeInTheDocument()
})

it('finds a saved campsite and its gear by the camp theme', async () => {
  const town = createEmptyTown()
  localStorage.setItem(slotKey('empty'), encodeTown([{ ground: 'grass', part: 'bedroll' }, ...town.slice(1)]))
  const user = userEvent.setup()
  mount()
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'キャンプ まっさら' } })
  await user.click(screen.getByRole('button', { name: 'まっさら・つづきから' }))
  const search = screen.getByRole('searchbox', { name: 'パーツを さがす' })
  fireEvent.change(search, { target: { value: 'きゃんぷ' } })
  const results = within(screen.getByRole('group', { name: 'さがした パーツ' }))
  expect(results.getByRole('button', { name: 'テント' })).toBeInTheDocument()
  expect(results.getByRole('button', { name: 'まるめた ねぶくろ' })).toBeInTheDocument()
})

it('finds saved harbors by their docks and filters harbor parts by water', async () => {
  const town = [...createEmptyTown()]
  town[CENTER_INDEX] = { ground: 'water', part: 'floating-dock' }
  localStorage.setItem(slotKey('empty'), encodeTown(town))
  const user = userEvent.setup()
  mount()
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'まっさら 港' } })
  await user.click(screen.getByRole('button', { name: 'まっさら・つづきから' }))
  const search = screen.getByRole('searchbox', { name: 'パーツを さがす' })
  fireEvent.change(search, { target: { value: 'ミナト' } })
  const results = within(screen.getByRole('group', { name: 'さがした パーツ' }))
  for (const name of ['うきさんばし', 'ヨット', 'うみの ブイ', 'きゅうめい うきわスタンド', 'みなとの かね', 'とうだい']) {
    expect(results.getByRole('button', { name })).toBeInTheDocument()
  }
  fireEvent.change(search, { target: { value: '港 水辺' } })
  expect(results.getByRole('button', { name: 'うきさんばし' })).toBeInTheDocument()
  expect(results.queryByRole('button', { name: 'とうだい' })).not.toBeInTheDocument()
})

it('finds beach equipment by seaside keywords and preserves waterside matches', async () => {
  const user = userEvent.setup()
  mount()
  await open(user, 'beach')
  const search = screen.getByRole('searchbox', { name: 'パーツを さがす' })
  fireEvent.change(search, { target: { value: '海辺' } })
  const results = within(screen.getByRole('group', { name: 'さがした パーツ' }))
  for (const name of ['バケツと スコップ', 'かいがら', 'すなの おしろ', 'しましまの ふきながし']) {
    expect(results.getByRole('button', { name })).toBeInTheDocument()
  }
  fireEvent.change(search, { target: { value: 'ウミベ 水辺' } })
  expect(results.getByRole('button', { name: 'ビーチボール' })).toBeInTheDocument()
  expect(results.queryByRole('button', { name: 'すなの おしろ' })).not.toBeInTheDocument()
})

it('finds water parts by waterside keywords across categories', async () => {
  const user = userEvent.setup()
  mount()
  await open(user, 'empty')
  const search = screen.getByRole('searchbox', { name: 'パーツを さがす' })
  fireEvent.change(search, { target: { value: 'ミズベ' } })
  const matches = within(screen.getByRole('group', { name: 'さがした パーツ' }))
  expect(matches.getByRole('button', { name: 'かめ' })).toBeInTheDocument()
  expect(matches.getByRole('button', { name: 'とんぼ' })).toBeInTheDocument()
  fireEvent.change(search, { target: { value: '水辺 すいれん' } })
  expect(matches.getAllByRole('button')).toHaveLength(1)
  expect(matches.getByRole('button', { name: 'すいれん' })).toBeInTheDocument()
})

it('finds a part by multiple kana words in either order', async () => {
  const user = userEvent.setup()
  mount()
  await open(user, 'empty')
  const search = screen.getByRole('searchbox', { name: 'パーツを さがす' })
  fireEvent.change(search, { target: { value: 'キバコ　にんじん' } })
  expect(screen.getByRole('button', { name: 'にんじんの きばこ' })).toHaveTextContent('にんじんの きばこ')
  fireEvent.change(search, { target: { value: 'リンゴ　おみせ' } })
  const matches = within(screen.getByRole('group', { name: 'さがした パーツ' }))
  expect(matches.getByRole('button', { name: 'りんごジュースやさん' })).toBeInTheDocument()
  expect(matches.queryByRole('button', { name: 'りんごの かんばん' })).not.toBeInTheDocument()
  fireEvent.change(search, { target: { value: 'まちの たてもの りんご' } })
  expect(matches.getByRole('button', { name: 'りんごの かんばん' })).toBeInTheDocument()
  fireEvent.change(search, { target: { value: 'きばこ ミルク' } })
  expect(screen.getByText('あてはまる パーツが ないよ')).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'パーツの いちらんに もどる' }))
  expect(search).toHaveValue('')
  expect(search).toHaveFocus()
  expect(screen.getByRole('button', { name: 'あかい おうち' })).toHaveAttribute('aria-pressed', 'true')
})

it('opens an exact map name even when other maps match its search words', async () => {
  const user = userEvent.setup()
  mount()
  const search = screen.getByRole('searchbox')
  await user.click(search)
  fireEvent.change(search, { target: { value: 'フンスイ　コウエン' } })
  const cards = within(screen.getByRole('list')).getAllByRole('button')
  expect(cards.length).toBeGreaterThan(1)
  expect(cards[0]).toHaveAccessibleName('ふんすい こうえん')
  fireEvent.keyDown(search, { key: 'Enter', isComposing: true })
  expect(search).toHaveFocus()
  await user.keyboard('{Enter}')
  expect(screen.getByRole('button', { name: 'ちずを えらぶ' })).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'ちずを えらぶ' }))
  expect(screen.getByRole('button', { name: 'ふんすい こうえん' })).toHaveFocus()
})

it('finds waterside maps from the parts in each preview or save', () => {
  const town = createEmptyTown()
  localStorage.setItem(slotKey('empty'), encodeTown([{ ground: 'water', part: 'frog' }, ...town.slice(1)]))
  localStorage.setItem(slotKey('marina'), encodeTown(createEmptyTown()))
  mount()
  const search = screen.getByRole('searchbox')
  fireEvent.change(search, { target: { value: 'ミズベ' } })
  expect(screen.getByRole('button', { name: 'かもの いる いけ' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'まっさら・つづきから' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: findMap('marina')!.name + '・つづきから' })).toBeNull()
  fireEvent.change(search, { target: { value: 'まっさら 水辺' } })
  expect(screen.getByRole('button', { name: 'まっさら・つづきから' })).toBeInTheDocument()
})

it('searches the terrain of saved maps even on tiles without parts', () => {
  const town = createEmptyTown().map((tile) => ({ ...tile, ground: 'snow' as const }))
  localStorage.setItem(slotKey('empty'), encodeTown(town))
  mount()
  const search = screen.getByRole('searchbox')
  fireEvent.change(search, { target: { value: 'まっさら ユキ' } })
  expect(screen.getByRole('button', { name: 'まっさら・つづきから' })).toBeInTheDocument()
  fireEvent.change(search, { target: { value: 'まっさら くさはら' } })
  expect(screen.getByRole('status')).toHaveTextContent('あてはまる ちずが ないよ')
})

it('searches map names across kana and spaces and combines search with saved maps', async () => {
  localStorage.setItem(slotKey('marina'), encodeTown(createMapTown('marina')))
  const user = userEvent.setup()
  mount()
  const search = screen.getByRole('searchbox')
  for (const value of ['テッキョウ', 'すいしゃごや', 'すいしゃごや　テッキョウ']) {
    fireEvent.change(search, { target: { value } })
    expect(screen.getByRole('button', { name: 'すいしゃの かわぞい' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'まっさら' })).toBeNull()
  }
  fireEvent.change(search, { target: { value: 'にんじん ミルク' } })
  expect(screen.getByRole('button', { name: 'やさいの しゅうかくむら' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'すいしゃの かわぞい' })).toBeNull()
  fireEvent.change(search, { target: { value: '　よっと ' } })
  expect(screen.getByRole('button', { name: 'ヨットハーバー・つづきから' })).toBeInTheDocument()
  await user.click(screen.getByRole('checkbox'))
  await user.click(search)
  fireEvent.keyDown(search, { key: 'Enter', isComposing: true })
  expect(search).toHaveFocus()
  await user.keyboard('{Enter}')
  await user.click(screen.getByRole('button', { name: 'ちずを えらぶ' }))
  const restoredSearch = screen.getByRole('searchbox')
  expect(restoredSearch).toHaveValue('　よっと ')
  expect(screen.getByRole('checkbox')).toBeChecked()
  expect(screen.getByRole('button', { name: 'ヨットハーバー・つづきから' })).toHaveFocus()
  fireEvent.change(restoredSearch, { target: { value: 'きゃんぷ' } })
  expect(screen.getByRole('status')).toHaveTextContent('あてはまる ちずが ないよ')
  await user.click(screen.getByRole('checkbox'))
  expect(screen.getByRole('button', { name: 'ほしぞらキャンプじょう' })).toBeInTheDocument()
  await user.click(screen.getByRole('checkbox'))
  await user.click(screen.getByRole('button', { name: 'つづきの まちを みる' }))
  expect(restoredSearch).toHaveFocus()
  expect(restoredSearch).toHaveValue('')
  expect(screen.getByRole('checkbox')).toBeChecked()
  expect(within(screen.getByRole('list')).getAllByRole('button')).toHaveLength(1)
  fireEvent.change(restoredSearch, { target: { value: 'きゃんぷ' } })
  await user.click(screen.getByRole('button', { name: 'すべての ちずを みる' }))
  expect(restoredSearch).toHaveFocus()
  expect(restoredSearch).toHaveValue('')
  expect(screen.getByRole('checkbox')).not.toBeChecked()
  expect(within(screen.getByRole('list')).getAllByRole('button')).toHaveLength(MAPS.length)
})

it('filters map cards to saved towns and restores the full list', async () => {
  const user = userEvent.setup()
  mount()
  expect(screen.queryByRole('checkbox', { name: /つづきの まちだけ/ })).toBeNull()
  await open(user, 'empty')
  await user.click(tile('22-22 くさはら'))
  await user.click(screen.getByRole('button', { name: 'ちずを えらぶ' }))
  const filter = screen.getByRole('checkbox', { name: 'つづきの まちだけ（1）' })
  const list = within(screen.getByRole('list', { name: 'どの まちで あそぶ？' }))
  await user.click(filter)
  expect(list.getAllByRole('button')).toEqual([list.getByRole('button', { name: 'まっさら・つづきから' })])
  await user.click(filter)
  expect(list.getAllByRole('button')).toHaveLength(MAPS.length)
})

it('opens a world in the village at the middle of the wide map and draws only the tiles around it', async () => {
  const user = userEvent.setup()
  const { container } = mount()
  await open(user, 'world-river')
  expect(screen.getByRole('img', { name: 'むら・8にん' })).toBeInTheDocument()
  expect(tile('25-25 みち')).toHaveAttribute('tabindex', '0')
  expect(tile('21-24 あかい おうち')).toBeInTheDocument()
  expect(tile('23-24 あおい おうち')).toBeInTheDocument()
  // ひろい ちずの うち、みえて いる あたり だけを えがく（うごきを かるく する）。
  const drawn = mapTiles(container)
  expect(drawn.length).toBeGreaterThan(100)
  expect(drawn.length).toBeLessThan(COLS * COLS / 8)
  expect(screen.queryByRole('button', { name: /^1-1 / })).not.toBeInTheDocument()
  expect(tile('25-25 みち').style.gridColumn).toBe('25')
  expect(tile('25-25 みち').style.gridRow).toBe('25')
})

it('places houses, connects them with roads, grows the town, undoes and autosaves per map', async () => {
  const user = userEvent.setup()
  mount()
  await open(user, 'empty')
  expect(screen.getByRole('img', { name: 'はらっぱ・0にん' })).toBeInTheDocument()
  // まっさらでも さいしょから ちいさな せんろの わを でんしゃが はしる。
  expect(document.querySelectorAll('[data-kind="train"]').length).toBeGreaterThan(0)

  // さいしょは あかい おうちが えらばれて いる。
  expect(screen.getByRole('button', { name: 'あかい おうち' })).toHaveAttribute('aria-pressed', 'true')
  await user.click(tile('22-22 くさはら'))
  expect(tile('22-22 あかい おうち・みちが ほしい')).toBeInTheDocument()
  expect(screen.getByRole('img', { name: 'はらっぱ・0にん' })).toBeInTheDocument()
  expect(playTownSound).toHaveBeenLastCalledWith('build')

  await user.click(screen.getByRole('button', { name: 'みちと じめん' }))
  expect(screen.getByRole('button', { name: 'みち' })).toHaveAttribute('aria-pressed', 'true')
  await user.click(tile('22-23 くさはら'))
  expect(tile('22-22 あかい おうち')).toBeInTheDocument()
  expect(screen.getByRole('img', { name: 'むら・4にん' })).toBeInTheDocument()
  // はじめて ひとが すむと「むら」に なった おいわい。
  expect(screen.getByText('むらに なった！')).toBeInTheDocument()
  expect(playTownSound).toHaveBeenLastCalledWith('grow')
  expect(readSlot('empty')?.[at(22, 22)]).toEqual({ ground: 'grass', part: 'house' })
  expect(readSlot('starter')).toBeNull()

  await user.click(screen.getByRole('button', { name: 'ひとつ もどす' }))
  expect(tile('22-22 あかい おうち・みちが ほしい')).toBeInTheDocument()
  expect(readSlot('empty')?.[at(22, 23)]).toEqual({ ground: 'grass', part: null })
  await user.click(screen.getByRole('button', { name: 'ひとつ もどす' }))
  expect(tile('22-22 くさはら')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'ひとつ もどす' })).toBeDisabled()
  const redo = screen.getByRole('button', { name: 'ひとつ すすむ' })
  await user.click(redo)
  expect(tile('22-22 あかい おうち・みちが ほしい')).toBeInTheDocument()
  expect(readSlot('empty')?.[at(22, 22)]?.part).toBe('house')
  await user.click(tile('22-21 くさはら'))
  expect(redo).toBeDisabled()
})

it('samples a crossing as a road without changing the original tile', async () => {
  const user = userEvent.setup()
  const index = at(22, 22)
  localStorage.setItem(slotKey('empty'), encodeTown(applyTool(applyTool(createEmptyTown(), index, 'rail'), index, 'road')))
  mount()
  await open(user, 'empty')
  await user.click(screen.getByRole('button', { name: 'パーツを まねする' }))
  await user.click(tile('22-22 ふみきり'))
  expect(screen.getByRole('button', { name: 'みちを ひく' })).toHaveFocus()
  await user.tab()
  expect(screen.getByRole('button', { name: 'せんろを ひく' })).toHaveFocus()
  await user.keyboard('{Escape}')
  expect(tile('22-22 ふみきり')).toHaveFocus()
  expect(screen.queryByRole('group', { name: 'ふみきりの どうぐ' })).not.toBeInTheDocument()
  await user.keyboard('{Enter}{Enter}')
  expect(screen.getByRole('button', { name: 'みち' })).toHaveAttribute('aria-pressed', 'true')
  await user.click(tile('22-23 くさはら'))
  expect(readSlot('empty')?.[at(22, 23)].part).toBe('road')
  expect(readSlot('empty')?.[index].part).toBe('crossing')
})

it('samples grass and restores a grassy road from a bridge', async () => {
  const user = userEvent.setup()
  const bridge = applyTool(applyTool(createEmptyTown(), at(22, 22), 'water'), at(22, 22), 'road')
  localStorage.setItem(slotKey('empty'), encodeTown(bridge))
  mount()
  await open(user, 'empty')
  await user.click(screen.getByRole('button', { name: 'パーツを まねする' }))
  await user.click(tile('22-23 くさはら'))
  expect(screen.getByRole('button', { name: 'くさはら' })).toHaveAttribute('aria-pressed', 'true')
  await user.click(screen.getByRole('button', { name: /^22-22 / }))
  expect(readSlot('empty')?.[at(22, 22)]).toEqual({ ground: 'grass', part: 'road' })
})

it.each([['みず', 'water'], ['みち', 'road'], ['せんろ', 'rail'], ['ゆき', 'snow'], ['すな', 'sand']])(
  'samples %s from the map and places it on another tile', async (label, id) => {
    const user = userEvent.setup()
    mount()
    await open(user, 'empty')
    const button = (name: string) => screen.getByRole('button', { name })
    await user.click(button('みちと じめん'))
    await user.click(button(label))
    await user.click(tile('22-22 くさはら'))
    await user.click(button('おうち'))
    await user.click(button('パーツを まねする'))
    await user.click(screen.getByRole('button', { name: /^22-22 / }))
    expect(button(label)).toHaveAttribute('aria-pressed', 'true')
    await user.click(tile('22-23 くさはら'))
    const placed = readSlot('empty')?.[at(22, 23)]
    expect(placed?.part ?? placed?.ground).toBe(id)
  },
)

it('chooses small, big or extra big buildings, and keeps roads and ground one tile', async () => {
  const user = userEvent.setup()
  mount()
  await open(user, 'empty')
  const sizes = screen.getByRole('group', { name: 'おおきさ' })
  expect(within(sizes).getByRole('button', { name: /ちいさい/ })).toHaveAttribute('aria-pressed', 'true')

  await user.click(within(sizes).getByRole('button', { name: /おおきい/ }))
  expect(playTownSound).toHaveBeenLastCalledWith('select')
  expect(screen.getByRole('group', { name: /おおきい あかい おうちを おく/ })).toBeInTheDocument()
  await user.click(tile('22-22 くさはら'))
  for (const name of ['22-22', '23-22', '22-23', '23-23']) expect(screen.getByRole('button', { name: new RegExp(`^${name} おおきい あかい おうち`) })).toBeInTheDocument()
  expect(readSlot('empty')?.[at(23, 23)]).toEqual({ ground: 'grass', part: 'house', anchor: at(22, 22), scale: 2 })

  await user.click(screen.getByRole('button', { name: 'みちと じめん' }))
  await user.click(screen.getByRole('button', { name: 'パーツを まねする' }))
  await user.click(screen.getByRole('button', { name: /^23-23 おおきい あかい おうち/ }))
  expect(screen.getByRole('button', { name: 'あかい おうち' })).toHaveAttribute('aria-pressed', 'true')
  expect(within(sizes).getByRole('button', { name: /おおきい/ })).toHaveAttribute('aria-pressed', 'true')
  expect(screen.getByRole('button', { name: 'パーツを まねする' })).toHaveAttribute('aria-pressed', 'false')

  // とくだいの いえを となりに おくと、かさなる いえは まるごと どく。
  await user.click(within(sizes).getByRole('button', { name: /とくだい/ }))
  await user.click(screen.getByRole('button', { name: /^23-22 おおきい/ }))
  expect(screen.getAllByRole('button', { name: /とくだい あかい おうち/ })).toHaveLength(9)
  expect(screen.queryAllByRole('button', { name: /おおきい あかい おうち/ })).toHaveLength(0)

  // スタジアムは とくだいに できないので、おおきい（4×4）で おく。
  await user.click(screen.getByRole('button', { name: 'たのしい ところ' }))
  await user.click(screen.getByRole('button', { name: 'スタジアム' }))
  expect(within(sizes).getByRole('button', { name: /とくだい/ })).toBeDisabled()
  expect(within(sizes).getByRole('button', { name: /おおきい/ })).toHaveAttribute('aria-pressed', 'true')
  await user.click(tile('20-25 くさはら'))
  expect(screen.getAllByRole('button', { name: /おおきい スタジアム/ })).toHaveLength(16)

  // けすと まるごと きえる。
  await user.click(screen.getByRole('button', { name: 'けす' }))
  expect(within(sizes).getByRole('button', { name: /おおきい/ })).toBeDisabled()
  await user.click(screen.getAllByRole('button', { name: /おおきい スタジアム/ })[5])
  expect(screen.queryAllByRole('button', { name: /おおきい スタジアム/ })).toHaveLength(0)

  // みちや じめんは おおきさを えらべない。
  await user.click(screen.getByRole('button', { name: 'みちと じめん' }))
  expect(within(sizes).getByRole('button', { name: /ちいさい/ })).toBeDisabled()
  await user.click(tile('21-20 くさはら'))
  expect(tile('21-20 みち')).toBeInTheDocument()
  expect(tile('21-21 くさはら')).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'すな' }))
  expect(within(sizes).getByRole('button', { name: /ちいさい/ })).toBeDisabled()
})

it('celebrates once each time the town reaches a bigger size', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
  mount()
  await open(user, 'empty')
  await user.click(screen.getByRole('button', { name: 'みちと じめん' }))
  await user.click(tile('22-24 くさはら'))
  expect(playTownSound).toHaveBeenLastCalledWith('road')
  await user.click(tile('23-24 くさはら'))
  await user.click(screen.getByRole('button', { name: 'おうち' }))
  await user.click(screen.getByRole('button', { name: 'タワーマンション' }))
  await user.click(tile('22-25 くさはら'))
  expect(screen.getByRole('img', { name: 'まち・30にん' })).toBeInTheDocument()
  expect(screen.getByText('まちに なった！')).toBeInTheDocument()
  expect(playTownSound).toHaveBeenLastCalledWith('grow')
  act(() => { vi.advanceTimersByTime(3000) })
  expect(screen.queryByText('まちに なった！')).not.toBeInTheDocument()

  // いちど とどいた おおきさは、けして また たてても おいわい しない。
  await user.click(screen.getByRole('button', { name: 'ひとつ もどす' }))
  await user.click(tile('22-25 くさはら'))
  expect(screen.queryByText('まちに なった！')).not.toBeInTheDocument()
  await user.click(tile('23-25 くさはら'))
  expect(screen.getByText('としに なった！')).toBeInTheDocument()
})

it('erases buildings with the bulldozer, builds bridges and crossings, and lays sand and snow', async () => {
  const user = userEvent.setup()
  mount()
  await open(user, 'world-river')
  await user.click(screen.getByRole('button', { name: 'けす' }))
  expect(screen.getByRole('button', { name: 'けす' })).toHaveAttribute('aria-pressed', 'true')
  await user.click(tile('21-24 あかい おうち'))
  expect(tile('21-24 くさはら')).toBeInTheDocument()
  expect(screen.getByRole('img', { name: 'むら・4にん' })).toBeInTheDocument()
  expect(playTownSound).toHaveBeenLastCalledWith('erase')
  // なにも ない ところを けしても かわらない。
  vi.mocked(playTownSound).mockClear()
  await user.click(tile('21-24 くさはら'))
  expect(playTownSound).not.toHaveBeenCalled()

  await user.click(screen.getByRole('button', { name: 'みちと じめん' }))
  await user.click(screen.getByRole('button', { name: 'みず' }))
  await user.click(tile('27-25 みち'))
  expect(tile('27-25 みちの はし')).toBeInTheDocument()
  expect(playTownSound).toHaveBeenLastCalledWith('water')
  await user.click(screen.getByRole('button', { name: 'せんろ' }))
  await user.click(tile('29-25 みち'))
  expect(tile('29-25 ふみきり')).toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: 'すな' }))
  await user.click(tile('27-27 くさはら'))
  expect(tile('27-27 すな')).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'ゆき' }))
  await user.click(tile('23-24 あおい おうち'))
  expect(readSlot('world-river')?.[at(23, 24)]).toEqual({ ground: 'snow', part: 'house-blue' })
  await user.click(screen.getByRole('button', { name: 'しぜん' }))
  await user.click(screen.getByRole('button', { name: 'やしのき' }))
  await user.click(tile('27-27 すな'))
  expect(readSlot('world-river')?.[at(27, 27)]).toEqual({ ground: 'sand', part: 'palm' })
})

it('switches between day and night and limits zooming in and out', async () => {
  const user = userEvent.setup()
  const { container } = mount()
  await open(user, 'island')
  const screenRoot = container.querySelector('[data-night]')
  expect(screenRoot).toHaveAttribute('data-night', 'false')
  await user.click(screen.getByRole('button', { name: 'よるに する' }))
  expect(screenRoot).toHaveAttribute('data-night', 'true')
  await user.click(screen.getByRole('button', { name: 'ひるに する' }))
  expect(screenRoot).toHaveAttribute('data-night', 'false')

  const zoomIn = screen.getByRole('button', { name: 'おおきく みる' })
  const zoomOut = screen.getByRole('button', { name: 'ちいさく みる' })
  const before = mapTiles(container).length
  for (let step = 0; step < 6; step += 1) if (!zoomIn.hasAttribute('disabled')) await user.click(zoomIn)
  expect(zoomIn).toBeDisabled()
  expect(mapTiles(container).length).toBeLessThan(before)
  for (let step = 0; step < 6; step += 1) if (!zoomOut.hasAttribute('disabled')) await user.click(zoomOut)
  expect(zoomOut).toBeDisabled()
  expect(zoomIn).toBeEnabled()
  // いちばん ちいさく みても、えがくのは ちずの いちぶ だけ。
  expect(mapTiles(container).length).toBeGreaterThan(before)
  expect(mapTiles(container).length).toBeLessThan(COLS * COLS / 2)
  expect(tile('23-25 みち')).toBeInTheDocument()
})

it('restarts only this map after confirming, and the restart can be undone', async () => {
  const user = userEvent.setup()
  mount()
  await open(user, 'starter')
  await user.click(tile('25-27 き'))
  expect(readSlot('starter')?.[at(25, 27)].part).toBe('house')

  await user.click(screen.getByRole('button', { name: 'この まちを さいしょから' }))
  expect(screen.getByRole('dialog', { name: 'はじめの まちを さいしょから つくる？' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'さいしょから' })).toHaveFocus()
  await user.click(screen.getByRole('button', { name: /やめる/ }))
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: 'この まちを さいしょから' }))
  await user.keyboard('{Escape}')
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(tile('25-27 あかい おうち・みちが ほしい')).toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: 'この まちを さいしょから' }))
  await user.click(screen.getByRole('button', { name: 'さいしょから' }))
  expect(tile('25-27 き')).toBeInTheDocument()
  expect(readSlot('starter')).toBeNull()
  await user.click(screen.getByRole('button', { name: 'ひとつ もどす' }))
  expect(tile('25-27 あかい おうち・みちが ほしい')).toBeInTheDocument()
  expect(readSlot('starter')?.[at(25, 27)].part).toBe('house')
})

it('makes a differently shaped world each time a world starts over, and keeps it', async () => {
  const user = userEvent.setup()
  mount()
  await open(user, 'world-island')
  expect(readSlot('world-island')).toBeNull()
  const worlds = []
  const random = vi.spyOn(Math, 'random')
  for (const seed of [0.25, 0.75]) {
    random.mockReturnValue(seed)
    await user.click(screen.getByRole('button', { name: 'この まちを さいしょから' }))
    expect(screen.getByRole('dialog', { name: 'しまの くにを さいしょから つくる？' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'さいしょから' }))
    worlds.push(readSlot('world-island'))
  }
  random.mockRestore()
  expect(worlds[0]?.filter((item) => item.ground === 'water').length).toBeGreaterThan(COLS * COLS / 2)
  expect(worlds[0]).not.toEqual(worlds[1])
  expect(tile('25-25 みち')).toHaveAttribute('tabindex', '0')
})

it('starts the big city without celebrating its size', async () => {
  const user = userEvent.setup()
  mount()
  await open(user, 'world-city')
  expect(populationOf(createMapTown('world-city'))).toBeGreaterThanOrEqual(140)
  expect(screen.queryByText(/に なった！/)).not.toBeInTheDocument()
})

it('goes back to the map choice, shows which maps can be continued, and keeps each map apart', async () => {
  const user = userEvent.setup()
  mount()
  await open(user, 'lake')
  await user.click(tile('22-20 くさはら'))
  await user.click(screen.getByRole('button', { name: 'ちずを えらぶ' }))
  expect(playTownSound).toHaveBeenLastCalledWith('select')
  expect(screen.queryByRole('group', { name: /まちの ちず/ })).not.toBeInTheDocument()
  const card = screen.getByRole('button', { name: 'やまと みずうみ・つづきから' })
  expect(card).toHaveFocus()
  expect(card).toHaveTextContent('つづきから')
  expect(screen.getByRole('button', { name: 'ゆうえんち' })).toHaveTextContent('あたらしく')

  await user.click(screen.getByRole('button', { name: 'ゆうえんち' }))
  expect(screen.queryByRole('button', { name: /あかい おうち・みちが ほしい/ })).not.toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'ちずを えらぶ' }))
  await user.click(screen.getByRole('button', { name: 'やまと みずうみ・つづきから' }))
  expect(tile('22-20 あかい おうち・みちが ほしい')).toBeInTheDocument()
})

it('continues an old 14×14 single save as the starter town and ignores broken saves', async () => {
  const user = userEvent.setup()
  const old = Array.from({ length: 14 * 14 }, () => 'g')
  old[3 * 14 + 5] = 'g:castle'
  localStorage.setItem(LEGACY_SAVE_KEY, JSON.stringify({ version: 1, cols: 14, rows: 14, tiles: old }))
  localStorage.setItem(slotKey('city'), '{broken')
  const view = mount()
  expect(localStorage.getItem(LEGACY_SAVE_KEY)).toBeNull()
  expect(screen.getByRole('button', { name: 'ビルの とし' })).toHaveTextContent('あたらしく')
  // まえの ちいさい まちは、ひろい ちずの まんなかに おかれる。
  await open(user, 'starter')
  expect(tile('23-21 おしろ')).toBeInTheDocument()
  view.unmount()

  mount()
  await user.click(screen.getByRole('button', { name: 'ビルの とし' }))
  expect(screen.getByRole('heading', { name: /ビルの とし/ })).toBeInTheDocument()
  expect(readSlot('starter')?.[at(23, 21)]).toEqual({ ground: 'grass', part: 'castle' })
})

it('continues the wide single save from before maps could be chosen as the river world', async () => {
  const user = userEvent.setup()
  const town = applyTool(createWorld('river', 2026), at(27, 27), 'castle')
  localStorage.setItem(LEGACY_SAVE_KEY, encodeTown(town))
  mount()
  expect(screen.getByRole('button', { name: 'かわの まち・つづきから' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'はじめの まち' })).toHaveTextContent('あたらしく')
  await user.click(screen.getByRole('button', { name: 'かわの まち・つづきから' }))
  expect(tile('27-27 おしろ')).toBeInTheDocument()
})

it.each([
  ['station', 'えき'],
  ['bus-stop', 'バスてい'],
  ['taxi-stand', 'タクシーのりば'],
] as const)('cycles through %s anchors and removes the shortcut after the last stop is erased', async (part, label) => {
  const user = userEvent.setup()
  const town = applyTool(applyTool(createEmptyTown(), CENTER_INDEX, part, 2), CENTER_INDEX + 4, part)
  localStorage.setItem(slotKey('empty'), encodeTown(town))
  mount()
  await user.click(screen.getByRole('button', { name: 'まっさら・つづきから' }))
  const click = (name: string) => user.click(screen.getByRole('button', { name }))
  await click('ちずを みる')
  await click(`つぎの ${label}へ`)
  expect(document.activeElement).toHaveAttribute('data-index', String(CENTER_INDEX + 4))
  await click('ちずを みる')
  await click(`つぎの ${label}へ`)
  expect(document.activeElement).toHaveAttribute('data-index', String(CENTER_INDEX))
  await click('けす')
  await user.click(screen.getByRole('button', { name: new RegExp(`^25-25 おおきい ${label}`) }))
  await click('ちずを みる')
  await click(`${label}へ`)
  await user.keyboard('{Enter}')
  await click('ちずを みる')
  expect(screen.queryByRole('button', { name: new RegExp(`^${label}へ$`) })).toBeNull()
})

it('keeps transit markers hidden across map visits until shown again', async () => {
  const user = userEvent.setup()
  mount()
  await open(user, 'station-plaza')
  const openMap = () => user.click(screen.getByRole('button', { name: 'ちずを みる' }))
  const toggle = () => screen.getByRole('checkbox', { name: 'のりばの めじるし' })
  const marker = () => screen.queryByRole('button', { name: /^\d+-\d+ バスていへ$/ })
  await openMap()
  expect(toggle()).toBeChecked()
  await user.click(toggle())
  expect(marker()).toBeNull()
  await user.click(screen.getByRole('button', { name: 'バスていへ' }))
  await openMap()
  expect(toggle()).not.toBeChecked()
  await user.click(toggle())
  expect(marker()).toBeInTheDocument()
})

it.each([
  ['bus-stop', 'バスてい'],
  ['taxi-stand', 'タクシーのりば'],
] as const)('jumps to the exact %s marked on the station plaza map', async (part, label) => {
  const user = userEvent.setup()
  mount()
  await open(user, 'station-plaza')
  await user.click(screen.getByRole('button', { name: 'ちずを みる' }))
  const stop = createMapTown('station-plaza').findIndex((tile) => tile.part === part)
  await user.click(screen.getByRole('button', { name: new RegExp(`^[0-9]+-[0-9]+ ${label}へ$`) }))
  expect(document.activeElement).toHaveAttribute('data-index', String(stop))
})

it('opens a map of the whole town and jumps to the touched place', async () => {
  const user = userEvent.setup()
  mount()
  await open(user, 'world-river')
  expect(screen.queryByRole('button', { name: /^2-3 / })).not.toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'ちずを みる' }))
  expect(screen.getByRole('dialog', { name: 'ちず' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'とじる' })).toHaveFocus()
  // ちず ぜんたいを 1マスずつ ぬる。かわの まちには かわ・みち・たてものの いろが ある。
  expect(painted).toHaveLength(COLS * COLS)
  expect(new Set(painted).size).toBeGreaterThan(5)
  await user.keyboard('{Escape}')
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: 'ちずを みる' }))
  const map = screen.getByRole('button', { name: 'ちずを タッチして いどう する' })
  map.getBoundingClientRect = () => ({ left: 10, top: 20, width: 480, height: 480, x: 10, y: 20, right: 490, bottom: 500, toJSON() {} })
  // ひだりうえの 2れつめ・3ぎょうめ あたりを タッチ。
  fireEvent.click(map, { clientX: 10 + 15, clientY: 20 + 25, detail: 1 })
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(playTownSound).toHaveBeenLastCalledWith('view')
  expect(screen.getByRole('button', { name: /^2-3 / })).toHaveAttribute('tabindex', '0')
  expect(screen.queryByRole('button', { name: '25-25 みち' })).not.toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: 'ちずを みる' }))
  await user.click(screen.getByRole('button', { name: 'まんなかへ' }))
  expect(tile('25-25 みち')).toHaveFocus()
  await user.click(screen.getByRole('button', { name: 'ちずを みる' }))
  await user.click(screen.getByRole('button', { name: 'まえの ばしょへ' }))
  expect(screen.getByRole('button', { name: /^2-3 / })).toHaveFocus()

  // キーボードで おした ときは まんなかへ もどる。
  await user.click(screen.getByRole('button', { name: 'ちずを みる' }))
  fireEvent.click(screen.getByRole('button', { name: 'ちずを タッチして いどう する' }), { detail: 0 })
  expect(tile('25-25 みち')).toHaveAttribute('tabindex', '0')
})

it('keeps playing when saving fails and restores sound when leaving', async () => {
  const user = userEvent.setup()
  const view = mount()
  await open(user, 'empty')
  const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('quota') })
  await user.click(tile('22-22 くさはら'))
  expect(screen.getByRole('status')).toHaveTextContent('ほぞん できなかったよ')
  expect(tile('22-22 あかい おうち・みちが ほしい')).toBeInTheDocument()
  spy.mockRestore()
  await user.click(tile('23-23 くさはら'))
  expect(screen.queryByText('ほぞん できなかったよ')).not.toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: 'おと' }))
  expect(isSoundEnabled()).toBe(false)
  // ちずを えらぶ がめんに もどっても おとは きえた まま。
  await user.click(screen.getByRole('button', { name: 'ちずを えらぶ' }))
  expect(screen.getByRole('button', { name: 'おと' })).toHaveAttribute('aria-pressed', 'false')
  view.unmount()
  expect(isSoundEnabled()).toBe(true)
})

it('moves around the map with arrow keys, even past the drawn tiles, and places with Enter', async () => {
  const user = userEvent.setup()
  mount()
  await open(user, 'empty')
  expect(tile('25-25 くさはら')).toHaveFocus()
  await user.keyboard('{ArrowDown}{ArrowDown}{ArrowRight}')
  expect(tile('26-27 くさはら')).toHaveFocus()
  await user.keyboard('{Enter}')
  expect(tile('26-27 あかい おうち・みちが ほしい')).toHaveFocus()
  await user.keyboard('{Control>}z{/Control}')
  expect(tile('26-27 くさはら')).toHaveFocus()
  await user.keyboard('{Control>}y{/Control}')
  expect(tile('26-27 あかい おうち・みちが ほしい')).toHaveFocus()
  await user.keyboard('{Meta>}z{/Meta}')
  expect(tile('26-27 くさはら')).toHaveFocus()
  await user.keyboard('{Meta>}{Shift>}Z{/Shift}{/Meta}')
  expect(tile('26-27 あかい おうち・みちが ほしい')).toHaveFocus()
  // えがいて いない とおくの マスへも すすめる。ちずの はしで とまる。
  await user.keyboard('{ArrowUp}'.repeat(ROWS_TO_EDGE))
  expect(screen.getByRole('button', { name: /^26-1 / })).toHaveFocus()
  await user.keyboard('{ArrowUp}')
  expect(screen.getByRole('button', { name: /^26-1 / })).toHaveFocus()
})

it('draws every part as an icon and as a tile, at every size, on every ground, by day and by night', () => {
  const tileParts = PARTS.map((part) => part.id).filter((id): id is Exclude<TilePart, 'crossing'> => !isGroundTool(id))
  const bigParts = tileParts.filter((id) => isBuildingTool(id))
  const { container } = render(<div data-night="true">
    {PARTS.map((part) => <ToolIcon key={part.id} tool={part.id} />)}
    <ToolIcon tool="erase" />
    {tileParts.map((part) => <TileArt key={part} ground="grass" bank="grass" part={part}
      roadMask={0b1010} railMask={0b0101} waterMask={0} checker lit={part !== 'house'} wantsRoad={part === 'house'} pop={1} dust={false} />)}
    {bigParts.map((part) => <TileArt key={`${part}-big`} ground="grass" bank="grass" part={part}
      roadMask={0} railMask={0} waterMask={0} checker lit wantsRoad={false} pieceCol={1} pieceRow={1} scale={2} pop={0} dust={false} />)}
    <TileArt ground="water" bank="sand" part="crossing" roadMask={0b0011} railMask={0b1100} waterMask={0b1111} checker={false} lit wantsRoad={false} pop={0} dust />
    <TileArt ground="water" bank="water" part={null} roadMask={0} railMask={0} waterMask={0} checker lit wantsRoad={false} pop={0} dust={false} />
    <TileArt ground="sand" bank="sand" part="cactus" roadMask={0} railMask={0} waterMask={0} checker lit wantsRoad={false} pop={0} dust={false} />
    <TileArt ground="snow" bank="snow" part={null} roadMask={0} railMask={0} waterMask={0} checker={false} lit wantsRoad={false} pop={0} dust={false} />
    {MAPS.map((map) => <TownPreview key={map.id} town={createMapTown(map.id)} />)}
  </div>)
  expect(container.querySelectorAll('svg')).toHaveLength(PARTS.length + 1 + tileParts.length + bigParts.length + 4 + MAPS.length)
  expect(container.querySelector('[transform="translate(-100 -100) scale(2)"]')).not.toBeNull()
  expect(container.querySelector('[data-lit="false"]')).not.toBeNull()
  expect(container.querySelectorAll('[data-lit="true"]').length).toBeGreaterThan(10)
})

it('opens the finished town in 3D, rides a car, and comes back to building', async () => {
  const user = userEvent.setup()
  mount()
  await open(user, 'starter')
  const openButton = screen.getByRole('button', { name: '3Dで みる' })
  await user.click(openButton)
  const dialog = await screen.findByRole('dialog', { name: '3Dで みる' })
  await within(dialog).findByRole('button', { name: 'ちかづく' })
  expect(playTownSound).toHaveBeenCalledWith('view')
  // 2D で みて いた ばしょ（ちずの まんなか）から ながめはじめる。
  expect(createTownScene).toHaveBeenCalledWith(expect.any(HTMLDivElement), createTown(), false, expect.anything(), CENTER_INDEX)
  // うしろの ちずは さわれない。
  expect(screen.queryByRole('group', { name: /まちの ちず/ })).not.toBeInTheDocument()
  expect(dialog.querySelector('[role="group"][tabindex="0"]')).toHaveFocus()

  await user.click(screen.getByRole('button', { name: 'よるに する' }))
  expect(scene3d.handle.setNight).toHaveBeenLastCalledWith(true)
  expect(screen.getByRole('button', { name: 'ひるに する' })).toHaveAttribute('aria-pressed', 'true')

  await user.click(screen.getByRole('button', { name: 'ちかづく' }))
  await user.click(screen.getByRole('button', { name: 'はなれる' }))
  await user.click(screen.getByRole('button', { name: 'みぎに まわす' }))
  await user.click(screen.getByRole('button', { name: 'ひだりに まわす' }))
  expect(scene3d.handle.zoom).toHaveBeenNthCalledWith(1, 1)
  expect(scene3d.handle.zoom).toHaveBeenNthCalledWith(2, -1)
  expect(scene3d.handle.turn).toHaveBeenNthCalledWith(1, 1)
  expect(scene3d.handle.turn).toHaveBeenNthCalledWith(2, -1)

  const tour = screen.getByRole('button', { name: 'ぐるっと まわる' })
  expect(tour).toHaveAttribute('aria-pressed', 'true')
  await user.click(tour)
  expect(scene3d.handle.setTour).toHaveBeenLastCalledWith(false)
  expect(tour).toHaveAttribute('aria-pressed', 'false')
  // ゆびで まわすと 3D の ほうから とまったと しらせる。
  await user.click(tour)
  act(() => scene3d.callbacks!.tour(false))
  expect(screen.getByRole('button', { name: 'ぐるっと まわる' })).toHaveAttribute('aria-pressed', 'false')

  await user.click(screen.getByRole('button', { name: 'でんしゃに のる' }))
  expect(scene3d.handle.ride).toHaveBeenLastCalledWith('train', undefined)
  expect(playTownSound).toHaveBeenLastCalledWith('ride')
  expect(screen.getByRole('button', { name: 'でんしゃに のっている' })).toBeDisabled()
  await user.click(screen.getByRole('button', { name: 'くるまに のる' }))
  expect(scene3d.handle.ride).toHaveBeenLastCalledWith('car', undefined)
  expect(screen.getByRole('button', { name: 'つぎの くるまに のる' })).toHaveAttribute('aria-pressed', 'true')
  const nextCar = screen.getByRole('button', { name: 'つぎの くるまに のる' })
  expect(nextCar).toHaveTextContent('つぎへ')
  await user.click(nextCar)
  expect(scene3d.handle.ride).toHaveBeenLastCalledWith('car', undefined)
  expect(screen.queryByRole('button', { name: 'ちかづく' })).not.toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'そらから みる' }))
  expect(scene3d.handle.land).toHaveBeenCalledOnce()
  expect(screen.getByRole('button', { name: 'くるまに のる' })).toHaveAttribute('aria-pressed', 'false')

  act(() => scene3d.callbacks!.pick({ kind: 'part', part: 'road', scale: 1, bridge: true }))
  expect(screen.getByRole('status')).toHaveTextContent('みちの はし')
  await user.click(screen.getByRole('button', { name: 'ふきだしを とじる' }))
  expect(screen.queryByRole('button', { name: 'みちを ひく' })).not.toBeInTheDocument()
  expect(screen.getByRole('dialog')).toBeInTheDocument()
  act(() => scene3d.callbacks!.pick({ kind: 'ground', ground: 'sand' }))
  expect(screen.getByRole('status')).toHaveTextContent('すな')
  act(() => scene3d.callbacks!.pick({ kind: 'ground', ground: 'grass' }))
  expect(screen.getByRole('status')).toHaveTextContent('くさはら')
  act(() => scene3d.callbacks!.pick({ kind: 'vehicle', vehicle: 'car', id: 17 }))
  expect(screen.getByRole('status')).toHaveTextContent('くるま')
  await user.click(screen.getByRole('button', { name: 'これに のる' }))
  expect(scene3d.handle.ride).toHaveBeenLastCalledWith('car', 17)
  await user.click(screen.getByRole('button', { name: 'そらから みる' }))

  act(() => scene3d.callbacks!.pick({ kind: 'ground', ground: 'snow' }))
  await user.click(screen.getByRole('button', { name: 'これで ぬる' }))
  expect(screen.getByRole('button', { name: 'ゆき' })).toHaveAttribute('aria-pressed', 'true')
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(scene3d.handle.dispose).toHaveBeenCalledOnce()
  expect(screen.getByRole('button', { name: '3Dで みる' })).toHaveFocus()
  // よるの まま もどり、2D の ちずも よるに なって いる。
  expect(screen.getByRole('button', { name: 'ひるに する' })).toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: '3Dで みる' }))
  const reopened = await screen.findByRole('dialog', { name: '3Dで みる' })
  await within(reopened).findByRole('button', { name: 'ちかづく' })
  expect(createTownScene).toHaveBeenLastCalledWith(expect.any(HTMLDivElement), createTown(), true, expect.anything(), CENTER_INDEX)
  await user.keyboard('{Escape}')
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})

it.each([
  ['town-map-board', 'えきへ'],
  ['route-board', 'えきへ'],
  ['bus-timetable', 'バスていへ'],
] as const)('opens the current town map from %s picked in 3D', async (part, destination) => {
  const user = userEvent.setup()
  mount()
  await open(user, 'station-plaza')
  await user.click(screen.getByRole('button', { name: '3Dで みる' }))
  await screen.findByRole('dialog', { name: '3Dで みる' })
  act(() => scene3d.callbacks!.pick({ kind: 'part', part, bridge: false, scale: 1 }))
  await user.click(screen.getByRole('button', { name: 'まちの ちずを ひらく' }))
  const map = screen.getByRole('dialog', { name: 'ちず' })
  expect(within(map).getByRole('button', { name: 'とじる' })).toHaveFocus()
  await user.click(within(map).getByRole('button', { name: destination }))
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})

it.each(['music-shop', 'street-piano'] as const)('plays the %s melody on request and disables it when muted', async (part) => {
  const user = userEvent.setup()
  mount()
  await open(user, 'shopping-street')
  await user.click(screen.getByRole('button', { name: '3Dで みる' }))
  const view = within(await screen.findByRole('dialog', { name: '3Dで みる' }))
  act(() => scene3d.callbacks!.pick({ kind: 'part', part, bridge: false, scale: 1 }))
  const listen = view.getByRole('button', { name: 'メロディーを きく' })
  const highlight = vi.fn()
  if (part === 'street-piano') view.getByRole('button', { name: 'ド' }).animate = highlight
  await user.click(listen)
  if (part === 'street-piano') {
    expect(highlight.mock.calls.map(([, timing]) => timing.delay)).toEqual([0, 800])
  }
  expect(playTownSound).toHaveBeenLastCalledWith('melody')
  if (part === 'street-piano') {
    highlight.mockClear()
    await user.click(view.getByRole('button', { name: 'ゆっくり きく' }))
    expect(playTownSound).toHaveBeenLastCalledWith('slowMelody')
    expect(highlight.mock.calls.map(([, timing]) => timing.delay)).toEqual([0, 1600])
  }
  await user.click(view.getByRole('button', { name: 'おと' }))
  expect(listen).toBeDisabled()
})

it('shows the demo notes and their number keys on a music stand while muted', async () => {
  const user = userEvent.setup()
  mount()
  await open(user, 'music-plaza')
  await user.click(screen.getByRole('button', { name: '3Dで みる' }))
  const view = within(await screen.findByRole('dialog', { name: '3Dで みる' }))
  await user.click(view.getByRole('button', { name: 'おと' }))
  act(() => scene3d.callbacks!.pick({ kind: 'part', part: 'music-stand', bridge: false, scale: 1 }))
  const score = within(view.getByRole('list', { name: 'ピアノの おてほん' }))
  expect(score.getAllByRole('listitem').map((item) => item.textContent)).toEqual(['ド1', 'ミ3', 'ソ5', 'ファ4', 'ミ3', 'ド1'])
})

it('keeps the optional score beside the piano keys while playing', async () => {
  const user = userEvent.setup()
  mount()
  await open(user, 'music-plaza')
  await user.click(screen.getByRole('button', { name: '3Dで みる' }))
  const view = within(await screen.findByRole('dialog', { name: '3Dで みる' }))
  act(() => scene3d.callbacks!.pick({ kind: 'part', part: 'street-piano', bridge: false, scale: 1 }))
  await user.click(view.getByRole('button', { name: 'がくふを みる', expanded: false }))
  const score = within(view.getByRole('list', { name: 'ピアノの おてほん' }))
  const highlights = score.getAllByRole('listitem').map((item) => {
    const highlight = vi.fn()
    item.animate = highlight
    return highlight
  })
  await user.click(view.getByRole('button', { name: 'ゆっくり きく' }))
  expect(highlights.map((highlight) => highlight.mock.calls[0][1].delay)).toEqual([0, 320, 640, 960, 1280, 1600])
  await user.click(view.getByRole('button', { name: 'ミ' }))
  expect(playTownSound).toHaveBeenLastCalledWith('pianoE')
  expect(view.getByRole('list', { name: 'ピアノの おてほん' })).toBeInTheDocument()
  await user.click(view.getByRole('button', { name: 'がくふを とじる', expanded: true }))
  expect(view.queryByRole('list')).not.toBeInTheDocument()
})

it('plays individual street piano notes in the chosen order', async () => {
  const user = userEvent.setup()
  mount()
  await open(user, 'shopping-street')
  await user.click(screen.getByRole('button', { name: '3Dで みる' }))
  const view = within(await screen.findByRole('dialog', { name: '3Dで みる' }))
  act(() => scene3d.callbacks!.pick({ kind: 'part', part: 'street-piano', bridge: false, scale: 1 }))
  const keyboard = within(view.getByRole('group', { name: 'ピアノの けんばん' }))
  for (const [label, note] of [
    ['ソ', 'pianoG'], ['ド', 'pianoC'], ['レ', 'pianoD'], ['高いド', 'pianoHighC'],
    ['ファ', 'pianoF'], ['ラ', 'pianoA'], ['ミ', 'pianoE'], ['シ', 'pianoB'],
  ]) {
    await user.click(keyboard.getByRole('button', { name: label }))
    expect(playTownSound).toHaveBeenLastCalledWith(note)
  }
  await user.click(view.getByRole('button', { name: 'おと' }))
  for (const key of keyboard.getAllByRole('button')) expect(key).toBeDisabled()
})

it('plays numbered piano shortcuts only while the piano is selected and audible', async () => {
  const user = userEvent.setup()
  mount()
  await open(user, 'shopping-street')
  await user.click(screen.getByRole('button', { name: '3Dで みる' }))
  const dialog = await screen.findByRole('dialog', { name: '3Dで みる' })
  const pick = (part: 'street-piano' | 'music-shop') => act(() => scene3d.callbacks!.pick({ kind: 'part', part, bridge: false, scale: 1 }))
  pick('street-piano')
  const highC = within(dialog).getByRole('button', { name: '高いド' })
  const highlight = vi.fn()
  highC.animate = highlight
  vi.mocked(playTownSound).mockClear()
  for (const key of ['1', '4', '8']) fireEvent.keyDown(dialog, { key })
  expect(highlight).toHaveBeenCalledTimes(1)
  expect(vi.mocked(playTownSound).mock.calls).toEqual([['pianoC'], ['pianoF'], ['pianoHighC']])
  vi.mocked(playTownSound).mockClear()
  fireEvent.keyDown(dialog, { key: '2', ctrlKey: true })
  fireEvent.keyDown(dialog, { key: '1', repeat: true })
  expect(playTownSound).not.toHaveBeenCalled()
  pick('music-shop')
  vi.mocked(playTownSound).mockClear()
  fireEvent.keyDown(dialog, { key: '3' })
  expect(playTownSound).not.toHaveBeenCalled()
  pick('street-piano')
  await user.click(within(dialog).getByRole('button', { name: 'おと' }))
  vi.mocked(playTownSound).mockClear()
  fireEvent.keyDown(dialog, { key: '5' })
  expect(playTownSound).not.toHaveBeenCalled()
})

it('builds a sandcastle from the beach pail and places a flag mound next to it', async () => {
  const user = userEvent.setup()
  const town = [...createEmptyTown()]
  town[at(21, 22)] = { ground: 'sand', part: 'beach-pail' }
  town[at(23, 22)] = { ground: 'sand', part: null }
  town[at(22, 22)] = { ground: 'sand', part: null }
  localStorage.setItem(slotKey('empty'), encodeTown(town))
  mount()
  await open(user, 'empty')
  await user.click(screen.getByRole('button', { name: '3Dで みる' }))
  const view = within(await screen.findByRole('dialog'))
  act(() => scene3d.callbacks!.pick({ kind: 'part', part: 'beach-pail', bridge: false, scale: 1 }))
  await user.click(view.getByRole('button', { name: 'すなの おしろを つくる' }))
  await user.click(tile('22-22 すな'))
  await user.click(screen.getByRole('button', { name: '3Dで みる' }))
  const castleView = within(await screen.findByRole('dialog'))
  act(() => scene3d.callbacks!.pick({ kind: 'part', part: 'sandcastle', bridge: false, scale: 1 }))
  await user.click(castleView.getByRole('button', { name: 'はたつき すなやまを つくる' }))
  await user.click(tile('23-22 すな'))
  const saved = readSlot('empty')
  expect(saved?.[at(22, 22)]).toEqual({ ground: 'sand', part: 'sandcastle' })
  expect(saved?.[at(23, 22)]).toEqual({ ground: 'sand', part: 'sand-flag' })
})

it('launches a sailboat onto a chosen water tile beside a floating dock and marks the route with a buoy', async () => {
  const user = userEvent.setup()
  const town = [...createEmptyTown()]
  town[at(21, 22)] = { ground: 'water', part: 'floating-dock' }
  town[at(22, 22)] = { ground: 'water', part: null }
  town[at(23, 22)] = { ground: 'water', part: null }
  localStorage.setItem(slotKey('empty'), encodeTown(town))
  mount()
  await open(user, 'empty')
  await user.click(screen.getByRole('button', { name: '3Dで みる' }))
  const view = within(await screen.findByRole('dialog'))
  act(() => scene3d.callbacks!.pick({ kind: 'part', part: 'floating-dock', bridge: false, scale: 1 }))
  await user.click(view.getByRole('button', { name: 'ヨットを うかべる' }))
  await user.click(tile('22-22 みず'))
  await user.click(screen.getByRole('button', { name: '3Dで みる' }))
  const boatView = within(await screen.findByRole('dialog'))
  act(() => scene3d.callbacks!.pick({ kind: 'part', part: 'sailboat', bridge: false, scale: 1 }))
  await user.click(boatView.getByRole('button', { name: 'めじるしの ブイを おく' }))
  await user.click(tile('23-22 みず'))
  const saved = readSlot('empty')
  expect(saved?.[at(23, 22)]).toEqual({ ground: 'water', part: 'buoy' })
  expect(saved?.[at(21, 22)]?.part).toBe('floating-dock')
  expect(saved?.[at(22, 22)]).toEqual({ ground: 'water', part: 'sailboat' })
})

it('presses a basket of orchard apples into juice and empties it for the next harvest', async () => {
  const user = userEvent.setup()
  mount()
  await open(user, 'orchard')
  await user.click(screen.getByRole('button', { name: '3Dで みる' }))
  const view = within(await screen.findByRole('dialog'))
  const pick = (part: 'apple-juice-stand' | 'apple-tree') =>
    act(() => scene3d.callbacks!.pick({ kind: 'part', part, bridge: false, scale: 1 }))
  pick('apple-juice-stand')
  expect(view.getByRole('button', { name: 'ジュースを しぼる' })).toBeDisabled()
  pick('apple-tree')
  const harvest = view.getByRole('button', { name: 'りんごを つむ' })
  await user.dblClick(harvest)
  await user.click(harvest)
  pick('apple-juice-stand')
  await user.click(view.getByRole('button', { name: 'ジュースを しぼる' }))
  expect(view.getByText(/しぼりたての りんごジュース/)).toBeInTheDocument()
  pick('apple-tree')
  expect(view.getByText('かごの りんご 0 / 3こ')).toBeInTheDocument()
  expect(view.getByRole('button', { name: 'りんごを つむ' })).toBeEnabled()
})

it('picks three apples across tree visits and places the harvest basket', async () => {
  const user = userEvent.setup()
  mount()
  await open(user, 'empty')
  await user.click(screen.getByRole('button', { name: '3Dで みる' }))
  const view = within(await screen.findByRole('dialog'))
  const pick = (part: 'apple-tree' | 'apple-basket') =>
    act(() => scene3d.callbacks!.pick({ kind: 'part', part, bridge: false, scale: 1 }))
  pick('apple-tree')
  await user.click(view.getByRole('button', { name: 'りんごを つむ' }))
  pick('apple-basket')
  expect(view.getByText(/1 \/ 3こ/)).toBeInTheDocument()
  pick('apple-tree')
  const harvest = view.getByRole('button', { name: 'りんごを つむ' })
  await user.dblClick(harvest)
  expect(harvest).toBeDisabled()
  await user.click(view.getByRole('button', { name: 'りんごの かごを おく' }))
  await user.click(tile('22-22 くさはら'))
  expect(readSlot('empty')?.[at(22, 22)]?.part).toBe('apple-basket')
})

it('places a kite from the windsock in the beach view', async () => {
  const user = userEvent.setup()
  mount()
  await open(user, 'empty')
  await user.click(screen.getByRole('button', { name: '3Dで みる' }))
  const view = within(await screen.findByRole('dialog'))
  act(() => scene3d.callbacks!.pick({ kind: 'part', part: 'windsock', bridge: false, scale: 1 }))
  await user.click(view.getByRole('button', { name: 'たこを あげる' }))
  await user.click(tile('22-22 くさはら'))
  expect(readSlot('empty')?.[at(22, 22)]?.part).toBe('beach-kite')
})

it.each([
  ['beach', 'seashell', 'なみの おとを きく', 'surf'],
  ['marina', 'harbor-bell', 'かねを ならす', 'bell'],
] as const)('plays sound at %s from %s when enabled', async (map, part, label, sound) => {
  const user = userEvent.setup()
  mount()
  await open(user, map)
  await user.click(screen.getByRole('button', { name: '3Dで みる' }))
  const view = within(await screen.findByRole('dialog'))
  act(() => scene3d.callbacks!.pick({ kind: 'part', part, bridge: false, scale: 1 }))
  const listen = view.getByRole('button', { name: label })
  await user.click(listen)
  expect(playTownSound).toHaveBeenLastCalledWith(sound)
  await user.click(view.getByRole('button', { name: 'おと' }))
  expect(listen).toBeDisabled()
})

it('plays a beat for each tap on the plaza drum', async () => {
  const user = userEvent.setup()
  mount()
  await open(user, 'music-plaza')
  await user.click(screen.getByRole('button', { name: '3Dで みる' }))
  const view = within(await screen.findByRole('dialog', { name: '3Dで みる' }))
  act(() => scene3d.callbacks!.pick({ kind: 'part', part: 'taiko', bridge: false, scale: 1 }))
  const drum = view.getByRole('button', { name: 'たいこを たたく' })
  vi.mocked(playTownSound).mockClear()
  const rim = view.getByRole('button', { name: 'ふちを たたく' })
  await user.dblClick(drum)
  await user.click(rim)
  await user.keyboard('213')
  expect(vi.mocked(playTownSound).mock.calls).toEqual([['drum'], ['drum'], ['drumRim'], ['drumRim'], ['drum']])
  await user.click(view.getByRole('button', { name: 'おと' }))
  expect(drum).toBeDisabled()
  expect(rim).toBeDisabled()
})

it('stamps a souvenir ticket at the station stand', async () => {
  const user = userEvent.setup()
  const game = mount()
  await open(user, 'station-plaza')
  await user.click(screen.getByRole('button', { name: '3Dで みる' }))
  const view = within(await screen.findByRole('dialog'))
  act(() => scene3d.callbacks!.pick({ kind: 'part', part: 'station-stamp', bridge: false, scale: 1 }))
  await user.click(view.getByText('スタンプちょう（0 / 4）'))
  expect(view.getByRole('list')).toHaveTextContent('きっぷを もたずに おしてみよう')
  expect(view.getByRole('list')).toHaveTextContent('はなぞの ゆきの きっぷで おしてみよう')
  await user.click(view.getByRole('button', { name: 'きねんきっぷに スタンプを おす' }))
  expect(view.getByRole('list')).not.toHaveTextContent('きっぷを もたずに')
  expect(view.getByText(/きしゃの スタンプ！/)).toBeInTheDocument()
  const pickStand = () => act(() => scene3d.callbacks!.pick({ kind: 'part', part: 'station-stamp', bridge: false, scale: 1 }))
  pickStand()
  await user.click(view.getByRole('button', { name: 'きねんきっぷに スタンプを おす' }))
  expect(view.getByText('スタンプちょう（1 / 4）')).toBeInTheDocument()
  act(() => scene3d.callbacks!.pick({ kind: 'part', part: 'ticket-machine', bridge: false, scale: 1 }))
  await user.click(view.getByRole('button', { name: 'はなぞの ゆき' }))
  pickStand()
  await user.click(view.getByRole('button', { name: 'きねんきっぷに スタンプを おす' }))
  await user.click(view.getByText('スタンプちょう（2 / 4）'))
  expect(view.getByRole('list')).toHaveTextContent('🚂 きしゃ')
  expect(view.getByRole('list')).toHaveTextContent('🌷 チューリップ')
  game.unmount()
  mount()
  await open(user, 'station-plaza')
  await user.click(screen.getByRole('button', { name: '3Dで みる' }))
  const reopened = within(await screen.findByRole('dialog'))
  pickStand()
  await user.click(reopened.getByText('スタンプちょう（2 / 4）'))
  expect(reopened.getByRole('list')).toHaveTextContent('🌷 チューリップ')
  act(() => scene3d.callbacks!.pick({ kind: 'part', part: 'ticket-machine', bridge: false, scale: 1 }))
  expect(reopened.getByRole('button', { name: 'はなぞの ゆき' })).toHaveAccessibleDescription('🌷 チューリップ あつめたよ')
  expect(reopened.getByRole('button', { name: 'うみべ ゆき' })).toHaveAccessibleDescription('スタンプは まだ')
})

it('places a commemorative sign from the completed stamp album', async () => {
  for (const stamp of ['🚂 きしゃ', '🐚 かいがら', '🌷 チューリップ', '⛰️ やま']) saveStamp(stamp)
  const user = userEvent.setup()
  mount()
  await open(user, 'empty')
  await user.click(screen.getByRole('button', { name: '3Dで みる' }))
  const view = within(await screen.findByRole('dialog'))
  act(() => scene3d.callbacks!.pick({ kind: 'part', part: 'station-stamp', bridge: false, scale: 1 }))
  await user.click(view.getByText('スタンプちょう（4 / 4）'))
  await user.click(view.getByRole('button', { name: 'きねんかんばんを おく' }))
  await user.click(tile('22-22 くさはら'))
  expect(readSlot('empty')?.[at(22, 22)]?.part).toBe('stamp-board')
  await user.click(screen.getByRole('button', { name: '3Dで みる' }))
  const boardView = within(await screen.findByRole('dialog'))
  act(() => scene3d.callbacks!.pick({ kind: 'part', part: 'stamp-board', bridge: false, scale: 1 }))
  await user.click(boardView.getByText('スタンプちょう（4 / 4）'))
  expect(boardView.getAllByRole('listitem')).toHaveLength(4)
  expect(boardView.getByRole('list')).toHaveTextContent('🐚 かいがら')
  expect(boardView.queryByRole('button', { name: 'きねんきっぷに スタンプを おす' })).not.toBeInTheDocument()
})

it('carries an ekiben onto the train and finishes it after reboarding', async () => {
  const user = userEvent.setup()
  mount()
  await open(user, 'station-plaza')
  await user.click(screen.getByRole('button', { name: '3Dで みる' }))
  const view = within(await screen.findByRole('dialog'))
  act(() => scene3d.callbacks!.pick({ kind: 'part', part: 'ekiben-stall', bridge: false, scale: 1 }))
  await user.click(view.getByRole('button', { name: 'おにぎりべんとうを もらう' }))
  await user.click(view.getByRole('button', { name: 'でんしゃに のる' }))
  await user.click(view.getByRole('button', { name: 'おにぎりべんとうを あける' }))
  expect(view.getByText(/おにぎりと たまごやき/)).toBeInTheDocument()
  await user.click(view.getByRole('button', { name: 'そらから みる' }))
  expect(view.queryByText(/おにぎりと たまごやき/)).not.toBeInTheDocument()
  await user.click(view.getByRole('button', { name: 'でんしゃに のる' }))
  await user.click(view.getByRole('button', { name: 'ごちそうさま' }))
  expect(view.queryByText(/おにぎりと たまごやき/)).not.toBeInTheDocument()
})

it('opens a fish bento at a picnic table and keeps it open on the train', async () => {
  const user = userEvent.setup()
  mount()
  await open(user, 'station-plaza')
  await user.click(screen.getByRole('button', { name: '3Dで みる' }))
  const view = within(await screen.findByRole('dialog'))
  const pick = (part: 'ekiben-stall' | 'picnic-table') =>
    act(() => scene3d.callbacks!.pick({ kind: 'part', part, bridge: false, scale: 1 }))
  pick('ekiben-stall')
  await user.click(view.getByRole('button', { name: 'おさかなべんとうを もらう' }))
  pick('picnic-table')
  await user.click(view.getByRole('button', { name: 'おさかなべんとうを あける' }))
  await user.click(view.getByRole('button', { name: 'でんしゃに のる' }))
  expect(view.getByText(/やきざかなと ごはん/)).toBeInTheDocument()
  await user.click(view.getByRole('button', { name: 'そらから みる' }))
  pick('picnic-table')
  await user.click(view.getByRole('button', { name: 'ごちそうさま' }))
  expect(view.queryByText(/やきざかなと ごはん/)).not.toBeInTheDocument()
})

it('issues a ticket for each selected destination at the ticket machine', async () => {
  const user = userEvent.setup()
  mount()
  await open(user, 'station-plaza')
  await user.click(screen.getByRole('button', { name: '3Dで みる' }))
  const view = within(await screen.findByRole('dialog'))
  act(() => scene3d.callbacks!.pick({ kind: 'part', part: 'ticket-machine', bridge: false, scale: 1 }))
  for (const stop of ['うみべ', 'はなぞの', 'やまのうえ']) {
    await user.click(view.getByRole('button', { name: stop + ' ゆき' }))
    expect(view.getByText('🎫 ' + stop + ' ゆき きっぷ 1まい')).toBeInTheDocument()
    await user.click(view.getByRole('button', { name: 'ほかの きっぷを えらぶ' }))
  }
})

it('carries a ticket across picks and uses it once at the gate', async () => {
  const user = userEvent.setup()
  mount()
  await open(user, 'station-plaza')
  await user.click(screen.getByRole('button', { name: '3Dで みる' }))
  const view = within(await screen.findByRole('dialog'))
  const pick = (part: 'ticket-gate' | 'ticket-machine' | 'station-stamp' | 'bench') =>
    act(() => scene3d.callbacks!.pick({ kind: 'part', part, bridge: false, scale: 1 }))
  pick('ticket-gate')
  expect(view.getByText(/けんばいきで/)).toBeInTheDocument()
  pick('ticket-machine')
  await user.click(view.getByRole('button', { name: 'うみべ ゆき' }))
  pick('station-stamp')
  await user.click(view.getByRole('button', { name: 'きねんきっぷに スタンプを おす' }))
  expect(view.getByText(/うみべ ゆき.*かいがらの スタンプ/)).toBeInTheDocument()
  pick('bench')
  pick('ticket-gate')
  await user.click(view.getByRole('button', { name: 'うみべ ゆきの きっぷを とおす' }))
  expect(view.getByText('うみべ ゆきの きっぷを とおしたよ！')).toBeInTheDocument()
  act(() => scene3d.callbacks!.ready({ car: 0, train: 0 }))
  expect(view.queryByRole('button', { name: 'かいさつから でんしゃに のる' })).not.toBeInTheDocument()
  act(() => scene3d.callbacks!.ready({ car: 0, train: 1 }))
  await user.click(view.getByRole('button', { name: 'かいさつから でんしゃに のる' }))
  expect(scene3d.handle.ride).toHaveBeenLastCalledWith('train', undefined)
  pick('ticket-gate')
  expect(view.getByText(/けんばいきで/)).toBeInTheDocument()
})

it('returns both lost items from their clues and can replay', async () => {
  const user = userEvent.setup()
  mount()
  await open(user, 'station-plaza')
  await user.click(screen.getByRole('button', { name: '3Dで みる' }))
  const view = within(await screen.findByRole('dialog'))
  act(() => scene3d.callbacks!.pick({ kind: 'part', part: 'lost-property-box', bridge: false, scale: 1 }))
  await user.click(view.getByRole('button', { name: 'かさを わたす' }))
  expect(view.getByText(/ほかの もの/)).toBeInTheDocument()
  await user.click(view.getByRole('button', { name: 'ぼうしを わたす' }))
  expect(view.getByText(/あめの ひに/)).toBeInTheDocument()
  await user.click(view.getByRole('button', { name: 'かさを わたす' }))
  expect(view.getByText(/ふたりに/)).toBeInTheDocument()
  await user.click(view.getByRole('button', { name: 'もういちど あそぶ' }))
  expect(view.getByText(/あたまに/)).toBeInTheDocument()
})

it('reads the bookshop story in both directions and reopens at the first page', async () => {
  const user = userEvent.setup()
  mount()
  await open(user, 'shopping-street')
  await user.click(screen.getByRole('button', { name: '3Dで みる' }))
  const view = within(await screen.findByRole('dialog'))
  act(() => scene3d.callbacks!.pick({ kind: 'part', part: 'bookshop', bridge: false, scale: 1 }))
  await user.click(view.getByRole('button', { name: 'えほんを よむ' }))
  const prev = view.getByRole('button', { name: 'まえの ページ' })
  const next = view.getByRole('button', { name: 'つぎの ページ' })
  expect(prev).toBeDisabled()
  await user.click(next)
  await user.click(next)
  expect(next).toBeDisabled()
  expect(view.getByText(/おおきな ひまわり/)).toBeInTheDocument()
  await user.click(prev)
  expect(view.getByText(/ぽつぽつ/)).toBeInTheDocument()
  await user.click(view.getByRole('button', { name: 'えほんを とじる' }))
  await user.click(view.getByRole('button', { name: 'えほんを よむ' }))
  expect(view.getByText('1 / 3')).toBeInTheDocument()
})

it('plants the storybook sunflower on a chosen tile after the last page', async () => {
  const user = userEvent.setup()
  mount()
  await open(user, 'empty')
  await user.click(screen.getByRole('button', { name: '3Dで みる' }))
  const view = within(await screen.findByRole('dialog'))
  act(() => scene3d.callbacks!.pick({ kind: 'part', part: 'bookshop', bridge: false, scale: 1 }))
  await user.click(view.getByRole('button', { name: 'えほんを よむ' }))
  expect(view.queryByRole('button', { name: 'ひまわりを うえる' })).not.toBeInTheDocument()
  const next = view.getByRole('button', { name: 'つぎの ページ' })
  await user.click(next)
  await user.click(next)
  await user.click(view.getByRole('button', { name: 'ひまわりを うえる' }))
  await user.click(tile('22-22 くさはら'))
  expect(readSlot('empty')?.[at(22, 22)]?.part).toBe('sunflower-bed')
})

it('hangs a chosen wish on an ema and lets the player choose again', async () => {
  const user = userEvent.setup()
  mount()
  await open(user, 'summer-festival')
  await user.click(screen.getByRole('button', { name: '3Dで みる' }))
  const view = within(await screen.findByRole('dialog'))
  act(() => scene3d.callbacks!.pick({ kind: 'part', part: 'ema-rack', bridge: false, scale: 1 }))
  for (const wish of ['はなが いっぱい さきますように', 'ほしが きれいに みえますように']) {
    await user.click(view.getByRole('button', { name: wish }))
    expect(view.getByText(wish, { selector: 'span' })).toBeInTheDocument()
    await user.click(view.getByRole('button', { name: 'えらびなおす' }))
  }
})

it('draws a fresh fortune on consecutive visits to the shrine box', async () => {
  const user = userEvent.setup()
  mount()
  await open(user, 'summer-festival')
  await user.click(screen.getByRole('button', { name: '3Dで みる' }))
  const view = within(await screen.findByRole('dialog'))
  act(() => scene3d.callbacks!.pick({ kind: 'part', part: 'shrine', bridge: false, scale: 1 }))
  const draw = view.getByRole('button', { name: 'おみくじを ひく' })
  await user.click(draw)
  const first = view.getByText(/きち！/).textContent
  await user.click(draw)
  expect(view.getByText(/きち！/).textContent).not.toBe(first)
})

it('makes shaved ice with the chosen syrup at the stall', async () => {
  const user = userEvent.setup()
  mount()
  await open(user, 'summer-festival')
  await user.click(screen.getByRole('button', { name: '3Dで みる' }))
  const view = within(await screen.findByRole('dialog'))
  act(() => scene3d.callbacks!.pick({ kind: 'part', part: 'shaved-ice', bridge: false, scale: 1 }))
  for (const flavor of ['いちご', 'メロン', 'レモン']) {
    await user.click(view.getByRole('button', { name: flavor + 'を かける' }))
    expect(view.getByText(flavor + 'の かきごおりが できた！')).toBeInTheDocument()
    expect(view.getByRole('button', { name: flavor + 'を かける', pressed: true })).toBeInTheDocument()
  }
})

it('catches different water balloons and resets the count when the tub reopens', async () => {
  const user = userEvent.setup()
  mount()
  await open(user, 'summer-festival')
  await user.click(screen.getByRole('button', { name: '3Dで みる' }))
  const view = within(await screen.findByRole('dialog'))
  const pickTub = () => act(() => scene3d.callbacks!.pick({ kind: 'part', part: 'yoyo-fishing', bridge: false, scale: 1 }))
  pickTub()
  const fish = view.getByRole('button', { name: 'ヨーヨーを つる' })
  for (const color of ['🔴 あか', '🟡 きいろ', '🟣 むらさき']) {
    await user.click(fish)
    expect(view.getByText(color, { exact: false })).toBeInTheDocument()
  }
  expect(view.getByText(/3こ/)).toBeInTheDocument()
  await user.click(view.getByRole('button', { name: 'ふきだしを とじる' }))
  pickTub()
  expect(view.queryByText(/つれた/)).not.toBeInTheDocument()
})

it.each([
  ['summer-festival', 'festival-lantern', 'よまつりを みる'],
  ['beach', 'lighthouse', 'よるの うみを みる'],
] as const)('switches between day and night in %s from %s', async (map, part, nightAction) => {
  const user = userEvent.setup()
  mount()
  await open(user, map)
  await user.click(screen.getByRole('button', { name: '3Dで みる' }))
  const view = within(await screen.findByRole('dialog'))
  const pickPart = () => act(() => scene3d.callbacks!.pick({ kind: 'part', part, bridge: false, scale: 1 }))
  pickPart()
  await user.click(view.getByRole('button', { name: nightAction }))
  expect(scene3d.handle.setNight).toHaveBeenLastCalledWith(true)
  pickPart()
  await user.click(view.getByRole('button', { name: 'ひるに もどす' }))
  expect(scene3d.handle.setNight).toHaveBeenLastCalledWith(false)
})

it('starts a night view from the star chart in 3D', async () => {
  const user = userEvent.setup()
  mount()
  await open(user, 'stargazing')
  await user.click(screen.getByRole('button', { name: '3Dで みる' }))
  await screen.findByRole('dialog')
  const pickChart = () => act(() => scene3d.callbacks!.pick({ kind: 'part', part: 'star-chart', bridge: false, scale: 1 }))
  pickChart()
  await user.click(screen.getByRole('button', { name: 'ほしぞらを みる' }))
  expect(scene3d.handle.setNight).toHaveBeenLastCalledWith(true)
  expect(screen.queryByRole('button', { name: 'ふきだしを とじる' })).not.toBeInTheDocument()
  pickChart()
  expect(screen.queryByRole('button', { name: 'ほしぞらを みる' })).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'これを おく' })).toBeInTheDocument()
})

it('offers both tools for a crossing picked in 3D', async () => {
  const user = userEvent.setup()
  mount()
  await open(user, 'empty')
  await user.click(screen.getByRole('button', { name: '3Dで みる' }))
  await screen.findByRole('dialog')
  act(() => scene3d.callbacks!.pick({ kind: 'part', part: 'crossing', bridge: false, scale: 1 }))
  expect(screen.getByRole('button', { name: 'みちを ひく' })).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'せんろを ひく' }))
  await user.click(tile('22-22 くさはら'))
  expect(readSlot('empty')?.[at(22, 22)]?.part).toBe('rail')
})

it('selects the size of a building picked in 3D for placement', async () => {
  const user = userEvent.setup()
  mount()
  await open(user, 'empty')
  await user.click(screen.getByRole('button', { name: '3Dで みる' }))
  await screen.findByRole('dialog')
  act(() => scene3d.callbacks!.pick({ kind: 'part', part: 'house', bridge: false, scale: 2 }))
  await user.click(screen.getByRole('button', { name: 'これを おく' }))
  await user.click(tile('22-22 くさはら'))
  expect(readSlot('empty')?.[at(22, 22)]).toMatchObject({ part: 'house', scale: 2 })
})

it('keeps the weather across views and offers fireworks at night', async () => {
  const user = userEvent.setup()
  const { container } = mount()
  await open(user, 'starter')

  await user.click(screen.getByRole('button', { name: /ゆきに する/ }))
  expect(container.querySelector('[data-weather="snow"]')).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: /あめに する/ }))
  expect(container.querySelector('[data-weather="rain"]')).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: '3Dで みる' }))
  const dialog = await screen.findByRole('dialog', { name: '3Dで みる' })
  expect(scene3d.handle.setWeather).toHaveBeenLastCalledWith('rain')
  expect(dialog.querySelector('[data-weather="rain"]')).toBeInTheDocument()
  await user.click(within(dialog).getByRole('button', { name: /はれに する/ }))
  expect(dialog.querySelector('[data-weather="sunny"]')).toBeInTheDocument()

  expect(within(dialog).queryByRole('button', { name: 'はなび' })).not.toBeInTheDocument()
  await user.click(within(dialog).getByRole('button', { name: 'よるに する' }))
  await user.click(within(dialog).getByRole('button', { name: 'はなび' }))
  expect(scene3d.handle.fireworks).toHaveBeenCalledOnce()
  await user.click(within(dialog).getByRole('button', { name: 'まちづくりに もどる' }))
  expect(screen.getByRole('button', { name: /おてんきは はれ/ })).toBeInTheDocument()
})

it('shows the town just built and explains when 3D cannot be shown', async () => {
  const user = userEvent.setup()
  mount()
  await open(user, 'empty')
  await user.click(screen.getByRole('button', { name: 'たのしい ところ' }))
  await user.click(screen.getByRole('button', { name: 'おしろ' }))
  await user.click(tile('22-22 くさはら'))
  scene3d.fail = true
  await user.click(screen.getByRole('button', { name: '3Dで みる' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('3Dで みられなかったよ')
  expect(vi.mocked(createTownScene).mock.lastCall?.[1][at(22, 22)]).toEqual({ ground: 'grass', part: 'castle' })
  expect(screen.queryByRole('button', { name: 'くるまに のる' })).not.toBeInTheDocument()
  const backs = screen.getAllByRole('button', { name: 'まちづくりに もどる' })
  await user.click(backs.at(-1)!)
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(tile('22-22 おしろ')).toBeInTheDocument()
  expect(localStorage.getItem(slotKey('empty'))).toBe(encodeTown(applyTool(createMapTown('empty'), at(22, 22), 'castle')))
})
