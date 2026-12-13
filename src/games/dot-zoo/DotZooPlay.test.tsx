import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import DotZooPlay from './DotZooPlay'
import { playCry, playFlapSound, playKatydidCall, playWhiteEyeSong, startBgm } from './sounds'
import { dropFood, wheelFrame, type World } from './sim'

vi.mock('./sounds', async importOriginal => {
  const actual = await importOriginal<typeof import('./sounds')>()
  return { ...Object.fromEntries(Object.keys(actual).map(key => [key, vi.fn()])), startBgm: vi.fn(() => () => {}) }
})

let frame: FrameRequestCallback | null
let time: number
let portrait = false
const store = new Map<string, string>()
beforeEach(() => {
  time = 0
  frame = null
  portrait = false
  store.clear()
  vi.clearAllMocks()
  vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => { store.set(k, v) }, removeItem: (k: string) => { store.delete(k) } })
  vi.stubGlobal('requestAnimationFrame', vi.fn((cb: FrameRequestCallback) => { frame = cb; return 1 }))
  vi.stubGlobal('cancelAnimationFrame', vi.fn())
  vi.stubGlobal('matchMedia', vi.fn((q: string) => ({ matches: q.includes('portrait') && portrait, addEventListener: vi.fn(), removeEventListener: vi.fn() })))
  // jsdom は canvas を かけないので、絵は かかずに すすみかたと 画面の 文字だけ たしかめる。
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

function advance(n: number) {
  act(() => { for (let i = 0; i < n; i++) { time += 1000 / 30; frame?.(time) } })
}

const zoo = () => (window as unknown as { __dotZoo: World }).__dotZoo

/** jsdom の canvas は 640x360（ドット 1ばい）として あつかわれる。ここは (5, 5) の マスの まんなか。 */
function tapCenter() {
  const canvas = screen.getByLabelText(/どうぶつえん。/)
  const opts = { clientX: 320, clientY: 180, pointerId: 1, isPrimary: true, button: 0, pointerType: 'mouse' }
  fireEvent.pointerDown(canvas, opts)
  fireEvent.pointerUp(canvas, opts)
}

describe('dot-zoo play', () => {
  test('まっさらから はじめて どうぶつを おき、えさを あげると たべにくる', () => {
    render(<MemoryRouter><DotZooPlay /></MemoryRouter>)
    expect(screen.getByRole('heading', { name: 'ドットの どうぶつえん' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /まっさらから/ }))
    advance(2)
    expect(zoo().animals).toHaveLength(0)
    expect(startBgm).toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: /どうぶつ$/ }))
    fireEvent.click(screen.getByRole('button', { name: /^キリン 0\/1/ }))
    tapCenter()
    expect(zoo().animals.map(a => a.species)).toEqual(['giraffe'])
    expect(screen.getByRole('button', { name: 'どうぶつの ようすを みる（1 / 12）' })).toBeInTheDocument()
    // キリンは 1とうまで
    expect(screen.getByRole('button', { name: /^キリン 1\/1 いっぱい/ })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /えさ$/ }))
    fireEvent.click(screen.getByRole('button', { name: 'おにく' }))
    tapCenter()
    expect(screen.getByRole('status')).toHaveTextContent('たべる どうぶつが いないよ')
    expect(zoo().foods).toHaveLength(0)

    const matchingFood = screen.getByRole('checkbox', { name: 'たべる こが いる えさだけ' })
    fireEvent.click(matchingFood)
    expect(screen.queryByRole('button', { name: 'おにく' })).toBeNull()
    expect(screen.getByRole('button', { name: 'くさ' })).toBeVisible()
    fireEvent.click(matchingFood)
    expect(screen.getByRole('button', { name: 'おにく' })).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByRole('button', { name: 'くさ' })).toHaveAccessibleDescription('たべるこ あり')
    fireEvent.click(screen.getByRole('button', { name: 'くさ' }))
    tapCenter()
    expect(zoo().foods).toHaveLength(1)
    advance(30 * 12)
    expect(zoo().foods).toHaveLength(0)
    expect(store.get('dot-zoo-v1')).toContain('giraffe')
  })

  test('よると あさを きりかえても えさが きえない', () => {
    render(<MemoryRouter><DotZooPlay /></MemoryRouter>)
    fireEvent.click(screen.getByRole('button', { name: /まっさらから/ }))
    const world = zoo()
    fireEvent.click(screen.getByRole('button', { name: /どうぶつ$/ }))
    fireEvent.click(screen.getByRole('button', { name: /^キツネ/ }))
    tapCenter()
    fireEvent.click(screen.getByRole('button', { name: /えさ$/ }))
    fireEvent.click(screen.getByRole('button', { name: 'おにく' }))
    tapCenter()
    const hunger = world.animals[0].hunger
    fireEvent.click(screen.getByRole('button', { name: /よるに する/ }))
    expect(world.night).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: /あさに する/ }))
    expect(world.night).toBe(false)
    expect(world.animals[0].hunger).toBe(hunger)
    expect(world.foods).toHaveLength(1)
  })

  test('かたづけで どうぶつを もどせる', () => {
    render(<MemoryRouter><DotZooPlay /></MemoryRouter>)
    fireEvent.click(screen.getByRole('button', { name: /まっさらから/ }))
    fireEvent.click(screen.getByRole('button', { name: /どうぶつ$/ }))
    fireEvent.click(screen.getByRole('button', { name: /^パンダ/ }))
    tapCenter()
    expect(zoo().animals).toHaveLength(1)
    fireEvent.click(screen.getByRole('button', { name: /かたづけ$/ }))
    tapCenter()
    expect(zoo().animals).toHaveLength(0)
  })

  test('つづきから あそべて、もどると タイトル', () => {
    store.set('dot-zoo-v1', JSON.stringify({ objects: [{ k: 'tree', x: 1, z: 1, seed: 3 }], animals: [{ s: 'lion', x: 5.5, z: 5.5 }], clock: .3 }))
    render(<MemoryRouter><DotZooPlay /></MemoryRouter>)
    fireEvent.click(screen.getByRole('button', { name: /つづきから/ }))
    advance(2)
    expect(zoo().animals.map(a => a.species)).toEqual(['lion'])
    expect(zoo().objects.map(o => o.kind)).toEqual(['tree'])
    fireEvent.click(screen.getByRole('button', { name: 'もどる' }))
    expect(screen.getByRole('heading', { name: 'ドットの どうぶつえん' })).toBeInTheDocument()
  })

  test('おんがくを けすと おぼえておく', () => {
    render(<MemoryRouter><DotZooPlay /></MemoryRouter>)
    fireEvent.click(screen.getByRole('button', { name: 'おんがくを けす' }))
    expect(store.get('dot-zoo-music-v1')).toBe('off')
    fireEvent.click(screen.getByRole('button', { name: /まっさらから/ }))
    expect(startBgm).not.toHaveBeenCalled()
  })

  test('ながめる ときは どうぶつを おどろかせずに ようすを よめる', () => {
    render(<MemoryRouter><DotZooPlay /></MemoryRouter>)
    fireEvent.click(screen.getByRole('button', { name: /まっさらから/ }))
    fireEvent.click(screen.getByRole('button', { name: /どうぶつ$/ }))
    fireEvent.click(screen.getByRole('button', { name: /^カワウソ/ }))
    tapCenter()
    const otter = zoo().animals[0]
    const mood = otter.mood
    fireEvent.click(screen.getByRole('button', { name: 'ながめる' }))
    tapCenter()
    expect(screen.getByRole('status')).toHaveTextContent('カワウソ ひとやすみ')
    expect(otter.state).toBe('idle')
    expect(otter.mood).toBe(mood)
    fireEvent.click(screen.getByRole('button', { name: 'ボタンを だす' }))
    tapCenter()
    expect(screen.getByRole('heading', { name: /カワウソ くんくん/ })).toBeVisible()
  })

  test('おなじ しゅるいの こを ばんごうで みわける', () => {
    store.set('dot-zoo-v1', JSON.stringify({ animals: [{ s: 'fox', x: 3, z: 3 }, { s: 'fox', x: 7, z: 7 }] }))
    render(<MemoryRouter><DotZooPlay /></MemoryRouter>)
    fireEvent.click(screen.getByRole('button', { name: /つづきから/ }))
    fireEvent.click(screen.getByRole('button', { name: /どうぶつの ようすを みる/ }))
    expect(screen.getByRole('heading', { name: /キツネ（1ばん）/ })).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: /つぎの どうぶつ/ }))
    expect(screen.getByRole('heading', { name: /キツネ（2ばん）/ })).toBeVisible()
    fireEvent.click(screen.getByText('えんの なかま（1しゅるい）'))
    fireEvent.click(screen.getByRole('button', { name: 'キツネ（1ばん）' }))
    expect(screen.getByRole('heading', { name: /キツネ（1ばん）/ })).toHaveFocus()
    expect(screen.getByRole('heading', { name: /キツネ（1ばん）/ })).toBeVisible()
  })

  test('あたらしい なかまを むかえたら あしあとから すぐ おせわできる', () => {
    store.set('dot-zoo-v1', JSON.stringify({ animals: [{ s: 'fox', x: 2.5, z: 2.5 }] }))
    render(<MemoryRouter><DotZooPlay /></MemoryRouter>)
    fireEvent.click(screen.getByRole('button', { name: /つづきから/ }))
    fireEvent.click(screen.getByRole('button', { name: /どうぶつ$/ }))
    fireEvent.click(screen.getByRole('button', { name: /^カワウソ/ }))
    tapCenter()
    const paw = screen.getByRole('button', { name: /どうぶつの ようすを みる/ })
    expect(paw).toHaveAccessibleDescription('あたらしい なかま：カワウソ')
    fireEvent.click(paw)
    expect(screen.getByRole('heading', { name: /カワウソ/ })).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: /つぎの どうぶつ/ }))
    expect(screen.getByRole('heading', { name: /キツネ/ })).toBeVisible()
  })

  test('なかまいちらんから おなかが すいた こを みつけて えさを あげる', () => {
    store.set('dot-zoo-v1', JSON.stringify({ animals: [{ s: 'camel', x: 3, z: 3, h: .2 }, { s: 'otter', x: 7, z: 7, h: .9 }] }))
    render(<MemoryRouter><DotZooPlay /></MemoryRouter>)
    fireEvent.click(screen.getByRole('button', { name: /つづきから/ }))
    fireEvent.click(screen.getByRole('button', { name: /どうぶつの ようすを みる/ }))
    expect(screen.getByText('いっぱい')).toBeVisible()
    fireEvent.click(screen.getByText('えんの なかま（2しゅるい）'))
    fireEvent.click(screen.getByRole('button', { name: /カワウソ.*ぺこぺこ/ }))
    fireEvent.click(screen.getByRole('button', { name: 'さかなを あげる' }))
    advance(30 * 8)
    fireEvent.click(screen.getByText('えんの なかま（2しゅるい）'))
    expect(screen.getByRole('button', { name: 'カワウソ' })).toBeVisible()
  })

  test('むかえる まえに すきな えさと ものを くらべられる', () => {
    render(<MemoryRouter><DotZooPlay /></MemoryRouter>)
    fireEvent.click(screen.getByRole('button', { name: /まっさらから/ }))
    fireEvent.click(screen.getByRole('button', { name: /どうぶつ$/ }))
    const search = screen.getByRole('searchbox', { name: 'むかえる どうぶつを さがす' })
    fireEvent.change(search, { target: { value: 'クンクン さかな' } })
    expect(screen.queryByRole('button', { name: /^ダチョウ/ })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /^カワウソ/ }))
    const preview = screen.getByLabelText('カワウソの すきなもの')
    expect(preview).toHaveTextContent('しぐさ くんくん')
    fireEvent.click(screen.getByRole('button', { name: 'こえを きく' }))
    expect(playCry).toHaveBeenCalledWith('otter')
    expect(preview).toHaveTextContent('さかな')
    expect(preview).toHaveTextContent('いけ・いわ')
    fireEvent.change(search, { target: { value: '' } })
    fireEvent.click(screen.getByRole('button', { name: /^ダチョウ/ }))
    expect(screen.queryByLabelText('カワウソの すきなもの')).toBeNull()
    expect(screen.getByLabelText('ダチョウの すきなもの')).toHaveTextContent('くさ・くだもの')
    expect(zoo().animals).toHaveLength(0)
  })

  test('ペンギンを えらんだまま いけを つくって むかえる', () => {
    render(<MemoryRouter><DotZooPlay /></MemoryRouter>)
    fireEvent.click(screen.getByRole('button', { name: /まっさらから/ }))
    fireEvent.click(screen.getByRole('button', { name: /どうぶつ$/ }))
    fireEvent.click(screen.getByRole('button', { name: /^ペンギン/ }))
    fireEvent.click(screen.getByRole('button', { name: 'いけを つくる' }))
    tapCenter()
    expect(zoo().objects.map(o => o.kind)).toEqual(['pond'])
    expect(screen.getByRole('button', { name: /^ペンギン/ })).toHaveAttribute('aria-pressed', 'true')
    tapCenter()
    expect(zoo().animals.map(a => a.species)).toEqual(['penguin'])
  })

  test('ながめる モードで タップした いけの なかまだけを しらべる', () => {
    store.set('dot-zoo-v1', JSON.stringify({
      objects: [{ k: 'pond', x: 4, z: 4 }, { k: 'pond', x: 0, z: 0 }],
      animals: [{ s: 'duck', x: 4.5, z: 4.5 }, { s: 'otter', x: 1.5, z: 1.5 }],
    }))
    render(<MemoryRouter><DotZooPlay /></MemoryRouter>)
    fireEvent.click(screen.getByRole('button', { name: /つづきから/ }))
    fireEvent.click(screen.getByRole('button', { name: 'ながめる' }))
    tapCenter()
    expect(screen.getByRole('status')).toHaveTextContent('この いけの なかま アヒル × 1')
    expect(screen.getByRole('status')).toHaveTextContent('あおい トンボが みずの うえを すいすい')
    expect(screen.getByRole('status')).not.toHaveTextContent('ホタル')
    fireEvent.change(screen.getByRole('combobox', { name: 'かんさつする じかん' }), { target: { value: 'day' } })
    tapCenter()
    expect(screen.getByRole('status')).toHaveTextContent(/トンボ.*オタマジャクシが しっぽを ふりふり/)
    fireEvent.change(screen.getByRole('combobox', { name: 'かんさつする じかん' }), { target: { value: 'morning' } })
    tapCenter()
    expect(screen.getByRole('status')).toHaveTextContent('アメンボが みずの うえを すべっているよ')
    fireEvent.change(screen.getByRole('combobox', { name: 'かんさつする じかん' }), { target: { value: 'evening' } })
    tapCenter()
    expect(screen.getByRole('status')).toHaveTextContent(/アヒル × 1.*メダカが さっと ひろがった/)
    expect(zoo().objects[0].medakaStartledAt).toBe(zoo().time)
    expect(zoo().objects[1].medakaStartledAt).toBeUndefined()
    const startledAt = zoo().time
    zoo().time += .5
    tapCenter()
    expect(zoo().objects[0].medakaStartledAt).toBe(startledAt)
    expect(screen.getByRole('status')).toHaveTextContent('メダカの むれを そっと みてみよう')
    zoo().time = startledAt + 1.5
    tapCenter()
    expect(zoo().objects[0].medakaStartledAt).toBe(zoo().time)
    fireEvent.click(screen.getByRole('button', { name: /よるに する/ }))
    tapCenter()
    expect(screen.getByRole('status')).toHaveTextContent('アヒル × 1。みずべで ホタルが ぴかぴか')
    zoo().animals[0].x = 8.5
    tapCenter()
    expect(screen.getByRole('status')).toHaveTextContent(/^みずべで ホタルが ぴかぴか$/)
  })

  test('いけを のぞくと その いけに うかぶ えさを かぞえる', () => {
    store.set('dot-zoo-v1', JSON.stringify({ objects: [{ k: 'pond', x: 4, z: 4 }, { k: 'pond', x: 0, z: 0 }] }))
    render(<MemoryRouter><DotZooPlay /></MemoryRouter>)
    fireEvent.click(screen.getByRole('button', { name: /つづきから/ }))
    dropFood(zoo(), 'twig', 4.5, 4.5)
    dropFood(zoo(), 'twig', 6.5, 5.5)
    dropFood(zoo(), 'fish', 5.5, 6.5)
    dropFood(zoo(), 'fish', 1.5, 1.5)
    fireEvent.click(screen.getByRole('button', { name: 'ながめる' }))
    tapCenter()
    expect(screen.getByRole('status')).toHaveTextContent('うかんでいる えさ きのえだ × 2・さかな × 1')
  })

  test('きを タップすると とまっている とりの なまえが わかる', () => {
    store.set('dot-zoo-v1', JSON.stringify({
      objects: [{ k: 'tree', x: 5, z: 5 }, { k: 'tree', x: 1, z: 1 }],
      animals: [{ s: 'owl', x: 5.5, z: 5.5, nickname: 'つき' }, { s: 'macaw', x: 1.5, z: 1.5 }],
    }))
    render(<MemoryRouter><DotZooPlay /></MemoryRouter>)
    fireEvent.click(screen.getByRole('button', { name: /つづきから/ }))
    fireEvent.click(screen.getByRole('button', { name: 'ながめる' }))
    tapCenter()
    expect(screen.getByRole('status')).toHaveTextContent('きの うえ：つき（フクロウ） とまっているよ')
  })

  test('あいている とまりぎと、とまっている とりを しらべる', () => {
    store.set('dot-zoo-v1', JSON.stringify({
      objects: [{ k: 'perch', x: 5, z: 5 }],
      animals: [{ s: 'owl', x: 1.5, z: 1.5 }],
    }))
    render(<MemoryRouter><DotZooPlay /></MemoryRouter>)
    fireEvent.click(screen.getByRole('button', { name: /つづきから/ }))
    fireEvent.click(screen.getByRole('button', { name: 'ながめる' }))
    tapCenter()
    expect(screen.getByRole('status')).toHaveTextContent('この とまりぎは あいているよ')
    const owl = zoo().animals[0]
    owl.perch = zoo().objects[0].id
    owl.state = 'sleep'
    tapCenter()
    expect(screen.getByRole('status')).toHaveTextContent('とまりぎの うえ：フクロウ すやすや')
  })

  test('しげみの そばの ハリネズミを おこさずに みつける', () => {
    store.set('dot-zoo-v1', JSON.stringify({
      objects: [{ k: 'bush', x: 5, z: 5 }],
      animals: [{ s: 'hedgehog', x: 6.5, z: 5.5 }, { s: 'fox', x: 1.5, z: 1.5 }],
    }))
    render(<MemoryRouter><DotZooPlay /></MemoryRouter>)
    fireEvent.click(screen.getByRole('button', { name: /つづきから/ }))
    fireEvent.click(screen.getByRole('button', { name: 'ながめる' }))
    const hedgehog = zoo().animals[0]
    hedgehog.state = 'sleep'
    tapCenter()
    expect(screen.getByRole('status')).toHaveTextContent('しげみの そば：ハリネズミ すやすや')
    expect(screen.getByRole('status')).not.toHaveTextContent('キツネ')
    expect(hedgehog.state).toBe('sleep')
    hedgehog.x = 8.5
    tapCenter()
    expect(screen.getByRole('status')).toHaveTextContent('いまは しずかだよ')
  })

  test('まるまった ダンゴムシを のぞいても やすむ じかんは のびない', () => {
    render(<MemoryRouter><DotZooPlay /></MemoryRouter>)
    fireEvent.click(screen.getByRole('button', { name: /まっさらから/ }))
    fireEvent.click(screen.getByRole('button', { name: /もの$/ }))
    fireEvent.click(screen.getByRole('button', { name: /^いわ / }))
    tapCenter()
    fireEvent.click(screen.getByRole('button', { name: 'ながめる' }))
    tapCenter()
    const rock = zoo().objects[0]
    const until = rock.pillbugRest!.until
    zoo().time = until - .5
    tapCenter()
    expect(screen.getByRole('status')).toHaveTextContent('まだ まるまっているよ')
    expect(rock.pillbugRest!.until).toBe(until)
    zoo().time = until
    tapCenter()
    expect(screen.getByRole('status')).toHaveTextContent('また あるきだしたよ')
    expect(rock.pillbugRest!.until).toBe(until)
    zoo().time = until + 2
    tapCenter()
    expect(screen.getByRole('status')).toHaveTextContent('くるんと まるまった')
    expect(rock.pillbugRest!.until).toBe(until + 4)
  })

  test('えんの なかまを ひらいたまま ハムスターの ねおきを みられる', () => {
    store.set('dot-zoo-v1', JSON.stringify({ animals: [{ s: 'fox', x: 1, z: 1 }, { s: 'hamster', x: 5, z: 5, h: .85 }], clock: .3 }))
    render(<MemoryRouter><DotZooPlay /></MemoryRouter>)
    fireEvent.click(screen.getByRole('button', { name: /つづきから/ }))
    fireEvent.click(screen.getByRole('button', { name: /どうぶつの ようすを みる/ }))
    fireEvent.click(screen.getByText(/えんの なかま（/))
    advance(300)
    expect(screen.getByRole('button', { name: /ハムスター.*すやすや/ })).toBeVisible()
    fireEvent.click(screen.getByRole('checkbox', { name: 'おきている こだけ' }))
    expect(screen.queryByRole('button', { name: /^ハムスター/ })).toBeNull()
    fireEvent.click(screen.getByRole('checkbox', { name: 'ぺこぺこの こだけ' }))
    fireEvent.click(screen.getByRole('button', { name: /よるに する/ }))
    advance(300)
    expect(screen.getByRole('button', { name: /^ハムスター/ })).toHaveTextContent('ぺこぺこ')
  })

  test('ねている ハムスターの ようすから よるに あいにいける', () => {
    store.set('dot-zoo-v1', JSON.stringify({ animals: [{ s: 'hamster', x: 5, z: 5, h: .85 }], clock: .3 }))
    render(<MemoryRouter><DotZooPlay /></MemoryRouter>)
    fireEvent.click(screen.getByRole('button', { name: /つづきから/ }))
    fireEvent.click(screen.getByRole('button', { name: /どうぶつの ようすを みる/ }))
    for (let frame = 0; frame < 300 && zoo().animals[0].state !== 'sleep'; frame++) advance(1)
    expect(screen.getByRole('status')).toHaveTextContent('ハムスターが ねむったよ')
    expect(screen.getByText('おきたら あげる えさ')).toBeVisible()
    expect(screen.getByRole('button', { name: 'ひまわりの たねを あげる' })).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: 'よるに あいにいく' }))
    expect(zoo().night).toBe(true)
    expect(screen.queryByRole('button', { name: 'よるに あいにいく' })).toBeNull()
    for (let frame = 0; frame < 300 && zoo().animals[0].state === 'sleep'; frame++) advance(1)
    expect(screen.getByRole('status')).toHaveTextContent('ハムスターが おきたよ')
    const seeds = screen.getByRole('button', { name: 'ひまわりの たねを あげる' })
    expect(seeds).toBeEnabled()
    fireEvent.click(seeds)
    expect(zoo().foods[0]).toMatchObject({ kind: 'sunflowerSeed', recipient: zoo().animals[0].id })
    advance(450)
    expect(zoo().foods).toHaveLength(0)
    expect(zoo().animals[0].hunger).toBeLessThan(.5)
  })

  test('ヤシに くる いきものを あさから よるまで かんさつする', () => {
    store.set('dot-zoo-v1', JSON.stringify({ animals: [], objects: [{ k: 'palm', x: 5, z: 5 }], clock: .3 }))
    render(<MemoryRouter><DotZooPlay /></MemoryRouter>)
    fireEvent.click(screen.getByRole('button', { name: /つづきから/ }))
    fireEvent.click(screen.getByRole('button', { name: 'ながめる' }))
    tapCenter()
    expect(screen.getByRole('status')).toHaveTextContent('セミが ミンミン')
    fireEvent.change(screen.getByRole('combobox', { name: 'かんさつする じかん' }), { target: { value: 'morning' } })
    tapCenter()
    expect(screen.getByRole('status')).toHaveTextContent('ヤシの はに メジロが ちょこん')
    expect(playWhiteEyeSong).toHaveBeenCalledTimes(1)
    fireEvent.change(screen.getByRole('combobox', { name: 'かんさつする じかん' }), { target: { value: 'evening' } })
    tapCenter()
    expect(screen.getByRole('status')).toHaveTextContent('ヤシガニが おおきな はさみで みきを よじのぼるよ')
    fireEvent.change(screen.getByRole('combobox', { name: 'かんさつする じかん' }), { target: { value: 'night' } })
    tapCenter()
    expect(screen.getByRole('status')).toHaveTextContent('ヤモリが ヤシの みきを ぺたぺた')
  })

  test('おなじ きで あさは キツツキ、ゆうがたは クワガタを みつける', () => {
    store.set('dot-zoo-v1', JSON.stringify({ animals: [], objects: [{ k: 'tree', x: 5, z: 5 }], clock: .1 }))
    render(<MemoryRouter><DotZooPlay /></MemoryRouter>)
    fireEvent.click(screen.getByRole('button', { name: /つづきから/ }))
    fireEvent.click(screen.getByRole('button', { name: 'ながめる' }))
    tapCenter()
    expect(screen.getByRole('status')).toHaveTextContent('キツツキが きを ココココン')
    fireEvent.change(screen.getByRole('combobox', { name: 'かんさつする じかん' }), { target: { value: 'evening' } })
    tapCenter()
    expect(screen.getByRole('status')).toHaveTextContent('クワガタが きの みきを ゆっくり のぼっているよ')
    fireEvent.click(screen.getByRole('button', { name: /よるに する/ }))
    tapCenter()
    expect(screen.getByRole('status')).not.toHaveTextContent(/キツツキ|クワガタ/)
  })

  test('ゆうがたの しげみで コオロギを みつける', () => {
    store.set('dot-zoo-v1', JSON.stringify({ animals: [], objects: [{ k: 'bush', x: 5, z: 5 }], clock: .3 }))
    render(<MemoryRouter><DotZooPlay /></MemoryRouter>)
    fireEvent.click(screen.getByRole('button', { name: /つづきから/ }))
    fireEvent.click(screen.getByRole('button', { name: 'ながめる' }))
    fireEvent.change(screen.getByRole('combobox', { name: 'かんさつする じかん' }), { target: { value: 'evening' } })
    tapCenter()
    expect(screen.getByRole('status')).toHaveTextContent('コオロギが コロコロ ないているよ')
  })

  test('はなばたけで ひると よるの むしを みくらべる', () => {
    store.set('dot-zoo-v1', JSON.stringify({ animals: [{ s: 'alpaca', x: 1.5, z: 1.5 }] }))
    render(<MemoryRouter><DotZooPlay /></MemoryRouter>)
    fireEvent.click(screen.getByRole('button', { name: /つづきから/ }))
    fireEvent.click(screen.getByRole('button', { name: /もの$/ }))
    fireEvent.click(screen.getByRole('button', { name: /^はなばたけ / }))
    tapCenter()
    fireEvent.click(screen.getByRole('button', { name: 'ながめる' }))
    tapCenter()
    expect(screen.getByRole('status')).toHaveTextContent('テントウムシ')
    fireEvent.change(screen.getByRole('combobox', { name: 'かんさつする じかん' }), { target: { value: 'evening' } })
    tapCenter()
    expect(screen.getByRole('status')).toHaveTextContent('カタツムリが はなの あいだを ゆっくり はっているよ')
    fireEvent.click(screen.getByRole('button', { name: /よるに する/ }))
    tapCenter()
    expect(screen.getByRole('status')).toHaveTextContent('ホタルが ついたり きえたり。はなばたけが すきな なかま：アルパカ')
  })

  test('あさは ひまわりの たねを おとしても アリを みつけられる', () => {
    store.set('dot-zoo-v1', JSON.stringify({ animals: [{ s: 'chipmunk', x: 1, z: 1 }], objects: [{ k: 'sunflower', x: 5, z: 5 }], clock: .1 }))
    render(<MemoryRouter><DotZooPlay /></MemoryRouter>)
    fireEvent.click(screen.getByRole('button', { name: /つづきから/ }))
    fireEvent.click(screen.getByRole('button', { name: 'ながめる' }))
    tapCenter()
    expect(screen.getByRole('status')).toHaveTextContent(/たねが ぽろり！.*アリが ぎょうれつ/)
    tapCenter()
    expect(screen.getByRole('status')).toHaveTextContent(/たねが おちているよ.*アリが ぎょうれつ/)
    expect(zoo().foods.map(f => f.kind)).toEqual(['sunflowerSeed'])
  })

  test('ひるの ひまわりで ミツバチを かんさつする', () => {
    render(<MemoryRouter><DotZooPlay /></MemoryRouter>)
    fireEvent.click(screen.getByRole('button', { name: /まっさらから/ }))
    fireEvent.click(screen.getByRole('button', { name: /もの$/ }))
    fireEvent.click(screen.getByRole('button', { name: /^ひまわり / }))
    tapCenter()
    fireEvent.click(screen.getByRole('button', { name: 'ながめる' }))
    tapCenter()
    expect(screen.getByRole('status')).toHaveTextContent('ミツバチが ひまわりの みつを あつめているよ')
    fireEvent.change(screen.getByRole('combobox', { name: 'かんさつする じかん' }), { target: { value: 'morning' } })
    tapCenter()
    expect(screen.getByRole('status')).toHaveTextContent('ひまわりの あしもとで アリが ぎょうれつ')
    fireEvent.click(screen.getByRole('button', { name: /よるに する/ }))
    tapCenter()
    expect(screen.getByRole('status')).toHaveTextContent('しろい ガが ひまわりの そばを ひらひら')
  })

  test('ひまわりを タップして たねを おとす', () => {
    store.set('dot-zoo-v1', JSON.stringify({ animals: [{ s: 'chipmunk', x: 2.5, z: 2.5 }] }))
    render(<MemoryRouter><DotZooPlay /></MemoryRouter>)
    fireEvent.click(screen.getByRole('button', { name: /つづきから/ }))
    fireEvent.click(screen.getByRole('button', { name: /もの$/ }))
    fireEvent.click(screen.getByRole('button', { name: /^ひまわり / }))
    tapCenter()
    fireEvent.click(screen.getByRole('button', { name: 'ながめる' }))
    tapCenter()
    tapCenter()
    expect(zoo().foods.map(f => f.kind)).toEqual(['sunflowerSeed'])
  })

  test('たけを しらべると えんに いる なかまの なまえが わかる', () => {
    store.set('dot-zoo-v1', JSON.stringify({ animals: [{ s: 'redPanda', x: 2.5, z: 2.5 }, { s: 'duck', x: 8.5, z: 8.5 }] }))
    render(<MemoryRouter><DotZooPlay /></MemoryRouter>)
    fireEvent.click(screen.getByRole('button', { name: /つづきから/ }))
    fireEvent.click(screen.getByRole('button', { name: /もの$/ }))
    expect(screen.getByRole('button', { name: /^たけ / })).toHaveAccessibleDescription('レッサーパンダが すき')
    expect(screen.getByRole('button', { name: /^あかり / })).not.toHaveAccessibleDescription()
    fireEvent.click(screen.getByRole('button', { name: /^あかり / }))
    fireEvent.click(screen.getByRole('checkbox', { name: 'すきな こが いる ものだけ' }))
    expect(screen.queryByRole('button', { name: /^あかり / })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /^たけ / }))
    expect(screen.getByRole('status')).toHaveTextContent('たけが すきな なかま：レッサーパンダ。そばに おいてみてね')
    tapCenter()
    fireEvent.click(screen.getByRole('button', { name: 'ながめる' }))
    tapCenter()
    expect(screen.getByRole('status')).toHaveTextContent('たけが すきな なかま：レッサーパンダ')
    fireEvent.change(screen.getByRole('combobox', { name: 'かんさつする じかん' }), { target: { value: 'day' } })
    tapCenter()
    expect(screen.getByRole('status')).toHaveTextContent('ナナフシが ゆらゆら')
    fireEvent.change(screen.getByRole('combobox', { name: 'かんさつする じかん' }), { target: { value: 'evening' } })
    tapCenter()
    expect(screen.getByRole('status')).toHaveTextContent('ササキリが ジッ、ジッ、ジッ')
    expect(playKatydidCall).toHaveBeenCalledTimes(1)
    fireEvent.change(screen.getByRole('combobox', { name: 'かんさつする じかん' }), { target: { value: 'morning' } })
    tapCenter()
    expect(screen.getByRole('status')).toHaveTextContent('スズメが チュンチュン')
    expect(playFlapSound).not.toHaveBeenCalled()
    fireEvent.change(screen.getByRole('combobox', { name: 'かんさつする じかん' }), { target: { value: 'night' } })
    tapCenter()
    expect(screen.getByRole('status')).toHaveTextContent('たけの まわりを コウモリが ぱたぱた')
    expect(playFlapSound).toHaveBeenCalledTimes(1)
  })

  test('おいた まわしぐるまを タップすると まわる', () => {
    store.set('dot-zoo-v1', JSON.stringify({ animals: [{ s: 'hamster', x: 1.5, z: 1.5 }] }))
    render(<MemoryRouter><DotZooPlay /></MemoryRouter>)
    fireEvent.click(screen.getByRole('button', { name: /つづきから/ }))
    fireEvent.click(screen.getByRole('button', { name: /どうぶつの ようすを みる/ }))
    fireEvent.click(screen.getByText('あそびの ヒント'))
    expect(screen.getByText(/「ながめる」で タップしてみて。くるくる まわるよ/)).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: 'まわしぐるまを おく' }))
    tapCenter()
    fireEvent.click(screen.getByRole('button', { name: 'ながめる' }))
    advance(3)
    tapCenter()
    expect(screen.getByRole('status')).toHaveTextContent(/まわしぐるまが くるくる.*ハムスター/)
    expect(zoo().objects[0].wheelStartedAt).toBe(zoo().time)
    zoo().time += .25
    tapCenter()
    expect(zoo().objects[0].wheelStartedAt).toBeUndefined()
    expect(screen.getByRole('status')).toHaveTextContent('まわしぐるまが とまったよ')
    tapCenter()
    expect(zoo().objects[0].wheelStartedAt).toBe(zoo().time)
    expect(wheelFrame(zoo().objects[0], zoo().time, false)).toBe(4)
    expect(wheelFrame(zoo().objects[0], zoo().time + .25, false)).toBe(8)
    zoo().time += 2
    tapCenter()
    expect(zoo().objects[0].wheelStartedAt).toBe(zoo().time)
  })

  test('よるの あかりで そばの こを おこさずに かんさつできる', () => {
    store.set('dot-zoo-v1', JSON.stringify({ animals: [{ s: 'fox', x: 4.5, z: 5.5 }, { s: 'camel', x: 1.5, z: 1.5 }], clock: .3 }))
    render(<MemoryRouter><DotZooPlay /></MemoryRouter>)
    fireEvent.click(screen.getByRole('button', { name: /つづきから/ }))
    fireEvent.click(screen.getByRole('button', { name: /もの$/ }))
    fireEvent.click(screen.getByRole('button', { name: /^あかり / }))
    tapCenter()
    fireEvent.click(screen.getByRole('button', { name: 'ながめる' }))
    tapCenter()
    expect(screen.getByRole('status')).toHaveTextContent('よるに あかりを タップ')
    fireEvent.click(screen.getByRole('button', { name: /よるに する/ }))
    zoo().animals[0].state = 'sleep'
    tapCenter()
    expect(screen.getByRole('status')).toHaveTextContent('あかりの そば：キツネ すやすや')
    expect(zoo().animals[0].state).toBe('sleep')
  })

  test('あしあとから どうぶつを じゅんばんに おせわできる', () => {
    store.set('dot-zoo-v1', JSON.stringify({ animals: [{ s: 'otter', x: 3, z: 3 }, { s: 'camel', x: 7, z: 7 }] }))
    render(<MemoryRouter><DotZooPlay /></MemoryRouter>)
    fireEvent.click(screen.getByRole('button', { name: /つづきから/ }))
    fireEvent.click(screen.getByRole('button', { name: /どうぶつの ようすを みる/ }))
    expect(screen.getByRole('heading', { name: /カワウソ/ })).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: /つぎの どうぶつ/ }))
    expect(screen.getByRole('heading', { name: /フタコブラクダ/ })).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: 'くさを あげる' }))
    expect(zoo().foods[0].kind).toBe('grass')
    fireEvent.click(screen.getByRole('button', { name: /つぎの どうぶつ/ }))
    expect(screen.getByRole('heading', { name: /カワウソ/ })).toBeVisible()
  })

  test('えさを まっている こから おなかが すいた じゅんに おせわする', () => {
    store.set('dot-zoo-v1', JSON.stringify({ animals: [
      { s: 'owl', x: 1, z: 1, h: .99 }, { s: 'duck', x: 4, z: 4, h: .8 }, { s: 'fox', x: 7, z: 7, h: .95 },
    ] }))
    render(<MemoryRouter><DotZooPlay /></MemoryRouter>)
    fireEvent.click(screen.getByRole('button', { name: /つづきから/ }))
    zoo().animals[0].state = 'sleep'
    fireEvent.click(screen.getByRole('button', { name: /どうぶつの ようすを みる/ }))
    const find = screen.getByRole('button', { name: 'ぺこぺこの こを さがす' })
    fireEvent.click(find)
    expect(screen.getByRole('heading', { name: /キツネ/ })).toHaveFocus()
    fireEvent.click(screen.getByRole('button', { name: 'くだものを あげる' }))
    fireEvent.click(find)
    expect(screen.getByRole('heading', { name: /アヒル/ })).toHaveFocus()
    fireEvent.click(screen.getByRole('button', { name: 'くさを あげる' }))
    fireEvent.click(find)
    expect(screen.getByRole('status')).toHaveTextContent('いま えさを まっている こは いないよ')
  })

  test('どうぶつの なまえを つけて つづきから あそべる', () => {
    store.set('dot-zoo-v1', JSON.stringify({ animals: [{ s: 'frog', x: 3, z: 3 }] }))
    const play = () => {
      const view = render(<MemoryRouter><DotZooPlay /></MemoryRouter>)
      fireEvent.click(screen.getByRole('button', { name: /つづきから/ }))
      fireEvent.click(screen.getByRole('button', { name: /どうぶつの ようすを みる/ }))
      return view
    }
    const view = play()
    fireEvent.click(screen.getByText('なまえを つける'))
    fireEvent.change(screen.getByRole('textbox'), { target: { value: '  ぽん  ' } })
    fireEvent.click(screen.getByRole('button', { name: 'きめる' }))
    expect(screen.getByRole('heading', { name: /ぽん（アマガエル）/ })).toHaveFocus()
    view.unmount()
    play()
    expect(screen.getByRole('heading', { name: /ぽん（アマガエル）/ })).toBeVisible()
  })

  test('ひらがなの しゅるいや あだなで えんの なかまを さがす', () => {
    store.set('dot-zoo-v1', JSON.stringify({ animals: [{ s: 'alpaca', x: 2, z: 2, nickname: 'モコ' }, { s: 'frog', x: 6, z: 6 }] }))
    render(<MemoryRouter><DotZooPlay /></MemoryRouter>)
    fireEvent.click(screen.getByRole('button', { name: /つづきから/ }))
    fireEvent.click(screen.getByRole('button', { name: /どうぶつの ようすを みる/ }))
    fireEvent.click(screen.getByText(/えんの なかま（/))
    const input = screen.getByRole('searchbox', { name: 'なまえ・えさ・もの・しぐさで さがす' })
    fireEvent.change(input, { target: { value: 'もこ' } })
    expect(screen.getByRole('button', { name: /モコ（アルパカ）/ })).toBeVisible()
    expect(screen.queryByRole('button', { name: 'アマガエル' })).toBeNull()
    zoo().animals[0].state = 'eat'
    fireEvent.change(input, { target: { value: 'もこ もぐもぐ' } })
    expect(screen.getByRole('button', { name: /モコ（アルパカ）/ })).toBeVisible()
    expect(screen.getByRole('button', { name: /モコ（アルパカ）/ })).toHaveAccessibleDescription('もぐもぐ')
    expect(screen.getByRole('button', { name: /モコ（アルパカ）/ })).toHaveTextContent('もぐもぐ')
    zoo().animals[0].state = 'sleep'
    fireEvent.change(input, { target: { value: 'もぐもぐ' } })
    expect(screen.getByText('みつからなかったよ')).toBeVisible()
    fireEvent.change(input, { target: { value: 'もこ すやすや' } })
    expect(screen.getByRole('button', { name: /モコ（アルパカ）/ })).toBeVisible()
    fireEvent.change(input, { target: { value: 'あるぱか　もこ' } })
    expect(screen.getByRole('button', { name: /モコ（アルパカ）/ })).toBeVisible()
    fireEvent.change(input, { target: { value: 'もこ はなばたけ' } })
    expect(screen.getByRole('button', { name: /モコ（アルパカ）/ })).toBeVisible()
    expect(screen.queryByRole('button', { name: 'アマガエル' })).toBeNull()
    fireEvent.change(input, { target: { value: 'がえる もこ' } })
    expect(screen.getByText('みつからなかったよ')).toBeVisible()
    fireEvent.change(input, { target: { value: 'らいおん' } })
    expect(screen.getByText('みつからなかったよ')).toBeVisible()
    fireEvent.change(input, { target: { value: ' がえる ' } })
    fireEvent.click(screen.getByRole('button', { name: 'アマガエル' }))
    expect(screen.getByRole('heading', { name: /アマガエル/ })).toHaveFocus()
  })

  test('はじめて むかえた しゅるいが えらぶ いちらんから はずれる', () => {
    render(<MemoryRouter><DotZooPlay /></MemoryRouter>)
    fireEvent.click(screen.getByRole('button', { name: /まっさらから/ }))
    fireEvent.click(screen.getByRole('button', { name: /どうぶつ$/ }))
    const filter = screen.getByRole('checkbox', { name: 'まだ いない しゅるい' })
    fireEvent.click(screen.getByRole('button', { name: 'いまは 0しゅるい。まだ いない しゅるいを さがす' }))
    expect(filter).toBeChecked()
    fireEvent.click(screen.getByRole('button', { name: /^シマリス / }))
    tapCenter()
    expect(screen.queryByRole('button', { name: /^シマリス / })).toBeNull()
    expect(screen.getByRole('button', { name: /^リス / })).toBeVisible()
    fireEvent.click(filter)
    expect(screen.getByRole('button', { name: /^シマリス / })).toBeVisible()
  })

  test('むかえたい どうぶつを ひらがなで さがして おける', () => {
    render(<MemoryRouter><DotZooPlay /></MemoryRouter>)
    fireEvent.click(screen.getByRole('button', { name: /まっさらから/ }))
    fireEvent.click(screen.getByRole('button', { name: /どうぶつ$/ }))
    fireEvent.change(screen.getByRole('searchbox', { name: 'むかえる どうぶつを さがす' }), { target: { value: 'はなばたけ' } })
    expect(screen.getByRole('button', { name: /^アルパカ / })).toBeTruthy()
    expect(screen.queryByRole('button', { name: /^リス / })).toBeNull()
    fireEvent.change(screen.getByRole('searchbox', { name: 'むかえる どうぶつを さがす' }), { target: { value: 'どんぐり' } })
    expect(screen.getByRole('button', { name: /^リス / })).toBeTruthy()
    expect(screen.queryByRole('button', { name: /^アルパカ / })).toBeNull()
    fireEvent.change(screen.getByRole('searchbox', { name: 'むかえる どうぶつを さがす' }), { target: { value: 'き　ドングリ' } })
    expect(screen.getByRole('button', { name: /^リス / })).toBeTruthy()
    fireEvent.change(screen.getByRole('searchbox', { name: 'むかえる どうぶつを さがす' }), { target: { value: 'いけ どんぐり' } })
    expect(screen.queryByRole('button', { name: /^リス / })).toBeNull()
    fireEvent.change(screen.getByRole('searchbox', { name: 'むかえる どうぶつを さがす' }), { target: { value: 'あるぱか' } })
    expect(screen.queryByRole('button', { name: /^キリン / })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /^アルパカ / }))
    tapCenter()
    expect(zoo().animals.map(a => a.species)).toEqual(['alpaca'])
  })

  test('えさから なまえを えらんで その こに とどける', () => {
    store.set('dot-zoo-v1', JSON.stringify({ animals: [
      { s: 'fox', x: 2, z: 2, nickname: 'こん' }, { s: 'fox', x: 7, z: 7, nickname: 'ぽん' }, { s: 'duck', x: 4, z: 4 },
    ] }))
    render(<MemoryRouter><DotZooPlay /></MemoryRouter>)
    fireEvent.click(screen.getByRole('button', { name: /つづきから/ }))
    fireEvent.click(screen.getByRole('button', { name: /えさ$/ }))
    fireEvent.click(screen.getByRole('button', { name: /^くだもの/ }))
    const chooser = screen.getByRole('combobox', { name: 'くだものを あげる どうぶつ' })
    expect(screen.queryByRole('option', { name: 'アヒル' })).toBeNull()
    const target = zoo().animals[1]
    fireEvent.change(chooser, { target: { value: String(target.id) } })
    expect(zoo().foods[0]).toMatchObject({ kind: 'fruit', recipient: target.id })
    expect(screen.getByRole('status')).toHaveTextContent('ぽん（キツネ）の そばに くだものを おいたよ')
    fireEvent.click(screen.getByRole('button', { name: /どうぶつの ようすを みる/ }))
    for (let i = 0; i < 50 && zoo().foods.length; i++) advance(10)
    expect(screen.getByRole('status')).toHaveTextContent('ぽん（キツネ）が くだものを たべたよ')
    expect(screen.getByRole('heading', { name: /こん（キツネ）/ })).toBeVisible()
  })

  test('ハムスターを むかえる まえに まわしぐるまを おける', () => {
    render(<MemoryRouter><DotZooPlay /></MemoryRouter>)
    fireEvent.click(screen.getByRole('button', { name: /まっさらから/ }))
    fireEvent.click(screen.getByRole('button', { name: /どうぶつ$/ }))
    fireEvent.click(screen.getByRole('button', { name: /^ハムスター / }))
    fireEvent.change(screen.getByRole('combobox', { name: 'すきなものを さきに おく' }), { target: { value: 'wheel' } })
    fireEvent.click(screen.getByRole('button', { name: 'ハムスターに もどる' }))
    expect(zoo().objects).toHaveLength(0)
    expect(screen.getByRole('button', { name: /^ハムスター / })).toHaveAttribute('aria-pressed', 'true')
    fireEvent.change(screen.getByRole('combobox', { name: 'すきなものを さきに おく' }), { target: { value: 'wheel' } })
    tapCenter()
    expect(zoo().objects.map(o => o.kind)).toEqual(['wheel'])
    expect(screen.getByRole('status')).toHaveTextContent('まわしぐるまが できたよ！ ハムスター')
    expect(screen.getByRole('button', { name: /^ハムスター / })).toHaveAttribute('aria-pressed', 'true')
  })

  test('えんに おいた まわしぐるまから ハムスターを さがす', () => {
    store.set('dot-zoo-v1', JSON.stringify({ animals: [], objects: [{ k: 'wheel', x: 1, z: 1 }] }))
    render(<MemoryRouter><DotZooPlay /></MemoryRouter>)
    fireEvent.click(screen.getByRole('button', { name: /つづきから/ }))
    fireEvent.click(screen.getByRole('button', { name: /どうぶつ$/ }))
    fireEvent.click(screen.getByRole('checkbox', { name: 'すきな ものが えんに ある こ' }))
    expect(screen.queryByRole('button', { name: /^キリン / })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /^ハムスター / }))
    expect(screen.getByLabelText('ハムスターの すきなもの')).toHaveTextContent('まわしぐるま（えんに あるよ）・ひまわり・しげみ')
    tapCenter()
    expect(zoo().animals.map(a => a.species)).toEqual(['hamster'])
  })

  test('よるの どうぶつを しぼりこんで なまえでも さがせる', () => {
    render(<MemoryRouter><DotZooPlay /></MemoryRouter>)
    fireEvent.click(screen.getByRole('button', { name: /まっさらから/ }))
    fireEvent.click(screen.getByRole('button', { name: /どうぶつ$/ }))
    const night = screen.getByRole('checkbox', { name: 'よるの どうぶつ' })
    fireEvent.click(night)
    expect(screen.queryByRole('button', { name: /^キリン / })).toBeNull()
    expect(screen.getByRole('button', { name: /^フクロウ / })).toBeInTheDocument()
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'はり' } })
    expect(screen.queryByRole('button', { name: /^フクロウ / })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /^ハリネズミ / }))
    tapCenter()
    expect(zoo().animals.map(a => a.species)).toEqual(['hedgehog'])
  })

  test('およぐ どうぶつと よるの どうぶつを くみあわせて さがす', () => {
    render(<MemoryRouter><DotZooPlay /></MemoryRouter>)
    fireEvent.click(screen.getByRole('button', { name: /まっさらから/ }))
    fireEvent.click(screen.getByRole('button', { name: /どうぶつ$/ }))
    fireEvent.click(screen.getByRole('checkbox', { name: 'およぐ どうぶつ' }))
    expect(screen.getByRole('button', { name: /^ハクチョウ / })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('checkbox', { name: 'よるの どうぶつ' }))
    expect(screen.queryByRole('button', { name: /^ハクチョウ / })).toBeNull()
    expect(screen.queryByRole('button', { name: /^フクロウ / })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /^アマガエル / }))
    expect(screen.getByRole('button', { name: 'いけを つくる' })).toBeVisible()
  })

  test('よるに えらんだ キリンを あさに むかえる', () => {
    render(<MemoryRouter><DotZooPlay /></MemoryRouter>)
    fireEvent.click(screen.getByRole('button', { name: /まっさらから/ }))
    fireEvent.click(screen.getByRole('button', { name: /よるに する/ }))
    fireEvent.click(screen.getByRole('button', { name: /どうぶつ$/ }))
    fireEvent.click(screen.getByRole('button', { name: /^キリン / }))
    fireEvent.click(screen.getByRole('button', { name: 'あさに むかえる じゅんび' }))
    expect(zoo().night).toBe(false)
    expect(zoo().animals).toHaveLength(0)
    tapCenter()
    expect(zoo().animals.map(a => a.species)).toEqual(['giraffe'])
  })

  test('フェネックを よるに むかえて おにくを あげ、つづきから あえる', () => {
    const view = render(<MemoryRouter><DotZooPlay /></MemoryRouter>)
    fireEvent.click(screen.getByRole('button', { name: /まっさらから/ }))
    fireEvent.click(screen.getByRole('button', { name: /どうぶつ$/ }))
    fireEvent.click(screen.getByRole('button', { name: /^フェネック / }))
    fireEvent.click(screen.getByRole('button', { name: 'よるに むかえる じゅんび' }))
    tapCenter()
    fireEvent.click(screen.getByRole('button', { name: /えさ$/ }))
    fireEvent.click(screen.getByRole('button', { name: 'おにく' }))
    tapCenter()
    expect(zoo().foods.map(f => f.kind)).toEqual(['meat'])
    for (let i = 0; i < 50 && zoo().foods.length; i++) advance(10)
    expect(zoo().foods).toHaveLength(0)
    view.unmount()
    render(<MemoryRouter><DotZooPlay /></MemoryRouter>)
    fireEvent.click(screen.getByRole('button', { name: /つづきから/ }))
    expect(zoo().animals.map(a => a.species)).toEqual(['fennec'])
    fireEvent.click(screen.getByRole('button', { name: /どうぶつの ようすを みる/ }))
    fireEvent.click(screen.getByText('あそびの ヒント'))
    expect(screen.getByText(/もう 1ぴきが みみを むけて なきかえすよ/)).toBeVisible()
  })

  test('よるに そらを とぶ フクロウを むかえる', () => {
    render(<MemoryRouter><DotZooPlay /></MemoryRouter>)
    fireEvent.click(screen.getByRole('button', { name: /まっさらから/ }))
    fireEvent.click(screen.getByRole('button', { name: /どうぶつ$/ }))
    fireEvent.click(screen.getByRole('checkbox', { name: 'そらを とぶ どうぶつ' }))
    expect(screen.getByRole('button', { name: /^ワシ / })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('checkbox', { name: 'よるの どうぶつ' }))
    expect(screen.queryByRole('button', { name: /^ワシ / })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /^フクロウ / }))
    fireEvent.click(screen.getByRole('button', { name: 'よるに むかえる じゅんび' }))
    expect(zoo().night).toBe(true)
    expect(zoo().animals).toHaveLength(0)
    expect(screen.queryByRole('button', { name: 'よるに むかえる じゅんび' })).toBeNull()
    tapCenter()
    expect(zoo().animals.map(a => a.species)).toEqual(['owl'])
  })

  test('おせわちゅうに しげみから はなれると そばの すきなものが かわる', () => {
    store.set('dot-zoo-v1', JSON.stringify({ objects: [{ k: 'bush', x: 3, z: 3 }], animals: [{ s: 'fox', x: 4.5, z: 3.5 }] }))
    render(<MemoryRouter><DotZooPlay /></MemoryRouter>)
    fireEvent.click(screen.getByRole('button', { name: /つづきから/ }))
    fireEvent.click(screen.getByRole('button', { name: /どうぶつの ようすを みる/ }))
    const nearby = screen.getByText('そばに ある すきなもの').nextElementSibling
    expect(nearby).toHaveTextContent('しげみ')
    zoo().animals[0].x = 8.5
    advance(20)
    expect(nearby).toHaveTextContent('いまは ないよ')
  })

  test.each([['macaw', 'ルリコンゴウインコ'], ['snowyOwl', 'シロフクロウ']])('%s を とまりぎに よぶと、ほかの こを みていても とうちゃくが わかる', (species, name) => {
    store.set('dot-zoo-v1', JSON.stringify({ objects: [{ k: 'perch', x: 4, z: 3 }], animals: [
      { s: species, x: 3.5, z: 3.5, nickname: 'そら' }, { s: 'fox', x: 7.5, z: 7.5 },
    ] }))
    render(<MemoryRouter><DotZooPlay /></MemoryRouter>)
    fireEvent.click(screen.getByRole('button', { name: /つづきから/ }))
    fireEvent.click(screen.getByRole('button', { name: /どうぶつの ようすを みる/ }))
    fireEvent.click(screen.getByRole('button', { name: 'とまりぎに よぶ' }))
    fireEvent.click(screen.getByRole('button', { name: /つぎの どうぶつ/ }))
    advance(90)
    expect(screen.getByRole('status')).toHaveTextContent(`そら（${name}）が とまりぎに ついたよ`)
    expect(screen.getByRole('heading', { name: /キツネ/ })).toBeVisible()
  })

  test('とどけた えさの かずを その こだけに ひょうじする', () => {
    store.set('dot-zoo-v1', JSON.stringify({ animals: [{ s: 'fox', x: 2, z: 2, h: .9 }, { s: 'fox', x: 7, z: 7 }] }))
    render(<MemoryRouter><DotZooPlay /></MemoryRouter>)
    fireEvent.click(screen.getByRole('button', { name: /つづきから/ }))
    fireEvent.click(screen.getByRole('button', { name: /どうぶつの ようすを みる/ }))
    const fruit = screen.getByRole('button', { name: 'くだものを あげる' })
    fireEvent.click(fruit)
    fireEvent.click(fruit)
    expect(screen.getByText('くだもの × 2')).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: /つぎの どうぶつ/ }))
    expect(screen.queryByText('とどけた えさ')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /つぎの どうぶつ/ }))
    for (let i = 0; i < 50 && zoo().foods.length === 2; i++) advance(10)
    advance(16)
    expect(screen.getByText('くだもの × 1')).toBeVisible()
  })

  test('スマホを たてに もつと よこむきを あんないする', () => {
    portrait = true
    render(<MemoryRouter><DotZooPlay /></MemoryRouter>)
    expect(screen.getByRole('heading', { name: 'ドットの どうぶつえん' })).toBeInTheDocument()
    expect(screen.getByText('よこにして あそんでね')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /まっさらから/ })).not.toBeInTheDocument()
  })
})

test('あたらしい なかまを えらび、ようすから なでる・えさやりが できる', () => {
  render(<MemoryRouter><DotZooPlay /></MemoryRouter>)
  fireEvent.click(screen.getByRole('button', { name: /まっさらから/ }))
  fireEvent.click(screen.getByRole('button', { name: /どうぶつ$/ }))
  for (const name of ['キツネ', 'ヒツジ', 'リクガメ', 'カワウソ', 'フタコブラクダ', 'レッサーパンダ', 'ルリコンゴウインコ', 'ダチョウ', 'アヒル']) expect(screen.getByRole('button', { name: new RegExp(`^${name}`) })).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: /^キツネ/ }))
  tapCenter()
  fireEvent.click(screen.getByRole('button', { name: /どうぶつ$/ }))
  tapCenter()
  const animal = zoo().animals[0]
  expect(screen.getByRole('heading', { name: /キツネ しっぽ ふりふり/ })).toBeVisible()
  const mood = animal.mood
  fireEvent.click(screen.getByRole('button', { name: /なでる/ }))
  expect(animal.mood).toBeGreaterThan(mood)
  expect(screen.getByRole('status')).toHaveTextContent('しっぽ ふりふり')
  fireEvent.click(screen.getByRole('button', { name: 'くだものを あげる' }))
  expect(zoo().foods[0].kind).toBe('fruit')
  animal.state = 'eat'
  animal.food = zoo().foods[0].id
  zoo().foods[0].eater = animal.id
  tapCenter()
  expect(screen.getByRole('heading', { name: 'キツネ もぐもぐ' })).toBeVisible()
  expect(zoo().foods[0].eater).toBe(animal.id)
  animal.state = 'sleep'
  zoo().clock = .8
  advance(20)
  expect(screen.getByRole('heading', { name: 'キツネ すやすや' })).toBeVisible()
  fireEvent.click(screen.getByRole('button', { name: 'くだものを あげる' }))
  expect(screen.getByRole('button', { name: 'くだものを あげる' })).toBeDisabled()
  expect(screen.getByRole('button', { name: 'あさに あいにいく' })).toBeVisible()
  expect(zoo().foods).toHaveLength(1)
  fireEvent.click(screen.getByRole('button', { name: 'しげみを おく' }))
  expect(screen.queryByRole('complementary', { name: 'キツネの ようす' })).toBeNull()
  expect(screen.getByRole('button', { name: /^しげみ 0/ })).toHaveAttribute('aria-pressed', 'true')
  const canvas = screen.getByLabelText(/どうぶつえん。/)
  const event = { clientX: 370, clientY: 180, pointerId: 1, isPrimary: true, button: 0, pointerType: 'mouse' }
  fireEvent.pointerDown(canvas, event)
  fireEvent.pointerUp(canvas, event)
  expect(zoo().objects.map(o => o.kind)).toEqual(['bush'])
  expect(screen.getByRole('status')).toHaveTextContent('しげみを おいたよ。キツネが よろこぶよ')
})
