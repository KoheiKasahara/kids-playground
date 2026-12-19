import { getSharedAudioContext, isSoundEnabled, playNoiseBurst, playTone } from '../../audio/sound'

// まちづくりの こうかおん。おんせい ファイルは つかわず、Web Audio で その ばで つくる。

export type TownSound = 'bell' | 'surf' | 'select' | 'build' | 'road' | 'water' | 'erase' | 'undo' | 'grow' | 'view' | 'ride' | 'drum' | 'drumRim' | 'melody' | 'slowMelody' | 'pianoC' | 'pianoD' | 'pianoE' | 'pianoF' | 'pianoG' | 'pianoA' | 'pianoB' | 'pianoHighC'

type Phrase = { notes: readonly number[]; gap: number; duration: number; volume: number; type: OscillatorType }

function pianoNote(frequency: number): Phrase {
  return { notes: [frequency], gap: 0, duration: 0.28, volume: 0.13, type: 'triangle' }
}

export const demoKeys = ['pianoC', 'pianoE', 'pianoG', 'pianoF', 'pianoE', 'pianoC'] as const
export const demoGaps = { melody: 0.16, slowMelody: 0.32 } as const

const pianoPhrases = {
  pianoC: pianoNote(523),
  pianoD: pianoNote(587),
  pianoE: pianoNote(659),
  pianoF: pianoNote(698),
  pianoG: pianoNote(784),
  pianoA: pianoNote(880),
  pianoB: pianoNote(988),
  pianoHighC: pianoNote(1047),
}

function demoPhrase(kind: keyof typeof demoGaps): Phrase {
  return { notes: demoKeys.map((key) => pianoPhrases[key].notes[0]), gap: demoGaps[kind], duration: demoGaps[kind] * 0.9375, volume: 0.13, type: 'triangle' }
}

const PHRASES: Record<Exclude<TownSound, 'surf'>, Phrase> = {
  ...pianoPhrases,
  drumRim: { notes: [940, 680], gap: 0.007, duration: 0.045, volume: 0.095, type: 'triangle' },
  bell: { notes: [698, 1399, 1878], gap: 0, duration: 0.72, volume: 0.065, type: 'sine' },
  drum: { notes: [146, 92], gap: 0.018, duration: 0.12, volume: 0.16, type: 'sine' },
  melody: demoPhrase('melody'),
  slowMelody: demoPhrase('slowMelody'),
  select: { notes: [988], gap: 0, duration: 0.08, volume: 0.12, type: 'triangle' },
  build: { notes: [523, 784], gap: 0.08, duration: 0.16, volume: 0.16, type: 'triangle' },
  road: { notes: [392, 523], gap: 0.05, duration: 0.11, volume: 0.15, type: 'triangle' },
  water: { notes: [880, 1175], gap: 0.06, duration: 0.12, volume: 0.13, type: 'sine' },
  erase: { notes: [392, 262], gap: 0.07, duration: 0.14, volume: 0.15, type: 'triangle' },
  undo: { notes: [659, 494], gap: 0.07, duration: 0.12, volume: 0.13, type: 'triangle' },
  grow: { notes: [523, 659, 784, 1047, 784, 1047], gap: 0.11, duration: 0.22, volume: 0.16, type: 'triangle' },
  // 3D で みる ときの ふわっと あがる おとと、のりものに のる ときの ぷっぷー。
  view: { notes: [392, 523, 659, 784], gap: 0.07, duration: 0.16, volume: 0.15, type: 'triangle' },
  ride: { notes: [659, 659, 523], gap: 0.13, duration: 0.1, volume: 0.15, type: 'triangle' },
}

export function playTownSound(kind: TownSound): void {
  if (!isSoundEnabled()) return
  try {
    const ctx = getSharedAudioContext()
    if (!ctx) return
    if (kind === 'surf') {
      const start = ctx.currentTime
      const swell = [0.05, 0.09, 0.14, 0.18, 0.14, 0.09, 0.05]
      swell.forEach((volume, index) => {
        playNoiseBurst(ctx, start + index * 0.13, 0.2, volume, 'lowpass', 650 + volume * 5000)
      })
      return
    }
    const phrase = PHRASES[kind]
    phrase.notes.forEach((note, index) => {
      playTone(ctx, note, ctx.currentTime + index * phrase.gap, phrase.duration, phrase.volume, phrase.type)
    })
  } catch {
    // おとが でなくても、たてものの うごきで あそべる。
  }
}
