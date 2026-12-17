/**
 * Rapierの世界とコマの剛体を組み立てる。
 *
 * Hookとheadlessテストが完全に同じ世界を作れるよう、
 * Three.jsにもDOMにも依存させていない。
 * これにより「本当に物理で戦っているか」をvitestの中で実際に回して確認できる。
 */

import type { RigidBody, World } from '@dimforge/rapier3d-compat'
import { configureGameContacts } from '../../physics/rapierWorld'
import {
  ANGULAR_DAMPING,
  DISK_CENTER_Y,
  DISK_FRICTION,
  DISK_HALF_HEIGHT,
  DISK_RADIUS,
  DISK_RESTITUTION,
  FLOOR_FRICTION,
  FLOOR_RESTITUTION,
  GRAVITY_Y,
  KOMA_DENSITY,
  KOMA_CONTACT_MARGIN,
  KOMA_BOOST_MAX_SPIN_SPEED,
  KOMA_BOOST_MIN_SPIN_SPEED,
  KOMA_BOOST_MOVE_IMPULSE,
  KOMA_BOOST_MOVE_SPEED_LIMIT,
  KOMA_BOOST_SPIN_INCREMENT,
  KOMA_BELT_FORCE,
  KOMA_BELT_LATERAL_GRIP,
  KOMA_BELT_MAX_FORWARD_SPEED,
  KOMA_SHAKE_ANGLE_JITTER,
  KOMA_SHAKE_MAX_IMPULSE,
  KOMA_SHAKE_TARGET_SPEED,
  KOMA_STAGNANT_SPEED,
  KOMA_AUTO_SHAKE_AFTER_MS,
  BUMPER_KNOCKBACK_INCOMING_SPEED_SCALE,
  BUMPER_KNOCKBACK_MAX_IMPULSE,
  BUMPER_KNOCKBACK_MAX_OUTGOING_SPEED,
  BUMPER_KNOCKBACK_MIN_OUTGOING_SPEED,
  KOMA_KNOCKBACK_MAX_CLOSING_SPEED,
  KOMA_KNOCKBACK_MAX_IMPULSE,
  KOMA_KNOCKBACK_MIN_CLOSING_SPEED,
  KOMA_KNOCKBACK_MIN_IMPULSE,
  LINEAR_DAMPING,
  MAX_ANGULAR_SPEED,
  MAX_LINEAR_SPEED,
  PHYSICS_TIMESTEP,
  SHAFT_CENTER_Y,
  SHAFT_HALF_HEIGHT,
  SHAFT_RADIUS,
  START_INWARD_SPEED,
  START_ORBIT_SPEED,
  START_RADIUS,
  START_SPIN_SPEED,
  TIP_FRICTION,
  TIP_RADIUS,
  TIP_RESTITUTION,
  WALL_FRICTION,
  WALL_REDIRECT_MAX_IMPULSE,
  WALL_REDIRECT_MIN_IMPULSE,
  WALL_REDIRECT_MIN_OUTWARD_SPEED,
  WALL_RESTITUTION,
  CONTACT_RELEASE_MARGIN,
} from './komaPhysics'
import {
  BUMPER_FRICTION,
  BUMPER_RESTITUTION,
  BUMPER_RADIUS,
  BUMPER_HEIGHT,
  createStadiumHeightfield,
  createWallSegments,
  HEIGHTFIELD_SEGMENTS,
  fieldHeightAt,
  getKomaField,
  isKomaWithinBelt,
  WALL_INNER_RADIUS,
  WALL_SEGMENTS,
  wallGapSegmentIndices,
  type KomaField,
  type KomaFieldId,
} from './komaStadium'
import type { KomaSpec } from './komaSpecs'
import {
  clampedVector,
  spinSpeedOf,
  stabilizationTorque,
  tiltAngleOf,
  upVectorOf,
  type Vector3,
} from './komaSpin'

/** Hookとheadlessテストが同じRapierコンストラクタを共有するための最小インターフェース。 */
export type RapierModule = Pick<
  typeof import('@dimforge/rapier3d-compat'),
  'World' | 'RigidBodyDesc' | 'ColliderDesc'
>

export type KomaEntry = {
  spec: KomaSpec
  body: RigidBody
  /** 低速時のふらつきの位相。コマごとにずらして同じ方向へ倒れないようにする。 */
  wobblePhase: number
}

export type KomaBattleWorld = {
  world: World
  komas: KomaEntry[]
  /** 物理と接触補正が共有するフィールド定義。バンパー補正を他フィールドへ漏らさない。 */
  field: KomaField
  /** 接触開始時だけ補正するための試合単位状態。世界の再生成で必ず初期化される。 */
  contactAssist: KomaContactAssistState
  /** 前の打ち合いからの経過時間[秒]。 */
  secondsSinceClash: number
  /** 2個とも動きが小さい状態が続いている時間[ms]。自動の盆ゆらしに使う。 */
  stagnantMs: number
}

export type KomaContactAssistState = {
  activeKomaPair: boolean
  activeWalls: Set<number>
  /** `komaIndex:obstacleIndex` ごとのバンパー接触状態。接触中の毎フレーム加算を防ぐ。 */
  activeBumpers: Set<string>
}

export type KomaContactAssistResult = {
  komaKnockbacks: number
  wallRedirects: number
  bumperKnockbacks: number
  maxAppliedImpulse: number
}

/** 開始位置。2個なら向かい合わせ、1個なら中心寄り。 */
export function startPlacement(
  index: number,
  count: number,
  /**
   * すり鉢をどちら回りに周回させるか。2個対戦では逆向きにして、
   * 半周ごとに正面ですれ違うようにする。
   */
  orbitDirection: 1 | -1 = 1,
  /** 毎回まったく同じ試合にならないよう、開始角をずらす量[rad]。既定0で完全に決定的。 */
  angleOffset = 0,
  /** タイプごとの周回速度倍率。内向き速度は固定して外周への逃走を防ぐ。 */
  orbitSpeedScale = 1,
  field: KomaField | KomaFieldId | string = 'basic',
): { position: Vector3; velocity: Vector3 } {
  const selectedField = getKomaField(field)
  if (count <= 1) {
    // 1個モードは相手がいないので、周回させず中央付近へ置く。
    // 高速回転→失速→ぐらつき→停止までをそのまま観察できる配置。
    const y = fieldHeightAt(selectedField, 0.35)
    return {
      position: { x: 0.35, y: y + 0.02, z: 0 },
      velocity: { x: 0, y: 0, z: 0 },
    }
  }
  const angle = (index / count) * Math.PI * 2 + angleOffset
  const x = Math.cos(angle) * START_RADIUS
  const z = Math.sin(angle) * START_RADIUS
  // 接線方向（周回）＋わずかな内向き。
  const tangentX = -Math.sin(angle) * orbitDirection
  const tangentZ = Math.cos(angle) * orbitDirection
  return {
    position: { x, y: fieldHeightAt(selectedField, START_RADIUS) + 0.02, z },
    velocity: {
      x: tangentX * START_ORBIT_SPEED * orbitSpeedScale - Math.cos(angle) * START_INWARD_SPEED,
      y: 0,
      z: tangentZ * START_ORBIT_SPEED * orbitSpeedScale - Math.sin(angle) * START_INWARD_SPEED,
    },
  }
}

/** タイプ定義が将来増えても、物理へ渡す倍率を安全域へ留める。 */
function safeTypeScale(value: number, minimum: number, maximum: number): number {
  return Number.isFinite(value) ? Math.min(Math.max(value, minimum), maximum) : 1
}

/**
 * スタジアムとコマを作る。
 *
 * 固定物（すり鉢の高さ場・外周壁）は親RigidBodyを持たないColliderにしているため、
 * 剛体はコマの数（最大2個）だけで済む。
 */
export function createKomaBattleWorld(
  rapier: RapierModule,
  specs: readonly KomaSpec[],
  options: {
    heightfieldSegments?: number
    startAngleOffset?: number
    /** コマごとの初速倍率。未指定なら全て1で完全に決定的になる（テスト用）。 */
    spinScales?: readonly number[]
    /** フィールド定義のID（未知の値はbasicへ戻る）。 */
    fieldId?: KomaFieldId | string
    /** 定義オブジェクトを直接渡す場合の別名。テスト・headless利用にも便利。 */
    field?: KomaField | KomaFieldId | string
  } = {},
): KomaBattleWorld {
  const world = new rapier.World({ x: 0, y: GRAVITY_Y, z: 0 })
  world.timestep = PHYSICS_TIMESTEP
  configureGameContacts(world)
  // Rapier 0.21 rewrote CCD. Resolve impacts across several substeps so its
  // end-of-step restitution preserves both knockback and bumper recollisions.
  world.integrationParameters.maxCcdSubsteps = 4

  const selectedField = getKomaField(options.field ?? options.fieldId)

  const heightfield = createStadiumHeightfield(
    options.heightfieldSegments ?? HEIGHTFIELD_SEGMENTS,
    selectedField,
  )
  world.createCollider(
    rapier.ColliderDesc.heightfield(heightfield.segments, heightfield.segments, heightfield.heights, {
      x: heightfield.size,
      y: 1,
      z: heightfield.size,
    })
      .setFriction(FLOOR_FRICTION)
      .setRestitution(FLOOR_RESTITUTION),
  )

  const wallGapIndices = wallGapSegmentIndices(selectedField.wallGaps, WALL_SEGMENTS)
  for (const segment of createWallSegments(undefined, selectedField.wallHeight, wallGapIndices)) {
    world.createCollider(
      rapier.ColliderDesc.cuboid(segment.halfWidth, segment.halfHeight, segment.halfDepth)
        .setTranslation(segment.center.x, segment.center.y, segment.center.z)
        .setRotation({
          x: 0,
          y: Math.sin(segment.yaw / 2),
          z: 0,
          w: Math.cos(segment.yaw / 2),
        })
        .setFriction(WALL_FRICTION)
        .setRestitution(WALL_RESTITUTION),
    )
  }

  // バンパーは固定Colliderだけ。動的な剛体を増やさず、少数の丸い障害物で
  // 軌道だけを変える。床に埋め込むことで隙間に永久拘束されにくくする。
  for (const obstacle of selectedField.obstacles) {
    if (obstacle.type !== 'bumper') continue
    const radius = Number.isFinite(obstacle.radius) ? Math.max(0.08, obstacle.radius) : BUMPER_RADIUS
    const height = Number.isFinite(obstacle.height) ? Math.max(0.12, obstacle.height) : BUMPER_HEIGHT
    const floorY = fieldHeightAt(selectedField, Math.hypot(obstacle.x, obstacle.z))
    world.createCollider(
      rapier.ColliderDesc.cylinder(height / 2, radius)
        .setTranslation(obstacle.x, floorY + height / 2, obstacle.z)
        .setFriction(BUMPER_FRICTION)
        .setRestitution(BUMPER_RESTITUTION),
    )
  }

  const komas: KomaEntry[] = []
  specs.forEach((spec, index) => {
    const type = spec.type
    const densityScale = safeTypeScale(type.densityScale, 0.75, 1.25)
    const diskRadiusScale = safeTypeScale(type.visual.diskRadiusScale, 0.9, 1.12)
    const diskThicknessScale = safeTypeScale(type.visual.diskThicknessScale, 0.8, 1.25)
    const frictionScale = safeTypeScale(type.diskFrictionScale, 0.7, 1.3)
    const restitutionScale = safeTypeScale(
      type.diskRestitutionScale * type.collisionImpulseScale,
      0.65,
      1.25,
    )
    const angularDampingScale = safeTypeScale(type.angularDampingScale, 0.65, 1.3)
    const initialSpinScale = safeTypeScale(type.initialSpinScale, 0.8, 1.2)
    const orbitSpeedScale = safeTypeScale(type.orbitSpeedScale, 0.8, 1.2)

    // 自転の向きと周回の向きをそろえ、2個が必ず逆回りですれ違うようにする。
    const placement = startPlacement(
      index,
      specs.length,
      spec.spinDirection,
      options.startAngleOffset ?? 0,
      orbitSpeedScale,
      selectedField,
    )
    const body = world.createRigidBody(
      rapier.RigidBodyDesc.dynamic()
        .setTranslation(placement.position.x, placement.position.y, placement.position.z)
        .setLinearDamping(LINEAR_DAMPING)
        .setAngularDamping(ANGULAR_DAMPING * angularDampingScale)
        // 高速で弾かれたコマが壁や床を1ステップで飛び越えないようにする。
        .setCcdEnabled(true)
        // 回転が止まるまで判定を続けたいので、途中でsleepさせない。
        .setCanSleep(false),
    )

    // 先端。ほぼ点接触にして、床とのねじれ摩擦で自転が不自然に殺されないようにする。
    world.createCollider(
      rapier.ColliderDesc.ball(TIP_RADIUS)
        .setTranslation(0, TIP_RADIUS, 0)
        .setDensity(KOMA_DENSITY * densityScale)
        .setFriction(TIP_FRICTION)
        .setRestitution(TIP_RESTITUTION),
      body,
    )
    // 軸。傾いたコマ同士が円盤の下をすり抜けるのを防ぐ。
    world.createCollider(
      rapier.ColliderDesc.cylinder(SHAFT_HALF_HEIGHT, SHAFT_RADIUS)
        .setTranslation(0, SHAFT_CENTER_Y, 0)
        .setDensity(KOMA_DENSITY * densityScale)
        .setFriction(TIP_FRICTION)
        .setRestitution(TIP_RESTITUTION),
      body,
    )
    // 円盤部。相手とぶつかる本体で、慣性モーメントの大半もここが持つ。
    world.createCollider(
      rapier.ColliderDesc.cylinder(
        DISK_HALF_HEIGHT * diskThicknessScale,
        DISK_RADIUS * diskRadiusScale,
      )
        .setTranslation(0, DISK_CENTER_Y, 0)
        .setDensity(KOMA_DENSITY * densityScale)
        .setFriction(DISK_FRICTION * frictionScale)
        .setRestitution(
          Math.min(0.9, Math.max(0.05, DISK_RESTITUTION * restitutionScale)),
        ),
      body,
    )

    body.setLinvel(placement.velocity, true)
    const spinScale = options.spinScales?.[index] ?? 1
    body.setAngvel(
      {
        x: 0,
        y: START_SPIN_SPEED * initialSpinScale * spinScale * spec.spinDirection,
        z: 0,
      },
      true,
    )

    komas.push({
      spec,
      body,
      // 2個が同じ向きへ倒れないよう、位相をコマごとにずらす。
      wobblePhase: (index * Math.PI * 2) / Math.max(1, specs.length),
    })
  })

  return {
    world,
    komas,
    field: selectedField,
    contactAssist: {
      activeKomaPair: false,
      activeWalls: new Set<number>(),
      activeBumpers: new Set<string>(),
    },
    secondsSinceClash: 0,
    stagnantMs: 0,
  }
}

function finiteUnitOrNull(x: number, z: number): { x: number; z: number } | null {
  const length = Math.hypot(x, z)
  if (!Number.isFinite(length) || length < 1e-6) return null
  return { x: x / length, z: z / length }
}

function scaledBetween(value: number, minimum: number, maximum: number): number {
  if (!Number.isFinite(value) || maximum <= minimum) return 0
  return Math.min(1, Math.max(0, (value - minimum) / (maximum - minimum)))
}

/** 弾かれた直後は自由に走らせ、すれ違いが続いたら相手に向けて徐々に旋回させる。 */
export function applyKomaPursuit(battle: KomaBattleWorld, dt: number): void {
  if (battle.komas.length !== 2 || !Number.isFinite(dt) || dt <= 0) return
  battle.secondsSinceClash += dt
  const strength = scaledBetween(battle.secondsSinceClash, 0.55, 1.25)
  if (strength === 0) return

  const [a, b] = battle.komas
  const pa = a!.body.translation()
  const pb = b!.body.translation()
  const direction = finiteUnitOrNull(pb.x - pa.x, pb.z - pa.z)
  if (!direction) return
  for (const entry of battle.komas) {
    const body = entry.body
    const velocity = body.linvel()
    // バンパーからの高速の跳ね返りはそのまま残す。
    if (Math.hypot(velocity.x, velocity.z) > 3.8) continue
    const speed = entry === a ? 1.35 : -1.35
    const dx = direction.x * speed - velocity.x
    const dz = direction.z * speed - velocity.z
    // 目標速度への変化を毎秒4.5m/sまでに抑え、すれ違いざまの急反転を防ぐ。
    const deltaSpeed = Math.hypot(dx, dz)
    if (!Number.isFinite(deltaSpeed) || deltaSpeed === 0) continue
    const scale = Math.min(1, 4.5 * strength * dt / deltaSpeed)
    body.applyImpulse({ x: dx * scale * body.mass(), y: 0, z: dz * scale * body.mass() }, true)
  }
}

/**
 * 接触開始時だけ、ゲーム向けの補正impulseを加える。
 *
 * Rapier本来の接触解決は残し、円盤同士には等大反対向きのimpulse、壁際には
 * 中央向きのimpulse、バンパーには中心から外向きの強いimpulseだけを足す。
 * 位置・姿勢は書き換えず、質量差もRapierへ任せる。`active=false` は決着後の補正停止に使い、
 * 状態も解除して再発火を防ぐ。
 */
export function applyKomaContactAssist(
  battle: KomaBattleWorld,
  active = true,
): KomaContactAssistResult {
  const result: KomaContactAssistResult = {
    komaKnockbacks: 0,
    wallRedirects: 0,
    bumperKnockbacks: 0,
    maxAppliedImpulse: 0,
  }
  const state = battle.contactAssist
  if (!active) {
    state.activeKomaPair = false
    state.activeWalls.clear()
    state.activeBumpers.clear()
    return result
  }

  if (battle.komas.length === 2) {
    const [a, b] = battle.komas
    const ta = a!.body.translation()
    const tb = b!.body.translation()
    const radiusA = DISK_RADIUS * a!.spec.type.visual.diskRadiusScale
    const radiusB = DISK_RADIUS * b!.spec.type.visual.diskRadiusScale
    const contactDistance = radiusA + radiusB + KOMA_CONTACT_MARGIN
    const releaseDistance = contactDistance + CONTACT_RELEASE_MARGIN
    const verticalContactDistance =
      DISK_HALF_HEIGHT *
        (a!.spec.type.visual.diskThicknessScale + b!.spec.type.visual.diskThicknessScale) +
      0.08
    const offsetX = tb.x - ta.x
    const offsetZ = tb.z - ta.z
    const distance = Math.hypot(offsetX, offsetZ)

    if (distance > releaseDistance) state.activeKomaPair = false
    if (
      !state.activeKomaPair &&
      distance <= contactDistance &&
      Math.abs(tb.y - ta.y) <= verticalContactDistance
    ) {
      const normal = finiteUnitOrNull(offsetX, offsetZ)
      const va = a!.body.linvel()
      const vb = b!.body.linvel()
      if (normal !== null) {
        const closingSpeed = Math.max(
          0,
          -((vb.x - va.x) * normal.x + (vb.z - va.z) * normal.z),
        )
        if (closingSpeed >= KOMA_KNOCKBACK_MIN_CLOSING_SPEED) {
          const intensity = scaledBetween(
            closingSpeed,
            KOMA_KNOCKBACK_MIN_CLOSING_SPEED,
            KOMA_KNOCKBACK_MAX_CLOSING_SPEED,
          )
          const baseImpulse =
            KOMA_KNOCKBACK_MIN_IMPULSE +
            (KOMA_KNOCKBACK_MAX_IMPULSE - KOMA_KNOCKBACK_MIN_IMPULSE) *
              Math.sqrt(intensity)
          const typeScale = safeTypeScale(
            (a!.spec.type.collisionImpulseScale + b!.spec.type.collisionImpulseScale) / 2,
            0.85,
            1.15,
          )
          const impulse = Math.min(KOMA_KNOCKBACK_MAX_IMPULSE, baseImpulse * typeScale)
          a!.body.applyImpulse({ x: -normal.x * impulse, y: 0, z: -normal.z * impulse }, true)
          b!.body.applyImpulse({ x: normal.x * impulse, y: 0, z: normal.z * impulse }, true)
          battle.secondsSinceClash = 0
          state.activeKomaPair = true
          result.komaKnockbacks = 1
          result.maxAppliedImpulse = impulse
        }
      }
    }
  }

  // バンパーだけは通常のCollider反発に頼らず、接触開始時の外向き速度を補う。
  // フィールド定義経由で対象を限定しているため、通常壁・コマ同士・他ステージへは影響しない。
  battle.komas.forEach((koma, komaIndex) => {
    const translation = koma.body.translation()
    const diskRadius = DISK_RADIUS * koma.spec.type.visual.diskRadiusScale
    const velocity = koma.body.linvel()

    battle.field.obstacles.forEach((obstacle, obstacleIndex) => {
      const key = `${komaIndex}:${obstacleIndex}`
      const distance = Math.hypot(
        translation.x - obstacle.x,
        translation.z - obstacle.z,
      )
      if (!Number.isFinite(distance)) {
        state.activeBumpers.delete(key)
        return
      }
      const contactDistance = diskRadius + obstacle.radius + KOMA_CONTACT_MARGIN
      const releaseDistance = contactDistance + CONTACT_RELEASE_MARGIN
      if (distance > releaseDistance) {
        state.activeBumpers.delete(key)
        return
      }
      if (
        obstacle.type !== 'bumper' ||
        state.activeBumpers.has(key) ||
        distance > contactDistance
      ) {
        return
      }

      // バンパー中心からコマ中心への外向き法線。中心が完全に重なった場合は、
      // 現在速度の向きを使ってNaNを作らず、衝突方向を失わないようにする。
      const outward =
        finiteUnitOrNull(translation.x - obstacle.x, translation.z - obstacle.z) ??
        finiteUnitOrNull(velocity.x, velocity.z) ??
        { x: 1, z: 0 }
      if (
        !Number.isFinite(velocity.x) ||
        !Number.isFinite(velocity.y) ||
        !Number.isFinite(velocity.z)
      ) {
        state.activeBumpers.add(key)
        return
      }

      const outwardSpeed = velocity.x * outward.x + velocity.z * outward.z
      const incomingSpeed = Math.max(0, -outwardSpeed)
      const targetOutgoingSpeed = Math.min(
        BUMPER_KNOCKBACK_MAX_OUTGOING_SPEED,
        Math.max(
          BUMPER_KNOCKBACK_MIN_OUTGOING_SPEED,
          incomingSpeed * BUMPER_KNOCKBACK_INCOMING_SPEED_SCALE,
        ),
      )
      const mass = koma.body.mass()
      const requiredImpulse =
        Number.isFinite(mass) && mass > 0
          ? Math.max(0, (targetOutgoingSpeed - outwardSpeed) * mass)
          : 0
      const impulse = Math.min(BUMPER_KNOCKBACK_MAX_IMPULSE, requiredImpulse)

      if (Number.isFinite(impulse) && impulse > 0) {
        koma.body.applyImpulse({ x: outward.x * impulse, y: 0, z: outward.z * impulse }, true)
        result.bumperKnockbacks += 1
        result.maxAppliedImpulse = Math.max(result.maxAppliedImpulse, impulse)
      }
      state.activeBumpers.add(key)
    })
  })

  battle.komas.forEach((koma, index) => {
    const translation = koma.body.translation()
    const radius = Math.hypot(translation.x, translation.z)
    const diskRadius = DISK_RADIUS * koma.spec.type.visual.diskRadiusScale
    const contactRadius = WALL_INNER_RADIUS - diskRadius * 0.72
    if (radius < contactRadius - CONTACT_RELEASE_MARGIN) state.activeWalls.delete(index)
    if (state.activeWalls.has(index) || radius < contactRadius) return

    const outward = finiteUnitOrNull(translation.x, translation.z)
    if (outward === null) return
    const velocity = koma.body.linvel()
    const outwardSpeed = velocity.x * outward.x + velocity.z * outward.z
    if (!Number.isFinite(outwardSpeed) || outwardSpeed < WALL_REDIRECT_MIN_OUTWARD_SPEED) return

    const intensity = scaledBetween(outwardSpeed, WALL_REDIRECT_MIN_OUTWARD_SPEED, 4.5)
    const impulse =
      WALL_REDIRECT_MIN_IMPULSE +
      (WALL_REDIRECT_MAX_IMPULSE - WALL_REDIRECT_MIN_IMPULSE) * Math.sqrt(intensity)
    koma.body.applyImpulse({ x: -outward.x * impulse, y: 0, z: -outward.z * impulse }, true)
    state.activeWalls.add(index)
    result.wallRedirects += 1
    result.maxAppliedImpulse = Math.max(result.maxAppliedImpulse, impulse)
  })

  return result
}

/** 判定と描画の両方が使う、1体ぶんの観測値。 */
export type KomaReading = {
  position: Vector3
  up: Vector3
  tiltRad: number
  spinSpeed: number
  linearSpeed: number
  radius: number
}

export function readKoma(entry: KomaEntry): KomaReading {
  const translation = entry.body.translation()
  const up = upVectorOf(entry.body.rotation())
  const linear = entry.body.linvel()
  const angular = entry.body.angvel()
  return {
    position: { x: translation.x, y: translation.y, z: translation.z },
    up,
    tiltRad: tiltAngleOf(up),
    spinSpeed: spinSpeedOf(angular, up),
    linearSpeed: Math.hypot(linear.x, linear.y, linear.z),
    radius: Math.hypot(translation.x, translation.z),
  }
}

/**
 * 1物理ステップぶんの補正を加える。world.step()の直前に呼ぶ。
 *
 * ここで行うのは「トルクを足す」ことと「異常値を安全域へ丸める」ことだけで、
 * 位置や姿勢を直接書き換えることはしない。
 */
export function applyKomaAssist(entry: KomaEntry, dt: number): void {
  const body = entry.body
  const up = upVectorOf(body.rotation())
  const angular = body.angvel()
  const spinSpeed = spinSpeedOf(angular, up)

  const torque = stabilizationTorque({
    up,
    angularVelocity: angular,
    spinSpeed,
    wobblePhase: entry.wobblePhase,
  })
  const stabilizationScale = safeTypeScale(entry.spec.type.stabilizationScale, 0.7, 1.3)
  body.applyTorqueImpulse(
    {
      x: torque.x * dt * stabilizationScale,
      y: torque.y * dt * stabilizationScale,
      z: torque.z * dt * stabilizationScale,
    },
    true,
  )
}

/**
 * ベルト（動く床）エリア内にいるコマへ、毎ステップ進行方向の力と横滑りの抑えを加える。
 *
 * 状態を持たない位置判定だけなので、境界を何度も出入りしても多重加算されない。
 * applyImpulseへ渡すのは`力[N] * dt`なので、質量が重いタイプほど速度変化が小さく、
 * 軽いタイプほど大きくなる（既存の質量差がそのまま活きる）。
 * ただし前進方向の速度が上限へ達した後は、その分のimpulseだけを抑える。
 * 併せて、進行方向と直交する速度成分を毎ステップ少しずつ削り、斜めに入ったコマの
 * 軌道が矢印の向きへ曲がっていくようにする（床に運ばれている感触を出す）。
 * どちらも速度を直接固定しないので、ベルトと逆向きの慣性や弾かれた勢いは残る。
 * world.step()の直前、applyKomaAssistと同じタイミングで呼ぶ。
 */
export function applyKomaFieldBelts(entry: KomaEntry, field: KomaField, dt: number): void {
  if (field.belts.length === 0 || !Number.isFinite(dt) || dt <= 0) return
  const body = entry.body
  const translation = body.translation()
  const velocity = body.linvel()
  if (
    !Number.isFinite(velocity.x) ||
    !Number.isFinite(velocity.y) ||
    !Number.isFinite(velocity.z)
  ) return

  const mass = body.mass()
  if (!Number.isFinite(mass) || mass <= 0) return

  for (const belt of field.belts) {
    if (!isKomaWithinBelt(belt, translation.x, translation.z)) continue

    const strength = Number.isFinite(belt.strength) && belt.strength > 0
      ? Math.min(belt.strength, 2)
      : 1
    const direction = { x: Math.cos(belt.angle), z: Math.sin(belt.angle) }
    const forwardSpeed = velocity.x * direction.x + velocity.z * direction.z
    if (!Number.isFinite(forwardSpeed)) continue

    // 横滑りを削る。減らすのは直交成分の一部だけなので符号は反転せず、
    // 上限を越えて走っているコマも含めて同じように矢印の向きへ寄っていく。
    const lateral = {
      x: velocity.x - direction.x * forwardSpeed,
      z: velocity.z - direction.z * forwardSpeed,
    }
    const grip = Math.min(1, Math.max(0, KOMA_BELT_LATERAL_GRIP * strength * dt))
    if (grip > 0) {
      body.applyImpulse(
        { x: -lateral.x * grip * mass, y: 0, z: -lateral.z * grip * mass },
        true,
      )
    }

    if (forwardSpeed >= KOMA_BELT_MAX_FORWARD_SPEED) continue
    const requestedImpulse = KOMA_BELT_FORCE * strength * dt
    // 速度上限を越える分だけを切り落とす。逆向きに走っている場合も、通常の力で
    // 少しずつ向きを変えるだけにし、瞬間的な反転や吸着を起こさない。
    const availableImpulse = (KOMA_BELT_MAX_FORWARD_SPEED - forwardSpeed) * mass
    const impulse = Math.min(requestedImpulse, Math.max(0, availableImpulse))
    if (!Number.isFinite(impulse) || impulse <= 0) continue
    body.applyImpulse(
      { x: direction.x * impulse, y: 0, z: direction.z * impulse },
      true,
    )
  }
}

export type KomaBoostResult = {
  spinBefore: number
  spinAfter: number
  moveImpulseApplied: boolean
}

/**
 * 触った1体だけを、全タイプ共通のルールで一時的に元気にする。
 *
 * 自転はコマ自身の軸方向へ直接回復させ、低速時ほど変化を大きく見せる。
 * 移動は現在の進行方向（ほぼ停止中は中央方向）へ小さなimpulseを1回だけ加える。
 * どちらも専用上限と既存の全体上限を通し、連打で速度が積み上がり続けないようにする。
 */
export function applyKomaBoost(entry: KomaEntry): KomaBoostResult {
  const body = entry.body
  const rawAngular = body.angvel()
  const angular =
    Number.isFinite(rawAngular.x) &&
    Number.isFinite(rawAngular.y) &&
    Number.isFinite(rawAngular.z)
      ? rawAngular
      : { x: 0, y: 0, z: 0 }
  const up = upVectorOf(body.rotation())
  const finiteUp =
    Number.isFinite(up.x) && Number.isFinite(up.y) && Number.isFinite(up.z)
      ? up
      : { x: 0, y: 1, z: 0 }
  const spinBefore = spinSpeedOf(angular, finiteUp)
  const directedSpin = spinBefore * entry.spec.spinDirection
  const boostedMagnitude = Math.min(
    KOMA_BOOST_MAX_SPIN_SPEED,
    Math.max(KOMA_BOOST_MIN_SPIN_SPEED, directedSpin + KOMA_BOOST_SPIN_INCREMENT),
  )
  const targetSpin = boostedMagnitude * entry.spec.spinDirection
  const spinDelta = targetSpin - spinBefore
  const nextAngular = {
    x: angular.x + finiteUp.x * spinDelta,
    y: angular.y + finiteUp.y * spinDelta,
    z: angular.z + finiteUp.z * spinDelta,
  }
  body.setAngvel(clampedVector(nextAngular, MAX_ANGULAR_SPEED) ?? nextAngular, true)

  const rawLinear = body.linvel()
  const linear =
    Number.isFinite(rawLinear.x) &&
    Number.isFinite(rawLinear.y) &&
    Number.isFinite(rawLinear.z)
      ? rawLinear
      : { x: 0, y: 0, z: 0 }
  if (linear !== rawLinear) body.setLinvel(linear, true)
  const horizontalSpeed = Math.hypot(linear.x, linear.z)
  let moveImpulseApplied = false
  if (horizontalSpeed < KOMA_BOOST_MOVE_SPEED_LIMIT) {
    const position = body.translation()
    const direction =
      finiteUnitOrNull(linear.x, linear.z) ??
      finiteUnitOrNull(-position.x, -position.z) ??
      { x: entry.spec.spinDirection, z: 0 }
    body.applyImpulse(
      {
        x: direction.x * KOMA_BOOST_MOVE_IMPULSE,
        y: 0,
        z: direction.z * KOMA_BOOST_MOVE_IMPULSE,
      },
      true,
    )
    moveImpulseApplied = true
  }

  clampKomaMotion(entry)
  return {
    spinBefore,
    spinAfter: spinSpeedOf(body.angvel(), finiteUp),
    moveImpulseApplied,
  }
}

/**
 * 速度が安全域を超えていれば丸める。world.step()の直後に呼ぶ。
 * 「宇宙まで吹き飛ぶ」「NaNが伝播する」状態を常態化させないための最後の砦。
 */
export function clampKomaMotion(entry: KomaEntry): void {
  const body = entry.body
  const linear = clampedVector(body.linvel(), MAX_LINEAR_SPEED)
  if (linear !== null) body.setLinvel(linear, true)
  const angular = clampedVector(body.angvel(), MAX_ANGULAR_SPEED)
  if (angular !== null) body.setAngvel(angular, true)
}

export type KomaShakeResult = {
  /** impulseを加えたコマの数。 */
  pushedKomas: number
  maxAppliedImpulse: number
}

/**
 * 盆をゆらす。2個なら互いの方へ（少し横へずらして）押し出し、もう一度ぶつからせる。
 *
 * 位置や姿勢は書き換えず、水平impulseを1回だけ加える。目標速度へ届かない分だけを足すので、
 * すでに相手へ向かって速く動いているコマには何もしない。自転速度は変えないため、
 * 何度ゆらしても回転の勝負（どちらが長く回るか）には影響しない。
 * 1個モードでは中央付近を横切る向きへ押し、すり鉢の中を転がり回らせる。
 */
export function applyKomaShake(
  battle: KomaBattleWorld,
  random: () => number = Math.random,
): KomaShakeResult {
  const result: KomaShakeResult = { pushedKomas: 0, maxAppliedImpulse: 0 }
  battle.stagnantMs = 0
  battle.secondsSinceClash = 0
  const komas = battle.komas
  komas.forEach((koma, index) => {
    const body = koma.body
    const position = body.translation()
    const velocity = body.linvel()
    if (
      !Number.isFinite(velocity.x) ||
      !Number.isFinite(velocity.z) ||
      !Number.isFinite(position.x) ||
      !Number.isFinite(position.z)
    ) return

    let base: { x: number; z: number } | null
    if (komas.length >= 2) {
      const other = komas[index === 0 ? 1 : 0]!.body.translation()
      base = finiteUnitOrNull(other.x - position.x, other.z - position.z)
    } else {
      // 1個モードは中心の向きを基準に、大きめに横へ振って中央付近を横切らせる。
      base = finiteUnitOrNull(-position.x, -position.z)
    }
    if (base === null) {
      const angle = random() * Math.PI * 2
      base = { x: Math.cos(angle), z: Math.sin(angle) }
    }
    const jitterRange = komas.length >= 2 ? KOMA_SHAKE_ANGLE_JITTER : KOMA_SHAKE_ANGLE_JITTER * 2
    const jitter = (random() * 2 - 1) * jitterRange
    const cos = Math.cos(jitter)
    const sin = Math.sin(jitter)
    const direction = { x: base.x * cos - base.z * sin, z: base.x * sin + base.z * cos }

    const alongSpeed = velocity.x * direction.x + velocity.z * direction.z
    const mass = body.mass()
    if (!Number.isFinite(mass) || mass <= 0) return
    const impulse = Math.min(
      KOMA_SHAKE_MAX_IMPULSE,
      Math.max(0, (KOMA_SHAKE_TARGET_SPEED - alongSpeed) * mass),
    )
    if (!Number.isFinite(impulse) || impulse <= 0) return
    body.applyImpulse({ x: direction.x * impulse, y: 0, z: direction.z * impulse }, true)
    clampKomaMotion(koma)
    result.pushedKomas += 1
    result.maxAppliedImpulse = Math.max(result.maxAppliedImpulse, impulse)
  })
  return result
}

/**
 * 2個とも水平速度が小さい状態の継続時間を数え、自動でゆらす時が来たらtrueを返す。
 *
 * 1個モードは失速までを眺めるモードなので自動ではゆらさない。
 * trueを返した時点でカウントは0へ戻るため、呼び出し側はそのままapplyKomaShakeを呼べばよい。
 */
export function updateKomaStagnation(battle: KomaBattleWorld, dtMs: number): boolean {
  if (battle.komas.length < 2 || !Number.isFinite(dtMs) || dtMs <= 0) {
    battle.stagnantMs = 0
    return false
  }
  const allSlow = battle.komas.every((koma) => {
    const velocity = koma.body.linvel()
    const speed = Math.hypot(velocity.x, velocity.z)
    return Number.isFinite(speed) && speed < KOMA_STAGNANT_SPEED
  })
  if (!allSlow) {
    battle.stagnantMs = 0
    return false
  }
  battle.stagnantMs += dtMs
  if (battle.stagnantMs < KOMA_AUTO_SHAKE_AFTER_MS) return false
  battle.stagnantMs = 0
  return true
}
