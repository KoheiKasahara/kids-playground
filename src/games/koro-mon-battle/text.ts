// ワザの こうかや むきを ことばに する。
import { ORIENTATION_LABEL, type Effect, type Move } from './data'

export function effectText(e: Effect) {
  switch (e.kind) {
    case 'plus': return `ダメージ+${e.value}`
    case 'heal': return `HPを ${e.value} かいふく`
    case 'guard': return `つぎに うける ダメージ-${e.value}`
    case 'recoil': return `じぶんも ${e.value} ダメージ`
  }
}

/** よこ（ひだり）・よこ（みぎ）は「よこ」に まとめる。 */
export function orientationText(move: Move) {
  const labels = move.orientations.map(o => o === 'yokoL' || o === 'yokoR' ? 'よこ' : ORIENTATION_LABEL[o])
  return [...new Set(labels)].join('・')
}
