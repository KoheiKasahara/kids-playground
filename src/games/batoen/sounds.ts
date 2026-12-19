import { getSharedAudioContext, isSoundEnabled, playNoiseBurst, playTone } from '../../audio/sound'

export type BatoenSound =
  | 'pick' | 'start' | 'roll' | 'face' | 'attack' | 'heal' | 'guard' | 'transform' | 'win' | 'lose'
  | 'critical' | 'poison' | 'sleep' | 'reflect' | 'charge' | 'again' | 'reverse' | 'awaken' | 'stand' | 'eraser'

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
  critical: [880, 1174.66, 235, 128],
  poison: [311.13, 277.18, 233.08],
  sleep: [659.25, 523.25, 392],
  reflect: [987.77, 1318.51, 987.77],
  charge: [261.63, 329.63, 392, 523.25],
  again: [523.25, 659.25, 523.25, 659.25],
  eraser: [880, 1174.66],
  reverse: [659.25, 523.25, 392, 523.25, 659.25],
  awaken: [392, 493.88, 587.33, 783.99, 987.77],
  stand: [523.25, 659.25, 783.99, 1046.5, 1318.51, 235, 128],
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
  if (sound === 'critical') playNoiseBurst(context, start + .16, .16, .26, 'lowpass', 1200)
  if (sound === 'stand') playNoiseBurst(context, start + .41, .18, .26, 'lowpass', 1200)
}
