import { COLS, DIRS, ROWS, type Town } from '../town'
import { stepVehicle, syncVehicles, vehiclePose, type Random, type Vehicle } from '../vehicles'
import type { Point } from './townLayout'

// 3D で くるま・でんしゃを なめらかに はしらせる みち。
// 2D と おなじ vehicles.ts で 1マスずつ すすめ、とおった 3つの いちを 2じ ベジェで つないで かどを まるく まがる。
// えがく いちは しらべた いちより 1マス おくれるが、みる だけ なので かまわない。

export type Track = {
  /** つぎに すすむ ときの もとに なる、いちばん さきの じょうたい。 */
  readonly lead: Vehicle
  readonly p0: Point
  readonly p1: Point
  readonly p2: Point
}

export type TrackPose = { x: number; z: number; heading: number }

function pointOf(vehicle: Vehicle): Point {
  const pose = vehiclePose(vehicle)
  return { x: pose.x - COLS / 2, z: pose.y - ROWS / 2 }
}

/** (dx, dz) へ すすむ ときの y じくの かいてん（のりものの まえは ローカルの -z）。 */
export function headingOf(dx: number, dz: number): number {
  return Math.atan2(-dx, -dz)
}

/** みち・せんろに くるま・でんしゃを だす（だいすうは 2D と おなじ きまり）。 */
export function startTracks(town: Town, random: Random): Track[] {
  return syncVehicles(town, [], random).map((vehicle) => {
    const p1 = pointOf(vehicle)
    const lead = stepVehicle(town, vehicle, random)
    return { lead, p0: p1, p1, p2: pointOf(lead) }
  })
}

/** みんな 1マス すすめる。 */
export function advanceTracks(town: Town, tracks: readonly Track[], random: Random): Track[] {
  return tracks.map((track) => {
    const lead = stepVehicle(town, track.lead, random)
    return { lead, p0: track.p1, p1: track.p2, p2: pointOf(lead) }
  })
}

/** t（0〜1）の ときの いちと むきを out に かく（まいフレームの オブジェクト せいせいを ふせぐ）。 */
export function trackPoseInto(track: Track, t: number, out: TrackPose): TrackPose {
  const ax = (track.p0.x + track.p1.x) * 0.5
  const az = (track.p0.z + track.p1.z) * 0.5
  const cx = track.p1.x
  const cz = track.p1.z
  const bx = (track.p1.x + track.p2.x) * 0.5
  const bz = (track.p1.z + track.p2.z) * 0.5
  const u = 1 - t
  out.x = u * u * ax + 2 * u * t * cx + t * t * bx
  out.z = u * u * az + 2 * u * t * cz + t * t * bz
  let dx = 2 * u * (cx - ax) + 2 * t * (bx - cx)
  let dz = 2 * u * (cz - az) + 2 * t * (bz - cz)
  if (Math.hypot(dx, dz) < 1e-6) {
    dx = bx - ax
    dz = bz - az
  }
  if (Math.hypot(dx, dz) < 1e-6) [dx, dz] = DIRS[track.lead.dir]
  out.heading = headingOf(dx, dz)
  return out
}

/** t（0〜1）の ときの いちと むき。t=1 の いちは つぎの t=0 の いちと おなじ。 */
export function trackPose(track: Track, t: number): TrackPose {
  return trackPoseInto(track, t, { x: 0, z: 0, heading: 0 })
}
