import '@testing-library/jest-dom'
import { configure } from '@testing-library/dom'
import { afterEach } from 'vitest'
import { installSyntheticPointerCapture } from './syntheticPointerCapture'

// 遅延 route と重い DOM を coverage 付きで同時に動かしても、既定の 1 秒で
// 成否が揺れないようにする。fake timer で境界を検証するテストには影響しない。
configure({ asyncUtilTimeout: 10_000 })

// jsdom 未実装メソッドの stderr ノイズ（scrollTo / canvas getContext）を抑える。
// 既存テストの vi.spyOn や null 返却前提を崩さない最小スタブのみ置く。
if (typeof window !== 'undefined') {
  window.scrollTo = () => {}
  afterEach(installSyntheticPointerCapture())
}
if (typeof HTMLCanvasElement !== 'undefined') {
  HTMLCanvasElement.prototype.getContext = (() => null) as typeof HTMLCanvasElement.prototype.getContext
}
