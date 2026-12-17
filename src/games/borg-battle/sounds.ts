import { getSharedAudioContext, playTone } from '../../audio/sound'

const notes = {
  charge: [660, 880],
  dash: [220, 330, 550],
  hit: [145, 92],
  win: [523, 659, 784, 1046],
  end: [440, 330, 262],
}

export function borgSound(name: keyof typeof notes) {
  const ctx = getSharedAudioContext()
  if (!ctx) return
  const gap = name === 'win' || name === 'end' ? 0.12 : 0.055
  notes[name].forEach((hz, i) =>
    playTone(
      ctx,
      hz,
      ctx.currentTime + gap * i,
      gap * 1.8,
      name === 'hit' ? 0.26 : 0.21,
      name === 'hit' ? 'sawtooth' : 'triangle',
    ),
  )
}
