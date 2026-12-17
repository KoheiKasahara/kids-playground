import { expect, it } from 'vitest'
import { advanceCart, boardCart, CART_STEP_MS, cartStepTime, mergeTripChanges, nearestCart, TRAIN_STEP_MS, type CartRide } from './rails'
import { DEFAULT_WORLD, editWorld, isPassable, materialCode, toggleLever, undoChanges, World, type Block, type Material } from './world'

const part = (x: number, z: number, material: Material, y = 2): Block => ({ x, y, z, material })
const origin = part(3, 5, 'minecart', 3)
const board = (world: World) => boardCart(world, origin, { x: 1, z: 0 })!
function step(world: World, ride: CartRide) {
  const result = advanceCart(world, ride)
  if (typeof result === 'string') throw Error(result)
  return { ...ride, ...result }
}

it('follows a corner to a station, reverses on the same rails and keeps only one cart', () => {
  const world = new World(DEFAULT_WORLD, [origin, part(3,5,'station_rail'), part(4,5,'rail'), part(4,6,'station_rail')])
  const one = step(world, board(world)), two = step(world, one)
  expect(two.at).toEqual({x:4,y:3,z:6})
  expect(two.station).toBe(true)
  expect(advanceCart(world, two)).toBe('end')
  const back = step(world, { ...two, direction: (two.direction + 2) % 4 })
  expect(step(world, back).at).toEqual({x:3,y:3,z:5})
  expect([...world.indicesOf('minecart')]).toHaveLength(1)
})
it('routes a junction by lever and ignores side branches at a crossing', () => {
  const lever = part(4,4,'lever')
  for (const kind of ['switch_rail','crossing_rail'] as const) {
    const world = new World(DEFAULT_WORLD, [origin, lever, part(3,5,'rail'), part(4,5,kind), part(5,5,'rail'), part(4,6,'rail')])
    const junction = step(world, board(world))
    const straight = step(world, junction)
    expect(straight.at.x).toBe(5)
    undoChanges(world, straight.changes)
    toggleLever(world, lever)
    expect(step(world, junction).at).toEqual(kind === 'switch_rail' ? {x:4,y:3,z:6} : {x:5,y:3,z:5})
  }
})
it('waits at red signals and never overwrites cargo, another cart or a low ceiling', () => {
  const lever = part(4,4,'lever'), base = [origin, part(3,5,'rail'), part(4,5,'signal_rail'), lever]
  const world = new World(DEFAULT_WORLD, base)
  expect(advanceCart(world, board(world))).toBe('signal')
  toggleLever(world, lever)
  expect(step(world, board(world)).at.x).toBe(4)
  for (const obstacle of [part(4,5,'minecart',3), part(4,5,'gold',3), part(4,5,'stone',4)]) {
    const blocked = new World(DEFAULT_WORLD, [...base, obstacle])
    toggleLever(blocked, lever)
    expect(advanceCart(blocked, board(blocked))).toBe('blocked')
    expect(blocked.materialAt(obstacle)).toBe(obstacle.material)
  }
  expect(boardCart(new World(DEFAULT_WORLD, [origin]), origin)).toBeNull()
})

it('locates the nearest rideable cart on the map, including one parked under a tunnel roof', () => {
  const inside = part(6, 5, 'minecart', 3)
  const world = new World(DEFAULT_WORLD, [origin, part(3, 5, 'rail'), part(3, 5, 'stone', 4),
    inside, part(6, 5, 'station_rail'), part(6, 5, 'stone', 5),
    part(12, 5, 'minecart', 3), part(12, 5, 'rail')])
  expect(nearestCart(world, origin)?.at).toEqual({ x: 6, y: 3, z: 5 })
})

it('moves a detector pulse along the track and undoes a latched bulb with the entire trip', () => {
  const sensor = part(4, 5, 'detector_rail'), station = part(5, 5, 'detector_station_rail')
  const lamp = part(5, 4, 'redstone_lamp'), bulb = part(4, 5, 'copper_bulb', 1), note = part(4, 6, 'note')
  const world = new World(DEFAULT_WORLD, [origin, part(3, 5, 'rail'), sensor, station, lamp, bulb, note])
  const before = [...world.blocks()]
  const pass = step(world, board(world))
  expect(world.materialAt(sensor)).toBe('detector_rail_on')
  expect(world.materialAt(station)).toBe('detector_station_rail')
  expect(world.materialAt(note)).toBe('note_on')
  expect(world.materialAt(bulb)).toBe('copper_bulb_lit_powered')
  const park = step(world, pass)
  expect(park.station).toBe(true)
  expect(world.materialAt(sensor)).toBe('detector_rail')
  expect(world.materialAt(note)).toBe('note')
  expect(world.materialAt(bulb)).toBe('copper_bulb_lit')
  expect(world.materialAt(station)).toBe('detector_station_rail_on')
  expect(world.materialAt(lamp)).toBe('redstone_lamp_on')
  const restored = new World(DEFAULT_WORLD, world.blocks())
  expect([...restored.blocks()]).toEqual([...world.blocks()])
  restored.change(write => write(park.at, 0))
  expect(restored.materialAt(station)).toBe('detector_station_rail')
  expect(restored.materialAt(lamp)).toBe('redstone_lamp')
  undoChanges(world, mergeTripChanges(world, pass.changes, park.changes))
  expect([...world.blocks()]).toEqual(before)
})

it('slows a cart on an unpowered gold rail and speeds it up while the rail receives power', () => {
  const lever = part(4, 4, 'lever')
  const world = new World(DEFAULT_WORLD, [origin, part(3, 5, 'rail'), part(4, 5, 'powered_rail'), lever])
  const normal = cartStepTime(world, origin), next = step(world, board(world))
  expect(cartStepTime(world, next.at)).toBeGreaterThan(normal)
  toggleLever(world, lever)
  expect(cartStepTime(world, next.at)).toBeLessThan(normal)
})

it('loads produce, signals on detector track and unloads just the free slots at a matching crate', () => {
  const start = part(3,5,'freight_cart',3), supply = part(4,4,'bin_carrot_6',3)
  const wrongCrop = part(6,4,'crate_potato',3), receiving = part(6,6,'bin_carrot_5')
  const world = new World(DEFAULT_WORLD, [start, supply, wrongCrop, receiving, part(3,5,'rail'),
    part(4,5,'loading_rail'), part(5,5,'detector_rail'), part(6,5,'loading_rail')])
  const initial = [...world.blocks()]
  const pickup = step(world, board(world))
  expect(pickup.station).toBe(true)
  expect(world.materialAt(pickup.at)).toBe('freight_carrot_6')
  expect(world.materialAt(supply)).toBe('crate_carrot')
  const sensor = step(world, pickup)
  expect(world.materialAt(part(5,5,'rail'))).toBe('detector_rail_on')
  const delivery = step(world, sensor)
  expect(world.materialAt(receiving)).toBe('bin_carrot_8')
  expect(world.materialAt(wrongCrop)).toBe('crate_potato')
  expect(world.materialAt(delivery.at)).toBe('freight_carrot_3')
  expect(nearestCart(world, start)?.at).toEqual(delivery.at)
  const replay = new World(DEFAULT_WORLD, world.blocks())
  expect(nearestCart(replay, start)?.at).toEqual(delivery.at)
  undoChanges(world, mergeTripChanges(world, pickup.changes, mergeTripChanges(world, sensor.changes, delivery.changes)))
  expect([...world.blocks()]).toEqual(initial)
  expect([...world.cartIndices()]).toEqual([world.index(start)])
})

it('measures cargo fullness after delivery and deactivates a full-crate signal on pickup or undo', () => {
  const at = part(3,5,'freight_carrot_3',3), destination = part(4,4,'bin_carrot_5',3)
  const sensor = part(4,3,'full_stock_sensor',3), light = part(4,2,'redstone_lamp',3)
  const world = new World(DEFAULT_WORLD, [at, destination, sensor, light, part(3,5,'rail'), part(4,5,'loading_rail')])
  const shipment = step(world, board(world))
  expect(world.materialAt(destination)).toBe('bin_carrot_8')
  expect(world.materialAt(light)).toBe('redstone_lamp_on')
  undoChanges(world, shipment.changes)
  expect(world.materialAt(sensor)).toBe('full_stock_sensor')
  expect(world.materialAt(light)).toBe('redstone_lamp')
})

it('sends a stock signal two, eight or fifteen wires according to the best-filled adjacent crate', () => {
  const sensor = part(2,4,'stock_sensor'), crate = part(2,3,'crate_beetroot')
  const wires = Array.from({ length: 16 }, (_, i) => part(i + 3, 4, 'redstone_wire'))
  for (const [amount, reach] of [[0,0], [1,2], [4,8], [8,15]] as const) {
    const stored: Material = amount ? `bin_beetroot_${amount}` : 'crate_beetroot'
    const world = new World({ size: 32, height: 12 }, [sensor, { ...crate, material: stored }, ...wires])
    expect(wires.map(p => world.materialAt(p))).toEqual(wires.map((_, i) => i < reach ? 'redstone_wire_on' : 'redstone_wire'))
  }
})

it('runs a train faster than a minecart and lowers a crossing only while it is near', () => {
  const track = Array.from({ length: 13 }, (_, x) => part(x + 2, 5, 'rail'))
  const train = part(2, 5, 'train', 3), gate = part(10, 6, 'crossing_gate')
  const world = new World(DEFAULT_WORLD, [...track, train, gate])
  expect(cartStepTime(world, train)).toBe(TRAIN_STEP_MS)
  expect(TRAIN_STEP_MS).toBeLessThan(CART_STEP_MS)
  let ride: CartRide = { ...boardCart(world, train, { x: 1, z: 0 })!, running: true }
  const states: Material[] = []
  const trip: ReturnType<typeof step>[] = []
  while (ride.at.x < 14) {
    const next = step(world, ride)
    trip.push(next)
    ride = next
    states.push(world.materialAt(gate)!)
  }
  // 3ブロック手前で下りて、3ブロック過ぎると上がる。
  expect(states.indexOf('crossing_gate_down')).toBe(4)
  expect(states.lastIndexOf('crossing_gate_down')).toBe(10)
  expect(world.materialAt(gate)).toBe('crossing_gate')
  // 下りた踏切は通れず、戻すと走る前と同じになる。
  const closing = trip[4]
  expect(closing.changes.some(c => c.after === materialCode('crossing_gate_down'))).toBe(true)
  expect(isPassable(materialCode('crossing_gate_down'))).toBe(false)
  expect(isPassable(materialCode('crossing_gate'))).toBe(true)
  for (const { changes } of [...trip].reverse()) undoChanges(world, changes)
  expect(world.materialAt(gate)).toBe('crossing_gate')
  expect(world.materialAt(train)).toBe('train')
})

it('closes a crossing placed beside a parked train and opens it when the train is taken away', () => {
  const train = part(4, 5, 'train', 3)
  const world = new World(DEFAULT_WORLD, [part(4, 5, 'rail'), train, part(12, 12, 'stone', 1)])
  editWorld(world, part(5, 5, 'crossing_gate'), 'crossing_gate', 'place')
  expect(world.materialAt(part(5, 5, 'crossing_gate'))).toBe('crossing_gate_down')
  editWorld(world, train, 'train', 'remove')
  expect(world.materialAt(part(5, 5, 'crossing_gate'))).toBe('crossing_gate')
  // 遠くの踏切は、置いても上がったまま。
  editWorld(world, train, 'train', 'place')
  editWorld(world, part(12, 12, 'crossing_gate'), 'crossing_gate', 'place')
  expect(world.materialAt(part(12, 12, 'crossing_gate'))).toBe('crossing_gate')
})
