import { materialDef, pickAs, type Material, type Position, type World } from './world'
import { getSharedAudioContext, isSoundEnabled, playNoiseBurst, playTone } from '../../audio/sound'

export type CraftSound = 'place' | 'remove' | 'select' | 'grow' | 'treasure' | 'complete' | 'pet' | 'step'
  | 'cool' | 'harvest' | 'feed' | 'baby' | 'shear'
  | 'craft' | 'door' | 'fuse' | 'boom' | 'sleep' | 'morning' | 'eat'
  | 'paint' | 'hatch' | 'flame' | 'warp' | 'firework'
  | 'snowman' | 'bell' | 'musicbox' | 'gift' | 'rain' | 'snow' | 'medal' | 'boing' | 'horn' | 'crossing'

/** ふくすうの おとを じゅんばんに ならす（ドレミの ような みじかい フレーズ）。 */
const PHRASES: Partial<Record<CraftSound, readonly number[]>> = {
  grow: [392, 523, 659],
  treasure: [784, 988, 1319],
  complete: [523, 659, 784, 1047],
  pet: [660, 880],
  harvest: [523, 784],
  feed: [587, 740, 880],
  baby: [659, 880, 1047, 1319],
  shear: [988, 740],
  // ようがんが ひえて かたまる「じゅっ」
  cool: [220, 165],
  // トントン キラーン
  craft: [523, 523, 1047, 1319],
  door: [392, 294],
  // おやすみの こもりうた と、あさの めざまし
  sleep: [659, 523, 392],
  morning: [523, 784, 1047],
  eat: [440, 587],
  // ぬりかえる「ぺたっ」
  paint: [698, 932],
  // ぷるぷるブロックで「ぼよーん」
  boing: [262, 392, 523],
  // できたこと の シール「キラリン」
  medal: [784, 1175, 1568],
  // ゆきだるまの「こんにちは」
  snowman: [784, 1047, 880],
}
const SOFT: readonly CraftSound[] = ['pet', 'feed', 'baby', 'sleep', 'eat', 'snowman', 'boing']
/** オルゴールの きょく（ソ ミ ソ ド ラ ソ ミ ド）。 */
export const MUSIC_BOX_MELODY = [784, 659, 784, 1047, 880, 784, 659, 523] as const

type Instrument = 'オルゴール' | 'ベース' | 'ベル' | 'もっきん' | 'てっきん' | 'ゴング'
  | 'バスドラム' | 'スネア' | 'ハイハット' | 'フルート' | 'バンジョー' | 'ディジュリドゥ' | 'シンセ'
const INSTRUMENTS: Partial<Record<Material, Instrument>> = {
  wood: 'ベース', wood_x: 'ベース', wood_z: 'ベース', plank: 'ベース', bamboo: 'ベース',
  iron_block: 'てっきん', copper_block: 'ゴング', cut_copper: 'ゴング', chiseled_copper: 'ゴング', copper_grate: 'ゴング',
  copper_bulb: 'ゴング', copper_trapdoor: 'ゴング', copper_door: 'ゴング', gold: 'ベル', ice: 'ベル', quartz: 'もっきん',
  stone: 'バスドラム', stonebrick: 'バスドラム', smooth_stone: 'バスドラム', sandstone: 'バスドラム',
  sand: 'スネア', gravel: 'スネア', clay: 'フルート', hay: 'バンジョー', pumpkin: 'ディジュリドゥ', emerald: 'シンセ',
}
export function noteInstrument(world: World, position: Position): Instrument {
  const below = world.materialAt({ ...position, y: position.y - 1 })
  if (!below) return 'オルゴール'
  const base = pickAs(below)
  if (materialDef(base).glass) return 'ハイハット'
  return INSTRUMENTS[below] ?? INSTRUMENTS[base] ?? 'オルゴール'
}

export function playNote(step: number, instrument: Instrument = 'オルゴール') {
  if (!isSoundEnabled()) return
  const ctx = getSharedAudioContext()
  if (!ctx) return
  const frequency = 440 * 2 ** ((step - 9) / 12)
  const now = ctx.currentTime
  switch (instrument) {
    case 'バスドラム':
      playTone(ctx, frequency / 8, now, 0.16, 0.12, 'sine')
      playTone(ctx, frequency / 4, now, 0.045, 0.055, 'triangle')
      return
    case 'スネア':
      playNoiseBurst(ctx, now, 0.15, 0.13, 'bandpass', frequency * 3)
      playTone(ctx, frequency / 3, now, 0.07, 0.045, 'triangle')
      return
    case 'ハイハット':
      playNoiseBurst(ctx, now, 0.075, 0.12, 'highpass', frequency * 7)
      return
    case 'フルート':
      playTone(ctx, frequency, now, 0.45, 0.085, 'sine')
      playNoiseBurst(ctx, now, 0.10, 0.018, 'bandpass', frequency * 2)
      return
    case 'バンジョー':
      playTone(ctx, frequency, now, 0.25, 0.075, 'triangle')
      playTone(ctx, frequency * 3, now, 0.055, 0.025, 'square')
      return
    case 'ディジュリドゥ':
      playTone(ctx, frequency / 8, now, 0.46, 0.06, 'sawtooth')
      playTone(ctx, frequency * 3 / 8, now, 0.28, 0.035, 'sine')
      return
    case 'シンセ':
      playTone(ctx, frequency, now, 0.24, 0.045, 'square')
      playTone(ctx, frequency * 1.006, now, 0.25, 0.035, 'triangle')
      return
  }
  if (instrument === 'ベース') {
    playTone(ctx, frequency / 4, ctx.currentTime, 0.3, 0.09, 'triangle')
    return
  }
  if (instrument === 'もっきん') {
    playTone(ctx, frequency, ctx.currentTime, 0.17, 0.08, 'triangle')
    return
  }
  if (instrument === 'てっきん') {
    playTone(ctx, frequency, ctx.currentTime, 0.36, 0.065, 'sine')
    playTone(ctx, frequency * 4, ctx.currentTime, 0.08, 0.025, 'sine')
    return
  }
  if (instrument === 'ゴング') {
    playTone(ctx, frequency / 2, ctx.currentTime, 0.65, 0.065, 'sine')
    playTone(ctx, frequency * 0.77, ctx.currentTime, 0.33, 0.03, 'triangle')
    return
  }
  if (instrument === 'ベル') {
    playTone(ctx, frequency, ctx.currentTime, 0.5, 0.065, 'sine')
    playTone(ctx, frequency * 2.4, ctx.currentTime, 0.16, 0.02, 'sine')
    return
  }
  // オルゴールの ような おと（もとの おとと 1オクターブ うえを かさねる）
  playTone(ctx, frequency, ctx.currentTime, 0.4, 0.065, 'sine')
  playTone(ctx, frequency * 2, ctx.currentTime, 0.25, 0.02, 'sine')
}

export function playCraftSound(action: CraftSound) {
  if (!isSoundEnabled()) return
  const ctx = getSharedAudioContext()
  if (!ctx) return
  const phrase = PHRASES[action]
  if (phrase) {
    // おとが かさならないように ならべる（かさなると ほかの おとより おおきく なる）
    const gap = 0.12
    const type = SOFT.includes(action) ? 'sine' : action === 'cool' ? 'square' : 'triangle'
    phrase.forEach((frequency, i) => playTone(ctx, frequency, ctx.currentTime + i * gap, 0.12, action === 'cool' ? 0.05 : 0.08, type))
    return
  }
  if (action === 'fuse') {
    // しゅーっ
    playNoiseBurst(ctx, ctx.currentTime, 0.5, 0.1, 'highpass', 3500)
    return
  }
  if (action === 'boom') {
    // ドカーン（ひくい ざらざらと ひくい おと）
    playNoiseBurst(ctx, ctx.currentTime, 0.6, 0.3, 'lowpass', 700)
    playTone(ctx, 90, ctx.currentTime, 0.45, 0.2, 'sine')
    return
  }
  if (action === 'hatch') {
    // たまごが「パリッ」と われて、ドラゴンの ファンファーレ
    playNoiseBurst(ctx, ctx.currentTime, 0.1, 0.1, 'highpass', 2500)
    ;[392, 523, 659, 784, 1047].forEach((frequency, i) => playTone(ctx, frequency, ctx.currentTime + 0.14 + i * 0.1, 0.12, 0.07, 'triangle'))
    return
  }
  if (action === 'flame') {
    // ドラゴンの ひ「ごおっ」
    playNoiseBurst(ctx, ctx.currentTime, 0.45, 0.16, 'lowpass', 1100)
    playTone(ctx, 147, ctx.currentTime, 0.3, 0.1, 'sawtooth')
    return
  }
  if (action === 'warp') {
    // ふしぎな「ひゅいーん」（たかく のぼっていく）
    ;[440, 587, 784, 1047, 1397].forEach((frequency, i) => playTone(ctx, frequency, ctx.currentTime + i * 0.06, 0.1, 0.06, 'sine'))
    return
  }
  if (action === 'firework') {
    // 「ひゅるる〜」と あがって「ドーン」、きらきら
    ;[880, 1047, 1245, 1480].forEach((frequency, i) => playTone(ctx, frequency, ctx.currentTime + i * 0.12, 0.12, 0.035, 'sine'))
    playNoiseBurst(ctx, ctx.currentTime + 0.55, 0.5, 0.3, 'lowpass', 900)
    playTone(ctx, 110, ctx.currentTime + 0.55, 0.35, 0.15, 'sine')
    playNoiseBurst(ctx, ctx.currentTime + 0.75, 0.4, 0.05, 'highpass', 5000)
    return
  }
  if (action === 'bell') {
    // 「カラーン」：たかい おとに、すこし ずれた うわおとを かさねて 2かい
    ;[1047, 784].forEach((frequency, i) => {
      const at = ctx.currentTime + i * 0.32
      playTone(ctx, frequency, at, 0.3, 0.07, 'sine')
      playTone(ctx, frequency * 2.4, at, 0.18, 0.02, 'sine')
    })
    return
  }
  if (action === 'musicbox') {
    // オルゴールの ような おと（もとの おとと 1オクターブ うえを かさねて、つぎの おとと かさならない ように）
    MUSIC_BOX_MELODY.forEach((frequency, i) => {
      const at = ctx.currentTime + i * 0.2
      playTone(ctx, frequency, at, 0.19, 0.065, 'sine')
      playTone(ctx, frequency * 2, at, 0.12, 0.02, 'sine')
    })
    return
  }
  if (action === 'gift') {
    // ふたが「ぱかっ」と あいて、きらきら
    playNoiseBurst(ctx, ctx.currentTime, 0.07, 0.08, 'highpass', 2000)
    ;[1319, 1568, 2093].forEach((frequency, i) => playTone(ctx, frequency, ctx.currentTime + 0.1 + i * 0.09, 0.09, 0.05, 'sine'))
    return
  }
  if (action === 'rain') {
    // ぽつ ぽつ ぽつ…と あまつぶが おちる
    ;[0, 0.11, 0.19, 0.3, 0.37].forEach((at, i) => playNoiseBurst(ctx, ctx.currentTime + at, 0.05, 0.12, 'bandpass', 1800 + i * 260))
    return
  }
  if (action === 'snow') {
    // しんしんと ゆきが ふる「ちりりん」
    ;[1568, 1319, 1760, 1175].forEach((frequency, i) => playTone(ctx, frequency, ctx.currentTime + i * 0.13, 0.16, 0.05, 'sine'))
    return
  }
  if (action === 'horn') {
    // でんしゃの「ファーン」：ふたつの おとを かさねた けいてき
    playTone(ctx, 466, ctx.currentTime, 0.5, 0.07, 'triangle')
    playTone(ctx, 587, ctx.currentTime, 0.5, 0.05, 'triangle')
    return
  }
  if (action === 'crossing') {
    // ふみきりの「カンカン」
    ;[0, 0.28].forEach(at => {
      playTone(ctx, 740, ctx.currentTime + at, 0.18, 0.08, 'square')
      playTone(ctx, 1480, ctx.currentTime + at, 0.1, 0.02, 'sine')
    })
    return
  }
  if (action === 'step') {
    playTone(ctx, 330, ctx.currentTime, 0.08, 0.1, 'triangle')
    return
  }
  const frequency = action === 'place' ? 620 : action === 'remove' ? 260 : 820
  playTone(ctx, frequency, ctx.currentTime, 0.13, 0.13, 'triangle')
}
