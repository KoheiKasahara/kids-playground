import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import KoroMonBattlePlay from './KoroMonBattlePlay'
import { playDon, playEvolve, playWin } from './sounds'

vi.mock('./sounds', () => {
  const names = ['playSelect', 'playThrow', 'playSpinTick', 'playStop', 'playBounce', 'playDon', 'playSuccess', 'playMiss', 'playHit', 'playHeal', 'playGuard', 'playEvolveCharge', 'playEvolve', 'playWin', 'playLose']
  return Object.fromEntries(names.map(n => [n, vi.fn()]))
})

const KEY = 'koro-mon-battle:v1'
let frame: FrameRequestCallback | null
let time = 0
const store = new Map<string, string>()

beforeEach(() => {
  time = 0
  frame = null
  store.clear()
  vi.clearAllMocks()
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] })
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => { store.set(k, v) },
    removeItem: (k: string) => { store.delete(k) },
  })
  vi.stubGlobal('requestAnimationFrame', vi.fn((cb: FrameRequestCallback) => { frame = cb; return 1 }))
  vi.stubGlobal('cancelAnimationFrame', vi.fn())
  // ダイスは いつも 1面目（じぶんの タイプ）、むきは「たち」、先攻は あなた。
  vi.spyOn(Math, 'random').mockReturnValue(.1)
  // jsdom は canvas を かけないので、絵は かかずに うごきと もじ だけ たしかめる。
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

/** アニメーションと タイマーを いっしょに すすめる。 */
function advance(ms: number) {
  for (let t = 0; t < ms; t += 50) {
    act(() => {
      time += 50
      frame?.(time)
      vi.advanceTimersByTime(50)
    })
  }
}

const saved = () => JSON.parse(store.get(KEY) ?? 'null')
const message = () => document.querySelector('[aria-live="polite"]')?.textContent ?? ''
const fighter = (side: 'player' | 'cpu') => document.querySelector(`[data-side="${side}"]`) as HTMLElement
const hpOf = (side: 'player' | 'cpu') => within(fighter(side)).getByRole('meter').getAttribute('aria-valuenow')

function renderGame() {
  return render(<MemoryRouter><KoroMonBattlePlay /></MemoryRouter>)
}

/** タイトルから バトルまで すすむ（あなた：ヒノコロ、CPU：ミズポン）。 */
function startBattle() {
  fireEvent.click(screen.getByRole('button', { name: 'はじめる' }))
  fireEvent.click(screen.getByRole('button', { name: /^ヒノコロ(?!に)/ }))
  fireEvent.click(screen.getByRole('button', { name: 'ヒノコロに きめた！' }))
  fireEvent.click(screen.getByRole('button', { name: /^ミズポン/ }))
  fireEvent.click(screen.getByRole('button', { name: 'これで たたかう！' }))
  // ルーレットで 先攻が きまるまで。
  advance(2400)
}

/** とめる！で とめて、出目が きまるまで すすめる。 */
function stopAndLand() {
  fireEvent.click(screen.getByRole('button', { name: 'とめる！' }))
  advance(2000)
}

describe('コロコロ・モンバトル', () => {
  test('タイトルの 見出しと せってい', () => {
    renderGame()
    expect(screen.getByRole('heading', { name: 'コロコロ・モンバトル' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /ふつう/ }))
    expect(screen.getByRole('button', { name: /ふつう/ })).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(screen.getByRole('button', { name: /かんたん せってい/ }))
    expect(saved()).toMatchObject({ level: 'normal', easy: false })
  })

  test('ワザを えらんで ころがし、とめると ダメージが はいる。CPU の 番は じどうで すすむ', () => {
    renderGame()
    startBattle()
    expect(message()).toContain('あなたの ばん')
    expect(message()).toContain('2こ')
    const roll = screen.getByRole('button', { name: 'ころがす！' })
    expect(roll).toBeDisabled()
    // かんたん設定では きまりやすさの ★が 見える。
    expect(screen.getAllByLabelText(/きまりやすい|ときどき きまる|きまりにくい/).length).toBeGreaterThan(0)
    fireEvent.click(screen.getByRole('button', { name: /ひのこ/ }))
    fireEvent.click(roll)
    expect(screen.getByTestId('dice-mat')).toHaveAttribute('data-phase', 'spin')
    stopAndLand()
    expect(playDon).toHaveBeenCalled()
    expect(message()).toContain('「ひのこ」が きまった')
    expect(message()).toContain('たちで おまけ')
    expect(hpOf('cpu')).toBe('90')

    fireEvent.click(screen.getByRole('button', { name: 'つぎへ' }))
    expect(message()).toContain('CPUの ミズポン')
    expect(screen.queryByRole('button', { name: 'ころがす！' })).toBeNull()
    advance(4000)
    expect(screen.getByRole('button', { name: 'つぎへ' })).toBeInTheDocument()
    expect(Number(hpOf('player'))).toBeLessThan(120)

    fireEvent.click(screen.getByRole('button', { name: 'つぎへ' }))
    expect(message()).toContain('あなたの ばん')
    expect(message()).not.toContain('2こ')
  })

  test('2かいめの 番から しんかに チャレンジできる', () => {
    renderGame()
    startBattle()
    expect(screen.getByRole('button', { name: /しんかは つぎの ばんから/ })).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: /ひのこ/ }))
    fireEvent.click(screen.getByRole('button', { name: 'ころがす！' }))
    stopAndLand()
    fireEvent.click(screen.getByRole('button', { name: 'つぎへ' }))
    advance(4000)
    fireEvent.click(screen.getByRole('button', { name: 'つぎへ' }))

    fireEvent.click(screen.getByRole('button', { name: /しんか チャレンジ/ }))
    stopAndLand()
    expect(playEvolve).toHaveBeenCalled()
    expect(message()).toContain('ヒノドラコに しんかした')
    expect(within(fighter('player')).getByText('ヒノドラコ')).toBeInTheDocument()
    expect(saved().evolved).toEqual(['hinokoro'])
  })

  test('さいごまで たたかうと けっかが 出て、もういちど あそべる', () => {
    renderGame()
    startBattle()
    for (let i = 0; i < 40 && !screen.queryByRole('heading', { name: /かった|まけちゃった/ }); i++) {
      const next = screen.queryByRole('button', { name: /つぎへ|けっかを 見る/ })
      if (next) {
        fireEvent.click(next)
        continue
      }
      const stop = screen.queryByRole('button', { name: 'とめる！' })
      if (stop) {
        stopAndLand()
        continue
      }
      const roll = screen.queryByRole('button', { name: 'ころがす！' })
      if (roll) {
        const moves = within(screen.getByRole('group', { name: 'ワザ' })).getAllByRole('button').filter(b => !(b as HTMLButtonElement).disabled)
        fireEvent.click(moves.at(-1)!)
        fireEvent.click(roll)
        continue
      }
      advance(1000)
    }
    expect(screen.getByRole('heading', { name: /かった|まけちゃった/ })).toBeInTheDocument()
    if (screen.queryByRole('heading', { name: 'かった！' })) {
      expect(playWin).toHaveBeenCalled()
      expect(saved().wins).toEqual(['easy'])
    }
    fireEvent.click(screen.getByRole('button', { name: 'もういちど' }))
    advance(2400)
    expect(message()).toContain('あなたの ばん')
    expect(hpOf('player')).toBe('120')
  })

  test('かんたん設定を けすと ダイスのかたを えらぶ', () => {
    renderGame()
    fireEvent.click(screen.getByRole('button', { name: /かんたん せってい/ }))
    fireEvent.click(screen.getByRole('button', { name: 'はじめる' }))
    fireEvent.click(screen.getByRole('button', { name: /きめた！/ }))
    fireEvent.click(screen.getByRole('button', { name: 'これで たたかう！' }))
    expect(screen.getByRole('heading', { name: /ダイスの かた/ })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /いっぱつ/ }))
    expect(saved().diceStyle).toBe('ippatsu')
    fireEvent.click(screen.getByRole('button', { name: 'バトル スタート！' }))
    advance(2400)
    // かんたん設定で ないときは ★を 出さない。
    expect(screen.queryAllByLabelText(/きまりやすい|ときどき きまる|きまりにくい/)).toHaveLength(0)
  })

  test('おなじ ワザは つづけて つかえない', () => {
    renderGame()
    fireEvent.click(screen.getByRole('button', { name: /かんたん せってい/ }))
    fireEvent.click(screen.getByRole('button', { name: 'はじめる' }))
    fireEvent.click(screen.getByRole('button', { name: /きめた！/ }))
    fireEvent.click(screen.getByRole('button', { name: 'これで たたかう！' }))
    fireEvent.click(screen.getByRole('button', { name: 'バトル スタート！' }))
    advance(2400)
    fireEvent.click(screen.getByRole('button', { name: /ひのこ/ }))
    fireEvent.click(screen.getByRole('button', { name: 'ころがす！' }))
    stopAndLand()
    fireEvent.click(screen.getByRole('button', { name: 'つぎへ' }))
    advance(4000)
    fireEvent.click(screen.getByRole('button', { name: 'つぎへ' }))
    const hinoko = screen.getByRole('button', { name: /ひのこ/ })
    expect(hinoko).toBeDisabled()
    expect(hinoko).toHaveTextContent('つづけて つかえない')
  })

  test('もどるで タイトルへ もどり、モンスターは ほぞん される', () => {
    renderGame()
    startBattle()
    fireEvent.click(screen.getByRole('button', { name: 'もどる' }))
    expect(screen.getByRole('button', { name: 'はじめる' })).toBeInTheDocument()
    expect(saved().monster).toBe('hinokoro')
  })

  test('うごきを へらす せっていでは すぐに 出目が きまる', () => {
    vi.stubGlobal('matchMedia', vi.fn((q: string) => ({ matches: q.includes('reduce'), media: q, addEventListener: vi.fn(), removeEventListener: vi.fn() })))
    renderGame()
    fireEvent.click(screen.getByRole('button', { name: 'はじめる' }))
    fireEvent.click(screen.getByRole('button', { name: /きめた！/ }))
    fireEvent.click(screen.getByRole('button', { name: 'これで たたかう！' }))
    advance(1000)
    fireEvent.click(screen.getByRole('button', { name: /ひのこ/ }))
    fireEvent.click(screen.getByRole('button', { name: 'ころがす！' }))
    expect(screen.getByTestId('dice-mat')).toHaveAttribute('data-phase', 'land')
    act(() => { vi.advanceTimersByTime(300) })
    expect(message()).toContain('きまった')
  })
})
