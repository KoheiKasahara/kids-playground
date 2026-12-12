import type { Herd } from './animals'

/** できたこと（はじめて できた ときに シールが もらえる）。せかいを かえても のこる。 */
export const ACHIEVEMENTS = [
  { id: 'craft', emoji: '🛠️', label: 'はじめての クラフト', hint: 'クラフトだいで なにか つくろう' },
  { id: 'harvest', emoji: '🌾', label: 'はじめての しゅうかく', hint: 'たねや やさいを うえて そだてよう' },
  { id: 'friend', emoji: '💕', label: 'どうぶつと なかよし', hint: 'どうぶつに こむぎを あげよう' },
  { id: 'treasure', emoji: '💎', label: 'たからを みつけた', hint: 'ちずの ✖ の したを ほってみよう' },
  { id: 'all_treasure', emoji: '👑', label: 'たからを ぜんぶ', hint: 'せかいの たからを ぜんぶ あつめよう' },
  { id: 'sleep', emoji: '🛏️', label: 'おやすみなさい', hint: 'よるに ベッドで ねよう' },
  { id: 'fish', emoji: '🎣', label: 'さかなを つった', hint: 'ちずの 🎣 で つりを しよう' },
  { id: 'cat', emoji: '🐈', label: 'ネコと ともだち', hint: 'ネコに さかなを あげよう' },
  { id: 'ride', emoji: '🛒', label: 'トロッコの たび', hint: 'レールに トロッコを おいて のろう' },
  { id: 'sherd', emoji: '🏺', label: 'はっくつ はかせ', hint: 'あやしい すなを ブラシで ほろう' },
  { id: 'warp', emoji: '🌀', label: 'ワープで ひとっとび', hint: 'ワープを 2つ おいて タッチしよう' },
  { id: 'dragon', emoji: '🐉', label: 'ドラゴンが うまれた', hint: 'たまごを つくって タッチしよう' },
  { id: 'freeze', emoji: '🌨️', label: 'ゆきの ひ', hint: 'てんきを ゆきに して みずを こおらせよう' },
  { id: 'raft', emoji: '🛶', label: 'いかだで こぎだす', hint: 'いかだを みずに うかべて のろう' },
] as const
export type AchievementId = typeof ACHIEVEMENTS[number]['id']
export type Achievement = typeof ACHIEVEMENTS[number]

/** いまの せかいの ようすから わかる できたこと。 */
export type Progress = {
  crafted: number
  treasuresFound: number
  treasureTotal: number
  wheat: number
  vegetables: number
  herd: Herd
  fish: number
  sherds: number
  slept: boolean
  riding: boolean
}
export function metAchievements(p: Progress): AchievementId[] {
  const met: AchievementId[] = []
  if (p.crafted > 0) met.push('craft')
  if (p.wheat > 0 || p.vegetables > 0) met.push('harvest')
  if (p.herd.some(a => a.love || a.baby)) met.push('friend')
  if (p.treasuresFound > 0) met.push('treasure')
  if (p.treasureTotal > 0 && p.treasuresFound >= p.treasureTotal) met.push('all_treasure')
  if (p.slept) met.push('sleep')
  if (p.fish > 0) met.push('fish')
  if (p.herd.some(a => a.kind === 'cat' && a.collar)) met.push('cat')
  if (p.riding) met.push('ride')
  if (p.sherds > 0) met.push('sherd')
  if (p.herd.some(a => a.kind === 'dragon')) met.push('dragon')
  return met
}

export const ACHIEVEMENTS_KEY = 'kids-playground:block-craft:achievements:v1'
const ids = new Set<string>(ACHIEVEMENTS.map(a => a.id))
export function readAchievements(): AchievementId[] {
  try {
    const data: unknown = JSON.parse(localStorage.getItem(ACHIEVEMENTS_KEY) ?? '[]')
    return Array.isArray(data) ? ACHIEVEMENTS.map(a => a.id).filter(id => data.includes(id) && ids.has(id)) : []
  } catch { return [] }
}
export function writeAchievements(achieved: readonly AchievementId[]) {
  try { localStorage.setItem(ACHIEVEMENTS_KEY, JSON.stringify(achieved)) } catch { /* ほぞんできなくても このまま つかえる */ }
}
export const achievement = (id: AchievementId): Achievement => ACHIEVEMENTS.find(a => a.id === id)!
