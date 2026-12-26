import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import KabukuwaBattlePlay from './KabukuwaBattlePlay'
import type { Battle } from './battle'
import { SPECIES } from './species'
import { moveRepertoire, techniqueFor, windupDuration } from './techniques'
import { bgmCutIn, bgmHit, bgmWindup, playBuzz, playCutIn, playGo, playHit, playReady, playWindup, playWin, startBgm } from './sounds'

vi.mock('./sounds', async importOriginal => {
  const actual = await importOriginal<typeof import('./sounds')>()
  return Object.fromEntries(Object.keys(actual).map(key => [key, vi.fn()]))
})

let frame: FrameRequestCallback | null
let time = 0

beforeEach(() => {
  time = 0
  frame = null
  vi.clearAllMocks()
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] })
  vi.stubGlobal('requestAnimationFrame', vi.fn((cb: FrameRequestCallback) => { frame = cb; return 1 }))
  vi.stubGlobal('cancelAnimationFrame', vi.fn(() => { frame = null }))
  // jsdom は canvas を かけないので、絵は かかずに すすみかたと 画面の 文字だけ たしかめる。
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

/** びょうすう ぶん フレームと タイマーを すすめる。 */
function advance(seconds: number) {
  act(() => {
    for (let i = 0; i < Math.round(seconds * 60); i++) {
      time += 1000 / 60
      frame?.(time)
      vi.advanceTimersByTime(1000 / 60)
    }
  })
}

const battle = () => (window as unknown as { __kabukuwaBattle?: Battle }).__kabukuwaBattle

function renderGame() {
  return render(<MemoryRouter><KabukuwaBattlePlay /></MemoryRouter>)
}

/** ヘラクレス たい コーカサス、ばしょを えらぶ ところまで すすむ。 */
function chooseHerculesVsCaucasus() {
  fireEvent.click(screen.getByRole('button', { name: /^ヘラクレスオオカブト/ }))
  fireEvent.click(screen.getByRole('button', { name: 'ヘラクレスに けってい！' }))
  fireEvent.click(screen.getByRole('button', { name: /^コーカサスオオカブト/ }))
  fireEvent.click(screen.getByRole('button', { name: 'コーカサスと たたかう！' }))
}

describe('カブクワ バトル', () => {
  test('のこったの あとに いちどだけ おうえんできる', () => {
    renderGame()
    chooseHerculesVsCaucasus()
    fireEvent.click(screen.getByRole('button', { name: 'よるの き の えだ（よこから みる）' }))
    expect(screen.queryByRole('button', { name: /おうえん/ })).toBeNull()
    advance(2.4)
    fireEvent.click(screen.getByRole('button', { name: /おうえん/ }))
    expect(screen.getByRole('button', { name: /おせーっ/ })).toBeDisabled()
    expect(battle()!.cheerTicks).toBeGreaterThan(0)
  })

  test('スローを 切り替えても 同じ対戦が 半速・通常速度で 続く', () => {
    renderGame()
    chooseHerculesVsCaucasus()
    fireEvent.click(screen.getByRole('button', { name: 'きりかぶ どひょう（ななめから みる）' }))
    advance(.1)
    const match = battle()!
    const toggle = screen.getByRole('button', { name: 'スロー', pressed: false })
    fireEvent.click(toggle)
    expect(toggle).toHaveAttribute('aria-pressed', 'true')
    const start = match.stateT
    advance(.4)
    expect(match.stateT - start).toBeCloseTo(.2, 1)
    fireEvent.click(toggle)
    expect(toggle).toHaveAttribute('aria-pressed', 'false')
    const resumed = match.stateT
    advance(.4)
    expect(match.stateT - resumed).toBeCloseTo(.4, 1)
    expect(battle()).toBe(match)
  })

  test('ずかんで えらんだ むしの とくいわざと ほかの わざを みられる', () => {
    renderGame()
    // ふだんは ちいさく たたんで あり、「くわしく」で ひらく。
    expect(screen.queryByRole('list', { name: 'つかえる わざ' })).not.toBeInTheDocument()
    const more = screen.getByRole('button', { name: /くわしく/ })
    expect(more).toHaveAttribute('aria-expanded', 'false')
    fireEvent.click(more)
    expect(screen.getByRole('button', { name: /とじる/ })).toHaveAttribute('aria-expanded', 'true')
    for (const sp of SPECIES.filter(sp => ['kabutomushi', 'hercules', 'nokogiri', 'palawan'].includes(sp.id))) {
      fireEvent.click(screen.getByRole('button', { name: `${sp.name}（${sp.home}）` }))
      const list = within(screen.getByRole('list', { name: 'つかえる わざ' }))
      expect(list.getAllByRole('listitem')).toHaveLength(moveRepertoire(sp).length)
      expect(list.getByText(sp.move.name)).toBeInTheDocument()
      for (const move of moveRepertoire(sp)) {
        const technique = techniqueFor(sp, move)
        expect(list.getByText(technique.name)).toBeInTheDocument()
        expect(list.getByText(technique.description)).toBeInTheDocument()
      }
    }
    fireEvent.click(screen.getByRole('button', { name: /とじる/ }))
    expect(screen.queryByRole('list', { name: 'つかえる わざ' })).not.toBeInTheDocument()
  })

  test.each([
    ['sweep', 'よこに なげた'], ['rush', 'れんぞくで おした'], ['toss', 'たかく あげた'],
  ] as const)('%s: いま だした わざの なまえと じっきょうが あい、おとも なる', (move, action) => {
    renderGame()
    chooseHerculesVsCaucasus()
    fireEvent.click(screen.getByRole('button', { name: 'よるの き の えだ（よこから みる）' }))
    const b = battle()!
    const technique = techniqueFor(b.f[0].sp, move)
    // できごとの ひょうじを、たたかいの ランダムな ながれから きりはなして たしかめる。
    act(() => { b.events.push({ type: 'windup', side: 0, move }) })
    advance(.05)
    expect(screen.getByRole('status')).toHaveTextContent(`ヘラクレスの ${technique.name}！`)
    expect(screen.getByLabelText('ヘラクレスの わざ')).toHaveTextContent(technique.name)
    expect(playWindup).toHaveBeenCalled()
    // BGM も わざに あわせて ためる（ロール）。
    expect(bgmWindup).toHaveBeenCalledWith(windupDuration(b.f[0].sp, move))
    act(() => { b.events.push({ type: 'hit', side: 0, move, u: 0, v: 0, z: 10, big: false }) })
    advance(.05)
    expect(screen.getByRole('status')).toHaveTextContent(action)
    expect(screen.getByRole('status')).toHaveTextContent(technique.name)
    expect(playHit).toHaveBeenCalledWith(false)
    expect(bgmHit).toHaveBeenCalledWith(false)
    advance(1.6)
    expect(screen.getByLabelText('ヘラクレスの わざ')).toBeEmptyDOMElement()
  })

  test('わざの ひょうじちゅうに もどっても タイマーが のこらず、さいにゅうじょうで リセットされる', () => {
    const { unmount } = renderGame()
    chooseHerculesVsCaucasus()
    fireEvent.click(screen.getByRole('button', { name: 'よるの き の えだ（よこから みる）' }))
    act(() => { battle()!.events.push({ type: 'windup', side: 0, move: 'toss' }) })
    advance(.05)
    expect(screen.getByLabelText('ヘラクレスの わざ')).not.toBeEmptyDOMElement()
    fireEvent.click(screen.getByRole('button', { name: 'もどる' }))
    expect(battle()).toBeUndefined()
    fireEvent.click(screen.getByRole('button', { name: 'もりの まるた（ななめから みる）' }))
    expect(screen.getByLabelText('ヘラクレスの わざ')).toBeEmptyDOMElement()
    unmount()
    expect(vi.getTimerCount()).toBe(0)
  })

  test('はじめは じぶんの むしを えらぶ。22しゅるいの ずかんと つよさが みられる', () => {
    renderGame()
    expect(screen.getByRole('heading', { level: 1, name: 'カブクワ バトル' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'もどる' })).toBeInTheDocument()
    expect(screen.getByText('たたかわせる むしを えらぼう')).toBeInTheDocument()
    for (const sp of SPECIES) expect(screen.getByRole('button', { name: `${sp.name}（${sp.home}）` })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'カブトムシ' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /^ヘラクレスオオカブト/ }))
    expect(screen.getByRole('heading', { name: 'ヘラクレスオオカブト' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^ヘラクレスオオカブト/ })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByLabelText('おおきさ 10（10の うち）')).toBeInTheDocument()
    expect(screen.getByLabelText('ちから 9（10の うち）')).toBeInTheDocument()
    expect(screen.getByLabelText('はやさ 4（10の うち）')).toBeInTheDocument()
    expect(screen.getByText('50〜172mm')).toBeInTheDocument()
    expect(playBuzz).toHaveBeenCalledWith(SPECIES.find(sp => sp.id === 'hercules')!.voice)
  })

  test('つよさ ランキングで、いまいる むし ぜんぶの じゅんいと 絵が みられる', () => {
    renderGame()
    fireEvent.click(screen.getByRole('button', { name: /つよさ ランキング/ }))
    expect(screen.getByRole('heading', { level: 1, name: /つよさ ランキング/ })).toBeInTheDocument()
    expect(screen.getByRole('progressbar', { name: 'たいかいの すすみぐあい' })).toBeInTheDocument()

    for (let i = 0; i < 200 && !screen.queryByRole('list', { name: 'ランキング' }); i++) act(() => { vi.advanceTimersByTime(1) })
    const rows = within(screen.getByRole('list', { name: 'ランキング' })).getAllByRole('listitem')
    expect(rows).toHaveLength(SPECIES.length)
    for (const sp of SPECIES) expect(rows.filter(row => row.getAttribute('aria-label')?.includes(` ${sp.name} `))).toHaveLength(1)
    for (const row of rows) expect(row.querySelector('canvas')).not.toBeNull()
    expect(rows[0]).toHaveAttribute('aria-label', expect.stringMatching(/^1い /))
    const ranks = rows.map(row => Number(row.getAttribute('data-rank')))
    expect(ranks).toEqual([...ranks].sort((a, b) => a - b))

    fireEvent.click(screen.getByRole('button', { name: 'もどる' }))
    expect(screen.getByText('たたかわせる むしを えらぼう')).toBeInTheDocument()
  })

  test('じぶん → あいて → ばしょ の じゅんに えらび、もどるで ひとつ まえへ', () => {
    renderGame()
    fireEvent.click(screen.getByRole('button', { name: /^ノコギリクワガタ/ }))
    fireEvent.click(screen.getByRole('button', { name: 'ノコギリに けってい！' }))
    expect(screen.getByText(/ノコギリと たたかう/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /おまかせ/ })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'もどる' }))
    expect(screen.getByText('たたかわせる むしを えらぼう')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'ノコギリクワガタ' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'ノコギリに けってい！' }))
    fireEvent.click(screen.getByRole('button', { name: /^ミヤマクワガタ/ }))
    fireEvent.click(screen.getByRole('button', { name: 'ミヤマと たたかう！' }))
    expect(screen.getByLabelText('ノコギリクワガタ たい ミヤマクワガタ')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'よるの き の えだ（よこから みる）' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'もりの まるた（ななめから みる）' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'きりかぶ どひょう（ななめから みる）' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'もどる' }))
    expect(screen.getByRole('heading', { name: 'ミヤマクワガタ' })).toBeInTheDocument()
  })

  test('カブトムシ・クワガタ 11しゅるいずつ。あたらしい むしは それぞれの さいごに ならび、たたかえる', () => {
    renderGame()
    const names = (group: string) => within(screen.getByRole('region', { name: group })).getAllByRole('button').map(b => b.getAttribute('aria-label'))
    const kabuto = names('カブトムシの なかま'), kuwagata = names('クワガタの なかま')
    expect(kabuto).toHaveLength(11)
    expect(kuwagata).toHaveLength(11)
    expect(kabuto.slice(-5).map(n => n?.split('（')[0])).toEqual(['ネプチューンオオカブト', 'サタンオオカブト', 'ヒメカブト', 'ゴホンヅノカブト', 'ケンタウルスオオカブト'])
    expect(kuwagata.slice(-5).map(n => n?.split('（')[0])).toEqual(['オウゴンオニクワガタ', 'スマトラオオヒラタクワガタ', 'ヒラタクワガタ', 'アンタエウスオオクワガタ', 'タランドゥスオオツヤクワガタ'])

    fireEvent.click(screen.getByRole('button', { name: /^ケンタウルスオオカブト/ }))
    expect(screen.getByRole('heading', { name: 'ケンタウルスオオカブト' })).toBeInTheDocument()
    expect(screen.getByText('40〜85mm')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'ケンタウルスに けってい！' }))
    fireEvent.click(screen.getByRole('button', { name: /^タランドゥスオオツヤクワガタ/ }))
    fireEvent.click(screen.getByRole('button', { name: 'タランドゥスと たたかう！' }))
    expect(screen.getByLabelText('ケンタウルスオオカブト たい タランドゥスオオツヤクワガタ')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'きりかぶ どひょう（ななめから みる）' }))
    expect(screen.getByRole('meter', { name: 'ケンタウルスの げんき' })).toBeInTheDocument()
    expect(screen.getByRole('meter', { name: 'タランドゥスの げんき' })).toBeInTheDocument()
    advance(2.4)
    expect(battle()?.state).toBe('fight')
    expect(battle()?.f.map(f => f.sp.id)).toEqual(['centaurus', 'tarandus'])
  })

  test('おまかせで あいてを えらぶと、じぶんと ちがう むしに なる', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0)
    renderGame()
    fireEvent.click(screen.getByRole('button', { name: 'カブトムシに けってい！' }))
    fireEvent.click(screen.getByRole('button', { name: /おまかせ/ }))
    expect(screen.getByLabelText('カブトムシ たい ヘラクレスオオカブト')).toBeInTheDocument()
  })

  test('ばしょを えらぶと みているだけで たたかいが すすみ、しょうぶが つくと けっかが でる', () => {
    renderGame()
    chooseHerculesVsCaucasus()
    fireEvent.click(screen.getByRole('button', { name: 'きりかぶ どひょう（ななめから みる）' }))
    expect(screen.getByRole('status')).toHaveTextContent('はっけよい')
    expect(playReady).toHaveBeenCalled()
    expect(screen.getByRole('meter', { name: 'ヘラクレスの げんき' })).toHaveAttribute('aria-valuenow', '100')
    expect(screen.getByRole('meter', { name: 'コーカサスの げんき' })).toBeInTheDocument()

    advance(2.4)
    expect(playGo).toHaveBeenCalled()
    expect(battle()?.state).toBe('fight')

    // あいてを つかれきらせて、にげださせる。
    act(() => { battle()!.f[1].st = 0 })
    advance(.5)
    expect(battle()?.state).toBe('over')
    expect(screen.getByRole('status')).toHaveTextContent('コーカサスは にげだした！')
    expect(screen.getByRole('meter', { name: 'コーカサスの げんき' })).toHaveAttribute('aria-valuenow', '0')

    advance(3)
    expect(playWin).toHaveBeenCalled()
    expect(screen.getByRole('heading', { name: 'ヘラクレスの かち！' })).toBeInTheDocument()
    expect(screen.getByText('コーカサスは かなわないと おもって にげだした！')).toBeInTheDocument()
    expect(screen.queryByTestId('kabukuwa-cut-in')).not.toBeInTheDocument()
    expect(playCutIn).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: 'もういちど' }))
    expect(screen.queryByRole('heading', { name: 'ヘラクレスの かち！' })).not.toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('はっけよい')
  })

  test('けっかから あいて・ばしょを かえられる', () => {
    renderGame()
    chooseHerculesVsCaucasus()
    fireEvent.click(screen.getByRole('button', { name: 'もりの まるた（ななめから みる）' }))
    advance(2.4)
    act(() => { battle()!.f[0].st = 0 })
    advance(3.5)
    expect(screen.getByRole('heading', { name: 'コーカサスの かち！' })).toBeInTheDocument()
    expect(screen.getByText('ざんねん…')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'ばしょを かえる' }))
    expect(screen.getByText('たたかう ばしょを えらぼう')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'よるの き の えだ（よこから みる）' }))
    advance(2.4)
    act(() => { battle()!.f[1].st = 0 })
    advance(3.5)
    fireEvent.click(screen.getByRole('button', { name: 'あいてを かえる' }))
    expect(screen.getByText(/ヘラクレスと たたかう/)).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'コーカサスオオカブト' })).toBeInTheDocument()
  })

  test('けっかから じぶんを かえると、あいては そのままで ばしょ えらびへ すすむ', () => {
    renderGame()
    chooseHerculesVsCaucasus()
    fireEvent.click(screen.getByRole('button', { name: 'もりの まるた（ななめから みる）' }))
    advance(2.4)
    act(() => { battle()!.f[1].st = 0 })
    advance(3.5)
    const buttons = within(screen.getByRole('region', { name: 'ヘラクレスの かち！' })).getAllByRole('button').map(b => b.textContent)
    expect(buttons).toEqual(['もういちど', 'じぶんを かえる', 'あいてを かえる', 'ばしょを かえる'])

    fireEvent.click(screen.getByRole('button', { name: 'じぶんを かえる' }))
    expect(screen.getByText((_, el) => el?.tagName === 'P' && el.textContent === 'コーカサスと たたかう じぶんの むしを えらぼう')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'ヘラクレスオオカブト' })).toBeInTheDocument()
    // もどると ばしょ えらびへ（ホームへは でない）。
    fireEvent.click(screen.getByRole('button', { name: 'もどる' }))
    expect(screen.getByLabelText('ヘラクレスオオカブト たい コーカサスオオカブト')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'よるの き の えだ（よこから みる）' }))
    advance(2.4)
    act(() => { battle()!.f[0].st = 0 })
    advance(3.5)
    fireEvent.click(screen.getByRole('button', { name: 'じぶんを かえる' }))
    fireEvent.click(screen.getByRole('button', { name: /^ノコギリクワガタ/ }))
    fireEvent.click(screen.getByRole('button', { name: 'ノコギリに けってい！' }))
    expect(screen.getByLabelText('ノコギリクワガタ たい コーカサスオオカブト')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'きりかぶ どひょう（ななめから みる）' }))
    expect(battle()?.f.map(f => f.sp.id)).toEqual(['nokogiri', 'caucasus'])
  })

  test('おなじ むしどうしでも じぶんと あいてを みわけられる', () => {
    renderGame()
    fireEvent.click(screen.getByRole('button', { name: 'カブトムシに けってい！' }))
    fireEvent.click(screen.getByRole('button', { name: /^カブトムシ（/ }))
    fireEvent.click(screen.getByRole('button', { name: 'カブトムシと たたかう！' }))
    fireEvent.click(screen.getByRole('button', { name: 'よるの き の えだ（よこから みる）' }))
    expect(screen.getByRole('meter', { name: 'じぶんの カブトムシの げんき' })).toBeInTheDocument()
    expect(screen.getByRole('meter', { name: 'あいての カブトムシの げんき' })).toBeInTheDocument()
  })

  test('たたかいの とちゅうで もどると ばしょ えらびに もどり、すすみかたも とまる', () => {
    const { unmount } = renderGame()
    chooseHerculesVsCaucasus()
    fireEvent.click(screen.getByRole('button', { name: 'よるの き の えだ（よこから みる）' }))
    advance(1)
    fireEvent.click(screen.getByRole('button', { name: 'もどる' }))
    expect(screen.getByText('たたかう ばしょを えらぼう')).toBeInTheDocument()
    expect(cancelAnimationFrame).toHaveBeenCalled()
    expect(battle()).toBeUndefined()

    fireEvent.click(screen.getByRole('button', { name: 'きりかぶ どひょう（ななめから みる）' }))
    advance(1)
    unmount()
    expect(vi.getTimerCount()).toBe(0)
  })

  test('じぶんの むしが れっせいから ぎゃくてんした ときだけ カットインが はいり、たたかいが とまる', () => {
    renderGame()
    chooseHerculesVsCaucasus()
    fireEvent.click(screen.getByRole('button', { name: 'きりかぶ どひょう（ななめから みる）' }))
    advance(2.4)
    // げんきで おおきく まけていた ことに して、あいてを つかれきらせる。
    act(() => { battle()!.lowest[0] = .3; battle()!.behind[0] = .4; battle()!.f[1].st = 0 })
    advance(.2)
    expect(battle()?.state).toBe('over')
    expect(screen.getByTestId('kabukuwa-cut-in')).toHaveTextContent('ウオリャア')
    expect(screen.getByRole('status')).toHaveTextContent('ヘラクレスの ぎゃくてん！')
    expect(playCutIn).toHaveBeenCalledTimes(1)
    // BGM も カットインの あいだ こもらせて、あけたら もりあげる。
    expect(bgmCutIn).toHaveBeenCalledTimes(1)
    expect(bgmCutIn).toHaveBeenCalledWith(1.8, true)
    // カットインの あいだは とまって いる。
    const t = battle()!.stateT
    advance(1)
    expect(battle()!.stateT).toBe(t)
    expect(playWin).not.toHaveBeenCalled()

    advance(1)
    expect(screen.queryByTestId('kabukuwa-cut-in')).not.toBeInTheDocument()
    advance(3)
    expect(playWin).toHaveBeenCalled()
    expect(screen.getByRole('heading', { name: 'ヘラクレスの かち！' })).toBeInTheDocument()
  })

  test.each([
    ['hercules', 'caucasus', 6, 'throw', 'そりゃああ！'],
    ['hercules', 'caucasus', 44, 'pincer', 'がっちりぃ！'],
    ['neptunus', 'elephas', 94, 'rush', 'いっけぇぇぇ！'],
  ] as const)('きめてに あわせた カットイン: %s vs %s (%s)', (mineId, foeId, seed, variant, shout) => {
    renderGame()
    const mine = SPECIES.find(sp => sp.id === mineId)!
    const foe = SPECIES.find(sp => sp.id === foeId)!
    fireEvent.click(screen.getByRole('button', { name: `${mine.name}（${mine.home}）` }))
    fireEvent.click(screen.getByRole('button', { name: `${mine.short}に けってい！` }))
    fireEvent.click(screen.getByRole('button', { name: `${foe.name}（${foe.home}）` }))
    fireEvent.click(screen.getByRole('button', { name: `${foe.short}と たたかう！` }))
    vi.spyOn(Math, 'random').mockReturnValueOnce(seed / 2 ** 31)
    fireEvent.click(screen.getByRole('button', { name: 'もりの まるた（ななめから みる）' }))
    for (let i = 0; i < 900 && !screen.queryByTestId('kabukuwa-cut-in'); i++) advance(.1)
    expect(screen.getByTestId('kabukuwa-cut-in')).toHaveAttribute('data-variant', variant)
    expect(screen.getByTestId('kabukuwa-cut-in')).toHaveTextContent(shout)
    expect(screen.getByRole('status')).toHaveTextContent(shout)
    const time = battle()!.time
    advance(1)
    expect(battle()!.time).toBe(time)
    advance(1)
    expect(screen.queryByTestId('kabukuwa-cut-in')).not.toBeInTheDocument()
    expect(playCutIn).toHaveBeenCalledTimes(1)
  })

  test('あいてが ぎゃくてんして かった ときも カットインが はいる', () => {
    renderGame()
    chooseHerculesVsCaucasus()
    fireEvent.click(screen.getByRole('button', { name: 'もりの まるた（ななめから みる）' }))
    advance(2.4)
    act(() => { battle()!.lowest[1] = .3; battle()!.behind[1] = .4; battle()!.f[0].st = 0 })
    advance(.5)
    expect(battle()?.state).toBe('over')
    expect(screen.getByTestId('kabukuwa-cut-in')).toHaveTextContent('ぎゃくてん！')
    expect(screen.getByRole('status')).toHaveTextContent('コーカサスの ぎゃくてん！')
    expect(playCutIn).toHaveBeenCalledTimes(1)
  })

  test('なげで ぎゃくてんする ときは、きめての わざで カットイン → とんで いく', () => {
    renderGame()
    chooseHerculesVsCaucasus()
    // この たねでは ヘラクレスが ぎゃくてんして コーカサスを なげおとす。
    vi.spyOn(Math, 'random').mockReturnValueOnce(305 / 2 ** 31)
    fireEvent.click(screen.getByRole('button', { name: 'もりの まるた（ななめから みる）' }))
    for (let i = 0; i < 400 && !screen.queryByTestId('kabukuwa-cut-in'); i++) advance(.1)
    expect(screen.getByTestId('kabukuwa-cut-in')).toHaveTextContent('ぎゃくてん！')
    expect(playCutIn).toHaveBeenCalledTimes(1)
    // きめての なげで BGM が ひっこみ、つづけて カットインで こもる。
    expect(bgmHit).toHaveBeenCalled()
    expect(bgmCutIn).toHaveBeenCalledTimes(1)
    expect(vi.mocked(bgmHit).mock.invocationCallOrder.at(-1)).toBeLessThan(vi.mocked(bgmCutIn).mock.invocationCallOrder[0])
    // まだ おちて いない（とんで いく まえ）で、カットインの あいだは とまって いる。
    expect(battle()?.state).toBe('fight')
    expect(battle()?.f[1].state).toBe('thrown')
    const t = battle()!.time
    advance(1.5)
    expect(battle()!.time).toBe(t)

    advance(.5)
    expect(screen.queryByTestId('kabukuwa-cut-in')).not.toBeInTheDocument()
    advance(5)
    expect(battle()?.state).toBe('over')
    expect(playCutIn).toHaveBeenCalledTimes(1)
    expect(playWin).toHaveBeenCalled()
    expect(screen.getByRole('heading', { name: 'ヘラクレスの かち！' })).toBeInTheDocument()
  })

  test('せっせんで かった ときは「せっせん！」、あっしょうの ときは カットインを ださない', () => {
    renderGame()
    chooseHerculesVsCaucasus()
    fireEvent.click(screen.getByRole('button', { name: 'きりかぶ どひょう（ななめから みる）' }))
    advance(2.4)
    act(() => { battle()!.lowest[0] = .5; battle()!.f[1].st = 0 })
    advance(.5)
    expect(screen.getByTestId('kabukuwa-cut-in')).toHaveTextContent('せっせん！')
    expect(playCutIn).toHaveBeenCalledTimes(1)
  })

  test('BGM は たたかい ちゅうだけ ながれ、おとの ON/OFF に したがう', () => {
    const stopBgm = vi.fn()
    vi.mocked(startBgm).mockImplementation(() => stopBgm)
    renderGame()
    chooseHerculesVsCaucasus()
    expect(startBgm).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'きりかぶ どひょう（ななめから みる）' }))
    expect(startBgm).toHaveBeenCalledTimes(1)

    fireEvent.click(screen.getByRole('button', { name: 'おとを けす' }))
    expect(stopBgm).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getByRole('button', { name: 'おとを だす' }))
    expect(startBgm).toHaveBeenCalledTimes(2)

    advance(2.4)
    act(() => { battle()!.f[1].st = 0 })
    advance(.5)
    // しょうぶが ついたら とめて、かった おとを きかせる。
    expect(stopBgm).toHaveBeenCalledTimes(2)
    advance(3)
    expect(playWin).toHaveBeenCalled()
    expect(startBgm).toHaveBeenCalledTimes(2)

    fireEvent.click(screen.getByRole('button', { name: 'もういちど' }))
    expect(startBgm).toHaveBeenCalledTimes(3)
    fireEvent.click(screen.getByRole('button', { name: 'もどる' }))
    expect(stopBgm).toHaveBeenCalledTimes(3)
  })

  test('おとの ON/OFF を きりかえられる', () => {
    renderGame()
    fireEvent.click(screen.getByRole('button', { name: 'おとを けす' }))
    expect(screen.getByRole('button', { name: 'おとを だす' })).toHaveAttribute('aria-pressed', 'false')
  })
})
