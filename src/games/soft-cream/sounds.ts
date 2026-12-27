import { getSharedAudioContext, getSoundOutput, isSoundEnabled, playNoiseBurst, playTone } from '../../audio/sound'

/**
 * くるくる ソフトクリーム の効果音。
 * 音声ファイルを使わず、共有 AudioContext と getSoundOutput(ctx) を通して Web Audio で合成する。
 */

function context(): AudioContext | undefined {
  if (!isSoundEnabled()) return undefined
  try {
    return getSharedAudioContext()
  } catch {
    return undefined
  }
}

function glide(
  ctx: AudioContext,
  from: number,
  to: number,
  start: number,
  duration: number,
  volume: number,
  type: OscillatorType,
): void {
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(from, start)
  osc.frequency.exponentialRampToValueAtTime(to, start + duration)
  gain.gain.setValueAtTime(0.0001, start)
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.015)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration)
  osc.connect(gain).connect(getSoundOutput(ctx))
  osc.start(start)
  osc.stop(start + duration + 0.02)
}

/** マシンのレバーを「ガチャン」と倒す／戻す音。 */
export function playLeverSound(on: boolean): void {
  const ctx = context()
  if (!ctx) return
  try {
    const now = ctx.currentTime
    playNoiseBurst(ctx, now, 0.06, 0.14, 'bandpass', on ? 1200 : 1600)
    glide(ctx, on ? 320 : 480, on ? 190 : 320, now, 0.09, 0.14, 'triangle')
  } catch { /* 音が鳴らなくても遊べる */ }
}

/**
 * クリームが「にゅーっ／ぶぅーっ」と出ているあいだの柔らかい連続音。
 * 停止関数を返す。効果音より控えめな音量で鳴らす。
 */
export function startCreamFlowSound(): () => void {
  const ctx = context()
  if (!ctx) return () => {}
  try {
    const now = ctx.currentTime
    const osc = ctx.createOscillator()
    const lfo = ctx.createOscillator()
    const lfoGain = ctx.createGain()
    const filter = ctx.createBiquadFilter()
    const gain = ctx.createGain()

    osc.type = 'triangle'
    osc.frequency.setValueAtTime(145, now)

    lfo.type = 'sine'
    lfo.frequency.setValueAtTime(5.5, now)
    lfoGain.gain.setValueAtTime(8, now)
    lfo.connect(lfoGain).connect(osc.frequency)

    filter.type = 'lowpass'
    filter.frequency.setValueAtTime(340, now)

    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.exponentialRampToValueAtTime(0.032, now + 0.08)

    osc.connect(filter).connect(gain).connect(getSoundOutput(ctx))
    osc.start(now)
    lfo.start(now)

    let stopped = false
    return () => {
      if (stopped) return
      stopped = true
      try {
        const end = ctx.currentTime
        gain.gain.cancelScheduledValues(end)
        gain.gain.setValueAtTime(Math.max(0.0001, gain.gain.value), end)
        gain.gain.exponentialRampToValueAtTime(0.0001, end + 0.06)
        osc.stop(end + 0.08)
        lfo.stop(end + 0.08)
      } catch { /* すでに停止済み */ }
    }
  } catch {
    return () => {}
  }
}

/** 1周きれいに巻けるごとに鳴る上昇チャイム。 */
export function playSwirlChime(turn = 1): void {
  const ctx = context()
  if (!ctx) return
  try {
    const scale = [523.25, 587.33, 659.25, 783.99, 880, 1046.5]
    const freq = scale[Math.min(scale.length - 1, Math.max(0, turn - 1))]
    const now = ctx.currentTime
    playTone(ctx, freq, now, 0.16, 0.13, 'triangle')
    playTone(ctx, freq * 1.5, now + 0.04, 0.14, 0.06, 'sine')
  } catch { /* 音はおまけ */ }
}

/** レバーを止めてツノが「ぴょこん！」と立つ可愛い音。 */
export function playTipSound(): void {
  const ctx = context()
  if (!ctx) return
  try {
    const now = ctx.currentTime
    glide(ctx, 420, 880, now, 0.14, 0.15, 'sine')
  } catch { /* 音はおまけ */ }
}

/** フレーバー・うつわ選択の軽いクリック音。 */
export function playSelectSound(step = 0): void {
  const ctx = context()
  if (!ctx) return
  try {
    const freq = 587.33 * 2 ** ((step % 8) / 12)
    playTone(ctx, freq, ctx.currentTime, 0.08, 0.11, 'triangle')
  } catch { /* 音はおまけ */ }
}

/** トッピングをかける「しゃららん／ぽんっ」音。 */
export function playToppingSound(): void {
  const ctx = context()
  if (!ctx) return
  try {
    const now = ctx.currentTime
    const notes = [659.25, 880, 1174.66]
    notes.forEach((f, i) => {
      playTone(ctx, f, now + i * 0.045, 0.12, 0.11, 'sine')
    })
  } catch { /* 音はおまけ */ }
}

/** 完成時の明るいファンファーレ。 */
export function playDoneSound(): void {
  const ctx = context()
  if (!ctx) return
  try {
    const now = ctx.currentTime
    const notes = [523.25, 659.25, 783.99, 1046.5]
    notes.forEach((f, i) => {
      playTone(ctx, f, now + i * 0.08, i === notes.length - 1 ? 0.36 : 0.16, 0.14, 'triangle')
    })
  } catch { /* 音はおまけ */ }
}

/** 「ぱくっ／さくっ」と食べる音。 */
export function playBiteSound(): void {
  const ctx = context()
  if (!ctx) return
  try {
    const now = ctx.currentTime
    playNoiseBurst(ctx, now, 0.08, 0.2, 'bandpass', 1800)
    glide(ctx, 360, 210, now, 0.09, 0.13, 'triangle')
  } catch { /* 音はおまけ */ }
}
