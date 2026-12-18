// おてほんの まどり。どの かたち・かいすうでも、ろうか（あきマス）で つながった ばらんすの よい まどりを つくる。

import { findRoomType, findShape, type RoomSizeId, type RoomTypeId, type Shape, type ShapeId } from './data'
import { fits, floorCount, frontEdge, isFloorCell, roomSize, type HouseDesign, type PlacedRoom } from './plan'

export type PlanTemplateId = 'balanced' | 'spacious' | 'fun'

export type PlanTemplate = {
  id: PlanTemplateId
  name: string
  lead: string
}

export const PLAN_TEMPLATES: readonly PlanTemplate[] = [
  { id: 'balanced', name: 'バランス', lead: 'くらしやすい きほんの まどり' },
  { id: 'spacious', name: 'ひろびろ', lead: 'おおきな リビングと ゆったり つうろ' },
  { id: 'fun', name: 'おたのしみ', lead: 'あそびや しゅみの へやが いっぱい' },
]

type RoomSpec = {
  type: RoomTypeId
  style?: string
  sizes: readonly RoomSizeId[]
  frontOnly?: boolean
}

const key = (x: number, y: number) => `${x},${y}`

/** かたち ごとに、げんかん〜かいだん〜へやを つなぐ ろうか（あきマス）を よやくする。 */
function corridorCells(shape: Shape): Set<string> {
  const cells = new Set<string>()
  const add = (x: number, y: number) => {
    if (isFloorCell(shape, x, y)) cells.add(key(x, y))
  }
  const id: ShapeId = shape.id
  if (id === 'square') {
    for (let x = 1; x < shape.width - 1; x++) add(x, 3)
    add(2, 4)
  } else if (id === 'rect') {
    for (let x = 1; x < shape.width - 1; x++) add(x, 2)
    add(3, 3)
  } else if (id === 'narrow') {
    for (let y = 2; y < shape.height - 1; y++) add(1, y)
  } else if (id === 'wide') {
    for (let x = 1; x < shape.width - 1; x++) add(x, 3)
    add(4, 4)
    add(4, 5)
  } else if (id === 'lshape') {
    for (let x = 1; x < shape.width - 1; x++) add(x, 3)
    add(2, 4)
    add(2, 5)
  } else {
    // ushape: なかにわの まえから ひだり・みぎの そでへ つなぐ。
    for (let x = 1; x < shape.width - 1; x++) add(x, 2)
    add(2, 3)
    add(6, 3)
  }
  return cells
}

function touchesCorridor(x: number, y: number, w: number, h: number, corridor: ReadonlySet<string>): boolean {
  for (let cx = x; cx < x + w; cx++) {
    if (corridor.has(key(cx, y - 1)) || corridor.has(key(cx, y + h))) return true
  }
  for (let cy = y; cy < y + h; cy++) {
    if (corridor.has(key(x - 1, cy)) || corridor.has(key(x + w, cy))) return true
  }
  return false
}

function coversCorridor(x: number, y: number, w: number, h: number, corridor: ReadonlySet<string>): boolean {
  for (let cy = y; cy < y + h; cy++) {
    for (let cx = x; cx < x + w; cx++) {
      if (corridor.has(key(cx, cy))) return true
    }
  }
  return false
}

function touchesFront(front: readonly number[], x: number, y: number, w: number, h: number): boolean {
  for (let cx = x; cx < x + w; cx++) {
    if (front[cx] === y + h) return true
  }
  return false
}

/** ろうかを ふさがず、ろうかに めんして おさまる ばしょを えらぶ。 */
function pickSpot(
  design: HouseDesign,
  floors: readonly number[],
  spec: RoomSpec,
  corridor: ReadonlySet<string>,
): { size: RoomSizeId; turned: boolean; x: number; y: number } | null {
  const shape = findShape(design.shape)
  const front = frontEdge(shape)
  for (const size of spec.sizes) {
    let best: { size: RoomSizeId; turned: boolean; x: number; y: number } | null = null
    let bestScore = Infinity
    for (const turned of [false, true]) {
      const { w, h } = roomSize({ type: spec.type, size, turned })
      if (turned && w === h) continue
      for (let y = 0; y + h <= shape.height; y++) {
        for (let x = 0; x + w <= shape.width; x++) {
          if (spec.frontOnly && !touchesFront(front, x, y, w, h)) continue
          if (coversCorridor(x, y, w, h, corridor)) continue
          const candidate = { type: spec.type, style: '', size, turned, x, y }
          if (!floors.every((floor) => fits(design, { ...candidate, floor }))) continue
          const adjacent = touchesCorridor(x, y, w, h, corridor) ? 0 : 100
          // かどや はしへ よせて、のこりの すきまを 大きく たもつ。
          const edge = (x === 0 || x + w === shape.width ? 0 : 2) + (y === 0 || y + h === shape.height ? 0 : 2)
          const centerBias = spec.frontOnly ? Math.abs(x + w / 2 - shape.width / 2) : (y * 0.2 + x * 0.1)
          const score = adjacent + edge + centerBias
          if (score < bestScore - 1e-9) {
            bestScore = score
            best = { size, turned, x, y }
          }
        }
      }
    }
    if (best) return best
  }
  return null
}

function placeSpec(
  design: HouseDesign,
  floors: readonly number[],
  spec: RoomSpec,
  corridor: ReadonlySet<string>,
): HouseDesign {
  const spot = pickSpot(design, floors, spec, corridor)
  if (!spot) return design
  const roomType = findRoomType(spec.type)
  const style = spec.style && roomType.styles.some((s) => s.id === spec.style)
    ? spec.style
    : roomType.styles[0].id
  let id = design.rooms.reduce((max, room) => Math.max(max, room.id), 0)
  const added = floors.map((floor): PlacedRoom => ({ id: ++id, floor, type: spec.type, style, ...spot }))
  return { ...design, rooms: [...design.rooms, ...added] }
}

const TEMPLATE_SPECS: Readonly<Record<PlanTemplateId, {
  ground: readonly RoomSpec[]
  upper: readonly (readonly RoomSpec[])[]
}>> = {
  balanced: {
    ground: [
      { type: 'living', style: 'natural', sizes: ['m', 's'] },
      { type: 'kitchen', style: 'cafe', sizes: ['s'] },
      { type: 'bath', style: 'hinoki', sizes: ['s'] },
      { type: 'toilet', style: 'simple', sizes: ['s'] },
      { type: 'dining', style: 'wood', sizes: ['s'] },
      { type: 'washroom', style: 'white', sizes: ['s'] },
    ],
    upper: [
      [
        { type: 'bedroom', style: 'fluffy', sizes: ['m', 's'] },
        { type: 'kids', style: 'dino', sizes: ['m', 's'] },
        { type: 'toilet', style: 'flower', sizes: ['s'] },
        { type: 'washitsu', style: 'tatami', sizes: ['s'] },
        { type: 'closet', style: 'wardrobe', sizes: ['s'] },
      ],
      [
        { type: 'washitsu', style: 'kotatsu', sizes: ['m', 's'] },
        { type: 'library', style: 'picturebooks', sizes: ['s'] },
        { type: 'bedroom', style: 'starry', sizes: ['s'] },
        { type: 'plants', style: 'leafy', sizes: ['s'] },
      ],
      [
        { type: 'playroom', style: 'blocks', sizes: ['m', 's'] },
        { type: 'art', style: 'painting', sizes: ['s'] },
        { type: 'bedroom', style: 'princess', sizes: ['s'] },
      ],
    ],
  },
  spacious: {
    ground: [
      { type: 'living', style: 'coastal', sizes: ['l', 'm', 's'] },
      { type: 'kitchen', style: 'island', sizes: ['m', 's'] },
      { type: 'dining', style: 'round', sizes: ['s'] },
      { type: 'bath', style: 'bubble', sizes: ['s'] },
      { type: 'toilet', style: 'hotel', sizes: ['s'] },
    ],
    upper: [
      [
        { type: 'bedroom', style: 'hotel', sizes: ['l', 'm', 's'] },
        { type: 'kids', style: 'space', sizes: ['m', 's'] },
        { type: 'closet', style: 'boutique', sizes: ['s'] },
      ],
      [
        { type: 'playroom', style: 'slide', sizes: ['l', 'm', 's'] },
        { type: 'plants', style: 'flowers', sizes: ['s'] },
      ],
      [
        { type: 'library', style: 'study', sizes: ['m', 's'] },
        { type: 'music', style: 'piano', sizes: ['m', 's'] },
      ],
    ],
  },
  fun: {
    ground: [
      { type: 'living', style: 'pop', sizes: ['m', 's'] },
      { type: 'playroom', style: 'balls', sizes: ['m', 's'] },
      { type: 'kitchen', style: 'mint', sizes: ['s'] },
      { type: 'pet', style: 'cat', sizes: ['s'] },
      { type: 'bath', style: 'onsen', sizes: ['s'] },
      { type: 'toilet', style: 'lemon', sizes: ['s'] },
    ],
    upper: [
      [
        { type: 'kids', style: 'train', sizes: ['m', 's'] },
        { type: 'music', style: 'piano', sizes: ['s'] },
        { type: 'art', style: 'craft', sizes: ['s'] },
        { type: 'bedroom', style: 'princess', sizes: ['s'] },
        { type: 'library', style: 'picturebooks', sizes: ['s'] },
      ],
      [
        { type: 'pet', style: 'dog', sizes: ['m', 's'] },
        { type: 'plants', style: 'hanging', sizes: ['s'] },
        { type: 'playroom', style: 'slide', sizes: ['s'] },
        { type: 'closet', style: 'costume', sizes: ['s'] },
      ],
      [
        { type: 'music', style: 'drums', sizes: ['m', 's'] },
        { type: 'art', style: 'pottery', sizes: ['s'] },
        { type: 'washitsu', style: 'sakura', sizes: ['s'] },
      ],
    ],
  },
}

/** いまの おうちの かいすう・かたち・そとがわを 保ったまま、おてほんの まどりを つくる。 */
export function applyPlanTemplate(design: HouseDesign, templateId: PlanTemplateId): HouseDesign {
  const shape = findShape(design.shape)
  const corridor = corridorCells(shape)
  const floors = Array.from({ length: floorCount(design) }, (_, i) => i)
  const template = TEMPLATE_SPECS[templateId]
  let next: HouseDesign = { ...design, rooms: [] }

  // 1かいの おもてに げんかんを おく。
  next = placeSpec(next, [0], { type: 'entrance', style: 'wood', sizes: ['m', 's'], frontOnly: true }, corridor)

  // 2かいだて いじょうは、すべての かいの おなじ ところに かいだんを おく。
  if (floors.length > 1) {
    next = placeSpec(next, floors, { type: 'stairs', style: 'wood', sizes: ['s'] }, corridor)
  }

  for (const floor of floors) {
    const specs = floor === 0
      ? template.ground
      : template.upper[(floor - 1) % template.upper.length]
    for (const spec of specs) {
      next = placeSpec(next, [floor], spec, corridor)
    }
  }
  return next
}
