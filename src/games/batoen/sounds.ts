import { getSharedAudioContext, isSoundEnabled, playNoiseBurst, playTone } from '../../audio/sound'

export type BatoenSound =
  | 'pick' | 'start' | 'roll' | 'face' | 'attack' | 'heal' | 'guard' | 'transform' | 'win' | 'lose'

const tones: Record<BatoenSound, readonly number[]> = {
  pick: [440],
  start: [392, 523.25, 659.25],
  roll: [180, 235, 295, 205],
  face: [523.25, 783.99],
  attack: [235, 128],
  heal: [587.33, 783.99, 880],
  guard: [698.46, 523.25],
  transform: [293.66, 440, 587.33, 880],
  win: [523.25, 659.25, 783.99, 1046.5],
  lose: [392, 329.63, 261.63],
}

export function playBatoenSound(sound: BatoenSound) {
  if (!isSoundEnabled()) return
  const context = getSharedAudioContext()
  if (!context) return
  const start = context.currentTime
  tones[sound].forEach((frequency, index) => {
    const rolling = sound === 'roll'
    playTone(context, frequency, start + index * (rolling ? .085 : .082),
      rolling ? .063 : .16, rolling ? .22 : .19, 'triangle')
  })
  if (sound === 'attack') playNoiseBurst(context, start, .12, .24, 'lowpass', 950)
}
