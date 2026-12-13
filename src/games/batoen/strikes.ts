import type { Battle, Seat } from './battle'

/**
 * こうげきの 線。`return` は はねかえしで こうげきした側へ もどる 線。
 * 色・時間の ずらし方は 画面側で きめる。
 */
export type Strike = { from: Seat; to: Seat; kind: 'hit' | 'blocked' | 'reflected' | 'return' }

/** いまの こうかで、だれが だれを こうげきしたか。こうげき以外は 空。 */
export function strikesOf(battle: Battle): readonly Strike[] {
  const { phase, turn } = battle
  if (phase.kind !== 'effect') return []
  const { move, impacts, status } = phase.effect
  if (status || move.kind !== 'attack') return []
  const forward: Strike[] = []
  const back: Strike[] = []
  for (const impact of impacts) {
    if (impact.seat === turn) continue
    if (impact.reflected) {
      forward.push({ from: turn, to: impact.seat, kind: 'reflected' })
      back.push({ from: impact.seat, to: turn, kind: 'return' })
    } else {
      forward.push({ from: turn, to: impact.seat, kind: impact.delta === 0 && impact.blocked > 0 ? 'blocked' : 'hit' })
    }
  }
  return [...forward, ...back]
}
