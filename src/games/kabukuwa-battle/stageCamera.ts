import type { Battle } from './battle'
import { edgeRoom, type Stage } from './stages'

/** えだ・まるたは向きを固定。幅・高さはズーム前のステージ座標。 */
export class StageCamera {
  readonly axis: number
  readonly elevation: number
  u = 0
  v = 0
  height = 0
  zoom = .84
  private victory = 0
  centerY = .61

  constructor(private stage: Stage) {
    this.axis = stage.axis
    this.elevation = stage.elevation
  }

  update(b: Battle, dt: number, w: number, h: number, calm: boolean) {
    const branch = this.stage.id === 'branch'
    const [a, c] = b.f
    // 枝は森の奥まで追わない。丸太の裏に隠れたときも勝者へ戻る。
    const falling = !calm && b.f.find(f => branch
      ? f.state === 'fall' && f.z > -48
      : f.v <= 0 && (f.state === 'fall' || (f.state === 'out' && f.t < .24)))
    const winner = b.winner === null || falling ? null : b.f[b.winner]
    const hanging = b.f.some(f => f.pose.hang)
    const throwing = b.f.some(f => f.state === 'thrown' ||
      ((f.state === 'windup' || f.state === 'strike') && ['lift', 'toss', 'utchari'].includes(f.move ?? '')))
    const edge = b.f.some(f => edgeRoom(b.stage, f.u, f.v) < 16)
    const close = b.f.some(f => f.state === 'clash' || f.state === 'strike')
    const follow = 1 - Math.exp(-dt * 6)
    this.u += ((winner?.u ?? (a.u + c.u) / 2) - this.u) * follow
    this.v += ((winner?.v ?? (a.v + c.v) / 2) - this.v) * follow
    const targetHeight = calm ? 0 : winner ? winner.z : falling ? falling.z / 2 : hanging ? -11 : Math.max(0, a.z, c.z) / 2
    this.height += (targetHeight - this.height) * follow
    this.victory += ((winner && !calm ? 1 : 0) - this.victory) * follow

    // 画面上部のゲージと、枝の下にぶら下がる体の余白を別々に確保。
    const ca = Math.cos(this.axis), sa = Math.sin(this.axis)
    // 斜めから見る丸太では脚が投影中心より下に伸びる。
    this.centerY = .61 + (branch ? .04 : .01) * this.victory
    const top = h * (this.centerY - .21)
    const bottom = h * (.89 - this.centerY)
    let fit = 1.2
    for (const f of b.f) {
      if (winner && f !== winner) continue
      const u = f.u - this.u, v = f.v - this.v
      const x = u * ca - v * sa
      const y = (u * sa + v * ca) * Math.sin(this.elevation) + (f.z - this.height) * Math.cos(this.elevation)
      const extent = Math.max(f.front, f.rear)
      // 横に伸びるツノの全長を縦にも使うのは回転中だけ。
      const spinning = f.state === 'thrown' || f.state === 'fall'
      const above = spinning ? extent + 4 : winner ? extent * (branch ? .86 : 1) : 35
      const below = f.pose.hang ? 41 : spinning ? extent : 14
      fit = Math.min(fit, w / (2 * (Math.abs(x) + extent + 8)),
        top / Math.max(1, y + Math.max(35, above)),
        bottom / Math.max(1, -y + below))
    }
    const target = winner ? 1.2 : b.state === 'ready' ? .84
      : falling || throwing || hanging || edge ? (branch ? .90 : .94) : close ? 1.2 : 1
    this.zoom = Math.min(fit, calm ? 1 : this.zoom + (target - this.zoom) * (1 - Math.exp(-dt * 4)))
  }
}
