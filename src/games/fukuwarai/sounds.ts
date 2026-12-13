import { getSharedAudioContext, getSoundOutput, isSoundEnabled, playNoiseBurst } from '../../audio/sound'
import type { ResultKind } from './fukuwaraiGame'

/**
 * ぺたぺた ふくわらい の こうかおん と BGM。すべて 共有AudioContext で その場で つくる（音源ファイルなし）。
 */

type Voice = { type: OscillatorType; f: number; f2?: number; dur: number; vol: number; attack?: number; at?: number; dest?: AudioNode }

function ctx(): AudioContext | undefined {
  if (!isSoundEnabled()) return undefined
  try {
    return getSharedAudioContext()
  } catch {
    return undefined
  }
}

function voice(c: AudioContext, v: Voice) {
  const t = Math.max(c.currentTime, v.at ?? c.currentTime)
  const o = c.createOscillator()
  const gn = c.createGain()
  o.type = v.type
  o.frequency.setValueAtTime(v.f, t)
  if (v.f2) o.frequency.exponentialRampToValueAtTime(v.f2, t + v.dur)
  gn.gain.setValueAtTime(0.0001, t)
  gn.gain.exponentialRampToValueAtTime(v.vol, t + (v.attack ?? 0.005))
  gn.gain.exponentialRampToValueAtTime(0.0001, t + v.dur)
  o.connect(gn)
  gn.connect(v.dest ?? getSoundOutput(c))
  o.start(t)
  o.stop(t + v.dur + 0.03)
}

/** 音が出せなくても あそびは つづくので、失敗は のみこむ。 */
function safely(play: (c: AudioContext) => void) {
  const c = ctx()
  if (!c) return
  try {
    play(c)
  } catch {
    /* かおは 画面で みえる。 */
  }
}

// ヨナぬきの ドレミソラ。でてくる ぶひんが ふえるほど たかくなる。
const PENTA = [0, 2, 4, 7, 9, 12, 14, 16]
const hz = (semi: number, base = 523.25) => base * 2 ** (semi / 12)

/** えらぶ・もどる の「ぽん」。 */
export function playSelect() {
  safely((c) => {
    voice(c, { type: 'triangle', f: 660, f2: 990, dur: 0.12, vol: 0.28 })
  })
}

/** ぶひんを おいた「ぺたっ」。 */
export function playStick() {
  safely((c) => {
    const now = c.currentTime
    voice(c, { type: 'sine', f: 300, f2: 120, dur: 0.1, vol: 0.62 })
    voice(c, { type: 'triangle', f: 1180, f2: 760, dur: 0.06, vol: 0.17 })
    playNoiseBurst(c, now, 0.07, 0.42, 'bandpass', 1500)
  })
}

/** ぶひんを はがして てに もどす「ぺりっ」。 */
export function playUndo() {
  safely((c) => {
    const now = c.currentTime
    playNoiseBurst(c, now, 0.14, 0.22, 'highpass', 2600)
    voice(c, { type: 'sine', f: 480, f2: 960, dur: 0.12, vol: 0.2 })
  })
}

/** ぜんぶ おけた「ちゃらん」。 */
export function playReady() {
  safely((c) => {
    const now = c.currentTime
    ;[0, 4, 7].forEach((s, i) => {
      voice(c, { type: 'triangle', f: hz(s, 659.25), dur: 0.28, vol: 0.2, at: now + i * 0.07 })
    })
  })
}

/** めかくしを とる「ばさっ」。 */
export function playReveal() {
  safely((c) => {
    const now = c.currentTime
    playNoiseBurst(c, now, 0.3, 0.38, 'bandpass', 900)
    playNoiseBurst(c, now + 0.05, 0.22, 0.2, 'highpass', 3200)
    voice(c, { type: 'sine', f: 260, f2: 720, dur: 0.26, vol: 0.14, attack: 0.04 })
  })
}

/** ぶひんが ひとつ でてくる「ぽん」。 */
export function playPop(index: number) {
  safely((c) => {
    const note = PENTA[Math.min(Math.max(index, 0), PENTA.length - 1)]!
    voice(c, { type: 'sine', f: hz(note), f2: hz(note + 5), dur: 0.15, vol: 0.3 })
    voice(c, { type: 'triangle', f: hz(note + 12), dur: 0.08, vol: 0.07 })
  })
}

/** できあがりの おと。そっくりは ファンファーレ、おもしろい かおは すべりぶえで わらわせる。 */
export function playResult(kind: ResultKind) {
  safely((c) => {
    const now = c.currentTime
    if (kind === 'funny') {
      // ぴゅ〜い と あがって ぽわ〜ん と さがる。
      voice(c, { type: 'sine', f: 420, f2: 1250, dur: 0.32, vol: 0.32, attack: 0.03 })
      voice(c, { type: 'sine', f: 1250, f2: 360, dur: 0.5, vol: 0.3, attack: 0.02, at: now + 0.34 })
      // ちゃん ちゃん。
      voice(c, { type: 'triangle', f: hz(7, 392), dur: 0.16, vol: 0.26, at: now + 0.95 })
      voice(c, { type: 'triangle', f: hz(0, 392), dur: 0.3, vol: 0.28, at: now + 1.15 })
      return
    }
    const notes = kind === 'perfect' ? [0, 4, 7, 12, 16] : [0, 4, 7, 12]
    notes.forEach((s, i) => {
      const last = i === notes.length - 1
      voice(c, { type: 'triangle', f: hz(s, 659.25), dur: last ? 0.7 : 0.24, vol: 0.24, at: now + i * 0.12 })
      voice(c, { type: 'sine', f: hz(s - 12, 659.25), dur: 0.3, vol: 0.12, at: now + i * 0.12 })
    })
    if (kind === 'perfect') {
      for (let i = 0; i < 8; i++) playNoiseBurst(c, now + 0.62 + i * 0.06, 0.05, 0.06, 'highpass', 6000)
    }
  })
}

// ---------------- BGM（おしょうがつの ゆったりした こと） ----------------

/** すうじは C から なんはんおん うえか、`-` は のばす、`.` は やすみ（1つ = 8ぶおんぷ）。 */
const MELODY = (
  '4 - 7 - 9 - - - | 7 - 4 - 2 - - - | 4 - 7 - 9 - 12 - | 9 - 7 - 4 - - - | '
  + '2 - 4 - 7 - 4 - | 2 - 0 - 2 - - - | 4 - 7 - 4 - 2 - | 0 - - - . . . .'
).split(/\s+/).filter((s) => s !== '|')
/** 1しょうせつ ごとの ひくい おと（C から なんはんおん）。 */
const BASS = [0, 7, 0, 9, 2, 7, 0, 0]
const BPM = 100

/** ことの ような はじく おと。 */
function pluck(c: AudioContext, dest: AudioNode, f: number, at: number, dur: number, vol: number) {
  const o = c.createOscillator()
  const g = c.createGain()
  o.type = 'triangle'
  o.frequency.setValueAtTime(f * 1.01, at)
  o.frequency.exponentialRampToValueAtTime(f, at + 0.04)
  g.gain.setValueAtTime(0.0001, at)
  g.gain.exponentialRampToValueAtTime(vol, at + 0.008)
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur)
  o.connect(g).connect(dest)
  o.start(at)
  o.stop(at + dur + 0.03)
}

/** あそんでいる あいだの BGM を ながす。とめる かんすうを かえす。 */
export function startBgm(): () => void {
  const c = ctx()
  if (!c) return () => {}
  let master: GainNode
  try {
    master = c.createGain()
    master.gain.value = 0.3
    master.connect(getSoundOutput(c))
  } catch {
    return () => {}
  }
  const step = 60 / BPM / 2
  let index = 0
  let next = c.currentTime + 0.15
  const schedule = () => {
    try {
      while (next < c.currentTime + 0.3) {
        const i = index % MELODY.length
        const s = MELODY[i]!
        if (s !== '-' && s !== '.') {
          let len = 1
          while (MELODY[(i + len) % MELODY.length] === '-' && len < 8) len++
          pluck(c, master, hz(Number(s)), next, Math.min(1.2, len * step * 1.6), 0.13)
          pluck(c, master, hz(Number(s) + 12), next, step * 1.2, 0.02)
        }
        const beat = i % 8
        const root = BASS[Math.floor(i / 8)]!
        // ひくい ことが ぽろん、たいこが とん。
        if (beat === 0) pluck(c, master, hz(root, 130.81), next, step * 6, 0.1)
        if (beat === 4) pluck(c, master, hz(root + 7, 130.81), next, step * 3, 0.06)
        if (beat === 0 || beat === 6) {
          const o = c.createOscillator()
          const g = c.createGain()
          o.type = 'sine'
          o.frequency.setValueAtTime(130, next)
          o.frequency.exponentialRampToValueAtTime(60, next + 0.16)
          g.gain.setValueAtTime(0.0001, next)
          g.gain.exponentialRampToValueAtTime(beat === 0 ? 0.16 : 0.08, next + 0.01)
          g.gain.exponentialRampToValueAtTime(0.0001, next + 0.2)
          o.connect(g).connect(master)
          o.start(next)
          o.stop(next + 0.23)
        }
        index++
        next += step
      }
    } catch {
      /* BGM が とぎれても あそびは つづく。 */
    }
  }
  schedule()
  const timer = setInterval(schedule, 80)
  return () => {
    clearInterval(timer)
    try {
      const t = c.currentTime
      master.gain.setValueAtTime(master.gain.value, t)
      master.gain.linearRampToValueAtTime(0, t + 0.25)
      setTimeout(() => {
        try {
          master.disconnect()
        } catch {
          /* もう きれている */
        }
      }, 350)
    } catch {
      /* とめられなくても あそびは つづく。 */
    }
  }
}
