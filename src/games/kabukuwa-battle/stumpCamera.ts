import type { Battle } from './battle'
import { STUMP_RADIUS, type Stage } from './stages'

const DEG = Math.PI / 180
const clamp = (x: number, limit: number) => Math.max(-limit, Math.min(limit, x))

/** きりかぶ専用。角度はラジアン、画面の幅と高さはステージ座標で渡す。 */
export class StumpCamera {
  axis: number
  elevation: number
  zoom = .84
  u = 0
  v = 0
  height = 0
  private orbit: number
  private direction = 1
  private finishAxis?: number

  constructor(private stage: Stage) {
    this.orbit = this.axis = stage.axis
    this.elevation = stage.elevation
  }

  update(b: Battle, dt: number, w: number, h: number, calm: boolean) {
    const [a, c] = b.f
    // 手前へ転落するときは草に着くまで両者を入れてから勝者に寄る。
    const falling = !calm && b.f.find(f => (f.state === 'fall' || (f.state === 'out' && f.t < .24))
      && f.u * Math.sin(this.axis) + f.v * Math.cos(this.axis) < 0)
    const winner = b.winner === null || falling ? null : b.f[b.winner]
    const ready = b.state === 'ready'
    const edge = b.f.some(f => Math.hypot(f.u, f.v) > STUMP_RADIUS - 24)
    const throwing = b.f.some(f => f.state === 'thrown' ||
      ((f.state === 'windup' || f.state === 'strike') && ['lift', 'toss', 'utchari'].includes(f.move ?? '')))
    const close = b.f.some(f => f.state === 'clash' || f.state === 'strike')
    const k = 1 - Math.exp(-dt * 4)
    if (calm) {
      this.axis = this.stage.axis
      this.elevation = this.stage.elevation
    } else {
      // 2匹を横から見られる向きのうち、今の角度に近い方へ。左右の急な反転を防ぐ。
      const line = Math.atan2(c.v - a.v, c.u - a.u) + this.axis
      const side = line - Math.round(line / Math.PI) * Math.PI
      this.orbit += this.direction * dt * (ready ? 12 : 5) * DEG
      if (this.orbit * this.direction >= 38 * DEG) this.direction *= -1
      // 回り込む範囲を対戦軸に合わせ、投げと土俵際では真横に近づける。
      const sweep = this.orbit * (throwing ? .12 : edge ? .45 : 1)
      const correction = sweep - side
      if (winner) this.finishAxis ??= this.axis + 20 * DEG
      const turn = this.finishAxis !== undefined ? this.finishAxis - this.axis : correction
      this.axis += clamp(turn * k, dt * 36 * DEG)
      const degrees = winner ? 32 : ready ? 45 : throwing ? 25 : edge ? 44 : close ? 30 : 40
      this.elevation += (degrees * DEG - this.elevation) * k
    }

    const follow = 1 - Math.exp(-dt * 6)
    this.u += ((winner?.u ?? (a.u + c.u) / 2) - this.u) * follow
    this.v += ((winner?.v ?? (a.v + c.v) / 2) - this.v) * follow
    this.height += ((winner ? 0 : falling ? falling.z / 2 : Math.max(0, a.z, c.z) / 2) - this.height) * follow

    // 飛び上がったときも、両者と目印が入る倍率に制限する。落下後は勝者へ寄る。
    let fit = 1.2
    const ca = Math.cos(this.axis), sa = Math.sin(this.axis)
    for (const f of b.f) {
      if (winner || (f !== falling && (f.state === 'out' || f.state === 'fall'))) continue
      const u = f.u - this.u, v = f.v - this.v
      const x = u * ca - v * sa
      const y = (u * sa + v * ca) * Math.sin(this.elevation) + (f.z - this.height) * Math.cos(this.elevation)
      fit = Math.min(fit, w / (2 * (Math.abs(x) + f.rear + 9)), h / (2 * (Math.abs(y) + 35)))
    }
    const zoom = winner ? 1.2 : ready ? .84 : throwing || edge ? .94 : close ? 1.2 : 1
    this.zoom = calm ? Math.min(1, fit) : Math.min(fit, this.zoom + (zoom - this.zoom) * k)
  }
}
