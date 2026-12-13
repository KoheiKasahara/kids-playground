import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, expect, it } from 'vitest'
import EclipseDrift from './EclipseDrift'

afterEach(cleanup)
it('steers, pauses, resets and releases controls on exit', () => {
  const view = render(
    <MemoryRouter>
      <EclipseDrift />
    </MemoryRouter>,
  )
  const click = (name: RegExp) => fireEvent.click(screen.getByRole('button', { name }))
  click(/音 ON/)
  click(/出走/)
  const ship = () => view.container.querySelector('svg > g:last-child')?.getAttribute('transform')
  click(/左/)
  expect(ship()).toBe('rotate(45)')
  fireEvent.keyDown(window, { key: 'ArrowRight' })
  expect(ship()).toBe('rotate(0)')
  click(/停止/)
  expect(screen.getByRole('button', { name: /右/ })).toBeDisabled()
  click(/再開/)
  click(/もどる/)
  click(/出走/)
  expect(ship()).toBe('rotate(0)')
  view.unmount()
  const event = new KeyboardEvent('keydown', { key: 'ArrowLeft', cancelable: true })
  expect(window.dispatchEvent(event)).toBe(true)
})

it('steers by circling a finger, without jumping to where it lands', () => {
  const view = render(
    <MemoryRouter>
      <EclipseDrift />
    </MemoryRouter>,
  )
  fireEvent.click(screen.getByRole('button', { name: /出走/ }))
  const svg = view.container.querySelector('svg')!
  svg.getBoundingClientRect = () => DOMRect.fromRect({ x: 0, y: 0, width: 400, height: 400 })
  const orbit = svg.parentElement!
  const ship = () => view.container.querySelector('svg > g:last-child')?.getAttribute('transform')
  const at = (deg: number) => ({
    pointerId: 1,
    clientX: 200 + 180 * Math.cos((deg * Math.PI) / 180),
    clientY: 200 + 180 * Math.sin((deg * Math.PI) / 180),
  })

  // The ship sits at the bottom; touching the top must not pull it there.
  fireEvent.pointerDown(orbit, at(-90))
  expect(ship()).toBe('rotate(0)')
  fireEvent.pointerMove(orbit, at(-70))
  expect(ship()).toBe('rotate(0)')
  // Circling clockwise past 45 degrees turns the ship one lane the same way.
  fireEvent.pointerMove(orbit, at(-40))
  expect(ship()).toBe('rotate(45)')
  fireEvent.pointerMove(orbit, at(-140))
  expect(ship()).toBe('rotate(315)')
  fireEvent.pointerUp(orbit, at(-140))
  fireEvent.pointerMove(orbit, at(0))
  expect(ship()).toBe('rotate(315)')
})
