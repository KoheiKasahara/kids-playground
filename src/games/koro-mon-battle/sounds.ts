import { getSharedAudioContext, getSoundOutput, isSoundEnabled } from '../../audio/sound'

// 音声ファイルを つかわず、Web Audio で むかしの ゲーム機 ふうの こうかおんを その場で つくる。

const NOTE: Record<string, number> = { C: -9, 'C#': -8, D: -7, 'D#': -6, E: -5, F: -4, 'F#': -3, G: -2, 'G#': -1, A: 0, 'A#': 1, B: 2 }

/** 'C5' → 周波数。 */
export function freq(name: string) {
  const m = /^([A-G]#?)(\d)$/.exec(name)
  if (!m) return 0
  return 440 * Math.pow(2, (NOTE[m[1]] + (Number(m[2]) - 4) * 12) / 12)
}

const pulseCache = new WeakMap<AudioContext, PeriodicWave>()
/** 25% の パルス波。 */
function pulseWave(ctx: AudioContext) {
  let wave = pulseCache.get(ctx)
  if (!wave) {
    const n = 32
    const real = new Float32Array(n), imag = new Float32Array(n)
    for (let k = 1; k < n; k++) imag[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * .25)
    wave = ctx.createPeriodicWave(real, imag)
    pulseCache.set(ctx, wave)
  }
  return wave
}

type Voice = 'pulse' | 'triangle' | 'sine' | 'square'

function tone(ctx: AudioContext, f: number, start: number, dur: number, vol: number, voice: Voice) {
  if (!f) return
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  if (voice === 'pulse') osc.setPeriodicWave(pulseWave(ctx))
  else osc.type = voice
  osc.frequency.setValueAtTime(f, start)
  gain.gain.setValueAtTime(0, start)
  gain.gain.linearRampToValueAtTime(vol, start + .006)
  gain.gain.setValueAtTime(vol * .8, start + Math.max(.01, dur - .04))
  gain.gain.linearRampToValueAtTime(0, start + dur)
  osc.connect(gain).connect(getSoundOutput(ctx))
  osc.start(start)
  osc.stop(start + dur + .02)
}

function slide(ctx: AudioContext, from: number, to: number, start: number, dur: number, vol: number, voice: Voice) {
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  if (voice === 'pulse') osc.setPeriodicWave(pulseWave(ctx))
  else osc.type = voice
  osc.frequency.setValueAtTime(from, start)
  osc.frequency.exponentialRampToValueAtTime(to, start + dur)
  gain.gain.setValueAtTime(vol, start)
  gain.gain.exponentialRampToValueAtTime(.001, start + dur)
  osc.connect(gain).connect(getSoundOutput(ctx))
  osc.start(start)
  osc.stop(start + dur + .02)
}

const noiseCache = new WeakMap<AudioContext, AudioBuffer>()
function noise(ctx: AudioContext, start: number, dur: number, vol: number, filter: BiquadFilterType, hz: number) {
  let buffer = noiseCache.get(ctx)
  if (!buffer) {
    buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * .5), ctx.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    noiseCache.set(ctx, buffer)
  }
  const src = ctx.createBufferSource()
  src.buffer = buffer
  const f = ctx.createBiquadFilter()
  f.type = filter
  f.frequency.value = hz
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(vol, start)
  gain.gain.exponentialRampToValueAtTime(.001, start + dur)
  src.connect(f).connect(gain).connect(getSoundOutput(ctx))
  src.start(start)
  src.stop(start + dur + .02)
}

function sfx() {
  if (!isSoundEnabled()) return undefined
  return getSharedAudioContext()
}

function notes(ctx: AudioContext, list: readonly (readonly [string, number, number])[], step: number, vol: number, voice: Voice = 'pulse') {
  const t = ctx.currentTime
  for (const [n, at, len] of list) tone(ctx, freq(n), t + at * step, len * step, vol, voice)
}

/** ボタンの「ピッ」。 */
export function playSelect() {
  const ctx = sfx()
  if (!ctx) return
  notes(ctx, [['A5', 0, 1], ['E6', 1, 1.4]], .05, .07)
}

/** ダイスが とびだす「シュッ」。 */
export function playThrow() {
  const ctx = sfx()
  if (!ctx) return
  const t = ctx.currentTime
  noise(ctx, t, .22, .09, 'bandpass', 2400)
  slide(ctx, 220, 880, t, .2, .06, 'triangle')
}

/** くうちゅうで まわる「カラッ」。くりかえし ならす。 */
export function playSpinTick(step: number) {
  const ctx = sfx()
  if (!ctx) return
  const t = ctx.currentTime
  noise(ctx, t, .05, .14, 'bandpass', 3200 + (step % 3) * 500)
  tone(ctx, freq(step % 2 ? 'E6' : 'C6'), t, .03, .03, 'square')
}

/** タップで とめた「カッ」。 */
export function playStop() {
  const ctx = sfx()
  if (!ctx) return
  const t = ctx.currentTime
  tone(ctx, freq('E6'), t, .05, .06, 'square')
  noise(ctx, t, .05, .07, 'highpass', 3000)
}

/** ダイスが はねて おちる「コトン」。 */
export function playBounce(strength: number) {
  const ctx = sfx()
  if (!ctx) return
  const t = ctx.currentTime
  const v = Math.max(.25, Math.min(1, strength))
  slide(ctx, 240, 90, t, .08, .14 * v, 'sine')
  noise(ctx, t, .05, .06 * v, 'lowpass', 1600)
}

/** 出目が きまった「ドン！」。 */
export function playDon() {
  const ctx = sfx()
  if (!ctx) return
  const t = ctx.currentTime
  slide(ctx, 160, 45, t, .3, .26, 'sine')
  noise(ctx, t, .18, .12, 'lowpass', 900)
  tone(ctx, freq('C5'), t + .02, .1, .05, 'pulse')
  tone(ctx, freq('G5'), t + .1, .16, .05, 'pulse')
}

/** ワザが きまった。 */
export function playSuccess() {
  const ctx = sfx()
  if (!ctx) return
  notes(ctx, [['C5', 0, 1], ['E5', 1, 1], ['G5', 2, 1], ['C6', 3, 3]], .07, .065)
  notes(ctx, [['C3', 0, 3], ['G3', 3, 3]], .07, .1, 'triangle')
}

/** ざんねん「ぷぇ〜」。 */
export function playMiss() {
  const ctx = sfx()
  if (!ctx) return
  const t = ctx.currentTime
  slide(ctx, 480, 170, t, .45, .07, 'square')
  tone(ctx, freq('C3'), t + .1, .3, .08, 'triangle')
}

/** ダメージ。big なら こうかばつぐん。 */
export function playHit(big = false) {
  const ctx = sfx()
  if (!ctx) return
  const t = ctx.currentTime
  noise(ctx, t, big ? .32 : .2, big ? .16 : .12, 'lowpass', big ? 2600 : 1800)
  slide(ctx, big ? 520 : 380, 70, t, big ? .3 : .2, .12, 'square')
  if (big) notes(ctx, [['G5', 3, 1], ['D6', 4, 2]], .06, .05)
}

/** かいふく「ぴろりん」。 */
export function playHeal() {
  const ctx = sfx()
  if (!ctx) return
  notes(ctx, [['C6', 0, 1], ['E6', 1, 1], ['G6', 2, 1], ['C7', 3, 2]], .06, .045, 'triangle')
}

/** ガード「キン」。 */
export function playGuard() {
  const ctx = sfx()
  if (!ctx) return
  notes(ctx, [['B5', 0, 1], ['B6', 1, 3]], .05, .045, 'square')
}

/** しんかダイスを ふる まえの「ぴろぴろ」。 */
export function playEvolveCharge() {
  const ctx = sfx()
  if (!ctx) return
  notes(ctx, [['C5', 0, 1], ['D5', 1, 1], ['E5', 2, 1], ['F#5', 3, 1], ['G#5', 4, 1], ['A#5', 5, 1], ['C6', 6, 2]], .05, .05)
}

/** しんか せいこう！ */
export function playEvolve() {
  const ctx = sfx()
  if (!ctx) return
  notes(ctx, [['G4', 0, 1], ['C5', 1, 1], ['E5', 2, 1], ['G5', 3, 1], ['C6', 4, 2], ['E6', 6, 1], ['G6', 7, 5]], .08, .065)
  notes(ctx, [['C3', 0, 4], ['G3', 4, 4], ['C4', 8, 4]], .08, .1, 'triangle')
}

/** かった！ */
export function playWin() {
  const ctx = sfx()
  if (!ctx) return
  notes(ctx, [['C5', 0, 1], ['C5', 1, 1], ['C5', 2, 1], ['C5', 3, 2], ['G#4', 5, 2], ['A#4', 7, 2], ['C5', 9, 1], ['A#4', 10, 1], ['C5', 11, 5]], .085, .065)
  notes(ctx, [['C3', 0, 5], ['G#2', 5, 2], ['A#2', 7, 2], ['C3', 9, 7]], .085, .1, 'triangle')
}

/** まけちゃった。 */
export function playLose() {
  const ctx = sfx()
  if (!ctx) return
  notes(ctx, [['G4', 0, 2], ['F#4', 2, 2], ['F4', 4, 2], ['E4', 6, 6]], .1, .06)
  notes(ctx, [['C3', 0, 6], ['C3', 6, 6]], .1, .08, 'triangle')
}
