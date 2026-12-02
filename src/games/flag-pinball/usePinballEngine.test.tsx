import { act, renderHook } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { normalBoard } from './boardConfigs'
import { usePinballEngine } from './usePinballEngine'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

test('画面を長時間離れても射出・得点は進まず、復帰後に残り時間から続く', () => {
  vi.useFakeTimers()
  let nextFrame: FrameRequestCallback | undefined
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => { nextFrame = callback; return 1 })
  vi.stubGlobal('cancelAnimationFrame', () => { nextFrame = undefined })
  const frame = () => {
    vi.advanceTimersByTime(20)
    act(() => { nextFrame?.(performance.now()) })
  }
  const onBallLaunched = vi.fn()
  const onBallScored = vi.fn()
  const { unmount } = renderHook(() => usePinballEngine({
    mode: 'normal', flagIds: ['jp', 'kr', 'cn'], boardConfig: normalBoard, runId: 0,
    onBallLaunched, onBallScored, onFinished: vi.fn(), onObstacleHit: vi.fn(),
  }))
  frame()
  frame()
  expect(onBallLaunched.mock.calls).toEqual([[0]])
  act(() => window.dispatchEvent(new Event('pagehide')))
  vi.advanceTimersByTime(50_000)
  expect(nextFrame).toBeUndefined()
  expect(onBallLaunched).toHaveBeenCalledTimes(1)
  act(() => window.dispatchEvent(new Event('pageshow')))
  frame()
  frame()
  expect(onBallLaunched).toHaveBeenCalledTimes(1)
  expect(onBallScored).not.toHaveBeenCalled()
  for (let i = 0; i < 20; i++) frame()
  expect(onBallLaunched.mock.calls).toEqual([[0], [1]])
  unmount()
  expect(nextFrame).toBeUndefined()
})
