import { useSyncExternalStore } from 'react'
import { GAME_CATALOG, gameRoutePath } from '../games/gameCatalog'

/**
 * ホームの「おきにいり」「さいきん あそんだ」に並べるゲームidの保存先。
 * アカウントやサーバーを持たないため、この端末のlocalStorageだけに保存する。
 * キーはアプリ名・用途・版で名前空間を分け、各ゲームの保存キーと衝突しないようにする。
 * localStorageが使えない環境（プライベートブラウズ等）でもメモリ上の値でその場は動き、
 * ホームの「ぜんぶの ゲーム」一覧と並び順はこの保存内容に一切左右されない。
 */
export const FAVORITE_GAMES_STORAGE_KEY = 'kids-playground:favorite-games:v1'
export const RECENT_GAMES_STORAGE_KEY = 'kids-playground:recent-games:v1'
export const MAX_RECENT_GAMES = 6

const KNOWN_GAME_IDS = new Set(GAME_CATALOG.map((game) => game.id))
const EMPTY: readonly string[] = []

// 壊れた値・同じキーに書かれた別形式の値・削除済みゲームのidが入っていても、
// 例外で一覧を止めず、重複を除く。新版だけのIDも保存用には残す。
function sanitizeGameIds(value: unknown, maxLength: number): readonly string[] {
  if (!Array.isArray(value)) return EMPTY
  const ids = value.filter(
    (id): id is string => typeof id === 'string' && id.length > 0,
  )
  return [...new Set(ids)].slice(0, maxLength)
}

function createGameIdListStore(storageKey: string, maxLength: number) {
  let stored = EMPTY
  let cached = EMPTY
  let readable = false
  function display(ids: readonly string[]) {
    stored = ids
    cached = ids.filter(id => KNOWN_GAME_IDS.has(id))
  }
  let lastRaw: string | null | undefined
  const listeners = new Set<() => void>()
  // 保存が拒否された操作だけを保持する。同じゲームの操作は最後の指定で置き換える。
  type Action = 'append' | 'prepend' | 'remove'
  const pending = new Map<string, Action>()

  function apply(ids: readonly string[], id: string, action: Action): readonly string[] {
    const others = ids.filter(item => item !== id)
    if (action === 'remove') return others
    return action === 'prepend' ? [id, ...others].slice(0, maxLength) : [...others, id]
  }

  function get(): readonly string[] {
    try {
      const raw = window.localStorage.getItem(storageKey)
      readable = true
      if (raw !== lastRaw) {
        let ids = EMPTY
        if (raw !== null) {
          try { ids = sanitizeGameIds(JSON.parse(raw), maxLength) } catch { /* 初期値で復旧 */ }
        }
        for (const [id, action] of pending) ids = apply(ids, id, action)
        display(ids)
        lastRaw = raw
      }
    } catch { readable = false }
    return cached
  }

  function update(id: string, mode: 'favorite' | 'recent') {
    const commit = () => {
      get()
      const current = stored
      if (mode === 'recent' && current[0] === id && !pending.size) return
      const action = mode === 'recent' ? 'prepend' : current.includes(id) ? 'remove' : 'append'
      pending.delete(id)
      pending.set(id, action)
      display(apply(current, id, action))
      const raw = JSON.stringify(stored)
      if (readable) try {
        window.localStorage.setItem(storageKey, raw)
        lastRaw = raw
        pending.clear()
      } catch { /* 次の操作で保存を再試行する。 */ }
      listeners.forEach(listener => listener())
    }
    // 同時に開いたホームが同じ古い配列を読んで互いの変更を消さないようにする。
    if (navigator.locks) void navigator.locks.request(storageKey, commit).catch(commit)
    else commit()
  }

  function storageChanged(event: StorageEvent) {
    if (event.key === storageKey || event.key === null) listeners.forEach(listener => listener())
  }

  function subscribe(listener: () => void): () => void {
    if (!listeners.size) window.addEventListener('storage', storageChanged)
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
      if (!listeners.size) window.removeEventListener('storage', storageChanged)
    }
  }

  function reset() {
    lastRaw = undefined
    display(EMPTY)
    pending.clear()
  }

  return { get, update, subscribe, reset }
}

const favoriteGames = createGameIdListStore(FAVORITE_GAMES_STORAGE_KEY, Infinity)
const recentGames = createGameIdListStore(RECENT_GAMES_STORAGE_KEY, MAX_RECENT_GAMES)

/** おきにいりに入れた順のゲームid。 */
export function useFavoriteGameIds(): readonly string[] {
  return useSyncExternalStore(favoriteGames.subscribe, favoriteGames.get, () => EMPTY)
}

/** 最後に遊んだものが先頭のゲームid（最大 MAX_RECENT_GAMES 件）。 */
export function useRecentGameIds(): readonly string[] {
  return useSyncExternalStore(recentGames.subscribe, recentGames.get, () => EMPTY)
}

/** 後から入れたものを末尾へ足し、すでに並んでいるゲームの位置は動かさない。 */
export function toggleFavoriteGame(gameId: string): void {
  if (!KNOWN_GAME_IDS.has(gameId)) return
  favoriteGames.update(gameId, 'favorite')
}

/** ゲーム内の画面（/games/<slug>/play など）も、そのゲームを開いたものとして扱う。 */
export function findGameIdByPathname(pathname: string): string | undefined {
  return GAME_CATALOG.find((game) => {
    const gamePath = gameRoutePath(game.slug)
    return pathname === gamePath || pathname.startsWith(`${gamePath}/`)
  })?.id
}

/** ゲームのURLを開いたときに呼び、そのゲームを「さいきん あそんだ」の先頭へ置く。 */
export function recordRecentGameVisit(pathname: string): void {
  const gameId = findGameIdByPathname(pathname)
  if (gameId === undefined) return
  recentGames.update(gameId, 'recent')
}

/** テストで localStorage を差し替えたあと、次の読み取りで保存値を読み直すための関数。 */
export function resetGameShelfCache(): void {
  favoriteGames.reset()
  recentGames.reset()
}
