import { lazy, type ComponentType, type ReactElement } from 'react'
import { Navigate, type RouteObject } from 'react-router-dom'
import Home from '../pages/Home'
import GamePlaySurface from '../components/GamePlaySurface'
import FlagQuizStart from '../games/flag-quiz/FlagQuizStart'
import FlagQuizLevelSelect from '../games/flag-quiz/FlagQuizLevelSelect'
import FlagQuizResult from '../games/flag-quiz/FlagQuizResult'
import WorkingVehicleQuizStart from '../games/working-vehicle-quiz/WorkingVehicleQuizStart'
import WorkingVehicleQuizLevelSelect from '../games/working-vehicle-quiz/WorkingVehicleQuizLevelSelect'
import WorkingVehicleQuizResult from '../games/working-vehicle-quiz/WorkingVehicleQuizResult'
import { VegetableQuizPlay, VegetableQuizResult, VegetableQuizStart } from '../games/vegetable-quiz/VegetableQuiz'
import { FruitQuizPlay, FruitQuizResult, FruitQuizStart } from '../games/fruit-quiz/FruitQuiz'
import MathQuizStart from '../games/math-quiz/MathQuizStart'
import MathQuizLevelSelect from '../games/math-quiz/MathQuizLevelSelect'
import MathQuizPlay from '../games/math-quiz/MathQuizPlay'
import MathQuizResult from '../games/math-quiz/MathQuizResult'
import { MODE_PATH as MATH_QUIZ_MODE_PATH } from '../games/math-quiz/types'
import type { MathQuizMode } from '../games/math-quiz/types'
import PrefectureQuizStart from '../games/prefecture-quiz/PrefectureQuizStart'
import PrefectureQuizResult from '../games/prefecture-quiz/PrefectureQuizResult'
import PrefecturePuzzleStart from '../games/prefecture-quiz/PrefecturePuzzleStart'
import { colorMixQuizRoutes } from '../games/color-mix-quiz/routes'
import { zoo3dRoutes } from '../games/zoo-3d/routes'
import { FlagQuizPlay, PanelFlagQuizPlay, WorkingVehicleQuizPlay, PrefectureQuizPlay, PrefecturePuzzlePlay } from './quizRouteComponents'

// 50m世界地図やmatter-js(物理エンジン)など、特定ゲームだけが必要とする重い依存は
// そのゲームを開くときだけ読込む。Vite PWAは生成されたchunkもprecacheするため、
// 初回取得後は他のゲームと同様にオフラインで遊べる。
//
// Suspense境界はここではなくApp.tsxに1つだけ置く（各ルートで個別にfallback={null}の
// Suspenseを持たせない）。GameIntroもその同じ境界の中に同居させることで、チャンク未解決の間は
// ゲーム本体・GameIntroの両方が丸ごとfallbackに置き換わり、GameIntroだけが先に見える
// 中間状態が構造的に発生しなくなる（詳細はApp.tsxのコメント、Issue #298を参照）。
const lazyRoute = (loader: () => Promise<{ default: ComponentType }>) => {
  const Screen = lazy(loader)
  return <Screen />
}

// 実プレイ画面（長押しメニュー・文字選択・画像ドラッグを抑制したい範囲）だけをGamePlaySurfaceで
// 包むための小さなヘルパー。開始画面・むずかしさ選択・結果画面には使わない（Issue #166）。
// ステージ選択とプレイ画面が同一route内で切り替わるゲーム（flag-roll-puzzle・domino-flag）は
// routeでは包まず、各コンポーネント内でプレイ側の描画だけを条件付きに包んでいる。
const playRoute = (element: ReactElement) => <GamePlaySurface>{element}</GamePlaySurface>

// さんすうクイズは4モード(add/sub/mul/div)ぶんの「むずかしさ選択・プレイ・結果」が
// 完全に同型のため、直書きの繰り返しを避けて配列から組み立てる。
const MATH_QUIZ_MODES: MathQuizMode[] = ['add', 'sub', 'mul', 'div']

export const routes: RouteObject[] = [
  { path: '/games/bee-garden', element: lazyRoute(() => import('../games/bee-garden/BeeGardenPlay')) },
  { path: '/games/block-craft', element: lazyRoute(() => import('../games/block-craft/BlockCraftPlay')) },
  { path: '/games/town-builder', element: lazyRoute(() => import('../games/town-builder/TownBuilderPlay')) },
  // むずかしさ えらびと しょうぶが 同じrouteにあるため、プレイ面はゲーム内で包む。
  { path: '/games/iro-no-yuka', element: lazyRoute(() => import('../games/iro-no-yuka/IroNoYukaPlay')) },
  // むずかしさ えらびと パレードが 同じrouteにあるため、プレイ面はゲーム内で包む。
  { path: '/games/kazoete-parade', element: lazyRoute(() => import('../games/kazoete-parade/KazoeteParadePlay')) },
  { path: '/games/jelly-merge', element: lazyRoute(() => import('../games/jelly-merge/JellyMergePlay')) },
  // 花束の完成画面では長押し抑制を外すため、プレイ面はゲーム内で包む。
  { path: '/games/pixel-garden', element: lazyRoute(() => import('../games/pixel-garden/PixelGardenPlay')) },
  // コース・にんずう えらびと すごろくが 同じrouteにあるため、プレイ面はゲーム内で包む。
  { path: '/games/sugoroku', element: lazyRoute(() => import('../games/sugoroku/SugorokuPlay')) },
  // しゅるい えらび・まどり・そとがわ・かんせいが 同じrouteにあるため、プレイ面はゲーム内で包む。
  { path: '/games/house-builder', element: lazyRoute(() => import('../games/house-builder/HouseBuilderPlay')) },
  // どうぶつ・コース えらびと レースが 同じrouteにあるため、プレイ面はゲーム内で包む。
  { path: '/games/gochiso-race', element: lazyRoute(() => import('../games/gochiso-race/GochisoRacePlay')) },
  // あいて えらびと しょうぶが 同じrouteにあるため、プレイ面はゲーム内で包む。
  { path: '/games/homerun-derby', element: lazyRoute(() => import('../games/homerun-derby/HomerunDerbyPlay')) },
  // タイトル・つくる・レーンが同じrouteにあるため、プレイ面はゲーム内で包む。
  { path: '/games/kaiten-sushi', element: lazyRoute(() => import('../games/kaiten-sushi/KaitenSushiPlay')) },
  // タイトルとプレイが同じrouteにあるため、プレイ面はゲーム内で包む。
  { path: '/games/fishing-pond', element: lazyRoute(() => import('../games/fishing-pond/FishingPondPlay')) },
  { path: '/games/venom-lab', element: lazyRoute(() => import('../games/venom-lab/VenomLabPlay')) },
  // タイトルとプレイ画面が同じrouteにあるため、プレイ面はゲーム内で包む。
  { path: '/games/forest-delivery', element: lazyRoute(() => import('../games/forest-delivery/ForestDeliveryPlay')) },
  { path: '/games/rhythm-pon', element: lazyRoute(() => import('../games/rhythm-pon/RhythmPlay')) },
  { path: '/games/origami-play', element: lazyRoute(() => import('../games/origami-play/OrigamiPlay')) },
  { path: '/games/draw-goal', element: lazyRoute(() => import('../games/draw-goal/DrawGoalPlay')) },
  { path: '/games/magic-sandbox', element: lazyRoute(() => import('../games/magic-sandbox/MagicSandboxPlay')) },
  { path: '/games/magic-sandbox-3d', element: lazyRoute(() => import('../games/magic-sandbox-3d/Play')) },
  { path: '/games/soft-cream', element: lazyRoute(() => import('../games/soft-cream/SoftCreamPlay')) },
  { path: '/games/treasure-dig', element: lazyRoute(() => import('../games/treasure-dig/TreasureDigPlay')) },
  { path: '/games/water-wheel-maze', element: lazyRoute(() => import('../games/water-wheel-maze/WaterWheelMazePlay')) },
  // 選択画面とプレイ画面が同一route内で切り替わるため、GamePlaySurfaceはここでは包まず
  // ShinkeisuijakuPlay内でプレイ側の描画だけを条件付きに包んでいる。
  { path: '/games/shinkeisuijaku', element: lazyRoute(() => import('../games/shinkeisuijaku/ShinkeisuijakuPlay')) },
  // むずかしさ選択・プレイ・結果が同一route内で切り替わるため、GamePlaySurfaceはここでは包まず
  // PyokoTouchPlay内でプレイ側の描画だけを条件付きに包んでいる。
  { path: '/games/pyoko-touch', element: lazyRoute(() => import('../games/pyoko-touch/PyokoTouchPlay')) },
  // コース選択・プレイ・結果が同一route内で切り替わるため、GamePlaySurfaceはここでは包まず
  // HoshiTsunagiPlay内でプレイ側の描画だけを条件付きに包んでいる。
  { path: '/games/hoshi-tsunagi', element: lazyRoute(() => import('../games/hoshi-tsunagi/HoshiTsunagiPlay')) },
  // ステージ選択とプレイ画面が同一route内で切り替わるため、GamePlaySurfaceはここでは包まず
  // RoboKuzushiPlay内でプレイ側の描画だけを条件付きに包んでいる。
  { path: '/games/robo-kuzushi', element: lazyRoute(() => import('../games/robo-kuzushi/RoboKuzushiPlay')) },
  // ステージ選択とプレイ画面が同一route内で切り替わるため、GamePlaySurfaceはここでは包まず
  // MatoAtePlay内でプレイ側の描画だけを条件付きに包んでいる。
  { path: '/games/mato-ate', element: lazyRoute(() => import('../games/mato-ate/MatoAtePlay')) },
  // ステージ選択とプレイ画面が同一route内で切り替わるため、GamePlaySurfaceはここでは包まず
  // BidamaShooterPlay内でプレイ側の描画だけを条件付きに包んでいる。
  { path: '/games/bidama-shooter', element: lazyRoute(() => import('../games/bidama-shooter/BidamaShooterPlay')) },
  // タイトル・プレイ画面が同一route内で切り替わるため、GamePlaySurfaceはここでは包まず
  // DotAdventurePlay内でプレイ側の描画だけを条件付きに包んでいる。
  { path: '/games/dot-adventure', element: lazyRoute(() => import('../games/dot-adventure/DotAdventurePlay')) },
  // どうぶつえん（エリア）と どうぶつレースじょうが 別のURL。どちらもプレイ面はゲーム内で包む。
  { path: '/games/zoo-3d', children: zoo3dRoutes },
  // タイトル・プレイ画面が同一route内で切り替わるため、GamePlaySurfaceはここでは包まず
  // DotZooPlay内でプレイ側の描画だけを条件付きに包んでいる。
  { path: '/games/dot-zoo', element: lazyRoute(() => import('../games/dot-zoo/DotZooPlay')) },
  // タイトル・プレイ画面が同一route内で切り替わるため、GamePlaySurfaceはここでは包まず
  // DotAquariumPlay内でプレイ側の描画だけを条件付きに包んでいる。
  { path: '/games/dot-aquarium', element: lazyRoute(() => import('../games/dot-aquarium/DotAquariumPlay')) },
  // タイトル・プレイ画面が同一route内で切り替わるため、GamePlaySurfaceはここでは包まず
  // DotRunPlay内でプレイ側の描画だけを条件付きに包んでいる。
  { path: '/games/dot-run', element: lazyRoute(() => import('../games/dot-run/DotRunPlay')) },
  // タイトル・プレイ画面が同一route内で切り替わるため、GamePlaySurfaceはここでは包まず
  // JishakuPitattoPlay内でプレイ側の描画だけを条件付きに包んでいる。
  { path: '/games/jishaku-pitatto', element: lazyRoute(() => import('../games/jishaku-pitatto/JishakuPitattoPlay')) },
  // あそびかた選択・プレイ・結果が同一route内で切り替わるため、GamePlaySurfaceはここでは包まず
  // ShabonPachinPlay内でプレイ側の描画だけを条件付きに包んでいる。
  { path: '/games/tonton-sumo', element: lazyRoute(() => import('../games/tonton-sumo/TontonSumoPlay')) },
  { path: '/games/shabon-pachin', element: lazyRoute(() => import('../games/shabon-pachin/ShabonPachinPlay')) },
  // ステージ選択・プレイ・結果が同一route内で切り替わるため、GamePlaySurfaceはここでは包まず
  // OnajiPonPlay内でプレイ側の描画だけを条件付きに包んでいる。
  { path: '/games/onaji-pon', element: lazyRoute(() => import('../games/onaji-pon/OnajiPonPlay')) },
  // タイトル・よびだし・ぼくじょう・とっくん・たいかいが同一route内で切り替わるため、GamePlaySurfaceはここでは包まず
  // DotMonsterFarmPlay内でプレイ側の描画だけを条件付きに包んでいる。
  { path: '/games/dot-monster-farm', element: lazyRoute(() => import('../games/dot-monster-farm/DotMonsterFarmPlay')) },
  { path: '/games/borg-battle', element: lazyRoute(() => import('../games/borg-battle/BorgBattle')) },
  { path: '/games/eclipse-drift', element: playRoute(lazyRoute(() => import('../games/eclipse-drift/EclipseDrift'))) },
  { path: '/games/batoen', element: lazyRoute(() => import('../games/batoen/BatoenPlay')) },
  // コース選択・レース・結果が同一route内で切り替わるため、プレイ面はゲーム内で包む。
  { path: '/games/pixel-kart', element: lazyRoute(() => import('../games/pixel-kart/PixelKartPlay')) },
  // タイトル・マップ・おはなし・プレイが同一route内で切り替わるため、プレイ面はゲーム内で包む。
  { path: '/games/dot-bomb', element: lazyRoute(() => import('../games/dot-bomb/DotBombPlay')) },
  // メニュー・かたち・いろ・やく・できあがりが同一route内で切り替わるため、プレイ面はゲーム内で包む。
  { path: '/games/kurukuru-rokuro', element: lazyRoute(() => import('../games/kurukuru-rokuro/KurukuruRokuroPlay')) },
  // むし・あいて・ばしょ えらびと たたかいが 同一route内で切り替わるため、プレイ面はゲーム内で包む。
  { path: '/games/kabukuwa-battle', element: lazyRoute(() => import('../games/kabukuwa-battle/KabukuwaBattlePlay')) },
  // タイトル・プレイ画面が同一route内で切り替わるため、プレイ面はゲーム内で包む。
  { path: '/games/tsumiki-3d', element: lazyRoute(() => import('../games/tsumiki-3d/Tsumiki3dPlay')) },
  // タイトル・モンスターえらび・バトル・けっかが同一route内で切り替わるため、プレイ面はゲーム内で包む。
  { path: '/games/koro-mon-battle', element: lazyRoute(() => import('../games/koro-mon-battle/KoroMonBattlePlay')) },
  { path: '/', element: <Home /> },
  { path: '/games/puni-slime', element: playRoute(lazyRoute(() => import('../games/puni-slime/PuniSlimePlay'))) },
  { path: '/games/animal-bath', element: lazyRoute(() => import('../games/animal-bath/AnimalBathPlay')) },
  { path: '/games/bento-builder', element: playRoute(lazyRoute(() => import('../games/bento-builder/BentoBuilderPlay'))) },
  { path: '/games/circuit-racing', element: lazyRoute(() => import('../games/circuit-racing/CircuitRacingPlay')) },
  { path: '/games/train-journey', element: lazyRoute(() => import('../games/train-journey/TrainJourneyPlay')) },
  { path: '/games/crane-game', element: lazyRoute(() => import('../games/crane-game/CraneGamePlay')) },
  { path: '/games/putter-golf', element: lazyRoute(() => import('../games/putter-golf/PutterGolfPlay')) },
  { path: '/games/oekaki-korokoro', element: playRoute(lazyRoute(() => import('../games/oekaki-korokoro/OekakiKorokoroPlay'))) },
  { path: '/games/flag-quiz', element: <FlagQuizStart /> },
  { path: '/games/flag-quiz/flag-to-name', element: <FlagQuizLevelSelect mode="flagToName" /> },
  {
    path: '/games/flag-quiz/flag-to-name/:level/play',
    element: playRoute(<FlagQuizPlay mode="flagToName" />),
  },
  {
    path: '/games/flag-quiz/flag-to-name/:level/result',
    element: <FlagQuizResult mode="flagToName" />,
  },
  { path: '/games/flag-quiz/name-to-flag', element: <FlagQuizLevelSelect mode="nameToFlag" /> },
  {
    path: '/games/flag-quiz/name-to-flag/:level/play',
    element: playRoute(<FlagQuizPlay mode="nameToFlag" />),
  },
  {
    path: '/games/flag-quiz/name-to-flag/:level/result',
    element: <FlagQuizResult mode="nameToFlag" />,
  },
  { path: '/games/flag-quiz/panel-flag', element: <FlagQuizLevelSelect mode="panelFlag" /> },
  {
    path: '/games/flag-quiz/panel-flag/:level/play',
    element: playRoute(<PanelFlagQuizPlay />),
  },
  {
    path: '/games/flag-quiz/panel-flag/:level/result',
    element: <FlagQuizResult mode="panelFlag" />,
  },
  { path: '/games/working-vehicle-quiz', element: <WorkingVehicleQuizStart /> },
  {
    path: '/games/working-vehicle-quiz/photo-to-name',
    element: <WorkingVehicleQuizLevelSelect mode="photoToName" />,
  },
  {
    path: '/games/working-vehicle-quiz/photo-to-name/:level/play',
    element: playRoute(<WorkingVehicleQuizPlay mode="photoToName" />),
  },
  {
    path: '/games/working-vehicle-quiz/photo-to-name/:level/result',
    element: <WorkingVehicleQuizResult mode="photoToName" />,
  },
  {
    path: '/games/working-vehicle-quiz/name-to-photo',
    element: <WorkingVehicleQuizLevelSelect mode="nameToPhoto" />,
  },
  {
    path: '/games/working-vehicle-quiz/name-to-photo/:level/play',
    element: playRoute(<WorkingVehicleQuizPlay mode="nameToPhoto" />),
  },
  {
    path: '/games/working-vehicle-quiz/name-to-photo/:level/result',
    element: <WorkingVehicleQuizResult mode="nameToPhoto" />,
  },
  { path: '/games/vegetable-quiz', element: <VegetableQuizStart /> },
  { path: '/games/vegetable-quiz/image-to-name/play', element: playRoute(<VegetableQuizPlay mode="imageToName" />) },
  { path: '/games/vegetable-quiz/image-to-name/result', element: <VegetableQuizResult mode="imageToName" /> },
  { path: '/games/vegetable-quiz/name-to-image/play', element: playRoute(<VegetableQuizPlay mode="nameToImage" />) },
  { path: '/games/vegetable-quiz/name-to-image/result', element: <VegetableQuizResult mode="nameToImage" /> },
  { path: '/games/fruit-quiz', element: <FruitQuizStart /> },
  { path: '/games/fruit-quiz/image-to-name/play', element: playRoute(<FruitQuizPlay mode="imageToName" />) },
  { path: '/games/fruit-quiz/image-to-name/result', element: <FruitQuizResult mode="imageToName" /> },
  { path: '/games/fruit-quiz/name-to-image/play', element: playRoute(<FruitQuizPlay mode="nameToImage" />) },
  { path: '/games/fruit-quiz/name-to-image/result', element: <FruitQuizResult mode="nameToImage" /> },
  { path: '/games/math-quiz', element: <MathQuizStart /> },
  { path: '/games/color-mix-quiz', children: colorMixQuizRoutes },
  // 単体で軽いゲームも増設時の初期bundle累積を避け、開く時に読み込む。
  { path: '/games/color-paint-puzzle', element: playRoute(lazyRoute(() => import('../games/color-paint-puzzle/ColorPaintPuzzlePlay'))) },
  { path: '/games/block-puzzle', element: lazyRoute(() => import('../games/block-puzzle/BlockPuzzlePlay')) },
  { path: '/games/pukupuka-rescue', element: playRoute(lazyRoute(() => import('../games/pukupuka-rescue/PukupukaRescuePlay'))) },
  // こっきピンボールは物理エンジン(matter-js)を含み main chunk のサイズ警告を超えるため、
  // 旅行クイズの世界地図と同様に開くときだけ読込む。
  { path: '/games/flag-pinball', element: lazyRoute(() => import('../games/flag-pinball/FlagPinballSelect')) },
  { path: '/games/flag-pinball/play', element: playRoute(lazyRoute(() => import('../games/flag-pinball/FlagPinballPlay'))) },
  { path: '/games/flag-pinball/result', element: lazyRoute(() => import('../games/flag-pinball/FlagPinballResult')) },
  // 国旗選択一覧とプレイ画面が同一route内で切り替わるため、GamePlaySurfaceはここでは包まず
  // DominoFlagPlay内でプレイ側の描画だけを条件付きに包んでいる。
  { path: '/games/domino-flag', element: lazyRoute(() => import('../games/domino-flag/DominoFlagPlay')) },
  // 選択画面と、Three.js・Rapier(wasm)を使うプレイ画面を必要なときだけ読込む。
  { path: '/games/flag-roll-maze', element: lazyRoute(() => import('../games/flag-roll-maze/FlagRollMazeSelect')) },
  { path: '/games/flag-roll-maze/play', element: playRoute(lazyRoute(() => import('../games/flag-roll-maze/FlagRollMazePlay'))) },
  { path: '/games/snowball-roll', element: lazyRoute(() => import('../games/snowball-roll/SnowballRoll')) },
  // こっきコロコロパズルも物理エンジン(matter-js)を含むため、開くときだけ読込む。
  // 選択画面とプレイ画面が同一route内で切り替わるため、GamePlaySurfaceはここでは包まず
  // FlagRollPuzzlePlay内でプレイ側の描画だけを条件付きに包んでいる。
  { path: '/games/flag-roll-puzzle', element: lazyRoute(() => import('../games/flag-roll-puzzle/FlagRollPuzzlePlay')) },
  { path: '/games/earth-globe', element: playRoute(lazyRoute(() => import('../games/earth-globe/EarthGlobePlay'))) },
  { path: '/games/planet-globe', element: playRoute(lazyRoute(() => import('../games/planet-globe/PlanetGlobePlay'))) },
  { path: '/games/rail-builder', element: playRoute(lazyRoute(() => import('../games/rail-builder/RailBuilderPlay'))) },
  { path: '/games/marble-course', element: playRoute(lazyRoute(() => import('../games/marble-course/MarbleCoursePlay'))) },
  // 3Dクルマづくりもthree.jsを含むため、開くときだけ読込む。
  { path: '/games/car-builder', element: playRoute(lazyRoute(() => import('../games/car-builder/CarBuilderPlay'))) },
  { path: '/games/car-road-builder', element: lazyRoute(() => import('../games/car-road-builder/CarRoadBuilderStageSelect')) },
  { path: '/games/car-road-builder/play', element: playRoute(lazyRoute(() => import('../games/car-road-builder/CarRoadBuilderPlay'))) },
  { path: '/games/flag-roll-adventure', element: lazyRoute(() => import('../games/flag-roll-adventure/FlagRollAdventureSelect')) },
  { path: '/games/flag-roll-adventure/play', element: playRoute(lazyRoute(() => import('../games/flag-roll-adventure/FlagRollAdventurePlay'))) },
  { path: '/games/flag-roll-adventure/goal', element: lazyRoute(() => import('../games/flag-roll-adventure/FlagRollAdventureGoal')) },
  { path: '/games/prefecture-quiz', element: <PrefectureQuizStart /> },
  { path: '/games/prefecture-quiz/puzzle', element: <PrefecturePuzzleStart /> },
  { path: '/games/prefecture-quiz/puzzle/:region/play', element: playRoute(<PrefecturePuzzlePlay />) },
  { path: '/games/prefecture-quiz/:mode/play', element: playRoute(<PrefectureQuizPlay />) },
  { path: '/games/prefecture-quiz/:mode/result', element: <PrefectureQuizResult /> },
  { path: '/games/world-travel-quiz', element: lazyRoute(() => import('../games/world-travel-quiz/WorldTravelQuizStart')) },
  { path: '/games/world-travel-quiz/:region/answer-mode', element: lazyRoute(() => import('../games/world-travel-quiz/WorldTravelAnswerModeSelect')) },
  { path: '/games/world-travel-quiz/:region/:answerMode/play', element: playRoute(lazyRoute(() => import('../games/world-travel-quiz/WorldTravelQuizPlay'))) },
  { path: '/games/world-travel-quiz/:region/:answerMode/result', element: lazyRoute(() => import('../games/world-travel-quiz/WorldTravelQuizResult')) },
  { path: '/games/japan-travel-quiz', element: lazyRoute(() => import('../games/japan-travel-quiz/JapanTravelQuizStart')) },
  { path: '/games/japan-travel-quiz/play', element: playRoute(lazyRoute(() => import('../games/japan-travel-quiz/JapanTravelQuizPlay'))) },
  { path: '/games/japan-travel-quiz/result', element: lazyRoute(() => import('../games/japan-travel-quiz/JapanTravelQuizResult')) },
  { path: '/games/piano-play', element: playRoute(lazyRoute(() => import('../games/piano-play/PianoPlay'))) },
  // コマバトルはThree.js・Rapier(wasm)を含むため、開くときだけ読込む。
  // コマ選択とバトル画面が同一route内で切り替わるため、GamePlaySurfaceはここでは包まず
  // KomaBattlePlay内でバトル側の描画だけを条件付きに包んでいる。
  { path: '/games/koma-battle', element: lazyRoute(() => import('../games/koma-battle/KomaBattlePlay')) },
  // つみきボウリングもThree.js・Rapier(wasm)を含むため、開くときだけ読込む。
  // ステージ選択とプレイ画面は同一route内(TsumikiBowlingPlay)で切り替わるが、
  // どちらも実プレイ面として扱ってrouteでGamePlaySurfaceへまとめて包んでいる。
  { path: '/games/tsumiki-bowling', element: playRoute(lazyRoute(() => import('../games/tsumiki-bowling/TsumikiBowlingPlay'))) },
  ...MATH_QUIZ_MODES.flatMap((mode) => [
    {
      path: `/games/math-quiz/${MATH_QUIZ_MODE_PATH[mode]}`,
      element: <MathQuizLevelSelect mode={mode} />,
    },
    {
      path: `/games/math-quiz/${MATH_QUIZ_MODE_PATH[mode]}/:level/play`,
      element: playRoute(<MathQuizPlay mode={mode} />),
    },
    {
      path: `/games/math-quiz/${MATH_QUIZ_MODE_PATH[mode]}/:level/result`,
      element: <MathQuizResult mode={mode} />,
    },
  ]),
  // 旧URL（むずかしさ追加前）のブックマークやホーム画面ショートカット互換のためのリダイレクト。
  // 旧 /play は現在の全105か国を出題する「むずかしい」へ倒す。
  // 旧 /result は state（正解数など）に依存するため復元できず、開始画面へ戻す。
  {
    path: '/games/flag-quiz/play',
    element: <Navigate to="/games/flag-quiz/flag-to-name/hard/play" replace />,
  },
  {
    path: '/games/flag-quiz/flag-to-name/play',
    element: <Navigate to="/games/flag-quiz/flag-to-name/hard/play" replace />,
  },
  {
    path: '/games/flag-quiz/name-to-flag/play',
    element: <Navigate to="/games/flag-quiz/name-to-flag/hard/play" replace />,
  },
  { path: '/games/flag-quiz/result', element: <Navigate to="/games/flag-quiz" replace /> },
  {
    path: '/games/flag-quiz/flag-to-name/result',
    element: <Navigate to="/games/flag-quiz" replace />,
  },
  {
    path: '/games/flag-quiz/name-to-flag/result',
    element: <Navigate to="/games/flag-quiz" replace />,
  },
  { path: '/games/mini-4wd', element: lazyRoute(() => import('../games/mini-4wd/Mini4wdPlay')) },
  { path: '/games/hanabi-don', element: lazyRoute(() => import('../games/hanabi-don/HanabiDonPlay')) },
  { path: '/games/sea-breeze-fleet', element: lazyRoute(() => import('../games/sea-breeze-fleet/FleetGame')) },
  { path: '/games/star-parade', element: lazyRoute(() => import('../games/star-parade/StarParadeGame')) },
  { path: '/games/stripe-rally', element: lazyRoute(() => import('../games/stripe-rally/StripeRally')) },
  { path: '/games/frog-chorus', element: playRoute(lazyRoute(() => import('../games/frog-chorus/FrogChorusGame'))) },
  { path: '/games/fukuwarai', element: lazyRoute(() => import('../games/fukuwarai/FukuwaraiPlay')) },
  { path: '*', element: <Navigate to="/" replace /> },
]
