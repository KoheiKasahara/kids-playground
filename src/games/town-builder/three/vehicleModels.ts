import * as THREE from 'three'
import { CAR_COLORS, SERVICE_COLORS, TRAIN_COLORS, type AirKind, type SurfaceKind, type VehicleKind } from '../vehicles'
import type { TownKit } from './townKit'

// くるまと でんしゃ。まえは ローカルの -z、y=0 が みちの うえ。
// 1だいの ぶひんは ざいりょうごとに 1つに まとめる。

function car(kit: TownKit, kind: SurfaceKind, variant: number): THREE.Group {
  const color = SERVICE_COLORS.get(kind) ?? CAR_COLORS[variant % CAR_COLORS.length]
  const { frame, flat, cluster } = kit.moving()
  frame.box(color, [0.15, 0.065, 0.27], [0, 0.025, 0])
  frame.put(kit.cabin(), kit.glow('windowOff'), [0, 0.09, 0.007], [0.13, 0.055, 0.19])
  frame.box(color, [0.136, 0.016, 0.137], [0, 0.145, 0.015])
  frame.box(color, [0.135, 0.055, 0.014], [0, 0.09, 0.028])
  flat.box('#394555', [0.055, 0.014, 0.01], [0, 0.044, -0.137])
  for (const z of [-0.085, 0.085]) {
    for (const side of [-1, 1]) {
      flat.cyl('#2b2b2b', 0.03, 0.026, [side * 0.09, 0.03, z], 8, 1, [0, 0, side * Math.PI / 2])
      flat.put(kit.disc(8), '#cbd5de', [side * 0.091, 0.03, z], [0.016, 1, 0.016], [0, 0, -side * Math.PI / 2])
    }
  }
  for (const x of [-0.045, 0.045]) {
    flat.box(kit.glow('headlight'), [0.032, 0.02, 0.01], [x, 0.055, -0.137])
    flat.box(kit.glow('tail'), [0.03, 0.018, 0.01], [x, 0.055, 0.137])
  }
  if (kind === 'fire-engine') {
    frame.box(color, [0.16, 0.11, 0.16], [0, 0.07, 0.055])
    for (const x of [-0.035, 0.035]) flat.box('#ffe8a3', [0.012, 0.012, 0.17], [x, 0.18, 0.05])
    for (const z of [-0.01, 0.03, 0.07, 0.11]) flat.box('#ffe8a3', [0.07, 0.012, 0.012], [0, 0.18, z])
  }
  if (kind === 'police-car') {
    for (const x of [-0.077, 0.077]) flat.box('#243653', [0.008, 0.041, 0.14], [x, 0.048, 0.025])
    flat.box('#339af0', [0.105, 0.024, 0.03], [0, 0.161, -0.025])
  }
  if (kind === 'ambulance' || kind === 'mail-van') {
    frame.box(color, [0.172, 0.143, 0.177], [0, 0.05, 0.055])
    for (const side of [-1, 1]) {
      const x = side * 0.088
      if (kind === 'ambulance') {
        flat.box('#e03131', [0.006, 0.019, 0.072], [x, 0.111, 0.072])
        flat.box('#e03131', [0.006, 0.061, 0.019], [x, 0.09, 0.072])
      } else {
        flat.box('#fff3bf', [0.006, 0.052, 0.078], [x, 0.1, 0.072])
        for (const sign of [-1, 1]) flat.box(color, [0.008, 0.006, 0.04], [x, 0.131, 0.072 + sign * 0.016], [sign * 0.5, 0, 0])
      }
    }
  }
  if (kind === 'fire-engine' || kind === 'ambulance') flat.box(kit.glow('red'), [0.108, 0.022, 0.025],
    [0, kind === 'ambulance' ? 0.19 : 0.16, -0.034])
  if (kind === 'bus') {
    frame.box(color, [0.17, 0.126, 0.36], [0, 0.035, 0.026])
    flat.box(kit.glow('window'), [0.13, 0.06, 0.012], [0, 0.089, -0.156])
    for (const x of [-0.086, 0.086]) {
      for (const z of [-0.09, 0, 0.09, 0.17]) flat.box(kit.glow('window'), [0.008, 0.063, 0.065], [x, 0.088, z])
    }
    for (const x of [-0.05, 0.05]) flat.box(kit.glow('headlight'), [0.032, 0.017, 0.012], [x, 0.049, -0.157])
  }
  return cluster.build()
}

function train(kit: TownKit, variant: number): THREE.Group {
  const color = TRAIN_COLORS[variant % TRAIN_COLORS.length]
  const { frame, flat, cluster } = kit.moving()
  flat.box('#46404f', [0.18, 0.05, 0.74], [0, 0, 0])
  frame.box(color, [0.22, 0.16, 0.82], [0, 0.045, 0])
  frame.box('#e9ecef', [0.2, 0.025, 0.78], [0, 0.205, 0])
  for (const z of [-0.19, 0.19]) frame.box('#97a6b5', [0.13, 0.022, 0.14], [0, 0.23, z])
  // 集電舟を支える菱形のパンタグラフ。
  for (const side of [-1, 1]) {
    flat.box('#394555', [0.012, 0.078, 0.012], [0, 0.23, 0], [side * 0.95, 0, 0])
    flat.box('#394555', [0.012, 0.078, 0.012], [0, 0.32, 0], [side * 0.95, 0, Math.PI])
    for (const z of [-0.14, 0.14]) {
      frame.put(kit.plane(), '#e6edf2', [side * 0.112, 0.123, z], [0.128, 0.15, 1], [0, side * Math.PI / 2, 0])
      frame.put(kit.plane(), '#536477', [side * 0.114, 0.123, z], [0.006, 0.15, 1], [0, side * Math.PI / 2, 0])
    }
    for (let i = -2; i <= 2; i++) {
      flat.put(kit.plane(), kit.glow('window'), [side * 0.113, 0.134, i * 0.14], [0.106, 0.065, 1], [0, side * Math.PI / 2, 0])
    }
    frame.put(kit.plane(), '#fff4cf', [side * 0.113, 0.082, 0], [0.82, 0.018, 1], [0, side * Math.PI / 2, 0])
  }
  flat.box('#394555', [0.16, 0.012, 0.02], [0, 0.32, 0])
  flat.box('#344860', [0.2, 0.095, 0.018], [0, 0.103, -0.413])
  for (const x of [-0.045, 0.045]) flat.put(kit.plane(), kit.glow('window'), [x, 0.147, -0.424], [0.08, 0.064, 1], [0, Math.PI, 0])
  for (const x of [-0.065, 0.065]) flat.put(kit.plane(), kit.glow('headlight'), [x, 0.078, -0.414], [0.035, 0.022, 1], [0, Math.PI, 0])
  return cluster.build()
}

function vessel(kit: TownKit, yacht: boolean): THREE.Group {
  const { frame, flat, cluster } = kit.moving()
  const color = yacht ? '#e8590c' : '#1864ab'
  frame.box(color, [0.24, 0.055, 0.29], [0, 0, 0.042])
  for (const side of [-1, 1]) {
    frame.box(color, [0.108, 0.055, 0.22], [side * 0.036, 0, -0.105], [0, -side * 0.45, 0])
  }
  flat.box('#fff4d7', [0.186, 0.015, 0.25], [0, 0.055, 0.03])
  if (yacht) {
    frame.cyl('#6b4e34', 0.009, 0.42, [0, 0.066, -0.025], 8)
    frame.gable('#fff4d7', [0.25, 0.32, 0.014], [0.007, 0.11, 0.094], [0, Math.PI / 2, 0])
  } else {
    frame.box('#f8f9fa', [0.16, 0.085, 0.135], [0, 0.065, -0.045])
    flat.box(kit.glow('windowOff'), [0.135, 0.035, 0.012], [0, 0.106, -0.114])
  }
  return cluster.build()
}

function aircraft(kit: TownKit, kind: AirKind): THREE.Group {
  const { frame, flat, cluster } = kit.moving()
  if (kind === 'plane') {
    frame.box('#f8f9fa', [0.16, 0.13, 0.58], [0, 0, 0])
    frame.ball('#f8f9fa', 0.083, [0, 0.066, -0.292], 1)
    flat.box('#4dabf7', [0.67, 0.022, 0.14], [0, 0.045, 0.03])
    flat.box('#4dabf7', [0.27, 0.02, 0.095], [0, 0.09, 0.239])
    flat.box('#e8590c', [0.034, 0.134, 0.109], [0, 0.1, 0.245])
    flat.box(kit.glow('windowOff'), [0.152, 0.037, 0.024], [0, 0.087, -0.284])
    flat.ball(kit.glow('red'), 0.022, [-0.337, 0.065, 0.025], 0)
    flat.ball(kit.glow('bulb'), 0.022, [0.337, 0.065, 0.025], 0)
    return cluster.build()
  }
  frame.box('#fab005', [0.22, 0.16, 0.31], [0, 0.015, -0.05])
  frame.ball('#fab005', 0.113, [0, 0.098, -0.171], 1)
  flat.box(kit.glow('windowOff'), [0.16, 0.075, 0.018], [0, 0.095, -0.258])
  flat.box('#fab005', [0.068, 0.053, 0.3], [0, 0.076, 0.23])
  flat.box('#fab005', [0.029, 0.12, 0.075], [0, 0.11, 0.36])
  for (const x of [-0.1, 0.1]) flat.box('#46404f', [0.027, 0.025, 0.32], [x, -0.037, -0.055])
  flat.box('#46404f', [0.028, 0.07, 0.028], [0, 0.17, -0.05])
  const group = cluster.build()
  const rotor = kit.moving()
  rotor.flat.box('#46404f', [0.65, 0.014, 0.034], [0, 0.24, 0])
  const blades = rotor.cluster.build()
  blades.position.z = -0.05
  blades.name = 'helicopter-rotor'
  group.add(blades)
  return group
}

export function vehicleModel(kit: TownKit, kind: VehicleKind, variant: number): THREE.Group {
  let group: THREE.Group
  if (kind === 'plane' || kind === 'helicopter') group = aircraft(kit, kind)
  else if (kind === 'boat' || kind === 'yacht') group = vessel(kit, kind === 'yacht')
  else if (kind === 'train') group = train(kit, variant)
  else group = car(kit, kind, variant)
  group.userData.vehicle = kind
  return group
}

/** のりものを それぞれの じめん・すいめんに あわせる。 */
export function surfaceHeight(kind: SurfaceKind): number {
  if (kind === 'boat' || kind === 'yacht') return -0.036
  return kind === 'train' ? 0.045 : 0.03
}
