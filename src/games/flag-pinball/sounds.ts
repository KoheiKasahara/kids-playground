import { createToneNodes, getSharedAudioContext, isSoundEnabled, playTone } from '../../audio/sound'

function activeContext() {
  return isSoundEnabled() ? getSharedAudioContext() : undefined
}

function glide(ctx: AudioContext, from: number, to: number, duration: number, volume: number) {
  const start = ctx.currentTime
  const { oscillator } = createToneNodes(ctx, from, start, duration, volume, 'triangle')
  oscillator.frequency.setValueAtTime(from, start)
  oscillator.frequency.exponentialRampToValueAtTime(to, start + duration * 0.8)
  oscillator.start(start)
  oscillator.stop(start + duration)
}

export function playLaunch() {
  const ctx = activeContext()
  if (!ctx) return
  glide(ctx, 164.81, 1046.5, 0.2, 0.12)
  playTone(ctx, 130.81, ctx.currentTime, 0.09, 0.13, 'sine')
  playTone(ctx, 1046.5, ctx.currentTime + 0.14, 0.16, 0.065, 'sine')
}

// 発音間隔は usePinballEngine が全障害物を通して制限する。
export function playHit(bumper: boolean, index: number) {
  const ctx = activeContext()
  if (!ctx) return
  const notes = [523.25, 587.33, 659.25, 784, 880]
  const note = notes[index % notes.length]
  if (bumper) glide(ctx, note, note / 4, 0.12, 0.095)
  playTone(ctx, bumper ? note : note * 2, ctx.currentTime, 0.1, bumper ? 0.075 : 0.045, 'sine')
}

export function playScore(score: number) {
  const ctx = activeContext()
  if (!ctx) return
  const notes = score >= 1000 ? [784, 1046.5, 1318.51, 1568] : score >= 300 ? [659.25, 880, 1046.5] : [523.25, 659.25]
  const now = ctx.currentTime
  notes.forEach((note, i) => {
    const start = now + i * 0.075
    playTone(ctx, note, start, i === notes.length - 1 ? 0.36 : 0.18, 0.12, 'sine')
    playTone(ctx, note / 2, start, 0.15, 0.075, 'triangle')
  })
}
