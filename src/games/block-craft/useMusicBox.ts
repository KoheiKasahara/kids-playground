import { useCallback, useEffect, useEffectEvent, useState } from 'react'
import { isNoteCode, tunedPitch, type NotePitches } from './notePitches'
import { noteInstrument, playNote } from './sounds'
import type { Position, World } from './world'

export const MUSIC_BEAT_MS = 420
const DIRECTIONS = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const

/** Each row starts at the box. A single empty cell is a rest. Two end that row. */
export function readMusicRows(world: World, box: Position): Position[][] {
  const beats: Position[][] = []
  for (const [dx, dz] of DIRECTIONS) {
    let gap = false
    for (let distance = 1; distance < world.size; distance++) {
      const at = { x: box.x + dx * distance, y: box.y, z: box.z + dz * distance }
      const code = world.codeAt(at.x, at.y, at.z)
      if (!isNoteCode(code)) {
        if (code || gap) break
        gap = true
        continue
      }
      gap = false
      while (beats.length < distance) beats.push([])
      beats[distance - 1].push(at)
    }
  }
  return beats
}

type Performance = { world: World; box: Position; beats: Position[][]; step: number }

export function useMusicBox(world: World, pitches: NotePitches | undefined, sparkle: (at: Position) => void) {
  const [performance, setPerformance] = useState<Performance | null>(null)
  const stop = useCallback(() => setPerformance(null), [])
  const strike = useCallback((notes: Position[]) => {
    const sounding = new Set<string>()
    for (const at of notes) {
      if (!isNoteCode(world.codeAt(at.x, at.y, at.z))) continue
      const instrument = noteInstrument(world, at), pitch = tunedPitch(world, at, pitches)
      const voice = `${instrument}/${pitch}`
      if (!sounding.has(voice)) playNote(pitch, instrument)
      sounding.add(voice)
      sparkle(at)
    }
  }, [world, pitches, sparkle])

  const toggle = useCallback((box: Position) => {
    if (performance?.world === world && world.index(performance.box) === world.index(box)) { stop(); return true }
    const beats = readMusicRows(world, box)
    if (!beats.length) { stop(); return false }
    strike(beats[0])
    setPerformance({ world, box, beats, step: 0 })
    return true
  }, [world, performance, strike, stop])

  const advance = useEffectEvent((current: Performance) => {
    if (performance !== current) return
    const step = current.step + 1
    if (current.world !== world || world.materialAt(current.box) !== 'musicbox' || step >= current.beats.length) {
      stop()
      return
    }
    strike(current.beats[step])
    setPerformance({ ...current, step })
  })
  useEffect(() => {
    if (!performance) return
    const timer = setTimeout(() => advance(performance), MUSIC_BEAT_MS)
    return () => clearTimeout(timer)
  }, [performance])
  useEffect(() => {
    const hide = () => { if (document.hidden) stop() }
    window.addEventListener('blur', stop)
    document.addEventListener('visibilitychange', hide)
    return () => { window.removeEventListener('blur', stop); document.removeEventListener('visibilitychange', hide) }
  }, [stop])

  return { performance, toggle, stop }
}
