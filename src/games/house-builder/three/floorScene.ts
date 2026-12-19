// 1かいぶんを まとめて ドールハウスふうに 3D で みせる。
// あいている マスは きの ろうか に なり、おいた へやの かぐ・まど・ドア・しきりかべを ならべる。

import * as THREE from 'three'
import { findRoomStyle, findShape, findWall } from '../data'
import {
  CELL, ROOM_WALL_H, footprintRects, interiorWallRuns, isAcross, roomEdge, sideOpenings, toWorld, wallRuns,
  type Side, type WallRun,
} from '../layout3d'
import { roomSize, roomsOn, type HouseDesign } from '../plan'
import { Kit, block, disposeObject, group, mix, type Built, type Cutaway, type Tick } from './kit'
import { openingPanel } from './openings'
import { furnishPlacedRoom } from './rooms'
import { floorTexture, wallTexture } from './textures'

const OUTER_T = .16
const LOW_H = .22
const H = ROOM_WALL_H
const PART_T = .09
const PART_H = 1.05
const DOOR_GAP = .96
const WHITE = '#ffffff'

type DoorGap = { axis: 'x' | 'z'; line: number; pos: number }

function outerTransform(shape: ReturnType<typeof findShape>, run: WallRun) {
  const len = (run.to - run.from) * CELL
  const mid = (run.from + run.to) / 2
  const across = isAcross(run.side)
  const pt = across ? toWorld(shape, mid, run.line) : toWorld(shape, run.line, mid)
  switch (run.side) {
    case 'back': return { normal: new THREE.Vector3(0, 0, -1), at: [pt.x, 0, pt.z] as const, rotY: 0, len }
    case 'front': return { normal: new THREE.Vector3(0, 0, 1), at: [pt.x, 0, pt.z] as const, rotY: Math.PI, len }
    case 'left': return { normal: new THREE.Vector3(-1, 0, 0), at: [pt.x, 0, pt.z] as const, rotY: Math.PI / 2, len }
    case 'right': return { normal: new THREE.Vector3(1, 0, 0), at: [pt.x, 0, pt.z] as const, rotY: -Math.PI / 2, len }
  }
}

function alongOuterRun(side: Side, run: WallRun, center: number): number {
  const len = (run.to - run.from) * CELL
  const local = (center - run.from) * CELL
  return side === 'front' || side === 'left' ? len / 2 - local : local - len / 2
}

/** 1本の うちかべ を、ドアの すきま（gaps）で わけて ならべる。 */
function splitByGaps(from: number, to: number, gaps: readonly number[]): [number, number][] {
  const sorted = [...gaps].sort((a, b) => a - b)
  const segments: [number, number][] = []
  let cursor = from
  for (const center of sorted) {
    const gapStart = Math.max(from, center - DOOR_GAP / 2)
    const gapEnd = Math.min(to, center + DOOR_GAP / 2)
    if (gapStart - cursor > .12) segments.push([cursor, gapStart])
    cursor = Math.max(cursor, gapEnd)
  }
  if (to - cursor > .12) segments.push([cursor, to])
  return segments
}

/** 1かいぶんの 3D ドールハウスを つくる。 */
export function buildFloor(design: HouseDesign, floor: number): Built {
  const k = new Kit()
  const root = new THREE.Group()
  root.name = `floor-view-${floor}`
  const shape = findShape(design.shape)
  const rooms = roomsOn(design, floor)
  const ticks: Tick[] = []
  const cutaways: Cutaway[] = []

  // どだい と ろうか（あきマスは そのまま あたたかい きの ゆか）。
  for (const rect of footprintRects(shape)) {
    const rw = rect.w * CELL
    const rd = rect.h * CELL
    const center = toWorld(shape, rect.x + rect.w / 2, rect.y + rect.h / 2)
    block(k, root, [rw + OUTER_T * 2 + .45, .3, rd + OUTER_T * 2 + .45], '#efe3cf', [center.x, -.4, center.z], { round: .06 })
    block(k, root, [rw + OUTER_T * 2 + .52, .05, rd + OUTER_T * 2 + .52], '#cdb79a', [center.x, -.42, center.z])
    const wood = k.tex('floor-corridor', () => floorTexture('wood', '#edd3ac', '#cfa97a'), [rect.w, rect.h])
    const baseFloor = block(
      k,
      root,
      [rw, .1, rd],
      k.mat(wood ? WHITE : '#edd3ac', { map: wood, rough: .82 }),
      [center.x, -.1, center.z],
    )
    baseFloor.name = 'corridor-floor'
  }

  // おいた へやの ゆか と かぐ。
  const doorGaps: DoorGap[] = []
  for (const room of rooms) {
    const { w, h } = roomSize(room)
    const W = w * CELL
    const D = h * CELL
    const center = toWorld(shape, room.x + w / 2, room.y + h / 2)
    const roomGroup = group(root, [center.x, 0, center.z])
    roomGroup.name = `floor-room-${room.id}`
    roomGroup.userData.spot = { kind: 'floor-room', roomId: room.id }

    const s = findRoomStyle(room.type, room.style)
    const map = k.tex(`floor-${room.type}-${s.id}`, () => floorTexture(s.floor, s.base, s.line), [w, h])
    const tile = block(
      k,
      roomGroup,
      [W - .02, .05, D - .02],
      k.mat(map ? WHITE : s.base, { map, rough: s.floor === 'marble' || s.floor === 'tile' ? .35 : .85 }),
      [0, -.04, 0],
    )
    tile.name = `room-floor-${room.id}`

    const content = group(roomGroup, [0, .01, 0])
    const { doors } = furnishPlacedRoom(k, content, design, room, ticks)
    for (const door of doors) {
      const edge = roomEdge(room, door.side)
      const axis: 'x' | 'z' = isAcross(door.side) ? 'x' : 'z'
      const pos = axis === 'x'
        ? toWorld(shape, door.cellCenter, edge.line).x
        : toWorld(shape, edge.line, door.cellCenter).z
      // となりの へやも おなじ ドアを もつので、ひとつに まとめる。
      if (!doorGaps.some((g) => g.axis === axis && g.line === edge.line && Math.abs(g.pos - pos) < 1e-6)) doorGaps.push({ axis, line: edge.line, pos })
    }
  }

  // そとかべ（カメラに ちかい がわは ひくく して なかを みせる）。
  const wallDef = findWall(design.exterior.wall)
  const openings = sideOpenings(design, floor)
  const look = { window: design.exterior.window, door: design.exterior.door, inside: true }
  for (const run of wallRuns(shape)) {
    const { normal, at, rotY, len } = outerTransform(shape, run)
    const wall = group(root, at, rotY)
    wall.name = `outer-wall-${run.side}-${run.line}-${run.from}`
    const full = group(wall)
    const low = group(wall)
    const outerLen = len + OUTER_T * 2

    // うちがわは あかるい クリームいろ、そとがわは えらんだ そとかべの いろ。
    block(k, full, [outerLen, H, OUTER_T * .55], '#faf4e8', [0, 0, -OUTER_T * .275])
    const outTex = k.tex(`outer-wall-${wallDef.id}`, () => wallTexture(wallDef.kind, wallDef.base, wallDef.line), [outerLen / 2, 1])
    block(k, full, [outerLen, H, OUTER_T * .45], k.mat(outTex ? WHITE : wallDef.base, { map: outTex }), [0, 0, -OUTER_T * .775])
    block(k, full, [len, .1, .02], '#d6c2a3', [0, 0, .01], { noShadow: true })
    block(k, full, [outerLen, .04, OUTER_T + .02], '#cbb594', [0, H, -OUTER_T / 2], { noShadow: true })

    block(k, low, [outerLen, LOW_H, OUTER_T], '#efe3cf', [0, 0, -OUTER_T / 2])
    block(k, low, [outerLen, .03, OUTER_T + .02], '#cbb594', [0, LOW_H, -OUTER_T / 2], { noShadow: true })

    for (const o of openings) {
      if (o.side !== run.side || o.line !== run.line || o.center <= run.from || o.center >= run.to) continue
      const maxWidth = Math.min(o.center - run.from, run.to - o.center) * CELL * 2 - .2
      if (maxWidth <= .3) continue
      const panel = openingPanel(k, o.kind, o.span, look, maxWidth)
      panel.position.set(alongOuterRun(run.side, run, o.center), 0, .005)
      full.add(panel)
    }

    low.visible = false
    cutaways.push({ normal, full, low })
  }

  // へやと へや・ろうかの あいだの ひくめな しきりかべ（ドアの すきまを あける）。
  const partColor = '#f4ece0'
  const capColor = mix('#c8aa82', '#ffffff', .1)
  const partitions = group(root)
  partitions.name = 'interior-partitions'
  for (const run of interiorWallRuns(design, floor)) {
    const startWorld = run.axis === 'x'
      ? toWorld(shape, run.from, run.line).x
      : toWorld(shape, run.line, run.from).z
    const endWorld = run.axis === 'x'
      ? toWorld(shape, run.to, run.line).x
      : toWorld(shape, run.line, run.to).z
    const lineWorld = run.axis === 'x'
      ? toWorld(shape, 0, run.line).z
      : toWorld(shape, run.line, 0).x
    const gaps = doorGaps
      .filter((g) => g.axis === run.axis && g.line === run.line && g.pos >= startWorld - .1 && g.pos <= endWorld + .1)
      .map((g) => g.pos)
    for (const [a, b] of splitByGaps(startWorld, endWorld, gaps)) {
      const segLen = b - a
      const mid = (a + b) / 2
      if (run.axis === 'x') {
        block(k, partitions, [segLen, PART_H, PART_T], partColor, [mid, 0, lineWorld])
        block(k, partitions, [segLen + .01, .035, PART_T + .02], capColor, [mid, PART_H, lineWorld], { noShadow: true })
      } else {
        block(k, partitions, [PART_T, PART_H, segLen], partColor, [lineWorld, 0, mid])
        block(k, partitions, [PART_T + .02, .035, segLen + .01], capColor, [lineWorld, PART_H, mid], { noShadow: true })
      }
    }
  }

  const halfW = (shape.width * CELL) / 2 + OUTER_T + .4
  const halfD = (shape.height * CELL) / 2 + OUTER_T + .4
  const framing: THREE.Vector3[] = []
  for (const x of [-halfW, halfW]) {
    for (const y of [-.4, H + .2]) {
      for (const z of [-halfD, halfD]) framing.push(new THREE.Vector3(x, y, z))
    }
  }

  return {
    root,
    target: new THREE.Vector3(0, .6, 0),
    radius: Math.hypot(halfW, halfD, 1.5) + .2,
    framing,
    cutaways,
    ticks,
    dispose: () => {
      disposeObject(root)
      k.dispose()
    },
  }
}
