import { useEffect, useLayoutEffect } from 'react'
import GameRouteBoundary from './GameRouteBoundary'
import { Navigate, useLocation, useRoutes } from 'react-router-dom'
import { routes } from './routes'
import GameIntro from '../components/GameIntro'
import GameIntroProvider from '../components/GameIntroProvider'
import PwaStatus from '../pwa/PwaStatus'
import ScrollManager from './ScrollManager'
import SeoManager from '../seo/SeoManager'
import { installBrowserPageZoomSuppression } from './preventBrowserPageZoom'
import GameBackButton from '../components/GameBackButton'
import { findGameIdByPathname, recordRecentGameVisit } from '../pages/gameShelfStore'
import { setActiveSoundGame, setSoundSuspended } from '../audio/sound'
import { observeGameActivity } from '../utils/gameActivity'
import { stopSpeaking } from '../speech/speechEngine'
import { showsAppGameBackButton } from './appGameBackButton'

export default function App() {
  const element = useRoutes(routes)
  const { pathname, search, hash, state } = useLocation()
  const canonicalPath = pathname.replace(/^\/games\/[^/]+/i, prefix => prefix.toLowerCase())
  const normalizedPathname =
    pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname

  // ブラウザのページピンチズームをサイト全体で止める（Issue #166）。
  // ゲーム機能としてのピンチ操作とは別系統のイベントを止めているだけなので、
  // 各ゲームのジェスチャー処理には影響しない（詳細はpreventBrowserPageZoom.tsのコメントを参照）。
  useEffect(() => installBrowserPageZoomSuppression(), [])

  useEffect(() => {
    const unsubscribe = observeGameActivity((active) => {
      setSoundSuspended(!active)
      if (!active) stopSpeaking()
    })
    return () => { unsubscribe(); setSoundSuspended(false) }
  }, [])

  // 遊んでいるゲームの音量補正を共通の出口へ反映する（どのゲームも同じくらいの大きさにそろえる）。
  // 子の画面がマウント時の useEffect で鳴らす音にも間に合うよう、layout effect で先に切り替える。
  useLayoutEffect(() => setActiveSoundGame(findGameIdByPathname(normalizedPathname)), [normalizedPathname])

  // ゲームのURLを開いたら、ホームの「さいきん あそんだ」の先頭へ置く（Issue #598）。
  useEffect(() => recordRecentGameVisit(normalizedPathname), [normalizedPathname])

  if (canonicalPath !== pathname) {
    return <Navigate replace to={{ pathname: canonicalPath, search, hash }} state={state} />
  }

  return (
    <>
      <ScrollManager />
      <SeoManager />
      {/* 画面内状態をひとつ戻すゲームは、同じ共通部品へ onClick を渡して自前で表示する。 */}
      {showsAppGameBackButton(normalizedPathname) && <GameBackButton />}
      {/* ゲームと説明を同じSuspenseで待ち、説明だけを先行表示しない。 */}
      <GameRouteBoundary>
        <GameIntroProvider>
          {element}
          <GameIntro />
        </GameIntroProvider>
      </GameRouteBoundary>
      <PwaStatus pathname={normalizedPathname} />
    </>
  )
}
