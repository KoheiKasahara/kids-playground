import { fireEvent } from '@testing-library/dom'
import { afterEach, expect, test } from 'vitest'

const elements: HTMLElement[] = []
function button() {
  const b = document.createElement('button')
  elements.push(b)
  document.body.append(b)
  b.addEventListener('pointerdown', (event) => b.setPointerCapture(event.pointerId))
  return b
}

afterEach(() => elements.splice(0).forEach((element) => element.remove()))

test('synthetic pointerdown owns capture until pointerup, independently for two pointers', () => {
  const a = button()
  const b = button()
  fireEvent.pointerDown(a, { pointerId: 12, pointerType: 'touch' })
  fireEvent.pointerDown(b, { pointerId: 13, pointerType: 'touch' })
  expect(a.hasPointerCapture(12)).toBe(true)
  expect(b.hasPointerCapture(12)).toBe(false)
  expect(b.hasPointerCapture(13)).toBe(true)
  fireEvent.pointerUp(a, { pointerId: 12, pointerType: 'touch' })
  expect(a.hasPointerCapture(12)).toBe(false)
  expect(b.hasPointerCapture(13)).toBe(true)
  fireEvent.pointerCancel(b, { pointerId: 13, pointerType: 'touch' })
  expect(b.hasPointerCapture(13)).toBe(false)
})

test('explicit release and lost capture clear ownership; capture without a down is invalid', () => {
  const a = button()
  expect(() => a.setPointerCapture(73)).toThrow()
  fireEvent.pointerDown(a, { pointerId: 14, pointerType: 'touch' })
  a.releasePointerCapture(14)
  expect(a.hasPointerCapture(14)).toBe(false)
  fireEvent.pointerDown(a, { pointerId: 14, pointerType: 'touch' })
  fireEvent.lostPointerCapture(a, { pointerId: 14, pointerType: 'touch' })
  expect(a.hasPointerCapture(14)).toBe(false)
  fireEvent.pointerCancel(a, { pointerId: 14 })
})
