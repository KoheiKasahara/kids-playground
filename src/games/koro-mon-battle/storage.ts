// せってい・まえに えらんだ もの・かった しるしを ブラウザに ほぞんする。
// ほぞん できなくても（プライベートモードなど）あそべる。
import { MONSTERS, isDiceStyleId, isMonsterId, type DiceStyleId, type MonsterId } from './data'
import { CPU_LEVELS, isCpuLevel, type CpuLevel } from './cpu'

const KEY = 'koro-mon-battle:v1'

export type KoroSave = {
  easy: boolean
  level: CpuLevel
  monster: MonsterId | null
  diceStyle: DiceStyleId
  /** つよさごとに いちどでも かったか。 */
  wins: CpuLevel[]
  /** しんか させた ことの ある モンスター。 */
  evolved: MonsterId[]
}

export const DEFAULT_SAVE: KoroSave = { easy: true, level: 'easy', monster: null, diceStyle: 'antei', wins: [], evolved: [] }

export function parseSave(data: unknown): KoroSave {
  if (!data || typeof data !== 'object') return { ...DEFAULT_SAVE, wins: [], evolved: [] }
  const d = data as Record<string, unknown>
  const list = <T,>(v: unknown, ok: (x: unknown) => x is T, order: readonly T[]) =>
    Array.isArray(v) ? order.filter(x => v.some(y => ok(y) && y === x)) : []
  return {
    easy: typeof d.easy === 'boolean' ? d.easy : DEFAULT_SAVE.easy,
    level: isCpuLevel(d.level) ? d.level : DEFAULT_SAVE.level,
    monster: isMonsterId(d.monster) ? d.monster : null,
    diceStyle: isDiceStyleId(d.diceStyle) ? d.diceStyle : DEFAULT_SAVE.diceStyle,
    wins: list(d.wins, isCpuLevel, CPU_LEVELS),
    evolved: list(d.evolved, isMonsterId, MONSTERS.map(m => m.id)),
  }
}

export function readSave(): KoroSave {
  try {
    const raw = window.localStorage.getItem(KEY)
    return raw ? parseSave(JSON.parse(raw)) : parseSave(null)
  } catch {
    return parseSave(null)
  }
}

export function writeSave(save: KoroSave): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(save))
  } catch {
    // ほぞん できなくても その ばで あそべる。
  }
}
