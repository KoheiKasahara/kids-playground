/// <reference types="vitest/config" />
import { fileURLToPath, URL } from 'node:url'
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { staticRoutePages } from './src/build/staticRoutePages'
import { sitemapFile } from './src/build/sitemap'
import { projectHealthDashboardOutput } from './src/build/projectHealthDashboardOutput'
import { threeGlobeUnusedDeps } from './src/build/threeGlobeUnusedDeps'
import { rapierWasmAsset } from './src/build/rapierWasmAsset'

// カスタムドメイン（https://kids.kasapg.com/）直下で公開するため base は常に '/'。
const base = '/'

const plugins = [
  react(),
  threeGlobeUnusedDeps(),
  rapierWasmAsset(base),
  {
    name: 'zoo-offline-models',
    apply: 'build',
    generateBundle() {
      // 通常の GLB は初回アクセス用に残し、SW 用には HTTP の自動展開を避けるため .bin で出力。
      const dir = 'models/zoo-3d'
      for (const file of readdirSync(`public/${dir}`)) {
        if (!file.endsWith('.glb')) continue
        const path = `${dir}/${file}`
        this.emitFile({ type: 'asset', fileName: `${path}.bin`, source: gzipSync(readFileSync(`public/${path}`), { level: 9 }) })
      }
    },
  } satisfies Plugin,
  VitePWA({
    // 'autoUpdate' だと新しいSWが有効化された瞬間に自動で window.location.reload() が
    // 走ってしまい、クイズの途中でも進行が消えてしまう。
    // 'prompt' にして、更新は PwaStatus のトースト経由でユーザーが
    // 「こうしんする」を押したときだけ反映されるようにする。
    registerType: 'prompt',
    injectRegister: null,
    includeAssets: ['favicon.svg'],
    manifest: {
      id: base,
      name: 'こどもミニゲーム',
      short_name: 'ミニゲーム',
      description: '子ども向けのミニゲーム集',
      lang: 'ja',
      display: 'standalone',
      categories: ['games', 'education'],
      theme_color: '#4C6EF5',
      background_color: '#FFFDF7',
      start_url: base,
      scope: base,
      icons: [
        {
          src: 'icons/icon-192.png',
          sizes: '192x192',
          type: 'image/png',
          purpose: 'any',
        },
        {
          src: 'icons/icon-512.png',
          sizes: '512x512',
          type: 'image/png',
          purpose: 'any',
        },
        {
          src: 'icons/icon-512.png',
          sizes: '512x512',
          type: 'image/png',
          purpose: 'maskable',
        },
      ],
    },
    strategies: 'injectManifest',
    srcDir: 'src/pwa',
    filename: 'sw.js',
    injectManifest: {
      // Rapier 0.21はbase64込みだと4.33MBになるため、同じWASMを独立素材へ出す。
      // 実バイナリは約2.94MiB。WASMも他の素材も既存の3MiB上限を維持する。
      maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
      // 車体GLB（約550KB / 7車種）もprecacheへ含める。オフラインでも
      // 「3Dクルマづくり」の車種切替が今までどおり成立するようにするため。
      globPatterns: ['**/*.{js,css,html,svg,png,jpg,jpeg,webp,ico,mp3,glb,wasm,webmanifest}', 'models/zoo-3d/*.glb.bin'],
      // Project Health Dashboard（Issue #526）は開発者向けの別ページであり、
      // 本体ゲームを遊ぶ子ども向け端末のPWAキャッシュを不要に増やさないため、
      // precache対象から明示的に除外する。VitePWAのcloseBundleは
      // projectHealthDashboardOutput（dist/src/project-health/ → dist/project-health/
      // への移動）より先に実行されるため、移動前後どちらのパスも除外する。
      globIgnores: ['models/zoo-3d/*.glb', 'project-health/**', 'src/project-health/**'],
      // 実際のprecache対象を既存ビルドから集計する。JSONはprecache対象外。
      manifestTransforms: [(entries) => {
        mkdirSync('dist/.vite', { recursive: true })
        writeFileSync('dist/.vite/precache.json', JSON.stringify(entries))
        return { manifest: entries, warnings: [] }
      }],
    },
  }),
  // VitePWAのcloseBundleより後に実行し、ここで生成する複製ページがprecache対象に
  // 二重で含まれないようにする（ナビゲーションはSWのnavigateFallbackが担う）。
  staticRoutePages(),
  sitemapFile(),
  projectHealthDashboardOutput(),
]

// Vitest の `test.projects` は各要素が独立した設定として扱われ、ルートの
// plugins / setupFiles / alias / globals を自動継承しない。`extends: true` に
// 頼ると setupFiles 等が読み込まれず大量のテストが失敗する既知の問題があるため
// （Issue #434 調査で47ファイル失敗を確認済み）、ここで一元管理した値を
// 各 project へ明示的に渡す。
// ビルド専用プラグイン（VitePWA / staticRoutePages / sitemapFile 等）は
// テスト起動時の不要な初期化を避けるため渡さない。
const testPlugins = [react(), threeGlobeUnusedDeps()]
const testSetupFiles = ['./src/test/setup.ts']
const testAlias = {
  'virtual:pwa-register/react': fileURLToPath(new URL('./src/test/pwaRegisterStub.ts', import.meta.url)),
}

// document / window / canvas 等の DOM API に依存するため jsdom が必要な `.test.ts`。
// `.test.tsx` は原則 React Testing Library の render を使うため dom project 側に
// 含めるが、逆に `.test.ts` は原則 DOM 非依存なので、ここに明示したファイルだけ
// 例外的に dom project 側へ回す。
// 一覧は `npx vitest run --exclude "**/*.test.tsx" --environment=node` を実際に
// 実行し、失敗したファイルから機械的に洗い出したもの（Issue #434 Phase1で最新
// main に対して再検証済み）。
const domDependentTestTsFiles = [
  'src/app/preventBrowserPageZoom.test.ts',
  'src/build/sitemap.test.ts',
  'src/components/flag-ball/flagPanelBall.test.ts',
  'src/games/earth-globe/data/worldFeatures.test.ts',
  'src/games/earth-globe/three/rotationControls.test.ts',
  'src/games/earth-globe/useReducedMotion.test.ts',
  'src/games/flag-pinball/themeStore.test.ts',
  'src/games/flag-roll-puzzle/useBoardScale.test.ts',
  'src/games/shared/progress/stageProgress.test.ts',
  'src/games/shared/music/pianoAudio.test.ts',
  'src/games/planet-globe/three/overviewVisual.test.ts',
  'src/games/planet-globe/three/planetRing.test.ts',
  'src/games/planet-globe/three/planetSurface.test.ts',
  'src/games/planet-globe/three/sunVisual.test.ts',
  'src/games/tsumiki-bowling/bowlingHaptics.test.ts',
  'src/seo/applyDocumentSeo.test.ts',
  'src/speech/speechEngine.test.ts',
  'src/speech/speechSettingsStore.test.ts',
  'src/utils/haptics.test.ts',
  'src/utils/quizSound.test.ts',
]

// 逆に `.test.tsx` の中で、render を行わずロジック（純粋関数・route定義の形など）
// だけを検証していて DOM に触れないと確認できたファイル。node で実行する。
const domIndependentTestTsxFiles = [
  'src/app/routes.gamePlaySurface.test.tsx',
  'src/games/world-travel-quiz/map/WorldTravelMap.test.tsx',
]

// 長距離の物理シミュレーション等、1テストあたり数秒級の重いテスト。
// Phase 1 では通常CI（`npm test` / `test:quick` 以外の既存フロー）から外さず、
// 将来の Fast CI / Nightly 分離（Issue #434）に備えて分類だけ用意しておく。
// 分類基準: 1テストあたり2秒を超える完走シミュレーションのみを対象にし、
// 件数が多いだけの通常ユニットテスト（komaWorld.test.ts 等）は含めない。
const slowTestFiles = [
  'src/games/flag-pinball/pinballSimulation.full.test.ts',
  'src/games/mini-4wd/race.full.test.ts',
  'src/games/domino-flag/dominoChain.test.ts',
  'src/games/domino-flag/dominoBigChain.test.ts',
  'src/games/domino-flag/dominoLongChain.test.ts',
  'src/games/domino-flag/dominoSeesawChain.test.ts',
  'src/games/domino-flag/dominoBall.test.ts',
  'src/games/flag-roll-adventure/adventureSimulation.test.ts',
]

// Project Health Dashboard（Issue #526）は本体ゲームと独立した別entry/別HTMLにする。
// index.html（本体ゲーム）からは一切参照しないため初期ロード・bundleへ影響しないが、
// 素朴に多エントリ化するとJS/CSSが本体と同じdist/assets/へ混在し、
// scripts/project-health/lib/bundleSize.mjs が集計する「本体ゲームのbundle size」に
// Dashboard分のサイズが混ざってしまう。出力先を dist/project-health/ 配下へ分離し、
// bundleSize.mjs 側でもそのディレクトリを除外することで指標を汚さないようにする。
// HTMLエントリ自体はsrc/project-health/index.htmlに置いており（リポジトリ直下の
// `project-health/` はCIの一時データ用に.gitignoreされているため置けない）、
// Viteのデフォルト挙動だと dist/src/project-health/index.html に出力されてしまう。
// これは src/build/projectHealthDashboardOutput.ts が closeBundle で
// dist/project-health/index.html へ移動する。
const isProjectHealthChunk = (moduleIds: readonly string[]) =>
  moduleIds.some((id) => id.includes('/src/project-health/'))

export default defineConfig({
  base,
  plugins,
  build: {
    manifest: true,
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL('./index.html', import.meta.url)),
        'project-health': fileURLToPath(new URL('./src/project-health/index.html', import.meta.url)),
      },
      output: {
        entryFileNames: (chunk) =>
          chunk.name === 'project-health' ? 'project-health/assets/[name]-[hash].js' : 'assets/[name]-[hash].js',
        chunkFileNames: (chunk) =>
          isProjectHealthChunk(chunk.moduleIds) ? 'project-health/assets/[name]-[hash].js' : 'assets/[name]-[hash].js',
        assetFileNames: (asset) => {
          const names = asset.names ?? (asset.name ? [asset.name] : [])
          const originalFileNames = 'originalFileNames' in asset ? (asset.originalFileNames as string[]) : []
          const isProjectHealthAsset = [...names, ...originalFileNames].some((name) =>
            name?.includes('project-health'),
          )
          return isProjectHealthAsset
            ? 'project-health/assets/[name]-[hash][extname]'
            : 'assets/[name]-[hash][extname]'
        },
      },
    },
  },
  test: {
    // Nightly の coverage 計測中は CPU-heavy なシミュレーションと DOM テストが
    // 通常実行より遅くなる。Vitest 既定の 5 秒を避け、全テストに共通の余裕を持たせる。
    testTimeout: 30_000,
    hookTimeout: 30_000,
    coverage: {
      provider: 'v8',
      reporter: ['text-summary', 'json-summary'],
      reportsDirectory: './coverage',
      exclude: ['**/*.test.ts', '**/*.test.tsx', 'src/test/**', '**/*.d.ts'],
    },
    projects: [
      {
        extends: false,
        plugins: testPlugins,
        test: {
          name: 'unit',
          pool: 'threads',
          testTimeout: 30_000,
          hookTimeout: 30_000,
          environment: 'node',
          globals: true,
          alias: testAlias,
          include: [
            'src/**/*.test.ts',
            ...domIndependentTestTsxFiles,
            'scripts/project-health/**/*.test.mjs',
            'scripts/e2e/**/*.test.mjs',
          ],
          exclude: [...domDependentTestTsFiles, ...slowTestFiles],
        },
      },
      {
        extends: false,
        plugins: testPlugins,
        test: {
          name: 'dom',
          pool: 'threads',
          testTimeout: 30_000,
          hookTimeout: 30_000,
          environment: 'jsdom',
          globals: true,
          setupFiles: testSetupFiles,
          alias: testAlias,
          include: ['src/**/*.test.tsx', ...domDependentTestTsFiles],
          exclude: domIndependentTestTsxFiles,
        },
      },
      {
        extends: false,
        plugins: testPlugins,
        test: {
          name: 'slow',
          pool: 'threads',
          testTimeout: 30_000,
          hookTimeout: 30_000,
          environment: 'node',
          globals: true,
          alias: testAlias,
          include: slowTestFiles,
        },
      },
    ],
  },
})
