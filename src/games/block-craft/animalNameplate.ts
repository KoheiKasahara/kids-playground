import { CanvasTexture, LinearFilter, Sprite, SpriteMaterial, SRGBColorSpace } from 'three'

export function createAnimalNameplate(name: string) {
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('2d')
  if (!context) return
  const font = '600 32px sans-serif'
  context.font = font
  canvas.width = Math.ceil(context.measureText(name).width) + 24
  canvas.height = 48
  context.font = font
  context.fillStyle = 'rgba(26, 37, 31, 0.86)'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.fillStyle = '#fff9e7'
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.fillText(name, canvas.width / 2, canvas.height / 2 + 1)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.minFilter = LinearFilter
  texture.generateMipmaps = false
  const sprite = new Sprite(new SpriteMaterial({ map: texture, transparent: true, depthWrite: false, toneMapped: false }))
  sprite.name = name
  sprite.center.set(0.5, 0)
  return { sprite, aspect: canvas.width / canvas.height }
}

export function disposeAnimalNameplate(plate: ReturnType<typeof createAnimalNameplate>) {
  if (!plate) return
  plate.sprite.removeFromParent()
  plate.sprite.material.map?.dispose()
  plate.sprite.material.dispose()
}
