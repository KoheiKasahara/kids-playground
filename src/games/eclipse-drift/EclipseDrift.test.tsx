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
