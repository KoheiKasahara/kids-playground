import { MUZZLE, type Point } from './levels'

/** これより みじかい かんかくでは うたない（ボタンの チャタリングや おしっぱなしを ふせぐ）。 */
export const MIN_INTERVAL = 6
/** この フレーム数 いないに つぎを おすと「れんしゃ」が つづく。 */
export const RAPID_WINDOW = 24
/** 1ぱつ うつごとに ふえる れんしゃゲージ。 */
export const HEAT_PER_SHOT = .2
/** おさない あいだ 1フレームで へる れんしゃゲージ。 */
export const HEAT_COOL = .012
export const MIN_SPEED = 12
export const MAX_SPEED = 21
/** ねらえる かくど（上むきが プラス、どすう）。 */
export const MIN_ANGLE = -15
export const MAX_ANGLE = 70
export const START_ANGLE = 10

/** れんしゃの ようす。heat は 0〜1、since は まえに うってからの フレーム数。 */
export type Rapid = { heat: number; since: number }

export function createRapid(): Rapid {
  return { heat: 0, since: Infinity }
}

/** 1フレーム すすめる。おしていない あいだに ゲージが さがる。 */
export function coolDown(r: Rapid): Rapid {
  const since = r.since + 1
  const heat = since > RAPID_WINDOW ? Math.max(0, r.heat - HEAT_COOL) : r.heat
  return { heat, since }
}

export function canShoot(r: Rapid) {
  return r.since >= MIN_INTERVAL
}

/** ボタンを おした。つづけて おすほど ゲージが たまる。うった ときの ゲージも かえす。 */
export function press(r: Rapid): { rapid: Rapid; power: number } {
  const chained = r.since <= RAPID_WINDOW
  const heat = Math.min(1, chained ? r.heat + HEAT_PER_SHOT : r.heat)
  return { rapid: { heat, since: 0 }, power: heat }
}

export function isFever(heat: number) {
  return heat >= 1
}

export function clampAngle(degrees: number) {
  if (!Number.isFinite(degrees)) return START_ANGLE
  return Math.max(MIN_ANGLE, Math.min(MAX_ANGLE, degrees))
}

/** ゆびの ある ほうへ むける かくど。うしろを さしたら いちばん うえむきに する。 */
export function angleToward(point: Point): number {
  const dx = point.x - MUZZLE.x
  const dy = MUZZLE.y - point.y
  if (dx <= 0) return dy < 0 ? MIN_ANGLE : MAX_ANGLE
  return clampAngle(Math.atan2(dy, dx) * 180 / Math.PI)
}

/** かくどと れんしゃゲージから とびだす はやさ。ゲージが たまるほど つよい。 */
export function shotVelocity(angle: number, power: number): Point {
  const a = clampAngle(angle) * Math.PI / 180
  const speed = MIN_SPEED + (MAX_SPEED - MIN_SPEED) * Math.max(0, Math.min(1, power))
  return { x: Math.cos(a) * speed, y: -Math.sin(a) * speed }
}
