import { CRATE_CAPACITY, stockSignal } from './freight'
import { doorCells } from './doors'
import type { Material, Position, World } from './world'

type Device = {
  kind: 'device'
  response: 'toggle' | 'follow'
  idle: readonly [Material, Material]
  powered: readonly [Material, Material]
  stacked?: boolean
}
type Part = Device | { kind: 'wire' | 'source' | 'receiver' | 'detector' | 'hive_sensor' | 'stock_sensor' | 'full_stock_sensor'; off: Material; on: Material; stacked?: boolean }
const parts: Part[] = [
  { kind: 'receiver', off: 'bulb_green', on: 'bulb_green_on' },
  { kind: 'receiver', off: 'bulb_blue', on: 'bulb_blue_on' },
  { kind: 'receiver', off: 'bulb_red', on: 'bulb_red_on' },
  { kind: 'receiver', off: 'bulb', on: 'bulb_on' },
  { kind: 'wire', off: 'wire', on: 'wire_on' },
  { kind: 'source', off: 'switch', on: 'switch_on' },
  { kind: 'wire', off: 'redstone_wire', on: 'redstone_wire_on' },
  { kind: 'source', off: 'lever', on: 'lever_on' },
  { kind: 'source', off: 'redstone_block', on: 'redstone_block' },
  { kind: 'stock_sensor', off: 'stock_sensor', on: 'stock_sensor_on' },
  { kind: 'full_stock_sensor', off: 'full_stock_sensor', on: 'full_stock_sensor_on' },
  { kind: 'hive_sensor', off: 'hive_sensor', on: 'hive_sensor_on' },
  { kind: 'detector', off: 'detector_station_rail', on: 'detector_station_rail_on' },
  { kind: 'detector', off: 'detector_rail', on: 'detector_rail_on' },
  { kind: 'receiver', off: 'powered_rail', on: 'powered_rail_on' },
  { kind: 'receiver', off: 'signal_rail', on: 'signal_rail_on' },
  { kind: 'receiver', off: 'switch_rail', on: 'switch_rail_on' },
  { kind: 'receiver', off: 'note', on: 'note_on' },
  { kind: 'receiver', off: 'redstone_lamp', on: 'redstone_lamp_on' },
  { kind: 'device', response: 'follow', idle: ['iron_door', 'iron_door_open'], powered: ['iron_door_powered', 'iron_door_open_powered'], stacked: true },
  { kind: 'receiver', off: 'iron_trapdoor', on: 'iron_trapdoor_open' },
  { kind: 'device', response: 'toggle', idle: ['copper_bulb', 'copper_bulb_lit'], powered: ['copper_bulb_powered', 'copper_bulb_lit_powered'] },
  { kind: 'device', response: 'follow', idle: ['copper_door', 'copper_door_open'], powered: ['copper_door_powered', 'copper_door_open_powered'], stacked: true },
  { kind: 'device', response: 'follow', idle: ['copper_trapdoor', 'copper_trapdoor_open'], powered: ['copper_trapdoor_powered', 'copper_trapdoor_open_powered'] },
]
const byMaterial = new Map<Material, Part>()
for (const part of parts) {
  const states = part.kind === 'device' ? [...part.idle, ...part.powered] : [part.off, part.on]
  for (const material of states) byMaterial.set(material, part)
}
export const isRedstonePart = (material: Material) => byMaterial.has(material)
/** 手で鉄や銅の扉を動かしても、直前の信号は記憶しておく。 */
export function manualDoor(material: Material, open: boolean): Material | undefined {
  const device = byMaterial.get(material)
  if (device?.kind !== 'device' || device.response !== 'follow') return
  const pair = device.powered.includes(material) ? device.powered : device.idle
  return pair[Number(open)]
}

function updateDevice(device: Device, current: Material, powered: boolean) {
  const wasPowered = device.powered.includes(current)
  if (wasPowered === powered) return current
  if (device.response === 'follow') return powered ? device.powered[1] : device.idle[0]
  const wasLit = current === device.idle[1] || current === device.powered[1]
  return powered ? device.powered[Number(!wasLit)] : device.idle[Number(wasLit)]
}

const RANGE = 15

/** 切った線の両端を含め、編集した回路をまとめて再計算する。ランプやとびらは信号を中継しない。 */
export function updateRedstone(world: World, changed: readonly number[], write: (p: Position, material: Material) => void) {
  const group = new Map<number, Part>()
  const queue: number[] = []
  const powered = new Set<number>()
  const byStrength: number[][] = Array.from({ length: RANGE + 1 }, () => [])
  const supply = (index: number, strength: number) => {
    powered.add(index)
    byStrength[strength].push(index)
  }
  const around = (index: number, visit: (neighbor: number) => void) => {
    const { x, y, z } = world.position(index)
    if (x > 0) visit(index - 1)
    if (x < world.size - 1) visit(index + 1)
    if (z > 0) visit(index - world.size)
    if (z < world.size - 1) visit(index + world.size)
    if (y > 0) visit(index - world.area)
    if (y < world.height - 1) visit(index + world.area)
  }
  const add = (index: number) => {
    if (group.has(index)) return
    const material = world.materialAt(world.position(index))
    const part = material && byMaterial.get(material)
    if (!part) return
    group.set(index, part)
    queue.push(index)
    if (part.kind === 'source' && material === part.on) supply(index, RANGE)
    if (part.kind === 'hive_sensor') {
      let level = 0
      around(index, neighbor => { level = Math.max(level, world.nectarAt(neighbor)) })
      if (level) supply(index, level)
    }
    if (part.kind === 'stock_sensor' || part.kind === 'full_stock_sensor') {
      let count = 0
      around(index, neighbor => { count = Math.max(count, world.stockAt(neighbor)) })
      if (count && (part.kind === 'stock_sensor' || count === CRATE_CAPACITY)) supply(index, stockSignal(count))
    }
    if (part.kind === 'detector') {
      const at = world.position(index)
      if (world.hasCart(world.index(at) + world.area)) supply(index, RANGE)
    }
  }
  for (const index of changed) {
    add(index)
    around(index, add)
  }
  for (let i = 0; i < queue.length; i++) around(queue[i], add)

  // 強い信号から先に広げるので、合流した粉には最も遠くまで届く経路が残る。
  for (let strength = RANGE; strength >= 0; strength--) {
    for (const index of byStrength[strength]) around(index, neighbor => {
      const part = group.get(neighbor)
      if (!part || powered.has(neighbor)) return
      if (part.kind === 'wire') {
        if (strength === 0) return
        byStrength[strength - 1].push(neighbor)
      } else if (part.kind !== 'receiver' && part.kind !== 'device') return
      powered.add(neighbor)
    })
  }
  // 同じ種類のドアをくっつけると、一枚のドアとして信号を受ける。
  const joined = new Set<number>()
  for (const index of powered) {
    if (joined.has(index) || !group.get(index)?.stacked) continue
    for (const cell of doorCells(world, world.position(index))) {
      const next = world.index(cell)
      joined.add(next)
      if (group.has(next)) powered.add(next)
    }
  }
  for (const [index, part] of group) {
    if (part.kind === 'source') continue
    const p = world.position(index), hasSignal = powered.has(index)
    if (part.kind === 'device') write(p, updateDevice(part, world.materialAt(p)!, hasSignal))
    else write(p, hasSignal ? part.on : part.off)
  }
}
