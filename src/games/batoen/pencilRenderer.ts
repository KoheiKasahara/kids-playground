const faceAngle = Math.PI / 3
const pencilRadius = 19
const bodyColors = ['#304974', '#435986', '#624872', '#34566b', '#5a486f', '#354271']
type Section = {
  from: number
  to: number
  fromRadius: number
  toRadius: number
  color?: string
  printed?: boolean
  wood?: boolean
  metal?: boolean
}

type Point = { x: number; y: number; depth: number }
type Polygon = {
  points: Point[]
  depth: number
  light: number
  section: Section
  index: number
}

const eraser: Section = { from: 165, to: 185, fromRadius: pencilRadius, toRadius: 17, color: '#c9909a' }
const pencilSections: readonly Section[] = [
  { from: -186, to: -168, fromRadius: 0, toRadius: 3.2, color: '#3c4050' },
  { from: -168, to: -121, fromRadius: 3.2, toRadius: pencilRadius, color: '#e4b981', wood: true },
  { from: -121, to: 142, fromRadius: pencilRadius, toRadius: pencilRadius, printed: true },
  { from: 142, to: 165, fromRadius: pencilRadius, toRadius: pencilRadius, color: '#c4ab76', metal: true },
  eraser,
]

export function drawPencil(
  canvas: HTMLCanvasElement,
  labels: readonly string[],
  faceIndex: number,
  progress: number,
  closeUp: number,
): void {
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
  const yaw = .27 - .18 * closeUp
  const pitch = .57 + .67 * closeUp
  const sinYaw = Math.sin(yaw), cosYaw = Math.cos(yaw)
  const sinPitch = Math.sin(pitch), cosPitch = Math.cos(pitch)
  const baseScale = Math.min(width * .86 / 372, height * .84 / (travel * Math.sin(.57) + 38))
  const scale = baseScale * (1 + 1.24 * closeUp)
  const centerX = width * .50
  const centerY = height * (.54 - .035 * closeUp)
  const rollingZ = pencilRadius * (flatFaces + .5 + Math.sin(pivot)) - travel * .5
  const cameraZ = travel * .5 * closeUp
  const cameraX = 18 * closeUp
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
  ctx.ellipse(4 * scale, 1.2 * scale, 177 * scale, (6 + 8 * closeUp) * scale, 0, 0, Math.PI * 2)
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
    pencilSections.forEach(section => {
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
    edge(eraser.to, eraser.toRadius, rotation + (i - .5) * faceAngle))
  polygons.push({
    points: endPoints, depth: Math.max(...endPoints.map(point => point.depth)) + 1,
    light: -.45, section: { ...eraser, color: '#a16b7a' }, index: -1,
  })
  polygons.sort((a, b) => a.depth - b.depth)
  for (const polygon of polygons) {
    drawPencilFace(ctx, polygon, closeUp, faceIndex, labels)
  }
}

function drawPencilFace(
  ctx: CanvasRenderingContext2D,
  polygon: Polygon,
  closeUp: number,
  faceIndex: number,
  labels: readonly string[],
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
  ctx.fillStyle = section.color ?? bodyColors[index]
  ctx.fill()
  ctx.fillStyle = light > 0
    ? 'rgba(255,230,191,' + .19 * light + ')'
    : 'rgba(3,8,22,' + -.37 * light + ')'
  ctx.fill()
  if (section.printed && !selected && closeUp > 0) {
    ctx.fillStyle = 'rgba(8,14,25,' + .42 * closeUp + ')'
    ctx.fill()
  }
  ctx.strokeStyle = selected && closeUp > .6 ? '#f6d996' : '#090d1a83'
  ctx.lineJoin = 'round'
  ctx.lineWidth = selected && closeUp > .6 ? 1.15 : .65
  ctx.stroke()

  if (section.printed || section.metal || section.wood) {
    const [topLeft, topRight, , bottomLeft] = points
    const length = section.to - section.from
    ctx.clip()
    ctx.transform(
      (topRight.x - topLeft.x) / length, (topRight.y - topLeft.y) / length,
      (bottomLeft.x - topLeft.x) / pencilRadius, (bottomLeft.y - topLeft.y) / pencilRadius,
      topLeft.x, topLeft.y
    )
    if (section.printed) {
      ctx.globalAlpha = selected ? 1 : 1 - .8 * closeUp
      ctx.fillStyle = selected && closeUp > .6 ? '#ffdf95' : '#c5ab7b'
      ctx.fillRect(8, 1.4, length - 16, .65)
      ctx.fillRect(8, pencilRadius - 2.05, length - 16, .65)
      ctx.fillRect(11, 4, .65, pencilRadius - 8)
      ctx.fillRect(length - 12, 4, .65, pencilRadius - 8)
      ctx.font = '750 11.7px system-ui, "Noto Sans CJK JP", sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillStyle = '#ffe9bb'
      ctx.fillText(labels[index], length * .52, pencilRadius * .54, length - 38)
    } else if (section.metal) {
      ctx.fillStyle = '#3b3b4a44'
      for (const x of [4, 8, 14, 18]) ctx.fillRect(x, 0, 1, pencilRadius)
    } else {
      ctx.fillStyle = '#733f2042'
      ctx.fillRect(14, 5.2, length - 17, .45)
      ctx.fillRect(26, 12, length - 29, .5)
    }
  }
  ctx.restore()
}
