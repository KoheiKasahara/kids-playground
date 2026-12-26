// jsdom 31.3 implements pointer capture, but DOM Testing Library's synthetic
// PointerEvents do not register active pointers with jsdom's input device.
// Emulate only capture ownership/lifetime for dispatched synthetic events.
// Actual browser capture and event retargeting are covered by Playwright.
export function installSyntheticPointerCapture() {
  const proto = Element.prototype
  const nativeSet = proto.setPointerCapture
  const nativeRelease = proto.releasePointerCapture
  const nativeHas = proto.hasPointerCapture
  const active = new Map<number, number>()
  const captures = new Map<number, Element>()
  let generation = 0

  function pointerId(event: Event) {
    const id = (event as PointerEvent).pointerId
    return !event.isTrusted && Number.isInteger(id) ? id : undefined
  }

  window.addEventListener('pointerdown', (event) => {
    const id = pointerId(event)
    if (id === undefined) return
    active.set(id, ++generation)
    captures.delete(id)
  }, true)

  function finish(id: number, token: number | undefined) {
    if (token === undefined || active.get(id) !== token) return
    active.delete(id)
    captures.delete(id)
  }

  for (const type of ['pointerup', 'pointercancel']) {
    // Finish after target handlers, including when propagation is stopped.
    window.addEventListener(type, (event) => {
      const id = pointerId(event)
      if (id === undefined) return
      const token = active.get(id)
      queueMicrotask(() => finish(id, token))
    }, true)
    window.addEventListener(type, (event) => {
      const id = pointerId(event)
      if (id !== undefined) finish(id, active.get(id))
    })
  }
  window.addEventListener('lostpointercapture', (event) => {
    const id = pointerId(event)
    if (id !== undefined && captures.get(id) === event.target) captures.delete(id)
  }, true)

  proto.setPointerCapture = function (id) {
    if (active.has(id)) captures.set(id, this)
    else if (nativeSet) nativeSet.call(this, id)
    else throw new DOMException('No active pointer with the given id is found.', 'NotFoundError')
  }
  proto.hasPointerCapture = function (id) {
    if (active.has(id)) return captures.get(id) === this
    return nativeHas?.call(this, id) ?? false
  }
  proto.releasePointerCapture = function (id) {
    if (active.has(id)) {
      if (captures.get(id) === this) captures.delete(id)
    } else if (nativeRelease) nativeRelease.call(this, id)
    else throw new DOMException('No active pointer with the given id is found.', 'NotFoundError')
  }

  return () => {
    active.clear()
    captures.clear()
  }
}
