import { lacquer } from './pencilColors'
import type { RolledItem } from './battle'
import { CHARACTERS, type CharacterId, type EraserKind } from './characters'

const faceAngle = Math.PI / 3
const pencilRadius = 19
const movePanelWidth = 138
type FacePrint = { name: string; effect: string }
type Section = {
  from: number
  to: number
  fromRadius: number
  toRadius: number
  color?: string
  printed?: boolean
  wood?: boolean
  cap?: boolean
  rubber?: EraserKind
}

type Point = { x: number; y: number; depth: number }
type Polygon = {
  points: Point[]
  depth: number
  light: number
  section: Section
  index: number
}

type Body = {
  sections: readonly Section[]
  /** The flat end facing the camera. */
  end: Section
  printed: Section
  /** Width of one printed move, which the close-up frames. */
  panel: number
  span: number
  shadow: number
}

const cap: Section = { from: 159, to: 185, fromRadius: pencilRadius, toRadius: pencilRadius, cap: true }
const barrel: Section = { from: -121, to: cap.from, fromRadius: pencilRadius, toRadius: pencilRadius, printed: true }
const pencil: Body = {
  sections: [
    { from: -186, to: -168, fromRadius: 0, toRadius: 3.2, color: '#3c4050' },
    { from: -168, to: -121, fromRadius: 3.2, toRadius: pencilRadius, color: '#e4b981', wood: true },
    barrel,
    cap,
  ],
  end: cap,
  printed: barrel,
  panel: movePanelWidth,
  span: 372,
  shadow: 177,
}

/** A short, chunky hexagonal eraser: colored rubber with moves printed straight on each face. */
const ERASER_COLORS: Readonly<Record<EraserKind, { rubber: string; ink: string }>> = {
  heal: { rubber: '#a9e8bd', ink: '#145a32' },
  attack: { rubber: '#ffb9a6', ink: '#7a1f12' },
  guard: { rubber: '#b4dbf7', ink: '#123f6a' },
}
const eraserHalf = 37
const bevel = 5
const bevelRadius = pencilRadius - 3.5
const eraserFace: Section = { from: -eraserHalf + bevel, to: eraserHalf - bevel, fromRadius: pencilRadius, toRadius: pencilRadius, printed: true }
const eraserEnd: Section = { from: eraserFace.to, to: eraserHalf, fromRadius: pencilRadius, toRadius: bevelRadius }
const eraser: Body = {
  sections: [
    { from: -eraserHalf, to: eraserFace.from, fromRadius: bevelRadius, toRadius: pencilRadius },
    eraserFace,
    eraserEnd,
  ],
  end: eraserEnd,
  printed: eraserFace,
  panel: eraserFace.to - eraserFace.from,
  span: 210,
  shadow: 44,
}

export function drawPencil(
  canvas: HTMLCanvasElement,
  characterId: CharacterId,
  portrait: HTMLImageElement | null,
  labels: readonly FacePrint[],
  faceIndex: number,
  progress: number,
  closeUp: number,
  tool: RolledItem = 'pencil',
): void {
  const body = tool === 'pencil' ? pencil : eraser
  const width = canvas.clientWidth
  const height = canvas.clientHeight
  if (!width || !height) return
  const density = Math.min(devicePixelRatio || 1, 2)
  const pixelWidth = Math.round(width * density)
  const pixelHeight = Math.round(height * density)
  if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
    canvas.width = pixelWidth
    canvas.height = pixelHeight
  }
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.setTransform(density, 0, 0, density, 0, 0)
  ctx.clearRect(0, 0, width, height)

  const steps = 6 + (6 - faceIndex) % 6
  const step = steps * progress
  const flatFaces = Math.floor(step)
  // A corner stays on the table until the next face lies flat.
  const pivot = (step - flatFaces - .5) * faceAngle
  const rotation = step * faceAngle
  const travel = steps * pencilRadius
  const yaw = .27 * (1 - closeUp)
  const pitch = .57 + (Math.PI / 2 - .57) * closeUp
  const sinYaw = Math.sin(yaw), cosYaw = Math.cos(yaw)
  const sinPitch = Math.sin(pitch), cosPitch = Math.cos(pitch)
  const baseScale = Math.min(width * .86 / body.span, height * .84 / (travel * Math.sin(.57) + 38))
  const zoomScale = Math.min(width * .88 / body.panel, height * .8 / (2 * pencilRadius))
  const scale = baseScale + (zoomScale - baseScale) * closeUp
  const centerX = width / 2
  const centerY = height * (.54 - .04 * closeUp)
  const rollingZ = pencilRadius * (flatFaces + .5 + Math.sin(pivot)) - travel * .5
  const cameraZ = travel * .5 * closeUp
  const cameraX = (body.printed.from + body.panel / 2) * closeUp
  const support = pencilRadius * Math.cos(pivot)

  function project(x: number, y: number, z: number): Point {
    const sway = x * sinYaw + z * cosYaw
    return {
      x: centerX + scale * (x * cosYaw - z * sinYaw),
      y: centerY + scale * (sway * sinPitch - y * cosPitch),
      depth: sway * cosPitch + y * sinPitch
    }
  }
  function edge(x: number, radius: number, angle: number): Point {
    return project(x - cameraX, support + radius * Math.cos(angle), rollingZ - cameraZ + radius * Math.sin(angle))
  }

  const contact = project(-cameraX, 0, rollingZ - cameraZ)
  ctx.save()
  ctx.translate(contact.x, contact.y)
  ctx.rotate(Math.atan2(sinYaw * sinPitch, cosYaw))
  ctx.filter = 'blur(' + Math.max(2, scale * 2.8) + 'px)'
  ctx.fillStyle = '#070d1abc'
  ctx.beginPath()
  ctx.ellipse(4 * scale, 1.2 * scale, body.shadow * scale, (6 + 8 * closeUp) * scale, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()

  const polygons: Polygon[] = []
  for (let index = 0; index < 6; index++) {
    const normal = rotation + index * faceAngle
    const near = Math.cos(normal) * sinPitch + Math.sin(normal) * cosYaw * cosPitch
    if (near < -.1) continue
    const a = normal - faceAngle / 2
    const b = normal + faceAngle / 2
    const light = Math.cos(normal + .40)
    body.sections.forEach(base => {
      const section = tool === 'pencil' ? base : { ...base, rubber: tool, color: ERASER_COLORS[tool].rubber }
      const points = [
        edge(section.from, section.fromRadius, a),
        edge(section.to, section.toRadius, a),
        edge(section.to, section.toRadius, b),
        edge(section.from, section.fromRadius, b)
      ]
      const depth = points.reduce((sum, point) => sum + point.depth, 0) / points.length
      polygons.push({ points, depth, light, section, index })
    })
  }

  const endPoints = Array.from({ length: 6 }, (_, i) =>
    edge(body.end.to, body.end.toRadius, rotation + (i - .5) * faceAngle))
  polygons.push({
    points: endPoints, depth: Math.max(...endPoints.map(point => point.depth)) + 1,
    light: -.45, section: { ...body.end, color: tool === 'pencil' ? lacquer[characterId][1] : ERASER_COLORS[tool].rubber }, index: -1,
  })
  polygons.sort((a, b) => a.depth - b.depth)
  for (const polygon of polygons) {
    drawPencilFace(ctx, polygon, closeUp, faceIndex, characterId, portrait, labels)
  }
}

function drawPencilFace(
  ctx: CanvasRenderingContext2D,
  polygon: Polygon,
  closeUp: number,
  faceIndex: number,
  characterId: CharacterId,
  portrait: HTMLImageElement | null,
  labels: readonly FacePrint[],
): void {
  const { points, section, index, light } = polygon
  const selected = section.printed && index === faceIndex
  ctx.save()
  ctx.beginPath()
  points.forEach(({ x, y }, i) => {
    if (i === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  })
  ctx.closePath()
  ctx.fillStyle = section.color ?? lacquer[characterId][section.cap ? 1 : 0]
  ctx.fill()
  ctx.fillStyle = light > 0
    ? 'rgba(255,230,191,' + .19 * light + ')'
    : 'rgba(3,8,22,' + -.37 * light + ')'
  ctx.fill()
  ctx.strokeStyle = selected && closeUp > .6 ? '#f6d996' : '#090d1a83'
  ctx.lineJoin = 'round'
  ctx.lineWidth = selected && closeUp > .6 ? 1.15 : .65
  ctx.stroke()

  if (index >= 0 && (section.printed || section.cap || section.wood)) {
    const [topLeft, topRight, , bottomLeft] = points
    const length = section.to - section.from
    ctx.clip()
    ctx.transform(
      (topRight.x - topLeft.x) / length, (topRight.y - topLeft.y) / length,
      (bottomLeft.x - topLeft.x) / pencilRadius, (bottomLeft.y - topLeft.y) / pencilRadius,
      topLeft.x, topLeft.y
    )
    if (section.printed && section.rubber) {
      // Ink printed straight on the rubber, framed like a stamped label.
      const { ink } = ERASER_COLORS[section.rubber]
      ctx.strokeStyle = ink
      ctx.globalAlpha = .55
      ctx.lineWidth = .7
      ctx.strokeRect(2.5, 2, length - 5, pencilRadius - 4)
      ctx.globalAlpha = 1
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillStyle = ink
      ctx.font = 'bold 8.5px system-ui, sans-serif'
      ctx.fillText(labels[index].name, length / 2, 6.6, length - 8)
      ctx.font = 'bold 6.8px system-ui, sans-serif'
      ctx.fillText(labels[index].effect, length / 2, 13.2, length - 8)
      const shade = .04 + .12 * (1 - light)
      ctx.fillStyle = 'rgba(16,22,38,' + (selected ? shade * (1 - closeUp) : shade + .42 * closeUp) + ')'
      ctx.fillRect(0, 0, length, pencilRadius)
    } else if (section.printed) {
      const character = CHARACTERS[characterId]
      const foil = ctx.createLinearGradient(0, 0, 0, pencilRadius)
      foil.addColorStop(0, '#a0a4af')
      foil.addColorStop(.42, '#fffdf6')
      foil.addColorStop(1, '#bdc5cf')
      ctx.fillStyle = foil
      ctx.fillRect(0, 0, movePanelWidth, pencilRadius)
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillStyle = '#151822'
      ctx.font = 'bold 8.5px system-ui, sans-serif'
      ctx.fillText(labels[index].name, movePanelWidth / 2, 5.3, movePanelWidth - 14)
      ctx.font = 'bold 7.5px system-ui, sans-serif'
      ctx.fillText(labels[index].effect, movePanelWidth / 2, 13.6, movePanelWidth - 14)

      // Unwrap three facets into one print with the cap at the top.
      const wrapWidth = 3 * pencilRadius
      const strip = (index + 1) % 3
      ctx.save()
      ctx.translate(length, -strip * pencilRadius)
      ctx.rotate(Math.PI / 2)
      ctx.fillStyle = '#171820'
      ctx.fillRect(0, 88, wrapWidth, 54)
      ctx.fillStyle = '#fffdf3'
      ctx.fillRect(0, 90, wrapWidth, 29)
      ctx.fillStyle = '#181922'
      ctx.font = 'bold 12px system-ui, sans-serif'
      ctx.fillText(character.name, wrapWidth / 2, 105, wrapWidth - 3)
      ctx.fillStyle = 'white'
      ctx.font = 'bold 10px system-ui, sans-serif'
      ctx.fillText(character.mark + ' HP ' + character.maxHp, wrapWidth / 2, 131, wrapWidth - 3)
      if (portrait?.complete && portrait.naturalWidth > 0) {
        ctx.drawImage(portrait, -4, 9, wrapWidth + 8, 72)
      }
      ctx.restore()
      const shade = .10 + .16 * (1 - light)
      ctx.fillStyle = 'rgba(16,22,38,' + (selected ? shade * (1 - closeUp) : shade + .42 * closeUp) + ')'
      ctx.fillRect(0, 0, length, pencilRadius)
    } else if (section.cap && index >= 0) {
      ctx.fillStyle = '#182137'
      ctx.fillRect(1, 0, 1.5, pencilRadius)
      ctx.font = 'bold 12px system-ui, sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(CHARACTERS[characterId].mark, length / 2, pencilRadius / 2)
    } else {
      ctx.fillStyle = '#733f2042'
      ctx.fillRect(14, 5.2, length - 17, .45)
      ctx.fillRect(26, 12, length - 29, .5)
    }
  }
  ctx.restore()
}
