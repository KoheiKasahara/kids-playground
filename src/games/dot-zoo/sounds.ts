import { getSharedAudioContext, getSoundOutput, isSoundEnabled } from '../../audio/sound'
import type { SpeciesId } from './data'

// 音声ファイルを つかわず、Web Audio で SFC ふうの こうかおん と BGM を その場で つくる。
// メロディは このゲームの ための オリジナル。

const NOTE: Record<string, number> = { C: -9, 'C#': -8, D: -7, 'D#': -6, Eb: -6, E: -5, F: -4, 'F#': -3, G: -2, 'G#': -1, Ab: -1, A: 0, 'A#': 1, Bb: 1, B: 2 }

/** 'C5' → 周波数。 */
export function freq(name: string) {
  const m = /^([A-G](?:#|b)?)(\d)$/.exec(name)
  if (!m) return 0
  return 440 * Math.pow(2, (NOTE[m[1]] + (Number(m[2]) - 4) * 12) / 12)
}

const pulseCache = new WeakMap<AudioContext, PeriodicWave>()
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

type Voice = 'pulse' | 'triangle' | 'sine' | 'square' | 'sawtooth'

function tone(ctx: AudioContext, dest: AudioNode, f: number, start: number, dur: number, vol: number, voice: Voice, release = .06, bend = 1) {
  if (!f) return
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  if (voice === 'pulse') osc.setPeriodicWave(pulseWave(ctx))
  else osc.type = voice
  osc.frequency.setValueAtTime(f, start)
  if (bend !== 1) osc.frequency.exponentialRampToValueAtTime(f * bend, start + dur)
  gain.gain.setValueAtTime(0, start)
  gain.gain.linearRampToValueAtTime(vol, start + .008)
  gain.gain.setValueAtTime(vol * .8, start + Math.max(.01, dur - release))
  gain.gain.linearRampToValueAtTime(0, start + dur)
  osc.connect(gain).connect(dest)
  osc.start(start)
  osc.stop(start + dur + .02)
}

function noise(ctx: AudioContext, start: number, dur: number, vol: number, cutoff: number) {
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur))
  const buf = ctx.createBuffer(1, len, ctx.sampleRate)
  const data = buf.getChannelData(0)
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len)
  const src = ctx.createBufferSource()
  src.buffer = buf
  const filter = ctx.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.value = cutoff
  const gain = ctx.createGain()
  gain.gain.value = vol
  src.connect(filter).connect(gain).connect(getSoundOutput(ctx))
  src.start(start)
}

function sfx() {
  if (!isSoundEnabled()) return undefined
  return getSharedAudioContext()
}

/** おいた「ポン♪」。 */
export function playPlaceSound() {
  const ctx = sfx()
  if (!ctx) return
  const t = ctx.currentTime
  tone(ctx, getSoundOutput(ctx), 380, t, .1, .1, 'sine', .05, 2.2)
  ;['G5', 'C6'].forEach((n, i) => tone(ctx, getSoundOutput(ctx), freq(n), t + .06 + i * .06, .1, .05, 'pulse'))
}

/** かたづけた「シュッ」。 */
export function playRemoveSound() {
  const ctx = sfx()
  if (!ctx) return
  const t = ctx.currentTime
  noise(ctx, t, .18, .12, 2400)
  tone(ctx, getSoundOutput(ctx), 700, t, .14, .05, 'triangle', .05, .4)
}

/** だめ「ブブッ」。 */
export function playNoSound() {
  const ctx = sfx()
  if (!ctx) return
  const t = ctx.currentTime
  tone(ctx, getSoundOutput(ctx), 150, t, .08, .06, 'square')
  tone(ctx, getSoundOutput(ctx), 150, t + .11, .1, .06, 'square')
}

/** タップ「ピッ」。 */
export function playCicadaCall() {
  const ctx = sfx()
  if (!ctx) return
  const output = getSoundOutput(ctx)
  for (let i = 0; i < 3; i++) {
    tone(ctx, output, 1850, ctx.currentTime + i * .15, .13, .018, 'sawtooth', .035, 1.12)
  }
}

export function playSparrowChirp() {
  const ctx = sfx()
  if (!ctx) return
  const output = getSoundOutput(ctx)
  tone(ctx, output, 2250, ctx.currentTime, .075, .03, 'sine', .01, 1.32)
  tone(ctx, output, 2700, ctx.currentTime + .11, .095, .025, 'sine', .01, .75)
}

export function playWoodpeckerDrum() {
  const ctx = sfx()
  if (!ctx) return
  const output = getSoundOutput(ctx)
  for (let i = 0; i < 5; i++) {
    tone(ctx, output, 720, ctx.currentTime + i * .052, .027, .055 - i * .006, 'triangle', .002, .45)
  }
}

export function playWhiteEyeSong() {
  const ctx = sfx()
  if (!ctx) return
  const t = ctx.currentTime
  const output = getSoundOutput(ctx)
  tone(ctx, output, 1900, t, .09, .025, 'sine', .035, 1.35)
  tone(ctx, output, 2450, t + .12, .08, .021, 'sine', .025, .82)
  tone(ctx, output, 2150, t + .23, .13, .023, 'sine', .045, 1.18)
}

export function playKatydidCall() {
  const ctx = sfx()
  if (!ctx) return
  for (let pulse = 0; pulse < 3; pulse++) noise(ctx, ctx.currentTime + pulse * .085, .045, .035, 4800)
}

export function playCricketChirp() {
  const ctx = sfx()
  if (!ctx) return
  const output = getSoundOutput(ctx)
  for (let i = 0; i < 3; i++) {
    tone(ctx, output, 2900, ctx.currentTime + i * .095, .055, .025, 'triangle', .012, 1.06)
  }
}

export function playTapSound() {
  const ctx = sfx()
  if (!ctx) return
  tone(ctx, getSoundOutput(ctx), freq('A6'), ctx.currentTime, .03, .025, 'pulse')
}

/** えさを なげた「ヒュー ポト」。 */
export function playDropSound() {
  const ctx = sfx()
  if (!ctx) return
  const t = ctx.currentTime
  tone(ctx, getSoundOutput(ctx), 1200, t, .22, .04, 'sine', .05, .35)
  tone(ctx, getSoundOutput(ctx), 180, t + .22, .06, .09, 'triangle')
}

/** もぐもぐ。 */
export function playMunchSound() {
  const ctx = sfx()
  if (!ctx) return
  const t = ctx.currentTime
  for (let i = 0; i < 4; i++) noise(ctx, t + i * .16, .06, .16, 900)
}

/** たべおわって うれしい「ピロリン♪」。 */
export function playHappySound() {
  const ctx = sfx()
  if (!ctx) return
  const t = ctx.currentTime
  ;['C6', 'E6', 'G6', 'C7'].forEach((n, i) => tone(ctx, getSoundOutput(ctx), freq(n), t + i * .06, .12, .05, 'pulse'))
}

/** うんち「ぷっ」。 */
export function playPoopSound() {
  const ctx = sfx()
  if (!ctx) return
  const t = ctx.currentTime
  tone(ctx, getSoundOutput(ctx), 110, t, .18, .08, 'sawtooth', .05, .7)
}

/** はばたき「バサッ」。 */
export function playFlapSound() {
  const ctx = sfx()
  if (!ctx) return
  const t = ctx.currentTime
  for (let i = 0; i < 2; i++) noise(ctx, t + i * .13, .09, .07, 900)
}

/** そうじ「キラリン」。 */
export function playCleanSound() {
  const ctx = sfx()
  if (!ctx) return
  const t = ctx.currentTime
  ;['E6', 'G#6', 'B6', 'E7'].forEach((n, i) => tone(ctx, getSoundOutput(ctx), freq(n), t + i * .04, .1, .04, 'triangle'))
  noise(ctx, t, .12, .04, 6000)
}

/** まわす「シュルン」。 */
export function playSpinSound() {
  const ctx = sfx()
  if (!ctx) return
  const t = ctx.currentTime
  tone(ctx, getSoundOutput(ctx), 300, t, .25, .05, 'triangle', .08, 3)
}

/** あさ・よるの おしらせ。 */
export function playTimeSound(night: boolean) {
  const ctx = sfx()
  if (!ctx) return
  const t = ctx.currentTime
  const notes = night ? ['G5', 'E5', 'C5', 'G4'] : ['C5', 'E5', 'G5', 'C6']
  notes.forEach((n, i) => tone(ctx, getSoundOutput(ctx), freq(n), t + i * .14, .3, .045, night ? 'triangle' : 'pulse', .2))
}

/** どうぶつの なきごえ（それっぽい 合成音）。 */
export function playCry(id: SpeciesId) {
  const ctx = sfx()
  if (!ctx) return
  const t = ctx.currentTime
  const d = getSoundOutput(ctx)
  switch (id) {
    case 'lion':
    case 'tiger':
      noise(ctx, t, .5, .16, 500)
      tone(ctx, d, id === 'lion' ? 110 : 130, t, .5, .08, 'sawtooth', .2, .6)
      break
    case 'elephant':
      tone(ctx, d, 520, t, .5, .06, 'sawtooth', .15, 1.5)
      tone(ctx, d, 780, t + .05, .45, .03, 'square', .15, 1.4)
      break
    case 'giraffe':
      tone(ctx, d, 220, t, .25, .05, 'triangle', .1, 1.2)
      break
    case 'zebra':
      for (let i = 0; i < 4; i++) tone(ctx, d, 700 - i * 80, t + i * .08, .07, .05, 'square', .02, 1.3)
      break
    case 'hippo':
      tone(ctx, d, 90, t, .45, .1, 'sawtooth', .2, .8)
      break
    case 'panda':
      tone(ctx, d, 330, t, .15, .05, 'triangle', .05, 1.3)
      tone(ctx, d, 290, t + .17, .15, .05, 'triangle', .05, 1.2)
      break
    case 'monkey':
      for (let i = 0; i < 3; i++) tone(ctx, d, 900 + i * 120, t + i * .09, .07, .05, 'square', .02, 1.4)
      break
    case 'hamster':
    case 'chipmunk':
    case 'squirrel':
      for (let i = 0; i < 2; i++) tone(ctx, d, 1250, t + i * .10, .06, .03, 'triangle', .02, 1.45)
      break
    case 'chameleon':
    case 'seaTurtle':
    case 'tortoise': // しぐさに あわせた ちいさな おと。
    case 'rabbit':
      tone(ctx, d, 1400, t, .06, .03, 'sine', .02, 1.3)
      break
    case 'reindeer':
      tone(ctx, d, 190, t, .23, .035, 'triangle', .08, .68)
      break
    case 'goat':
    case 'sheep':
    case 'penguin':
      tone(ctx, d, 440, t, .12, .05, 'sawtooth', .04, 1.4)
      tone(ctx, d, 480, t + .14, .16, .05, 'sawtooth', .04, .8)
      break
    case 'bear':
      noise(ctx, t, .35, .12, 300)
      tone(ctx, d, 140, t, .35, .08, 'sawtooth', .12, .75)
      break
    case 'kangaroo':
      for (let i = 0; i < 2; i++) tone(ctx, d, 380, t + i * .16, .08, .05, 'triangle', .02, 1.6)
      break
    case 'crocodile':
      noise(ctx, t, .08, .14, 1800)
      tone(ctx, d, 70, t + .02, .2, .1, 'square', .02, .7)
      break
    case 'flamingo':
      tone(ctx, d, 620, t, .1, .04, 'square', .02, .85)
      tone(ctx, d, 560, t + .12, .14, .04, 'square', .02, .8)
      break
    case 'macaw':
      tone(ctx, d, 1000, t, .12, .035, 'triangle', .03, 1.4)
      tone(ctx, d, 1350, t + .15, .1, .035, 'triangle', .03, .8)
      break
    case 'eagle':
      tone(ctx, d, 1700, t, .22, .035, 'triangle', .05, 1.15)
      for (let i = 0; i < 3; i++) tone(ctx, d, 1500 - i * 120, t + .26 + i * .1, .09, .03, 'triangle', .03, .85)
      break
    case 'hedgehog':
      for (let i = 0; i < 3; i++) noise(ctx, t + i * .12, .075, .04, 1500)
      break
    case 'raccoon':
      for (let i = 0; i < 3; i++) tone(ctx, d, 670 + 90 * i, t + i * .085, .065, .026, 'triangle', .025, .8)
      break
    case 'alpaca':
      tone(ctx, d, 245, t, .32, .045, 'triangle', .09, .9)
      break
    case 'meerkat':
      for (let i = 0; i < 2; i++) tone(ctx, d, 860, t + i * .11, .065, .03, 'triangle', .025, 1.35)
      break
    case 'frog':
      for (let i = 0; i < 2; i++) tone(ctx, d, 620, t + i * .16, .095, .035, 'sawtooth', .035, .53)
      break
    case 'snowyOwl':
    case 'owl':
      for (let i = 0; i < 2; i++) tone(ctx, d, 350, t + i * .26, .19, .055, 'sine', .06, .85)
      break
    case 'swan':
      tone(ctx, d, 490, t, .26, .034, 'triangle', .06, .78)
      break
    case 'duck':
      for (let i = 0; i < 2; i++) tone(ctx, d, 470, t + i * .18, .12, .04, 'sawtooth', .03, .72)
      break
    case 'ostrich':
    case 'camel':
    case 'koala':
      noise(ctx, t, .3, .06, 260)
      tone(ctx, d, 120, t, .3, .06, 'sawtooth', .1, .9)
      break
    case 'rhino':
      noise(ctx, t, .25, .14, 220)
      tone(ctx, d, 75, t, .3, .1, 'square', .1, .7)
      break
    case 'fennec':
      tone(ctx, d, 930, t, .065, .036, 'triangle', .025, 1.32)
      tone(ctx, d, 1080, t + .12, .11, .03, 'triangle', .04, .70)
      break
    case 'redPanda':
    case 'beaver':
    case 'otter':
    case 'fox':
    case 'capybara':
      for (let i = 0; i < 2; i++) tone(ctx, d, 820, t + i * .15, .08, .035, 'sine', .03, 1.2)
      break
  }
}

// ---------------- BGM ----------------

type Song = { bpm: number; melody: string; bass: readonly string[]; voice: Voice; vol: number }

// メロディは 8分音符ずつ。'-' は のばす、'.' は やすみ。
export const SONGS: Record<'day' | 'night', Song> = {
  day: {
    bpm: 112,
    voice: 'pulse',
    vol: .04,
    melody: 'C5 - E5 G5 A5 - G5 - | E5 - C5 - D5 - . . | F5 - A5 - G5 - E5 - | D5 - - - . . G4 - | C5 - E5 G5 C6 - B5 A5 | G5 - E5 - F5 - D5 - | E5 - D5 - C5 - D5 - | C5 - - - . . . .',
    bass: ['C3', 'A2', 'F2', 'G2', 'C3', 'E3', 'F2', 'C3'],
  },
  night: {
    bpm: 72,
    voice: 'triangle',
    vol: .025,
    melody: 'E5 - - - G5 - - - | A5 - G5 - E5 - - - | D5 - - - E5 - C5 - | A4 - - - - - . . | C5 - - - D5 - - - | E5 - G5 - E5 - - - | D5 - C5 - A4 - - - | C5 - - - - - . .',
    bass: ['A2', 'F2', 'G2', 'A2', 'F2', 'C3', 'G2', 'C3'],
  },
}

/** BGM を ながす。とめる 関数を かえす。 */
export function startBgm(id: 'day' | 'night'): () => void {
  const song = SONGS[id]
  const ctx = isSoundEnabled() ? getSharedAudioContext() : undefined
  if (!song || !ctx) return () => {}
  const master = ctx.createGain()
  master.gain.setValueAtTime(0, ctx.currentTime)
  master.gain.linearRampToValueAtTime(.33, ctx.currentTime + 1)
  master.connect(getSoundOutput(ctx))
  const delay = ctx.createDelay(1)
  delay.delayTime.value = 60 / song.bpm * .75
  const feedback = ctx.createGain()
  feedback.gain.value = .3
  const wet = ctx.createGain()
  wet.gain.value = .35
  delay.connect(feedback).connect(delay)
  delay.connect(wet).connect(master)
  const steps = song.melody.split(/\s+/).filter(s => s && s !== '|')
  const step = 60 / song.bpm / 2
  let index = 0
  let next = ctx.currentTime + .2
  const schedule = () => {
    while (next < ctx.currentTime + .25) {
      const s = steps[index % steps.length]
      if (s !== '-' && s !== '.') {
        let len = 1
        while (steps[(index + len) % steps.length] === '-' && len < 8) len++
        tone(ctx, master, freq(s), next, len * step * .92, song.vol, song.voice)
        tone(ctx, delay, freq(s), next, len * step * .92, song.vol * .7, song.voice)
      }
      const bar = Math.floor((index % steps.length) / 8)
      const root = freq(song.bass[bar % song.bass.length])
      const beat = index % 8
      if (beat % 2 === 0) tone(ctx, master, root * [1, 1.5, 2, 1.5][beat / 2], next, step * 1.8, .07, 'triangle')
      index++
      next += step
    }
  }
  schedule()
  const timer = setInterval(schedule, 60)
  return () => {
    clearInterval(timer)
    const t = ctx.currentTime
    master.gain.cancelScheduledValues(t)
    master.gain.setValueAtTime(master.gain.value, t)
    master.gain.linearRampToValueAtTime(0, t + .4)
    setTimeout(() => { try { master.disconnect(); delay.disconnect(); feedback.disconnect() } catch { /* もう きれている */ } }, 500)
  }
}
