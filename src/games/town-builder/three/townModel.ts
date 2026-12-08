import * as THREE from 'three'
import { findPart, isBuilding } from '../parts'
import { isConnected, scaleOf, type Town } from '../town'
import { buildBuilding, type Tick } from './buildingModels'
import { buildGround, type Crossing } from './groundModels'
import { Frame, matrixOf, TownKit } from './townKit'
import { buildingCenter, facingAngle, facingOf, tileNoise } from './townLayout'

// まち ぜんたいの 3D を くみたてる。うごかない ものは まとめ、うごく ものは ticks で うごかす。

export type TownModel = {
  readonly root: THREE.Group
  readonly kit: TownKit
  readonly ticks: readonly Tick[]
  readonly crossings: readonly Crossing[]
  /** よるの がいとうの あかりの わ。 */
  readonly pool: THREE.MeshBasicMaterial
  /** ひる 0 〜 よる 1。 */
  setNight: (amount: number) => void
  dispose: () => void
}

export function buildTownModel(town: Town): TownModel {
  const kit = new TownKit()
  const root = new THREE.Group()
  root.name = 'town-3d'
  const ticks: Tick[] = []
  const { crossings, pool } = buildGround(kit, town, root)

  town.forEach((tile, index) => {
    const part = tile.part
    if (!isBuilding(part)) return
    // おおきな たてものは ひだりうえの マスで 1かい だけ つくる。
    if (tile.anchor !== undefined && tile.anchor !== index) return
    const center = buildingCenter(town, index)
    // おおきく おいた たてものは かたちを まるごと ばいに する。
    const scale = scaleOf(tile)
    const base = matrixOf([center.x, 0, center.z], [0, facingAngle(facingOf(town, index)), 0], [scale, scale, scale])
    buildBuilding(part, new Frame(kit, base), {
      ground: tile.ground,
      lit: !findPart(part)?.needsRoad || isConnected(town, index),
      noise: (salt) => tileNoise(index, salt),
      animate: (object, tick) => {
        object.name = `${part}-motion`
        root.add(object)
        ticks.push(tick)
      },
    })
  })

  const statics = new THREE.Group()
  statics.name = 'town-static'
  for (const mesh of kit.merge()) {
    mesh.updateMatrix()
    statics.add(mesh)
  }
  root.add(statics)

  return {
    root,
    kit,
    ticks,
    crossings,
    pool,
    setNight(amount) {
      kit.setNight(amount)
      pool.opacity = 0.42 * amount
      pool.visible = amount > 0.01
    },
    dispose() {
      root.removeFromParent()
      root.clear()
      kit.dispose()
    },
  }
}
