import { materialCode, type Changes, type Position, type World } from './world'

const SYLLABLES = ['ド', 'ド♯', 'レ', 'レ♯', 'ミ', 'ファ', 'ファ♯', 'ソ', 'ソ♯', 'ラ', 'ラ♯', 'シ'] as const
const HEIGHT_SCALE = [12, 14, 16, 17, 19, 21, 23, 24] as const
export const HIGHEST_NOTE = 24
export const noteName = (pitch: number) => SYLLABLES[pitch % 12]
export const noteLabel = (pitch: number) => `${pitch === HIGHEST_NOTE ? 'いちばん たかい' : pitch < 12 ? 'ひくい' : 'たかい'} ${noteName(pitch)}`
export const noteStep = (y: number) => HEIGHT_SCALE[((y - 1) % 8 + 8) % 8]
export type NotePitches = Readonly<Record<number, number>>
export const tunedPitch = (world: World, at: Position, pitches?: NotePitches) => pitches?.[world.index(at)] ?? noteStep(at.y)
export const isNoteCode = (code: number) => code === materialCode('note') || code === materialCode('note_on')

export function pruneNotePitches(world: World, changes: Changes, pitches?: NotePitches): NotePitches | undefined {
  if (!pitches) return
  let remaining: Record<number, number> | undefined
  for (const change of changes) {
    if (!isNoteCode(change.before) || isNoteCode(change.after)) continue
    const index = world.index(change)
    if (pitches[index] === undefined) continue
    remaining ??= { ...pitches }
    delete remaining[index]
  }
  return remaining ?? pitches
}

export function readNotePitches(raw: unknown, world: World): NotePitches | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return
  const pitches: Record<number, number> = {}
  for (const [key, pitch] of Object.entries(raw)) {
    const index = Number(key)
    if (String(index) === key && Number.isInteger(index) && isNoteCode(world.codeAtIndex(index))
      && typeof pitch === 'number' && Number.isInteger(pitch) && pitch >= 0 && pitch <= HIGHEST_NOTE) pitches[index] = pitch
  }
  return Object.keys(pitches).length ? pitches : undefined
}
