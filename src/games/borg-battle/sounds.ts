import { getSharedAudioContext, playNoiseBurst, playTone } from '../../audio/sound'

const notes = {
  charge: [660, 880],
  level: [784, 1046, 1318],
  dash: [220, 330, 550],
  special: [262, 392, 523, 784, 1046],
  hit: [145, 92],
  smash: [196, 110, 73],
  ko: [880, 660, 440, 220],
  win: [523, 659, 784, 1046],
  end: [440, 330, 262],
}

// rev はタイヤをこする音。ためた量 level（0〜1）で音が高くなる。
export function borgSound(name: keyof typeof notes | 'rev', level = 0) {
  const ctx = getSharedAudioContext()
  if (!ctx) return
  const now = ctx.currentTime
  if (name === 'rev') {
    playTone(ctx, 150 + level * 420, now, 0.07, 0.12, 'sawtooth')
    playNoiseBurst(ctx, now, 0.06, 0.08, 'bandpass', 1800 + level * 2400)
    return
  }
  const slow = name === 'win' || name === 'end' || name === 'ko'
  const gap = slow ? 0.11 : name === 'special' ? 0.042 : 0.055
  const loud = name === 'hit' || name === 'smash'
  notes[name].forEach((hz, i) =>
    playTone(ctx, hz, now + gap * i, gap * 1.85, loud ? 0.24 : 0.2, loud ? 'sawtooth' : 'triangle'),
  )
  if (name === 'dash') {
    playNoiseBurst(ctx, now, 0.14, 0.14, 'bandpass', 1400)
  }
  if (name === 'special') {
    playNoiseBurst(ctx, now, 0.22, 0.18, 'bandpass', 2400)
    playTone(ctx, 1318, now + gap * 4, 0.24, 0.14, 'sine')
  }
  if (name === 'smash') {
    playTone(ctx, 62, now, 0.26, 0.2, 'sine')
    playNoiseBurst(ctx, now, 0.34, 0.28, 'lowpass', 1500)
  }
  if (name === 'hit') playNoiseBurst(ctx, now, 0.12, 0.16, 'lowpass', 2200)
  if (name === 'ko') {
    playNoiseBurst(ctx, now, 0.35, 0.22, 'lowpass', 900)
  }
  if (name === 'win') {
    playTone(ctx, 1568, now + gap * 3.5, 0.36, 0.14, 'sine')
  }
}
