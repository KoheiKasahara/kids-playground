import { MAX_SPEED } from './puzzlePhysics'

export const BUMPER_BOOST_SPEED = 6
/**
 * 押し出す向きに残す横成分の下限（単位ベクトルのx）。真上から真ん中に当たると
 * 真上へ押し返すだけになり、同じ場所で いつまでも はね続けてしまうため、
 * 少しだけ横へずらして、何回かはねたら転がり落ちるようにする。
 */
export const BUMPER_MIN_SIDEWAYS = 0.3

type Point = { readonly x: number; readonly y: number }

/**
 * バンパーの中心からボールへ向かう外向き成分を足す。
 * 反発係数だけに任せず、板とは違う「ポン」と押し出される感触を作る一方、
 * この場でも最大速度で丸めて連続衝突時の加速を抑える。
 */
export function bumperBoostVelocity(ball: Point, bumper: Point, velocity: Point): Point {
  let dx = ball.x - bumper.x
  let dy = ball.y - bumper.y
  let length = Math.hypot(dx, dy)

  // ちょうど中心で重なった稀なフレームは、今の進行方向を使う。
  if (length === 0) {
    dx = velocity.x
    dy = velocity.y
    length = Math.hypot(dx, dy)
  }
  if (length === 0) {
    dx = 0
    dy = -1
    length = 1
  }

  let nx = dx / length
  let ny = dy / length
  if (Math.abs(nx) < BUMPER_MIN_SIDEWAYS) {
    // ずらす向きは、少しでも寄っている側か、今すすんでいる側。どちらもなければ右へ。
    const side = Math.sign(nx) || Math.sign(velocity.x) || 1
    nx = side * BUMPER_MIN_SIDEWAYS
    ny = Math.sign(ny || -1) * Math.sqrt(1 - nx * nx)
  }

  const x = velocity.x + nx * BUMPER_BOOST_SPEED
  const y = velocity.y + ny * BUMPER_BOOST_SPEED
  const speed = Math.hypot(x, y)
  if (speed <= MAX_SPEED) return { x, y }
  const factor = MAX_SPEED / speed
  return { x: x * factor, y: y * factor }
}
