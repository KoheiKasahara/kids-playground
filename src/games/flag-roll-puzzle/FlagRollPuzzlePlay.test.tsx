import { act, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import App from '../../app/App'
import { CELL_SIZE, GRID_COLS, GRID_TOP } from './boardLayout'
import type { PuzzleEngineOptions } from './usePuzzleEngine'
import surfaceStyles from '../../components/GamePlaySurface.module.css'

// 物理エンジン(matter-js)はjsdomでは動かさず、配置とゲーム進行の操作だけを検証する。
// usePuzzleEngine を差し替え、ゴール到達は engineMock.options.onGoal() で直接起こす。
const engineMock = vi.hoisted(() => ({ options: undefined as PuzzleEngineOptions | undefined }))
vi.mock('./usePuzzleEngine', () => ({
  usePuzzleEngine: (options: PuzzleEngineOptions) => {
    engineMock.options = options
    return { registerBall: () => {} }
  },
}))

// 効果音・BGMは鳴らさず、どの場面で何を鳴らしたかだけを記録する。
const soundMock = vi.hoisted(() => ({ play: vi.fn(), startBgm: vi.fn(), stopBgm: vi.fn() }))
vi.mock('./sounds', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./sounds')>()),
  playPuzzleSound: soundMock.play,
  startBgm: () => {
    soundMock.startBgm()
    return soundMock.stopBgm
  },
}))

/**
 * こっきコロコロパズルの画面は matter-js を含むため lazy(import()) で読み込む
 * （src/app/routes.tsx）。最初の要素取得は findBy* で読込完了を待つ。
 */
async function renderGame() {
  render(
    <MemoryRouter initialEntries={['/games/flag-roll-puzzle']}>
      <App />
    </MemoryRouter>,
  )
  await screen.findByRole('heading', { name: 'こっきコロコロパズル' })
  // Phase 5では最初にステージを選ぶ。既存の盤面操作テストは、従来どおり
  // easyを選んだ状態から始める。
  const easyStage = await screen.findByTestId('puzzle-stage-easy')
  fireEvent.click(easyStage)
  await screen.findByTestId('puzzle-board')
}

async function renderStageSelect() {
  render(
    <MemoryRouter initialEntries={['/games/flag-roll-puzzle']}>
      <App />
    </MemoryRouter>,
  )
  await screen.findByRole('heading', { name: 'どのステージで あそぶ？' })
}

/**
 * jsdom はレイアウトを持たず getBoundingClientRect が 0 を返すため、盤面の倍率は1、
 * 盤面の左上は画面の (0, 0) になる。つまり clientX/clientY がそのまま論理座標にあたる。
 */
function cellPoint(col: number, row: number) {
  return {
    clientX: col * CELL_SIZE + CELL_SIZE / 2,
    clientY: GRID_TOP + row * CELL_SIZE + CELL_SIZE / 2,
  }
}

const trayPart = (name: string) => screen.getByRole('button', { name })
const placedParts = () => screen.queryAllByTestId('puzzle-part')

afterEach(() => {
  vi.unstubAllGlobals()
  soundMock.play.mockClear()
  soundMock.startBgm.mockClear()
  soundMock.stopBgm.mockClear()
})

/** 盤面のマスをタップする（押して、動かさずに離す） */
function tapBoard(col: number, row: number) {
  const board = screen.getByTestId('puzzle-board')
  const point = cellPoint(col, row)
  fireEvent.pointerDown(board, { pointerId: 1, ...point })
  fireEvent.pointerUp(board, { pointerId: 1, ...point })
}

/** 盤面のパーツを、別のマスまでドラッグする */
function dragBoardPart(from: [number, number], to: [number, number]) {
  const board = screen.getByTestId('puzzle-board')
  fireEvent.pointerDown(board, { pointerId: 1, ...cellPoint(...from) })
  fireEvent.pointerMove(board, { pointerId: 1, ...cellPoint(...to) })
  fireEvent.pointerUp(board, { pointerId: 1, ...cellPoint(...to) })
}

describe('こっきコロコロパズル', () => {
  test('開始前に3ステージを選べ、選択すると盤面へ進む', async () => {
    const user = userEvent.setup()
    await renderStageSelect()
    expect(screen.getByRole('button', { name: 'かんたん' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'ふつう' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'むずかしい' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'ふつう' }))
    expect(screen.getByTestId('puzzle-board')).toBeInTheDocument()
    expect(screen.getAllByTestId('puzzle-ball')).toHaveLength(1)
    expect(screen.queryByRole('button', { name: 'バンパー' })).not.toBeInTheDocument()
  })

  test('むずかしいは2球とも初期国旗で表示し、1回の落下で同時に開始する', async () => {
    const user = userEvent.setup()
    await renderStageSelect()
    await user.click(screen.getByRole('button', { name: 'むずかしい' }))
    const balls = screen.getAllByTestId('puzzle-ball')
    expect(balls).toHaveLength(2)
    expect(new Set(balls.map((ball) => ball.getAttribute('data-ball-id'))).size).toBe(2)
    expect(new Set(balls.map((ball) => ball.getAttribute('data-flag-id'))).size).toBe(1)

    await user.click(screen.getByRole('button', { name: 'ボールを おとす！' }))
    expect(engineMock.options?.running).toBe(true)
    expect(engineMock.options?.balls).toHaveLength(2)
    expect(engineMock.options?.balls?.every((ball) => ball.status === 'moving')).toBe(true)
  })

  test('むずかしいも、かんたん・ふつうと同じ1つのボタンから2球ぶん国旗を選べる', async () => {
    const user = userEvent.setup()
    await renderStageSelect()
    await user.click(screen.getByRole('button', { name: 'むずかしい' }))

    await user.click(screen.getByRole('button', { name: 'こっきを かえる（A: にほん／B: にほん）' }))
    expect(screen.getByRole('dialog', { name: 'こっきを えらぶ' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Aの こっきを えらぶ（にほん）' })).toHaveAttribute('aria-pressed', 'true')

    // Aを選ぶと、続けてBを選べるようタブが自動で切り替わる。
    await user.click(screen.getByRole('button', { name: 'フランス' }))
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Bの こっきを えらぶ（にほん）' })).toHaveAttribute('aria-pressed', 'true')

    await user.click(screen.getByRole('button', { name: 'アメリカ' }))
    expect(screen.getByRole('dialog')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'こっきえらびを とじる' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    const balls = screen.getAllByTestId('puzzle-ball')
    expect(balls.find((ball) => ball.getAttribute('data-ball-id') === 'ball-a')).toHaveAttribute('data-flag-id', 'fr')
    expect(balls.find((ball) => ball.getAttribute('data-ball-id') === 'ball-b')).toHaveAttribute('data-flag-id', 'us')
    expect(screen.getByRole('button', { name: 'こっきを かえる（A: フランス／B: アメリカ）' })).toBeInTheDocument()
  })

  test('むずかしいは1球ゴールでは未クリア、2球目でクリアになる', async () => {
    const user = userEvent.setup()
    await renderStageSelect()
    await user.click(screen.getByRole('button', { name: 'むずかしい' }))
    await user.click(screen.getByRole('button', { name: 'ボールを おとす！' }))

    act(() => engineMock.options?.onGoal?.('ball-a'))
    expect(screen.getByTestId('puzzle-board').querySelector('[data-cleared="true"]')).not.toBeInTheDocument()
    act(() => engineMock.options?.onGoal?.('ball-b'))
    expect(screen.getByTestId('puzzle-board').querySelector('[data-cleared="true"]')).toBeInTheDocument()
    expect(screen.getByTestId('puzzle-board').querySelector('[data-reached="true"]')).toBeInTheDocument()
    expect(screen.getAllByTestId('puzzle-ball').map((ball) => ball.getAttribute('data-status'))).toEqual(['goal', 'goal'])
  })

  test('2球が同じactでゴール通知されても最後は成功表示になる', async () => {
    const user = userEvent.setup()
    await renderStageSelect()
    await user.click(screen.getByRole('button', { name: 'むずかしい' }))
    await user.click(screen.getByRole('button', { name: 'ボールを おとす！' }))

    act(() => {
      engineMock.options?.onGoal?.('ball-a')
      engineMock.options?.onGoal?.('ball-b')
    })

    expect(screen.getByRole('status')).toHaveTextContent('ゴール！ すごい！')
    expect(screen.getByRole('status')).not.toHaveTextContent('あと 1こ！')
  })

  test('むずかしいで片方だけゴールし、もう片方が止まったら両方スタート位置へ戻り、再開でそろって動く', async () => {
    const user = userEvent.setup()
    await renderStageSelect()
    await user.click(screen.getByRole('button', { name: 'むずかしい' }))
    await user.click(screen.getByRole('button', { name: 'ボールを おとす！' }))

    act(() => engineMock.options?.onGoal?.('ball-a'))
    act(() => engineMock.options?.onStopped?.('ball-b'))
    expect(screen.getByRole('button', { name: 'ボールを おとす！' })).toBeEnabled()
    expect(screen.getAllByTestId('puzzle-ball').map((ball) => ball.getAttribute('data-status'))).toEqual([
      'stopped',
      'stopped',
    ])

    await user.click(screen.getByRole('button', { name: 'ボールを おとす！' }))
    expect(engineMock.options?.balls?.every((ball) => ball.status === 'moving')).toBe(true)

    act(() => {
      engineMock.options?.onGoal?.('ball-a')
      engineMock.options?.onGoal?.('ball-b')
    })
    expect(screen.getByRole('status')).toHaveTextContent('ゴール！ すごい！')
    expect(screen.getByRole('status')).not.toHaveTextContent('あと 1こ！')
  })

  test('横画面では盤面と操作パネルを2ペインにし、縦スクロール一覧から左へドラッグして置ける', async () => {
    let matches = true
    let onChange: (() => void) | undefined
    vi.stubGlobal('matchMedia', () => ({
      get matches() { return matches },
      addEventListener: (_event: string, listener: () => void) => { onChange = listener },
      removeEventListener: () => { onChange = undefined },
    }))

    await renderGame()
    expect(document.querySelector('main')).toHaveAttribute('data-layout', 'landscape')
    expect(screen.getByTestId('puzzle-board-pane')).toBeInTheDocument()
    expect(screen.getByTestId('puzzle-control-pane')).toBeInTheDocument()
    expect(screen.getByTestId('part-tray')).toHaveAttribute('data-layout', 'landscape')
    expect(screen.getByRole('button', { name: 'こっきを かえる（にほん）' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'ボールを おとす！' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'ぜんぶ けす' })).toBeEnabled()

    const part = trayPart('ひだりへ')
    // 右ペイン内の上下移動は一覧スクロール扱いで、パーツは置かない。
    fireEvent.pointerDown(part, { pointerId: 1, clientX: 300, clientY: 220 })
    fireEvent.pointerMove(part, { pointerId: 1, clientX: 280, clientY: 300 })
    fireEvent.pointerUp(part, { pointerId: 1, clientX: 280, clientY: 300 })
    expect(placedParts()).toHaveLength(0)

    // 右から左への移動は盤面へ持ち出すドラッグとして扱い、座標は盤面のグリッドへ吸着する。
    fireEvent.pointerDown(part, { pointerId: 2, clientX: 320, clientY: 300 })
    fireEvent.pointerMove(part, { pointerId: 2, clientX: 180, clientY: 300 })
    fireEvent.pointerUp(part, { pointerId: 2, clientX: 180, clientY: 300 })
    expect(placedParts()).toHaveLength(1)
    expect(placedParts()[0]).toHaveAttribute('data-cell', '3,3')

    // 向きを戻しても状態は初期化せず、縦画面用の一覧へ切り替わる。
    matches = false
    act(() => onChange?.())
    expect(document.querySelector('main')).toHaveAttribute('data-layout', 'portrait')
    expect(screen.getByTestId('part-tray')).toHaveAttribute('data-layout', 'portrait')
    expect(placedParts()[0]).toHaveAttribute('data-cell', '3,3')
  })

  test('パーツ置き場に既存板とPhase 3の追加パーツが並び、「ボールをおとす」が押せる', async () => {
    await renderGame()
    expect(trayPart('ひだりへ')).toBeEnabled()
    expect(trayPart('みぎへ')).toBeEnabled()
    expect(trayPart('カーブ ひだり')).toBeEnabled()
    expect(trayPart('カーブ みぎ')).toBeEnabled()
    expect(trayPart('バンパー')).toBeEnabled()
    expect(trayPart('ひだりへ おす')).toBeEnabled()
    expect(trayPart('みぎへ おす')).toBeEnabled()
    expect(trayPart('たいほう みぎ')).toBeEnabled()
    expect(trayPart('かいてんばん')).toBeEnabled()
    expect(trayPart('おおきい かいてんばん')).toBeEnabled()
    expect(trayPart('ベルト コンベア')).toBeEnabled()
    expect(trayPart('シーソー')).toBeEnabled()
    expect(screen.queryByRole('button', { name: 'よこいた' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'ながい いた' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'ボールを おとす！' })).toBeEnabled()
  })

  test('国旗ボールは日本を初期値にし、国旗一覧から1タップで選び直せる', async () => {
    const user = userEvent.setup()
    await renderGame()
    expect(screen.getByTestId('puzzle-ball')).toHaveAttribute('data-flag-id', 'jp')

    await user.click(screen.getByRole('button', { name: 'こっきを かえる（にほん）' }))
    expect(screen.getByRole('dialog', { name: 'こっきを えらぶ' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'フランス' })).toHaveAttribute('aria-pressed', 'false')

    await user.click(screen.getByRole('button', { name: 'フランス' }))
    expect(screen.queryByRole('dialog', { name: 'こっきを えらぶ' })).not.toBeInTheDocument()
    expect(screen.getByTestId('puzzle-ball')).toHaveAttribute('data-flag-id', 'fr')
    expect(screen.getByRole('button', { name: 'こっきを かえる（フランス）' })).toBeInTheDocument()
  })

  test('選んだ国旗はボールをもどす・ぜんぶけす・途中停止・ゴール後にも維持される', async () => {
    const user = userEvent.setup()
    await renderGame()
    await user.click(screen.getByRole('button', { name: 'こっきを かえる（にほん）' }))
    await user.click(screen.getByRole('button', { name: 'アメリカ' }))
    expect(screen.getByTestId('puzzle-ball')).toHaveAttribute('data-flag-id', 'us')

    await user.click(screen.getByRole('button', { name: 'ボールを おとす！' }))
    expect(screen.getByRole('button', { name: 'こっきを かえる（アメリカ）' })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'ボールを もどす' }))
    expect(screen.getByTestId('puzzle-ball')).toHaveAttribute('data-flag-id', 'us')

    await user.click(screen.getByRole('button', { name: 'ぜんぶ けす' }))
    expect(screen.getByTestId('puzzle-ball')).toHaveAttribute('data-flag-id', 'us')

    await user.click(screen.getByRole('button', { name: 'ボールを おとす！' }))
    act(() => engineMock.options?.onStopped())
    expect(screen.getByTestId('puzzle-ball')).toHaveAttribute('data-flag-id', 'us')

    await user.click(screen.getByRole('button', { name: 'ボールを おとす！' }))
    act(() => engineMock.options?.onGoal())
    await user.click(screen.getByRole('button', { name: 'ボールを もどす' }))
    expect(screen.getByTestId('puzzle-ball')).toHaveAttribute('data-flag-id', 'us')
  })

  test('ゴールの成功状態は一度だけ確定し、ボールはもどす操作まで残る', async () => {
    const user = userEvent.setup()
    await renderGame()
    await user.click(screen.getByRole('button', { name: 'ボールを おとす！' }))
    act(() => engineMock.options?.onGoal())
    act(() => engineMock.options?.onGoal())

    expect(screen.getByRole('status')).toHaveTextContent('ゴール！ すごい！')
    expect(screen.getByTestId('puzzle-board').querySelector('[data-cleared="true"]')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'ボールを もどす' })).toBeEnabled()
  })

  test('盤面の出発口とゴールの視覚状態がゲーム状態に追従する', async () => {
    const user = userEvent.setup()
    await renderGame()
    const board = screen.getByTestId('puzzle-board')
    expect(board.querySelector('[data-start-ball-id="ball-a"]')).toBeInTheDocument()
    const goal = board.querySelector('[data-reached]')
    expect(goal).toHaveAttribute('data-reached', 'false')

    await user.click(screen.getByRole('button', { name: 'ボールを おとす！' }))
    act(() => engineMock.options?.onGoal())

    expect(goal).toHaveAttribute('data-reached', 'true')
    expect(goal).toHaveAttribute('data-cleared', 'true')
    expect(screen.getByTestId('puzzle-ball').firstElementChild).toBeInTheDocument()
  })

  test('特殊パーツのプレビューはカード内に収まる', async () => {
    await renderGame()
    expect(trayPart('たいほう みぎ').querySelector('[data-preview-scale]')).toHaveAttribute('data-preview-scale', '1.1')
  })

  test('置き場の横スワイプは配置ドラッグを始めず、続けて盤面方向へはドラッグできる', async () => {
    await renderGame()
    const part = trayPart('ひだりへ')
    fireEvent.pointerDown(part, { pointerId: 1, clientX: 100, clientY: 100 })
    fireEvent.pointerMove(part, { pointerId: 1, clientX: 140, clientY: 101 })
    fireEvent.pointerUp(part, { pointerId: 1, clientX: 140, clientY: 101 })
    fireEvent.click(part)
    expect(screen.queryByTestId('puzzle-ghost')).not.toBeInTheDocument()
    expect(part).toHaveAttribute('aria-pressed', 'false')

    fireEvent.pointerDown(part, { pointerId: 2, clientX: 0, clientY: 0 })
    fireEvent.pointerMove(part, { pointerId: 2, ...cellPoint(1, 2) })
    expect(screen.getByTestId('puzzle-ghost')).toBeInTheDocument()
    fireEvent.pointerUp(part, { pointerId: 2, ...cellPoint(1, 2) })
    expect(placedParts()[0]).toHaveAttribute('data-part-type', 'slopeLeft')
  })

  test('バンパーは配置・選択・削除でき、選択中にも回転操作を出さない', async () => {
    const user = userEvent.setup()
    await renderGame()
    await user.click(trayPart('バンパー'))
    tapBoard(2, 3)
    expect(placedParts()[0]).toHaveAttribute('data-part-type', 'bumper')
    tapBoard(2, 3)
    expect(screen.queryByRole('button', { name: 'まわす' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'けす' }))
    expect(placedParts()).toHaveLength(0)
  })

  test('キャノンは配置・選択・8方向回転ができる', async () => {
    const user = userEvent.setup()
    await renderGame()
    await user.click(trayPart('たいほう みぎ'))
    tapBoard(2, 3)
    expect(placedParts()[0]).toHaveAttribute('data-part-type', 'cannon')
    tapBoard(2, 3)
    expect(screen.getByRole('button', { name: 'まわす' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'まわす' }))
    expect(placedParts()[0]).toHaveAttribute('data-part-type', 'cannonDownRight')
  })

  test('回転盤は配置・選択でき、「まわす」で逆回しへ切り替わる', async () => {
    const user = userEvent.setup()
    await renderGame()
    await user.click(trayPart('かいてんばん'))
    expect(screen.getByRole('status')).toHaveTextContent('くるくる')
    tapBoard(2, 3)
    expect(placedParts()[0]).toHaveAttribute('data-part-type', 'spinner')

    tapBoard(2, 3)
    await user.click(screen.getByRole('button', { name: 'まわす' }))
    expect(placedParts()[0]).toHaveAttribute('data-part-type', 'spinnerReverse')
    // もう一度押すと元の向きへ戻る（2つの向きを行き来するだけ）。
    await user.click(screen.getByRole('button', { name: 'まわす' }))
    expect(placedParts()[0]).toHaveAttribute('data-part-type', 'spinner')

    await user.click(screen.getByRole('button', { name: 'けす' }))
    expect(placedParts()).toHaveLength(0)
  })

  test('2×2の回転盤は4マスを使い、どのマスからでも選んで逆回しにできる', async () => {
    const user = userEvent.setup()
    await renderGame()
    await user.click(trayPart('おおきい かいてんばん'))

    // 右端では4マスぶんが盤面に収まらないので置けない。
    tapBoard(GRID_COLS - 1, 3)
    expect(placedParts()).toHaveLength(0)
    expect(screen.getByRole('status')).toHaveTextContent('ここには おけないよ')

    tapBoard(2, 3)
    expect(placedParts()).toHaveLength(1)
    expect(placedParts()[0]).toHaveAttribute('data-part-type', 'spinnerLarge')
    expect(placedParts()[0]).toHaveAttribute('data-cell', '2,3')

    // 左上以外のマスを押しても同じ回転盤を選べる。
    tapBoard(3, 4)
    expect(placedParts()[0]).toHaveAttribute('data-selected', 'true')
    await user.click(screen.getByRole('button', { name: 'まわす' }))
    expect(placedParts()[0]).toHaveAttribute('data-part-type', 'spinnerLargeReverse')
    expect(engineMock.options?.parts[0].typeId).toBe('spinnerLargeReverse')
  })

  test('ベルトコンベアは配置・移動・4方向回転・削除ができる', async () => {
    const user = userEvent.setup()
    await renderGame()
    await user.click(trayPart('ベルト コンベア'))
    tapBoard(2, 3)
    expect(placedParts()[0]).toHaveAttribute('data-part-type', 'conveyorRight')
    tapBoard(2, 3)
    await user.click(screen.getByRole('button', { name: 'まわす' }))
    expect(placedParts()[0]).toHaveAttribute('data-part-type', 'conveyorDown')
    await user.click(screen.getByRole('button', { name: 'まわす' }))
    await user.click(screen.getByRole('button', { name: 'まわす' }))
    await user.click(screen.getByRole('button', { name: 'まわす' }))
    expect(placedParts()[0]).toHaveAttribute('data-part-type', 'conveyorRight')
    await user.click(screen.getByRole('button', { name: 'けす' }))
    expect(placedParts()).toHaveLength(0)
  })

  test('シーソーは配置・移動・削除ができ、縦向き回転は出さない', async () => {
    const user = userEvent.setup()
    await renderGame()
    await user.click(trayPart('シーソー'))
    tapBoard(2, 3)
    expect(placedParts()[0]).toHaveAttribute('data-part-type', 'seesaw')

    tapBoard(2, 3)
    expect(screen.queryByRole('button', { name: 'まわす' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'けす' })).toBeInTheDocument()
    dragBoardPart([2, 3], [4, 5])
    expect(placedParts()[0]).toHaveAttribute('data-cell', '4,5')

    await user.click(screen.getByRole('button', { name: 'けす' }))
    expect(placedParts()).toHaveLength(0)
  })

  test('パーツを選んで盤面をタップすると、そのマスへ置ける', async () => {
    const user = userEvent.setup()
    await renderGame()
    await user.click(trayPart('ひだりへ'))
    expect(trayPart('ひだりへ')).toHaveAttribute('aria-pressed', 'true')

    tapBoard(2, 3)
    expect(placedParts()).toHaveLength(1)
    expect(placedParts()[0]).toHaveAttribute('data-part-type', 'slopeLeft')
  })

  test('パーツ置き場からドラッグして盤面へ落とすと置ける', async () => {
    await renderGame()
    const part = trayPart('ひだりへ')
    fireEvent.pointerDown(part, { pointerId: 1, clientX: 0, clientY: 0 })
    fireEvent.pointerMove(part, { pointerId: 1, ...cellPoint(1, 2) })
    // ドラッグ中は、置ける場所に下書きが出る
    expect(screen.getByTestId('puzzle-ghost')).toBeInTheDocument()
    fireEvent.pointerUp(part, { pointerId: 1, ...cellPoint(1, 2) })

    expect(screen.queryByTestId('puzzle-ghost')).not.toBeInTheDocument()
    expect(placedParts()).toHaveLength(1)
    expect(placedParts()[0]).toHaveAttribute('data-part-type', 'slopeLeft')
  })

  test('同じマスへドラッグして重ねようとしても増えず、置けないことを伝える', async () => {
    const user = userEvent.setup()
    await renderGame()
    await user.click(trayPart('ひだりへ'))
    tapBoard(2, 3)
    expect(placedParts()).toHaveLength(1)

    const part = trayPart('みぎへ')
    fireEvent.pointerDown(part, { pointerId: 1, clientX: 0, clientY: 0 })
    fireEvent.pointerMove(part, { pointerId: 1, ...cellPoint(2, 3) })
    // 置けない場所なので下書きも出ない
    expect(screen.queryByTestId('puzzle-ghost')).not.toBeInTheDocument()
    fireEvent.pointerUp(part, { pointerId: 1, ...cellPoint(2, 3) })

    expect(placedParts()).toHaveLength(1)
    expect(screen.getByRole('status')).toHaveTextContent('ここには おけないよ')
  })

  test('置いたパーツをタップすると選ばれ、「けす」でそのパーツだけ消える', async () => {
    const user = userEvent.setup()
    await renderGame()
    await user.click(trayPart('ひだりへ'))
    tapBoard(2, 3)
    await user.click(trayPart('みぎへ'))
    tapBoard(4, 5)
    expect(placedParts()).toHaveLength(2)
    expect(screen.queryByRole('button', { name: 'けす' })).not.toBeInTheDocument()

    // ひだりへを置いたマスをタップして選ぶ
    tapBoard(2, 3)
    expect(screen.getByTestId('puzzle-selection')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'けす' })).toBeInTheDocument()
    expect(placedParts().filter((part) => part.dataset.selected === 'true')).toHaveLength(1)

    await user.click(screen.getByRole('button', { name: 'けす' }))
    expect(placedParts()).toHaveLength(1)
    // 残るのは選んでいなかった「みぎへ」のほう
    expect(placedParts()[0]).toHaveAttribute('data-part-type', 'slopeRight')
    expect(screen.queryByRole('button', { name: 'けす' })).not.toBeInTheDocument()
    expect(screen.queryByTestId('puzzle-selection')).not.toBeInTheDocument()
  })

  test('置いたパーツをドラッグすると、離したマスへ動く', async () => {
    const user = userEvent.setup()
    await renderGame()
    await user.click(trayPart('ひだりへ'))
    tapBoard(2, 3)
    expect(placedParts()[0]).toHaveAttribute('data-cell', '2,3')

    dragBoardPart([2, 3], [4, 5])
    // 増えずに、同じパーツが移動している
    expect(placedParts()).toHaveLength(1)
    expect(placedParts()[0]).toHaveAttribute('data-cell', '4,5')
    expect(placedParts()[0]).toHaveAttribute('data-part-type', 'slopeLeft')
  })

  test('別の指やドラッグの中断でパーツを移動せず、次の操作は新しく始める', async () => {
    await renderGame()
    fireEvent.click(trayPart('ひだりへ'))
    tapBoard(2, 3)
    const board = screen.getByTestId('puzzle-board')
    fireEvent.pointerDown(board, { pointerId: 1, ...cellPoint(2, 3) })
    fireEvent.pointerMove(board, { pointerId: 1, ...cellPoint(4, 5) })
    fireEvent.pointerUp(board, { pointerId: 2, ...cellPoint(4, 5) })
    expect(placedParts()[0]).toHaveAttribute('data-cell', '2,3')
    fireEvent.pointerCancel(board, { pointerId: 1 })
    tapBoard(5, 5)
    expect(placedParts()[0]).toHaveAttribute('data-cell', '2,3')
    dragBoardPart([2, 3], [4, 5])
    expect(placedParts()[0]).toHaveAttribute('data-cell', '4,5')
  })

  test('置き場からのドラッグでキャプチャを失っても、次のタップでは配置しない', async () => {
    await renderGame()
    const part = trayPart('ひだりへ')
    fireEvent.pointerDown(part, { pointerId: 1, clientX: 120, clientY: 600 })
    fireEvent.pointerMove(part, { pointerId: 1, clientX: 120, clientY: 540 })
    fireEvent.lostPointerCapture(part, { pointerId: 1 })
    tapBoard(2, 3)
    expect(placedParts()).toHaveLength(0)
  })

  test('ほかのパーツの上へ動かそうとしても動かず、元の場所に残る', async () => {
    const user = userEvent.setup()
    await renderGame()
    await user.click(trayPart('ひだりへ'))
    tapBoard(2, 3)
    tapBoard(4, 5)
    expect(placedParts()).toHaveLength(2)

    dragBoardPart([2, 3], [4, 5])
    expect(placedParts()).toHaveLength(2)
    expect(placedParts().map((part) => part.dataset.cell)).toEqual(['2,3', '4,5'])
    expect(screen.getByRole('status')).toHaveTextContent('ここには おけないよ')
  })

  test('ボードの外へ動かそうとしても動かず、元の場所に残る', async () => {
    const user = userEvent.setup()
    await renderGame()
    await user.click(trayPart('ひだりへ'))
    tapBoard(2, 3)

    const board = screen.getByTestId('puzzle-board')
    fireEvent.pointerDown(board, { pointerId: 1, ...cellPoint(2, 3) })
    // スタート帯（グリッドの外）まで動かして離す
    fireEvent.pointerMove(board, { pointerId: 1, clientX: 180, clientY: GRID_TOP - 20 })
    fireEvent.pointerUp(board, { pointerId: 1, clientX: 180, clientY: GRID_TOP - 20 })

    expect(placedParts()).toHaveLength(1)
    expect(placedParts()[0]).toHaveAttribute('data-cell', '2,3')
    expect(screen.getByRole('status')).toHaveTextContent('ここには おけないよ')
  })

  test('選んでいるパーツを動かしても、選択はそのパーツに付いていく', async () => {
    const user = userEvent.setup()
    await renderGame()
    await user.click(trayPart('ひだりへ'))
    tapBoard(2, 3)
    tapBoard(2, 3)
    expect(screen.getByRole('button', { name: 'けす' })).toBeInTheDocument()

    dragBoardPart([2, 3], [4, 5])
    expect(placedParts()[0]).toHaveAttribute('data-cell', '4,5')
    expect(placedParts()[0]).toHaveAttribute('data-selected', 'true')
    expect(screen.getByRole('button', { name: 'けす' })).toBeInTheDocument()
  })

  test('別のパーツを動かし始めると、前の選択は解ける', async () => {
    const user = userEvent.setup()
    await renderGame()
    await user.click(trayPart('ひだりへ'))
    tapBoard(2, 3)
    tapBoard(4, 5)
    // (2,3) のパーツを選んでおく
    tapBoard(2, 3)
    expect(screen.getByRole('button', { name: 'けす' })).toBeInTheDocument()

    // 選んでいないほう (4,5) を動かす
    dragBoardPart([4, 5], [1, 6])
    expect(screen.queryByRole('button', { name: 'けす' })).not.toBeInTheDocument()
    expect(placedParts().map((part) => part.dataset.cell)).toEqual(['2,3', '1,6'])
  })

  test('実行中は盤面のパーツを動かせない', async () => {
    const user = userEvent.setup()
    await renderGame()
    await user.click(trayPart('ひだりへ'))
    tapBoard(2, 3)
    await user.click(screen.getByRole('button', { name: 'ボールを おとす！' }))

    dragBoardPart([2, 3], [4, 5])
    expect(placedParts()[0]).toHaveAttribute('data-cell', '2,3')
  })

  test('選んだパーツをもう一度タップすると、まわせるパーツは回転し選択は残る', async () => {
    const user = userEvent.setup()
    await renderGame()
    await user.click(trayPart('ひだりへ'))
    tapBoard(2, 3)
    expect(placedParts()[0]).toHaveAttribute('data-part-type', 'slopeLeft')

    // 1回目のタップは選ぶだけで、向きは変えない。
    tapBoard(2, 3)
    expect(placedParts()[0]).toHaveAttribute('data-selected', 'true')
    expect(placedParts()[0]).toHaveAttribute('data-part-type', 'slopeLeft')

    // 選んである状態でもう一度タップすると「まわす」と同じく回転する。
    tapBoard(2, 3)
    expect(placedParts()[0]).not.toHaveAttribute('data-part-type', 'slopeLeft')
    expect(placedParts()[0]).toHaveAttribute('data-selected', 'true')
    expect(screen.getByRole('button', { name: 'けす' })).toBeInTheDocument()

    // 何もないマスをタップすれば選択は解ける。
    tapBoard(0, 0)
    expect(screen.queryByRole('button', { name: 'けす' })).not.toBeInTheDocument()
  })

  test('まわせないパーツはもう一度タップする・別の場所をタップすると選択が解ける', async () => {
    const user = userEvent.setup()
    await renderGame()
    await user.click(trayPart('バンパー'))
    tapBoard(2, 3)

    tapBoard(2, 3)
    expect(screen.getByRole('button', { name: 'けす' })).toBeInTheDocument()
    tapBoard(2, 3)
    expect(screen.queryByRole('button', { name: 'けす' })).not.toBeInTheDocument()

    tapBoard(2, 3)
    expect(screen.getByRole('button', { name: 'けす' })).toBeInTheDocument()
    // 何もないマスをタップしたら選択は解ける（パーツは消えない）
    tapBoard(0, 0)
    expect(screen.queryByRole('button', { name: 'けす' })).not.toBeInTheDocument()
    expect(placedParts()).toHaveLength(1)
  })

  test('パーツ置き場を選び直すと、盤面の選択は解ける', async () => {
    const user = userEvent.setup()
    await renderGame()
    await user.click(trayPart('ひだりへ'))
    tapBoard(2, 3)
    tapBoard(2, 3)
    expect(screen.getByRole('button', { name: 'けす' })).toBeInTheDocument()

    await user.click(trayPart('ひだりへ'))
    expect(screen.queryByRole('button', { name: 'けす' })).not.toBeInTheDocument()
    expect(trayPart('ひだりへ')).toHaveAttribute('aria-pressed', 'true')
  })

  test('「ボールをおとす」を押すと盤面の選択は解け、実行中は「けす」を出さない', async () => {
    const user = userEvent.setup()
    await renderGame()
    await user.click(trayPart('ひだりへ'))
    tapBoard(2, 3)
    tapBoard(2, 3)
    expect(screen.getByRole('button', { name: 'けす' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'ボールを おとす！' }))
    expect(screen.queryByRole('button', { name: 'けす' })).not.toBeInTheDocument()
    expect(screen.queryByTestId('puzzle-selection')).not.toBeInTheDocument()
  })

  test('ボードの外（スタート帯・ゴール帯）へは置けない', async () => {
    const user = userEvent.setup()
    await renderGame()
    await user.click(trayPart('ひだりへ'))
    // グリッドより上（スタート帯）
    fireEvent.pointerDown(screen.getByTestId('puzzle-board'), { clientX: 180, clientY: GRID_TOP - 10 })
    expect(placedParts()).toHaveLength(0)
    expect(screen.getByRole('status')).toHaveTextContent('ここには おけないよ')
  })

  test('「ボールをおとす」で実行に入り、実行中はパーツを触れない', async () => {
    const user = userEvent.setup()
    await renderGame()
    await user.click(screen.getByRole('button', { name: 'ボールを おとす！' }))

    expect(engineMock.options?.running).toBe(true)
    expect(engineMock.options?.runId).toBe(1)
    expect(trayPart('ひだりへ')).toBeDisabled()
    expect(screen.getByRole('button', { name: 'ボールを もどす' })).toBeEnabled()
  })

  test('ゴールに入るとお祝いを出し、「ボールをもどす」で置いたパーツを残したまま編集へ戻る', async () => {
    const user = userEvent.setup()
    await renderGame()
    await user.click(trayPart('ひだりへ'))
    tapBoard(2, 3)
    await user.click(screen.getByRole('button', { name: 'ボールを おとす！' }))

    act(() => engineMock.options?.onGoal())
    expect(screen.getByRole('status')).toHaveTextContent('ゴール！ すごい！')

    await user.click(screen.getByRole('button', { name: 'ボールを もどす' }))
    expect(engineMock.options?.running).toBe(false)
    expect(placedParts()).toHaveLength(1)
    expect(trayPart('ひだりへ')).toBeEnabled()
  })

  test('ゴール通知が重ねて届いても、成功の状態は1回ぶんしか変わらない', async () => {
    const user = userEvent.setup()
    await renderGame()
    await user.click(screen.getByRole('button', { name: 'ボールを おとす！' }))

    act(() => engineMock.options?.onGoal())
    expect(screen.getByRole('status')).toHaveTextContent('ゴール！ すごい！')
    // 物理エンジン側は1回の実行につき一度しか呼ばない契約だが、状態側も冪等にしてある
    act(() => engineMock.options?.onGoal())
    expect(screen.getByRole('status')).toHaveTextContent('ゴール！ すごい！')
    expect(screen.getByRole('button', { name: 'ボールを もどす' })).toBeEnabled()
    // ゴールしてもボールは止めないので、物理世界はそのまま動かし続ける
    expect(engineMock.options?.running).toBe(true)
  })

  test('途中停止したら開始位置へ戻って編集でき、板を回して再挑戦できる', async () => {
    const user = userEvent.setup()
    await renderGame()
    await user.click(trayPart('ひだりへ'))
    tapBoard(2, 3)
    tapBoard(2, 3)
    await user.click(screen.getByRole('button', { name: 'ボールを おとす！' }))

    act(() => engineMock.options?.onStopped())
    expect(screen.getByRole('status')).toHaveTextContent('つづきを つくろう！')
    expect(engineMock.options?.running).toBe(false)
    expect(trayPart('ひだりへ')).toBeEnabled()

    tapBoard(2, 3)
    await user.click(screen.getByRole('button', { name: 'まわす' }))
    expect(placedParts()[0]).toHaveAttribute('data-part-type', 'slopeRight')
    await user.click(screen.getByRole('button', { name: 'ボールを おとす！' }))
    expect(engineMock.options?.running).toBe(true)
  })

  test('「ぜんぶ けす」は確認してからパーツを外し、最初からやり直せる', async () => {
    const user = userEvent.setup()
    await renderGame()
    await user.click(trayPart('ひだりへ'))
    tapBoard(2, 3)
    tapBoard(4, 5)
    expect(placedParts()).toHaveLength(2)

    // 押しただけでは消えず、確認が出る
    await user.click(screen.getByRole('button', { name: 'ぜんぶ けす' }))
    const dialog = screen.getByRole('alertdialog', { name: 'ぜんぶ けす？' })
    expect(dialog).toBeInTheDocument()
    expect(placedParts()).toHaveLength(2)
    // 押し間違いを重ねにくいよう、最初は「やめる」にフォーカスがある
    expect(screen.getByRole('button', { name: 'やめる' })).toHaveFocus()

    await user.click(screen.getByRole('button', { name: 'けす' }))
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(placedParts()).toHaveLength(0)
  })

  test('「ぜんぶ けす」の確認で「やめる」を選ぶと、パーツはそのまま残る', async () => {
    const user = userEvent.setup()
    await renderGame()
    await user.click(trayPart('ひだりへ'))
    tapBoard(2, 3)
    expect(placedParts()).toHaveLength(1)

    await user.click(screen.getByRole('button', { name: 'ぜんぶ けす' }))
    await user.click(screen.getByRole('button', { name: 'やめる' }))
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(placedParts()).toHaveLength(1)

    // Escキーでも消さずに閉じる
    await user.click(screen.getByRole('button', { name: 'ぜんぶ けす' }))
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(placedParts()).toHaveLength(1)
  })

  test('パーツを置いていなければ「ぜんぶ けす」は確認を出さない', async () => {
    const user = userEvent.setup()
    await renderGame()
    await user.click(screen.getByRole('button', { name: 'ぜんぶ けす' }))
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  })

  test('「もどる」はステージ選択、さらにホームの順に一画面ずつ戻る', async () => {
    const user = userEvent.setup()
    await renderGame()
    await user.click(screen.getByRole('button', { name: 'ボールを おとす！' }))
    expect(engineMock.options?.running).toBe(true)
    await user.click(screen.getByRole('button', { name: 'もどる' }))
    expect(engineMock.options?.running).toBe(false)
    expect(screen.getByRole('heading', { name: 'どのステージで あそぶ？' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'もどる' }))
    expect(screen.getByRole('heading', { name: 'こどもミニゲーム' })).toBeInTheDocument()
  })
})

// 長押しメニュー・文字選択の抑制(Issue #166)は、ステージ選択画面では不要（むしろ通常のボタン
// タップ操作を阻害しかねない）ため付けず、ステージを選んだ後の実プレイ画面だけに付ける。
describe('こっきコロコロパズル: GamePlaySurfaceの適用範囲(Issue #166)', () => {
  test('ステージ選択画面にはGamePlaySurfaceのclassが付かない', async () => {
    await renderStageSelect()
    expect(document.querySelector(`.${surfaceStyles.surface}`)).not.toBeInTheDocument()
  })

  test('ステージを選んだ実プレイ画面にはGamePlaySurfaceのclassが付く', async () => {
    await renderGame()
    expect(document.querySelector(`.${surfaceStyles.surface}`)).toBeInTheDocument()
  })
})


test('新しいしかけを選んで置け、せんぷうきを回せる', async () => {
  await renderGame()
  fireEvent.click(trayPart('せんぷうき'))
  expect(screen.getByRole('status')).toHaveTextContent('かぜで おすよ')
  tapBoard(1, 2)
  expect(engineMock.options?.parts[0].typeId).toBe('fanRight')
  tapBoard(1, 2)
  fireEvent.click(screen.getByRole('button', { name: 'まわす' }))
  expect(engineMock.options?.parts[0].typeId).toBe('fanLeft')
  fireEvent.click(trayPart('あわリフト'))
  tapBoard(3, 4)
  fireEvent.click(trayPart('ワープ いりぐち'))
  tapBoard(5, 5)
  fireEvent.click(trayPart('ワープ でぐち'))
  tapBoard(1, 7)
  expect(engineMock.options?.parts.map(p => p.typeId)).toEqual(['fanLeft', 'bubbleLift', 'warpIn', 'warpOut'])
  tapBoard(3, 7)
  expect(engineMock.options?.parts).toHaveLength(4)
})

describe('こっきコロコロパズル: おと と そうさの だん', () => {
  const played = () => soundMock.play.mock.calls.map(([kind]) => kind)

  test('おく・おとす・ゴールで こうかおんを ならし、おわった ときは ファンファーレ', async () => {
    const user = userEvent.setup()
    await renderGame()
    await user.click(trayPart('ひだりへ'))
    tapBoard(2, 3)
    await user.click(screen.getByRole('button', { name: 'ボールを おとす！' }))
    act(() => engineMock.options?.onGoal())
    expect(played()).toEqual(['pick', 'pick', 'place', 'drop', 'clear'])

    // ころがっている あいだの パーツの おとは、エンジンから そのまま こうかおんへ つなぐ。
    act(() => engineMock.options?.onPartSound?.('cannonFire'))
    expect(played().at(-1)).toBe('cannonFire')
  })

  test('おけない ところ・とちゅうで とまった ときも おとで しらせる', async () => {
    const user = userEvent.setup()
    await renderGame()
    await user.click(trayPart('おおきい かいてんばん'))
    tapBoard(GRID_COLS - 1, 3)
    expect(played()).toContain('blocked')

    await user.click(screen.getByRole('button', { name: 'ボールを おとす！' }))
    act(() => engineMock.options?.onStopped('ball-a'))
    expect(played().at(-1)).toBe('stopped')
  })

  test('ばんめんでは BGM が ながれ、「おと」ボタンで とめたり もどしたり できる', async () => {
    const user = userEvent.setup()
    await renderStageSelect()
    expect(soundMock.startBgm).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: 'かんたん' }))
    expect(soundMock.startBgm).toHaveBeenCalledTimes(1)

    await user.click(screen.getByRole('button', { name: 'おとを けす' }))
    expect(soundMock.stopBgm).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('button', { name: 'おとを だす' })).toHaveAttribute('aria-pressed', 'false')

    await user.click(screen.getByRole('button', { name: 'おとを だす' }))
    expect(soundMock.startBgm).toHaveBeenCalledTimes(2)

    // ステージ選択へ もどると BGM は とまる。
    await user.click(screen.getByRole('button', { name: 'もどる' }))
    expect(soundMock.stopBgm).toHaveBeenCalledTimes(2)
  })

  test('いつもの ひとことは ださず、「ぜんぶ けす」と「ボールを おとす！」を ひとことの だんに ならべる', async () => {
    await renderGame()
    expect(screen.queryByText('いたを おいて、ゴールまで はこぼう！')).not.toBeInTheDocument()
    expect(screen.getByRole('status')).toBeEmptyDOMElement()
    const actions = screen.getByTestId('puzzle-actions')
    expect(within(actions).getByRole('button', { name: 'ぜんぶ けす' })).toBeInTheDocument()
    expect(within(actions).getByRole('button', { name: 'ボールを おとす！' })).toBeInTheDocument()
    expect(within(actions).getByRole('status')).toBeInTheDocument()
    expect(within(screen.getByTestId('part-tray')).queryAllByRole('button').length).toBeGreaterThanOrEqual(10)
  })

  test('パーツを えらんでいる ときの あんないは「まわす」「けす」を けさずに かさねて だす', async () => {
    const user = userEvent.setup()
    await renderGame()
    await user.click(trayPart('ひだりへ'))
    tapBoard(2, 3)
    tapBoard(2, 3)
    expect(screen.getByRole('button', { name: 'けす' })).toBeInTheDocument()
    dragBoardPart([2, 3], [2, -1])
    expect(screen.getByRole('status')).toHaveTextContent('ここには おけないよ')
    expect(screen.getByRole('status')).toHaveAttribute('data-floating', 'true')
    expect(screen.getByRole('button', { name: 'まわす' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'けす' })).toBeInTheDocument()
  })
})
