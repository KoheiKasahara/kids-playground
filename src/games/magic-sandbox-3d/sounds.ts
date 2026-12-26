import { getSharedAudioContext, playNoiseBurst, playTone } from '../../audio/sound'

export function pop() {
  const ctx = getSharedAudioContext()
  if (ctx) playTone(ctx, 680, ctx.currentTime, 0.13, 0.18, 'sine')
}

export function trickle() {
  const ctx = getSharedAudioContext()
  if (ctx) playNoiseBurst(ctx, ctx.currentTime, 0.19, 0.085, 'bandpass', 4400)
}
