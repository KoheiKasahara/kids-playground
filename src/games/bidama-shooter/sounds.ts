import { getSharedAudioContext, getSoundOutput, isSoundEnabled, playTone } from '../../audio/sound'
import type { Material } from './world'

// 音声ファイルを ふやさず、Web Audio で その場で つくる みじかい こうかおん。

let noiseCache: { ctx: AudioContext; buffer: AudioBuffer } | undefined
function noiseBuffer(ctx: AudioContext) {
  if (noiseCache?.ctx !== ctx) {
    const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    noiseCache = { ctx, buffer }
  }
  return noiseCache.buffer
}

function noise(ctx: AudioContext, start: number, duration: number, volume: number, filter: number, type: BiquadFilterType = 'lowpass') {
  const source = ctx.createBufferSource()
  source.buffer = noiseBuffer(ctx)
  const biquad = ctx.createBiquadFilter()
  biquad.type = type
  biquad.frequency.value = filter
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(volume, start)
  gain.gain.exponentialRampToValueAtTime(.001, start + duration)
  source.connect(biquad).connect(gain).connect(getSoundOutput(ctx))
  source.start(start, Math.random() * (1 - duration))
  source.stop(start + duration)
}

function slide(ctx: AudioContext, from: number, to: number, start: number, duration: number, volume: number, type: OscillatorType) {
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(from, start)
  osc.frequency.exponentialRampToValueAtTime(to, start + duration)
  gain.gain.setValueAtTime(0, start)
  gain.gain.linearRampToValueAtTime(volume, start + .015)
  gain.gain.exponentialRampToValueAtTime(.001, start + duration)
  osc.connect(gain).connect(getSoundOutput(ctx))
  osc.start(start)
  osc.stop(start + duration)
}

function context() {
  if (!isSoundEnabled()) return undefined
  return getSharedAudioContext()
}

/** れんしゃゲージが いっぱいに なった「フィーバー」の「キラーン」。 */
export function playFeverSound() {
  const ctx = context()
  if (!ctx) return
  const now = ctx.currentTime
  playTone(ctx, 1319, now, .12, .07, 'triangle')
  playTone(ctx, 1760, now + .06, .12, .06, 'triangle')
  playTone(ctx, 2637, now + .12, .2, .05, 'sine')
}

/** ビーだまが とびだす「ポンッ」。れんしゃが つづくほど たかく つよく なる。 */
export function playShootSound(power = 0) {
  const ctx = context()
  if (!ctx) return
  const now = ctx.currentTime
  slide(ctx, 480 + power * 320, 190, now, .12, .11, 'sine')
  noise(ctx, now, .06, .06 + power * .06, 1800, 'bandpass')
}

/** ぶつかった 音。ざいりょうで ちがう 音に する。 */
export function playHitSound(material: Material, strength: number) {
  const ctx = context()
  if (!ctx) return
  const now = ctx.currentTime
  const v = .04 + strength * .1
  if (material === 'bottle') { playTone(ctx, 1568, now, .12, v * .7, 'triangle'); playTone(ctx, 2093, now + .02, .14, v * .4, 'sine') }
  else if (material === 'can') { playTone(ctx, 880, now, .14, v * .6, 'square'); playTone(ctx, 1245, now, .16, v * .35, 'triangle') }
  else if (material === 'duck') slide(ctx, 900, 1300, now, .12, v * .8, 'square')
  else if (material === 'wood') { noise(ctx, now, .08, v, 1400); playTone(ctx, 260, now, .07, v * .8, 'triangle') }
  else noise(ctx, now, .1, v * .8, 700)
}

/** まとが たおれた「チーン」。 */
export function playDownSound() {
  const ctx = context()
  if (!ctx) return
  const now = ctx.currentTime
  playTone(ctx, 1047, now, .3, .08, 'triangle')
  playTone(ctx, 1568, now + .06, .3, .05, 'sine')
}

/** クリアの ファンファーレ。 */
export function playClearSound() {
  const ctx = context()
  if (!ctx) return
  const now = ctx.currentTime
  const notes = [659, 784, 988, 1319, 988, 1319]
  const times = [0, .12, .24, .36, .52, .62]
  notes.forEach((n, i) => { playTone(ctx, n, now + times[i], .2, .08, 'triangle'); playTone(ctx, n / 2, now + times[i], .2, .04, 'sine') })
}

export function playFailSound() {
  const ctx = context()
  if (!ctx) return
  const now = ctx.currentTime
  slide(ctx, 440, 330, now, .25, .07, 'triangle')
  slide(ctx, 330, 247, now + .25, .35, .07, 'triangle')
}
