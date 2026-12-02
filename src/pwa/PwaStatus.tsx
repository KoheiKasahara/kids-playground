import { useCallback, useEffect, useRef, useState } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import styles from './PwaStatus.module.css'

/**
 * 「一度でもオフライン準備（Service Worker のプリキャッシュ）が完了したか」を
 * localStorage に記録するためのキー。
 * SW が既に有効な状態で再訪問した場合、useRegisterSW の offlineReady は
 * 発火しないため、初回オフラインアクセス時の案内表示にはこのフラグを使う。
 */
const OFFLINE_READY_KEY = 'pwa-offline-ready'

// オフライン対応トーストを表示しておく時間（ミリ秒）。常駐させず自動で消す。
const OFFLINE_TOAST_DURATION_MS = 5000

// Service Worker の更新確認を行う間隔（ミリ秒）。長時間開きっぱなしのタブでも
// 新しいバージョンに気づけるよう、1時間おきにバックグラウンドで確認する。
const UPDATE_CHECK_INTERVAL_MS = 60 * 60 * 1000

/**
 * onRegisteredSW から渡される registration に対して、起動時・復帰時・定期の
 * 3タイミングで registration.update() を仕込む。
 *
 * React 18 の StrictMode では開発時に副作用が二重実行されるため、
 * onRegisteredSW 自体が複数回呼ばれる可能性がある。setInterval や
 * addEventListener をそのまま登録すると多重登録になってしまうので、
 * モジュールスコープのフラグで「登録済みの registration」を1つだけに絞り込み、
 * 2回目以降の呼び出しでは何もしない（冪等にする）ことで対策する。
 */
let updateWatcherRegistration: ServiceWorkerRegistration | undefined

function setupUpdateChecks(registration: ServiceWorkerRegistration | undefined) {
  if (!registration) return
  if (updateWatcherRegistration === registration) return
  updateWatcherRegistration = registration

  const checkForUpdate = () => {
    // 通信断は更新確認の失敗にとどめ、遊んでいるページへ未処理例外を出さない。
    void registration.update().catch(() => {})
  }

  // 起動時（登録直後）に1回確認する。
  checkForUpdate()

  // タブがバックグラウンドから復帰したタイミングで確認する。
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      checkForUpdate()
    }
  })

  // 長時間開きっぱなしでも気づけるよう、定期的に確認する。
  setInterval(checkForUpdate, UPDATE_CHECK_INTERVAL_MS)
}

function readOfflineReadyFlag(): boolean {
  try {
    return window.localStorage.getItem(OFFLINE_READY_KEY) === 'true'
  } catch {
    // localStorage が使えない環境（プライベートモード等）では常に false 扱いにする。
    return false
  }
}

function writeOfflineReadyFlag() {
  try {
    window.localStorage.setItem(OFFLINE_READY_KEY, 'true')
  } catch {
    // 保存に失敗しても致命的ではないため無視する。
  }
}

function getIsOnline(): boolean {
  return typeof navigator === 'undefined' ? true : navigator.onLine
}

type Props = {
  /** 現在のパス。ゲーム画面ではプレイ中のボタンを覆わないよう、案内の出し方を変える（Issue #784 A1）。 */
  pathname?: string
}

/** ゲーム画面（/games/...）かどうか。ここでは完了・更新のお知らせを出さず、ホームへ戻るまで遅らせる。 */
function isGameRoutePath(pathname: string): boolean {
  return pathname.startsWith('/games/')
}

/**
 * Service Worker の登録・オフライン対応・アップデート案内をまとめて扱う UI。
 * 既存の画面レイアウトには影響を与えず、画面下部に控えめなトーストとして表示する。
 * ゲーム画面では主ボタンや回答ボタンを覆ってしまうため、急ぎでないお知らせ
 * （オフライン準備完了・新バージョン）はホームへ戻るまで遅らせ、
 * 遊べなくなる恐れのある案内だけを画面上部に小さく出す。
 */
export default function PwaStatus({ pathname = '/' }: Props) {
  const updateRequested = useRef(false)
  const reloadWhenRequested = useCallback(() => {
    if (!updateRequested.current) return
    updateRequested.current = false
    window.location.reload()
  }, [])
  const {
    offlineReady: [offlineReady],
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    // 他タブでの更新による再読込も、ここでの明示操作がある場合に限る。
    onNeedReload: reloadWhenRequested,
    onRegisteredSW(_swUrl, registration) {
      setupUpdateChecks(registration)
    },
  })

  useEffect(() => {
    // 初回インストール後の同じページではWorkboxのisUpdateがfalseのままになる。
    // その場合も、ユーザーが更新を選んだ後の実際のcontroller切替で再読込する。
    const sw = navigator.serviceWorker
    sw?.addEventListener('controllerchange', reloadWhenRequested)
    return () => sw?.removeEventListener('controllerchange', reloadWhenRequested)
  }, [reloadWhenRequested])

  // localStorage の「過去にオフライン準備が完了したか」フラグは、初回マウント時に一度だけ読む。
  // offlineReady が今回のセッションで true になった場合は、これに OR して即座に反映する
  // （setState を増やさず、レンダー時の派生値として扱うことで effect 内の同期 setState を避ける）。
  const [wasOfflineReadyBefore] = useState(readOfflineReadyFlag)
  const [isOnline, setIsOnline] = useState(getIsOnline)
  const [toastDismissed, setToastDismissed] = useState(false)

  // 準備完了と通知を閉じた状態は独立。通知が消えた後も同じタブはオフラインで遊べる。
  const inGame = isGameRoutePath(pathname)

  // オフライン準備の完了フラグは、表示を遅らせている間でもすぐ保存する。
  useEffect(() => {
    if (offlineReady) writeOfflineReadyFlag()
  }, [offlineReady])

  // トーストが実際に見えている間だけ、自動で消すタイマーを動かす。
  useEffect(() => {
    if (!offlineReady || toastDismissed || inGame) return

    const timer = setTimeout(() => {
      setToastDismissed(true)
    }, OFFLINE_TOAST_DURATION_MS)

    return () => clearTimeout(timer)
  }, [offlineReady, inGame, toastDismissed])

  // online/offline の切り替わりを監視し、初回未キャッシュ時の案内表示に反映する。
  useEffect(() => {
    const handleOnline = () => setIsOnline(true)
    const handleOffline = () => setIsOnline(false)

    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)

    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [])

  const closeOfflineToast = () => {
    setToastDismissed(true)
  }

  const handleUpdateClick = () => {
    updateRequested.current = true
    void (async () => {
      const registration = await navigator.serviceWorker?.getRegistration()
      if (registration?.active && !registration.waiting && !registration.installing) {
        // 別タブが先に更新した場合は、現在のSWで読み直せばよい。
        reloadWhenRequested()
      } else {
        await updateServiceWorker(true)
      }
    })().catch(() => { updateRequested.current = false })
  }

  const showOfflineToast = offlineReady && !toastDismissed && !inGame
  const showRefresh = needRefresh && !inGame
  const hasOfflineReadyBefore = wasOfflineReadyBefore || offlineReady
  // オフラインかつ、これまでに一度もオフライン準備が完了していない場合の案内。
  const showNotReadyNotice = !isOnline && !hasOfflineReadyBefore

  if (!showOfflineToast && !showNotReadyNotice && !showRefresh) {
    return null
  }

  return (
    <div className={`${styles.container} ${inGame ? styles.top : ''}`}>
      {showOfflineToast && (
        <div className={styles.toast} role="status">
          <span className={styles.message}>オフラインでも あそべるように なりました</span>
          <button
            type="button"
            className={styles.closeButton}
            onClick={closeOfflineToast}
            aria-label="とじる"
          >
            ×
          </button>
        </div>
      )}

      {showNotReadyNotice && (
        <div className={styles.notice} role="alert">
          <span className={styles.message}>
            はじめての じゅんびが まだ おわっていません。インターネットに つないでから、もういちど
            アプリを ひらいてね。（おうちの かたへ：初回のデータ読み込みが完了していません。インターネットに接続して、もう一度アプリを開いてください。）
          </span>
        </div>
      )}

      {showRefresh && (
        <div className={styles.toast} role="status">
          <span className={styles.message}>あたらしい バージョンが あります</span>
          <button type="button" className={styles.updateButton} onClick={handleUpdateClick}>
            こうしんする
          </button>
        </div>
      )}
    </div>
  )
}
