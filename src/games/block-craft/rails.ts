import { CRATE_CAPACITY, stockId, type Stock } from './freight'
import { definitionAt, MATERIAL_DEFS, materialCode, type Changes, type Material, type Position, type World } from './world'

const railCodes = [false, ...MATERIAL_DEFS.map(m => !!m.rail)]
export const isRailCode = (code: number) => railCodes[code] === true
export const TRACK_DIRECTIONS = [{ x: 0, z: -1 }, { x: 1, z: 0 }, { x: 0, z: 1 }, { x: -1, z: 0 }] as const
export const CART_STEP_MS = 400
/** でんしゃは トロッコより すこし はやい。 */
export const TRAIN_STEP_MS = 280
export function cartStepTime(world: World, at: Position) {
  const rail = world.materialAt({ ...at, y: at.y - 1 })
  if (rail === 'powered_rail_on') return 180
  if (rail === 'powered_rail') return 640
  return world.materialAt(at) === 'train' ? TRAIN_STEP_MS : CART_STEP_MS
}

export function upgradedRail(material: Material): Material | undefined {
  if (material === 'detector_station_rail' || material === 'detector_station_rail_on') return 'detector_station_rail'
  if (material === 'detector_rail' || material === 'detector_rail_on') return 'detector_rail'
  if (material === 'powered_rail' || material === 'powered_rail_on') return 'powered_rail'
}

export function railUpgrade(track: Material | undefined, brush: Material): Material | undefined {
  const base = track && (upgradedRail(track) ?? track)
  if (base === 'station_rail' || base === 'detector_station_rail') return brush === 'redstone_wire' ? 'detector_station_rail' : undefined
  if (base !== 'rail' && base !== 'detector_rail' && base !== 'powered_rail') return
  if (brush === 'redstone_wire') return 'detector_rail'
  if (brush === 'gold') return 'powered_rail'
}

/** 通過した場所が元どおりなら記録から外し、電球などに残った変化は走行と一緒に戻す。 */
export function mergeTripChanges(world: World, previous: Changes, step: Changes): Changes {
  const merged = new Map(previous.map(change => [world.index(change), change]))
  for (const change of step) {
    const i = world.index(change), first = merged.get(i)
    if (!first) merged.set(i, change)
    else if (first.before === change.after) merged.delete(i)
    else merged.set(i, { ...first, after: change.after })
  }
  return [...merged.values()]
}
export type CartRide = { at: Position; direction: number; running: boolean; trip: symbol }

export function trackMask(world: World, x: number, y: number, z: number) {
  let mask = 0
  TRACK_DIRECTIONS.forEach((dir, i) => {
    if (isRailCode(world.codeAt(x + dir.x, y, z + dir.z))) mask |= 1 << i
  })
  return mask
}

export function boardCart(world: World, at: Position, heading = { x: 0, z: -1 }): CartRide | null {
  if (!world.hasCart(world.index(at)) || !isRailCode(world.codeAt(at.x, at.y - 1, at.z))) return null
  if (at.y + 1 >= world.height || world.codeAt(at.x, at.y + 1, at.z)) return null
  const mask = trackMask(world, at.x, at.y - 1, at.z)
  const forward = TRACK_DIRECTIONS.findIndex(dir => dir.x === heading.x && dir.z === heading.z)
  const first = TRACK_DIRECTIONS.findIndex((_, i) => mask & (1 << i))
  const direction = forward >= 0 && (mask & (1 << forward)) ? forward : Math.max(0, first)
  return { at: { x: at.x, y: at.y, z: at.z }, direction, running: false, trip: Symbol() }
}

/** 地図の現在地から、乗れるトロッコを一台探す。屋根の下の駅にも直接乗れる。 */
export function nearestCart(world: World, from: Position): CartRide | null {
  let nearest: CartRide | null = null, distance = Infinity
  for (const index of world.cartIndices()) {
    const at = world.position(index)
    const nextDistance = (at.x - from.x) ** 2 + (at.z - from.z) ** 2
    if (nextDistance >= distance) continue
    const ride = boardCart(world, at)
    if (ride) { nearest = ride; distance = nextDistance }
  }
  return nearest
}

/** 駅の横か、一段低いホームに置いた箱と最大8個をやりとりする。 */
export function stationTransfer(world: World, at: Position, cart: Stock) {
  if (cart.carrier !== 'cart' || world.materialAt({ ...at, y: at.y - 1 }) !== 'loading_rail') return
  for (const dir of TRACK_DIRECTIONS) for (const y of [at.y, at.y - 1]) {
    const pos = { x: at.x + dir.x, y, z: at.z + dir.z }
    const crate = definitionAt(world.codeAt(pos.x, y, pos.z))?.stock
    if (!crate?.crop || crate.carrier !== 'crate') continue
    const delta = cart.count === 0 ? crate.count : cart.crop === crate.crop ? -Math.min(cart.count, CRATE_CAPACITY - crate.count) : 0
    if (delta) return {
      pos, crop: crate.crop, delta, crate: stockId({ ...crate, count: crate.count - delta }),
      cart: stockId({ ...cart, crop: crate.crop, count: cart.count + delta }),
    }
  }
}

/** 進行方向を優先し、カーブではつながった側へ。分岐レールに信号を送ると横道を優先する。 */
export function advanceCart(world: World, ride: CartRide) {
  const { at, direction } = ride
  const track = world.materialAt({ ...at, y: at.y - 1 })
  if (!world.hasCart(world.index(at)) || !isRailCode(materialCode(track))) return 'missing'
  if (track === 'signal_rail') return 'signal'
  const right = (direction + 1) % 4, left = (direction + 3) % 4
  const order = track === 'crossing_rail' ? [direction] : track === 'switch_rail_on' ? [right, left, direction] : [direction, right, left]
  const mask = trackMask(world, at.x, at.y - 1, at.z)
  const next = order.find(d => mask & (1 << d))
  if (next === undefined) return 'end'
  const dir = TRACK_DIRECTIONS[next]
  const dest = { ...at, x: at.x + dir.x, z: at.z + dir.z }
  const targetRail = world.materialAt({ ...dest, y: dest.y - 1 })
  if (targetRail === 'signal_rail') return 'signal'
  if (world.codeAt(dest.x, dest.y, dest.z) || world.codeAt(dest.x, dest.y + 1, dest.z)) return 'blocked'
  const code = world.codeAtIndex(world.index(at)), stock = definitionAt(code).stock
  const transfer = stock && stationTransfer(world, dest, stock)
  const changes = world.change(write => {
    write(at, 0)
    write(dest, transfer ? materialCode(transfer.cart) : code)
    if (transfer) write(transfer.pos, materialCode(transfer.crate))
  })
  return { changes, transfer, station: targetRail === 'loading_rail' || targetRail === 'station_rail' || targetRail === 'detector_station_rail' || targetRail === 'detector_station_rail_on', at: dest, direction: next }
}
