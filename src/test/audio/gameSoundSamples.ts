import { playLaunch, playScore } from '../../games/flag-pinball/sounds'
import { borgSound } from '../../games/borg-battle/sounds'
import { playBatoenSound, type BatoenSound } from '../../games/batoen/sounds'
import { pop, trickle } from '../../games/magic-sandbox-3d/sounds'
import * as softCream from '../../games/soft-cream/sounds'
import { playBeeSound } from '../../games/bee-garden/sounds'
/**
 * 音量をそろえるために測る、ゲームごとの「代表的な効果音」。
 * gameSoundLevels.test.ts がここに並んだ音を実際に描き起こして大きさを測り、
 * ゲームどうしの大きさの差を src/audio/gameSoundLevels.ts の補正値でそろえる。
 *
 * ゲームを追加したら、そのゲームでよく鳴る音（タップ・せいかい・クリアなど）をここへ足す。
 * かべ・バンパー・ドミノのカタカタのように連打で鳴る細かい音は、わざと控えめなので入れない。
 * BGM や走行音のように鳴り続ける音は background: true にする（効果音より小さいことだけ確かめる）。
 * ステージや場面で曲が変わるゲームは、1曲だけ大きいのを見逃さないよう、すべての曲を登録する。
 */
import type { SoundSample } from './soundMeter'
import { playCraftSound, playNote } from '../../games/block-craft/sounds'
import { playTownSound } from '../../games/town-builder/sounds'
import { playIroSound } from '../../games/iro-no-yuka/sounds'
import { playParadeSound } from '../../games/kazoete-parade/sounds'
import { playGardenSound } from '../../games/pixel-garden/sounds'
import { playJellySound } from '../../games/jelly-merge/sounds'
import { playFishingSound } from '../../games/fishing-pond/sounds'
import { scale } from '../../games/frog-chorus/music'
import { playFrog, playPondTap } from '../../games/frog-chorus/sounds'
import * as fukuwarai from '../../games/fukuwarai/sounds'
import * as gochiso from '../../games/gochiso-race/sounds'
import { playDerbySound } from '../../games/homerun-derby/sounds'
import * as house from '../../games/house-builder/sounds'
import { playSushiSound } from '../../games/kaiten-sushi/sounds'
import { playSugorokuSound } from '../../games/sugoroku/sounds'
import { playLabSound } from '../../games/venom-lab/sounds'
import * as quiz from '../../utils/quizSound'
import { PianoAudioEngine } from '../../games/shared/music/pianoAudio'
import { PIANO_NOTES } from '../../games/shared/music/notes'
import * as animalBath from '../../games/animal-bath/sounds'
import { playBentoSound } from '../../games/bento-builder/sounds'
import { playBlockLandSound, playLineClearSound, playStackFullSound } from '../../games/block-puzzle/sounds'
import * as carBuilder from '../../games/car-builder/sounds'
import * as circuit from '../../games/circuit-racing/sounds'
import { playRoadEditSound } from '../../games/car-road-builder/sounds'
import { craneSound } from '../../games/crane-game/craneSound'
import * as dotAdventure from '../../games/dot-adventure/sounds'
import * as dotAquarium from '../../games/dot-aquarium/sounds'
import * as dotBomb from '../../games/dot-bomb/sounds'
import { WORLDS as DOT_BOMB_WORLDS } from '../../games/dot-bomb/stages'
import * as dotMonsterFarm from '../../games/dot-monster-farm/sounds'
import * as dotRun from '../../games/dot-run/sounds'
import { STAGES as DOT_RUN_STAGES } from '../../games/dot-run/stages'
import * as dotZoo from '../../games/dot-zoo/sounds'
import { playStarSound as playDrawGoalStarSound, playWarpSound as playDrawGoalWarpSound } from '../../games/draw-goal/sounds'
import { playGlobeZoomSound } from '../../games/earth-globe/sounds'
import { playDeliverySound } from '../../games/forest-delivery/sounds'
import * as flagPuzzle from '../../games/flag-roll-puzzle/sounds'
import * as hanabi from '../../games/hanabi-don/sounds'
import * as koroMon from '../../games/koro-mon-battle/sounds'
import * as hoshi from '../../games/hoshi-tsunagi/sounds'
import * as starParade from '../../games/star-parade/sounds'
import { fleetSound } from '../../games/sea-breeze-fleet/sounds'
import { raceChime } from '../../games/stripe-rally/sounds'
import { playZooSound } from '../../games/zoo-3d/sounds'
import * as jishaku from '../../games/jishaku-pitatto/sounds'
import { STAGES as JISHAKU_STAGES } from '../../games/jishaku-pitatto/stages'
import * as kabukuwa from '../../games/kabukuwa-battle/sounds'
import * as rokuro from '../../games/kurukuru-rokuro/sounds'
import * as sandbox from '../../games/magic-sandbox/sounds'
import * as marble from '../../games/marble-course/sounds'
import * as mato from '../../games/mato-ate/sounds'
import * as bidama from '../../games/bidama-shooter/sounds'
import { playMiniSound, startMiniBgm } from '../../games/mini-4wd/sounds'
import * as oekaki from '../../games/oekaki-korokoro/sounds'
import * as onaji from '../../games/onaji-pon/sounds'
import * as origami from '../../games/origami-play/sounds'
import { KartAudio } from '../../games/pixel-kart/audio'
import { COURSES as KART_COURSES } from '../../games/pixel-kart/courses'
import * as pukupuka from '../../games/pukupuka-rescue/sounds'
import { playPlanetUiSound } from '../../games/planet-globe/sounds'
import { playSlimeSound } from '../../games/puni-slime/slimeSound'
import { golfSound } from '../../games/putter-golf/golfSound'
import * as pyoko from '../../games/pyoko-touch/sounds'
import * as rhythm from '../../games/rhythm-pon/sounds'
import * as robo from '../../games/robo-kuzushi/sounds'
import * as sumo from '../../games/tonton-sumo/sounds'
import * as shabon from '../../games/shabon-pachin/sounds'
import * as shinkei from '../../games/shinkeisuijaku/sounds'
import { playSnowSound } from '../../games/snowball-roll/sounds'
import { journeySound } from '../../games/train-journey/journeySound'
import * as treasure from '../../games/treasure-dig/sounds'
import * as tsumiki3d from '../../games/tsumiki-3d/sounds'
import { createBowlingSoundController } from '../../games/tsumiki-bowling/bowlingSound'
import * as waterWheel from '../../games/water-wheel-maze/sounds'

export type GameSoundSample = SoundSample & {
  /** BGM・走行音など鳴り続ける音。ゲームの大きさの基準には入れず、効果音より小さいことだけ確かめる。 */
  background?: boolean
}

const sample = (name: string, play: SoundSample['play']): GameSoundSample => ({ name, play })
const background = (name: string, seconds: number, play: SoundSample['play']): GameSoundSample => ({ name, play, seconds, background: true })
const songs = <T extends string>(ids: readonly T[], start: (id: T) => () => void): GameSoundSample[] =>
  ids.map((id) => background(`BGM ${id}`, 3, () => start(id)))

/** クイズ共通の「ピンポーン」「ブブー」。 */
const QUIZ_ANSWER = [sample('せいかい', quiz.playCorrectSound), sample('ふせいかい', quiz.playIncorrectSound)]

function pianoNotes(count: number): SoundSample['play'] {
  return ({ advance }) => {
    // 音源ファイルを読み込めないテスト環境では、読み込み前と同じ合成音で鳴る。
    // この合成音は録音音源とほぼ同じ大きさに合わせてある（ffmpegで音源を描き起こして確認済み）。
    const engine = new PianoAudioEngine()
    for (const note of PIANO_NOTES.slice(0, count)) {
      engine.playNote(note, 400)
      advance(400)
    }
    return () => engine.dispose()
  }
}

export const GAME_SOUND_SAMPLES: Readonly<Record<string, readonly GameSoundSample[]>> = {
  batoen: (['pick', 'start', 'roll', 'face', 'attack', 'heal', 'guard', 'transform', 'win', 'lose',
    'critical', 'poison', 'sleep', 'reflect', 'charge', 'again', 'eraser', 'reverse', 'awaken', 'stand'] satisfies BatoenSound[])
    .map(sound => sample(sound, () => playBatoenSound(sound))),
  'frog-chorus': [
    ...scale.map(({ id, note }) => sample(note + 'の かえる', () => playFrog(id))),
    sample('タップ', playPondTap),
  ],
  fukuwarai: [
    sample('ぺたっ', fukuwarai.playStick),
    sample('ひとつ もどす', fukuwarai.playUndo),
    sample('ぜんぶ おけた', fukuwarai.playReady),
    sample('めかくしを とる', fukuwarai.playReveal),
    sample('ぽん', () => fukuwarai.playPop(2)),
    sample('えらぶ', fukuwarai.playSelect),
    sample('そっくり', () => fukuwarai.playResult('perfect')),
    sample('にてる', () => fukuwarai.playResult('good')),
    sample('おもしろい かお', () => fukuwarai.playResult('funny')),
    background('BGM', 6, fukuwarai.startBgm),
  ],
  'bee-garden': [sample('とぶ', () => playBeeSound()), sample('クリア', () => playBeeSound(true))],
  'block-craft': [
    sample('おく', () => playCraftSound('place')), sample('こわす', () => playCraftSound('remove')), sample('えらぶ', () => playCraftSound('select')),
    sample('そだつ', () => playCraftSound('grow')), sample('たから', () => playCraftSound('treasure')), sample('ぜんぶ みつけた', () => playCraftSound('complete')),
    sample('どうぶつ', () => playCraftSound('pet')), sample('あるく', () => playCraftSound('step')),
    sample('ようがんが かたまる', () => playCraftSound('cool')), sample('こむぎ', () => playCraftSound('harvest')), sample('えさ', () => playCraftSound('feed')),
    sample('あかちゃん', () => playCraftSound('baby')), sample('けいと', () => playCraftSound('shear')),
    sample('クラフト', () => playCraftSound('craft')), sample('ドア', () => playCraftSound('door')), sample('ばくだんの ひ', () => playCraftSound('fuse')),
    sample('ドカーン', () => playCraftSound('boom')), sample('おやすみ', () => playCraftSound('sleep')), sample('おはよう', () => playCraftSound('morning')),
    sample('たべる', () => playCraftSound('eat')), sample('おんぷ ド', () => playNote(0)), sample('おんぷ たかい ド', () => playNote(7)),
    sample('ぬる', () => playCraftSound('paint')), sample('ドラゴンが うまれる', () => playCraftSound('hatch')),
    sample('ドラゴンの ひ', () => playCraftSound('flame')), sample('ワープ', () => playCraftSound('warp')), sample('はなび', () => playCraftSound('firework')),
    sample('ゆきだるま', () => playCraftSound('snowman')), sample('ベル', () => playCraftSound('bell')),
    sample('オルゴール', () => playCraftSound('musicbox')), sample('プレゼント', () => playCraftSound('gift')),
    sample('あめ', () => playCraftSound('rain')), sample('ゆき', () => playCraftSound('snow')), sample('できたこと', () => playCraftSound('medal')), sample('はねる', () => playCraftSound('boing')),
    sample('でんしゃの けいてき', () => playCraftSound('horn')), sample('ふみきり', () => playCraftSound('crossing')),
  ],
  'town-builder': [sample('おく', () => playTownSound('build')), sample('みち', () => playTownSound('road')), sample('けす', () => playTownSound('erase')), sample('そだつ', () => playTownSound('grow')), sample('3Dで みる', () => playTownSound('view')), sample('のる', () => playTownSound('ride'))],
  'iro-no-yuka': [
    sample('カウント', () => playIroSound('count')),
    sample('スタート', () => playIroSound('go')),
    sample('いどう', () => playIroSound('step')),
    sample('かんばんが かわる', () => playIroSound('switch')),
    sample('しずむ', () => playIroSound('drop')),
    sample('セーフ', () => playIroSound('safe')),
    sample('ざぶん', () => playIroSound('fall')),
    sample('1い', () => playIroSound('win')),
    sample('おしまい', () => playIroSound('lose')),
  ],
  'kazoete-parade': [
    sample('はじまり', () => playParadeSound('show')),
    sample('スタート', () => playParadeSound('go')),
    sample('かぞえる', () => playParadeSound('tap')),
    sample('へらす', () => playParadeSound('untap')),
    sample('おしまい', () => playParadeSound('stop')),
    sample('OK', () => playParadeSound('ok')),
    sample('こたえあわせ', () => playParadeSound('count', 4)),
    sample('ぴったり', () => playParadeSound('correct')),
    sample('おしい', () => playParadeSound('miss')),
    sample('1い', () => playParadeSound('win')),
    sample('2いいか', () => playParadeSound('lose')),
  ],
  sugoroku: [
    sample('えらぶ', () => playSugorokuSound('select')),
    sample('はじめる', () => playSugorokuSound('start')),
    sample('サイコロ ころころ', () => playSugorokuSound('roll')),
    sample('でた め', () => playSugorokuSound('dice')),
    sample('1マス すすむ', () => playSugorokuSound('step', 4)),
    sample('すすむ マス', () => playSugorokuSound('good')),
    sample('もどる マス', () => playSugorokuSound('bad')),
    sample('ワープ', () => playSugorokuSound('warp')),
    sample('おやすみ', () => playSugorokuSound('rest')),
    sample('ゴール', () => playSugorokuSound('goal')),
  ],
  'mini-4wd': [
    sample('えらぶ', () => playMiniSound('select')),
    sample('くみたて', () => playMiniSound('assemble')),
    sample('レースへ', () => playMiniSound('start')),
    sample('カウントダウン', () => playMiniSound('countdown')),
    sample('スタート', () => playMiniSound('go')),
    sample('つぎの しゅう', () => playMiniSound('lap')),
    sample('レーンチェンジ', () => playMiniSound('lane')),
    sample('カーブ', () => playMiniSound('bump')),
    sample('おうえん', () => playMiniSound('cheer')),
    sample('ゴール', () => playMiniSound('finish')),
    background('ガレージ BGM', 3, () => startMiniBgm('garage')),
    background('こうえん BGM', 3, () => startMiniBgm('race', 'park')),
    background('もり BGM', 3, () => startMiniBgm('race', 'forest')),
    background('うみ BGM', 3, () => startMiniBgm('race', 'coast')),
    background('よぞら BGM', 3, () => startMiniBgm('race', 'night')),
  ],
  'house-builder': [
    sample('えらぶ', () => house.playHouseSound('tap')),
    sample('へやを おく', () => house.playHouseSound('place')),
    sample('はいらない', () => house.playHouseSound('blocked')),
    sample('そとがわを えらぶ', () => house.playHouseSound('paint')),
    sample('かんせい', () => house.playHouseSound('complete')),
    sample('ピンポーン', () => house.playHouseSound('bell')),
    sample('おふろ', () => house.playHouseSound('splash')),
    background('BGM', 3, house.startBgm),
  ],
  'gochiso-race': [
    sample('ジャンプ', () => gochiso.playJump()),
    sample('ぱくっ', () => gochiso.playEat(1)),
    sample('ケーキ', () => gochiso.playEat(5)),
    sample('ごつん', () => gochiso.playBump('bonk')),
    sample('スライディング', gochiso.playSlide),
    sample('ジャンプだい', gochiso.playSpring),
    sample('かそく', gochiso.playBoost),
    sample('ゴール', () => gochiso.playGoal(true)),
    sample('かち', gochiso.playWin),
    background('BGM', 3, gochiso.startBgm),
  ],
  'homerun-derby': [
    sample('バットを ふる', () => playDerbySound('swing')),
    sample('カキーン', () => playDerbySound('hit')),
    sample('ホームラン', () => playDerbySound('homerun')),
    sample('ストライク', () => playDerbySound('miss')),
    sample('かち', () => playDerbySound('clear')),
  ],
  'kaiten-sushi': [
    sample('えらぶ', () => playSushiSound('pick')),
    sample('できあがり', () => playSushiSound('make')),
    sample('おいしい', () => playSushiSound('yummy')),
    sample('しんかんせん', () => playSushiSound('train')),
    sample('たからもの', () => playSushiSound('prize')),
  ],
  'fishing-pond': [
    sample('うきを なげる', () => playFishingSound('cast')),
    sample('あたり', () => playFishingSound('bite')),
    sample('まく', () => playFishingSound('reel')),
    sample('つれた', () => playFishingSound('catch')),
    sample('ぜんぶ つれた', () => playFishingSound('complete')),
  ],
  'venom-lab': [sample('かんさつ', () => playLabSound('tap')), sample('なかま', () => playLabSound('add')), sample('はっけん', () => playLabSound('discover'))],
  'flag-quiz': [...QUIZ_ANSWER, sample('パネルを めくる', quiz.playPanelOpenSound), sample('のこりを めくる', () => quiz.playPanelRevealSound(3, 6))],
  'flag-pinball': [
    sample('うちだし', playLaunch),
    sample('とくてん', () => playScore(300)),
    sample('1000てん', () => playScore(1000)),
    sample('ごうけい', quiz.playPinballTotalSound),
    sample('くるくる', quiz.playPinballSpinnerSound),
  ],
  'flag-roll-adventure': [
    sample('おしあげ', quiz.playPinballLauncherSound),
    sample('くるくる', quiz.playPinballSpinnerSound),
    sample('ゴール', quiz.playPinballTotalSound),
  ],
  'domino-flag': [sample('かんせい', quiz.playDominoCompleteSound)],
  'flag-roll-maze': [
    sample('ほし', () => quiz.playMazeStarSound(1)),
    sample('ゴール', quiz.playMazeGoalSound),
    sample('ジャンプだい', quiz.playPinballJumppadSound),
  ],
  'flag-roll-puzzle': [
    sample('パーツを おく', () => flagPuzzle.playPuzzleSound('place')),
    sample('ボールを おとす', () => flagPuzzle.playPuzzleSound('drop')),
    sample('バンパー', () => flagPuzzle.playPuzzleSound('bumper')),
    sample('ジャンプ台', () => flagPuzzle.playPuzzleSound('jump')),
    sample('たいほう', () => flagPuzzle.playPuzzleSound('cannonFire')),
    sample('ゴール', () => flagPuzzle.playPuzzleSound('clear')),
    background('BGM', 3, flagPuzzle.startBgm),
  ],
  'vegetable-quiz': QUIZ_ANSWER,
  'fruit-quiz': QUIZ_ANSWER,
  'working-vehicle-quiz': QUIZ_ANSWER,
  'math-quiz': QUIZ_ANSWER,
  'color-mix-quiz': [sample('まぜる', quiz.playColorMixSound), ...QUIZ_ANSWER],
  'borg-battle': [
    sample('チャージ', () => borgSound('charge')),
    sample('とっしん', () => borgSound('dash')),
    sample('こする', () => borgSound('rev', 0.5)),
    sample('ひっさつ', () => borgSound('special')),
    sample('しょうとつ', () => borgSound('hit')),
    sample('つよい しょうとつ', () => borgSound('smash')),
    sample('けっちゃく', () => borgSound('ko')),
    sample('かち', () => borgSound('win')),
  ],
  'eclipse-drift': [...QUIZ_ANSWER, sample('旋回', quiz.playPanelOpenSound)],
  'prefecture-quiz': [sample('せいかい', quiz.playCorrectSound), sample('ピースを おく', quiz.playPanelOpenSound)],
  'world-travel-quiz': [sample('せいかい', quiz.playCorrectSound)],
  'japan-travel-quiz': [sample('せいかい', quiz.playCorrectSound)],
  'piano-play': [sample('けんばん', pianoNotes(4))],
  'earth-globe': [
    sample('くにを えらぶ', quiz.playGlobeCountrySelectSound),
    sample('ちかづく', () => playGlobeZoomSound('in')),
    sample('ぜんたい', () => playGlobeZoomSound('reset')),
  ],
  'planet-globe': [
    sample('スポット', quiz.playPlanetSpotSelectSound),
    sample('てんたいを えらぶ', () => playPlanetUiSound('body')),
    sample('ちかづく', () => playPlanetUiSound('zoom-in')),
    sample('きりかえ', () => playPlanetUiSound('mode')),
  ],
  'koma-battle': [
    sample('まわせ', quiz.playKomaBattleStartSound),
    sample('ぶつかる', () => {
      const controller = quiz.createKomaBattleSoundController()
      controller.playImpact('koma', 0.8)
      return () => controller.dispose()
    }),
    sample('かち', () => {
      const controller = quiz.createKomaBattleSoundController()
      controller.playVictory()
      return () => controller.dispose()
    }),
    background('かいてん', 1.5, () => {
      const controller = quiz.createKomaBattleSoundController()
      controller.startSpin()
      controller.updateSpin(50)
      return () => controller.dispose()
    }),
  ],
  'rail-builder': [
    sample('レールを つなぐ', () => quiz.playRailSnapSound()),
    sample('しゅっぱつ', () => quiz.playRailDepartureSound()),
    sample('えきに とまる', () => quiz.playRailStationStopSound()),
    sample('ふみきり', () => quiz.playRailCrossingBellSound()),
    background('はしる', 2, ({ advance }) => {
      const controller = quiz.createRailTrainSoundController()
      for (let i = 0; i < 120; i++) {
        controller.update(4.2, 'running')
        advance(16)
      }
      return () => controller.dispose()
    }),
    background('しんかんせんが はしる', 2, ({ advance }) => {
      const controller = quiz.createRailTrainSoundController()
      for (let i = 0; i < 120; i++) {
        controller.update(4.2, 'running', false, 'shinkansen')
        advance(16)
      }
      return () => controller.dispose()
    }),
  ],
  'marble-course': [
    sample('おく', marble.playMarblePlaceSound),
    sample('つなぐ', marble.playMarbleSnapSound),
    sample('まわす', marble.playMarbleRotateSound),
    sample('けす', marble.playMarbleEraseSound),
    sample('ころがす', marble.playMarbleRollSound),
    sample('ジャンプ', () => marble.playMarbleEventSound('takeoff')),
    sample('ちゃくち', () => marble.playMarbleEventSound('land')),
    sample('ゴール', marble.playMarbleGoalSound),
    sample('おちた', marble.playMarbleMissSound),
  ],
  'car-road-builder': [
    sample('みちを おく', () => playRoadEditSound('place')),
    sample('うごかす', () => playRoadEditSound('move')),
    sample('まわす', () => playRoadEditSound('rotate')),
    sample('けす', () => playRoadEditSound('remove')),
    sample('おけない', () => playRoadEditSound('nope')),
    sample('しゅっぱつ', quiz.playCarDepartureSound),
    sample('ゴール', quiz.playCarGoalSound),
    background('はしる', 1.5, () => {
      const controller = quiz.createCarRoadSoundController()
      controller.setRunning(true)
      return () => controller.dispose()
    }),
  ],
  'car-builder': [
    sample('ひらく', carBuilder.playCarMenuSound),
    sample('パーツを えらぶ', carBuilder.playCarPartSelectSound),
    sample('はしる', carBuilder.playCarDriveStartSound),
    sample('かそく', carBuilder.playDriveBoostSound),
    sample('1しゅう', carBuilder.playCarLapSound),
  ],
  'color-paint-puzzle': [sample('ぬる', quiz.playColorPaintFillSound), sample('できた', quiz.playColorPaintFinishSound)],
  'tsumiki-bowling': [
    sample('なげる', () => {
      const controller = createBowlingSoundController()
      controller.playLaunch('heavy', 0.8)
      return () => controller.dispose()
    }),
    sample('あたる', () => {
      const controller = createBowlingSoundController()
      controller.playImpact('heavy', 0.8)
      return () => controller.dispose()
    }),
    sample('ぜんぶ たおした', () => {
      const controller = createBowlingSoundController()
      controller.playPerfect()
      return () => controller.dispose()
    }),
    sample('けっか', () => {
      const controller = createBowlingSoundController()
      controller.playResult()
      return () => controller.dispose()
    }),
  ],
  'block-puzzle': [
    sample('おく', playBlockLandSound),
    sample('そろった', () => playLineClearSound(1)),
    sample('いっぱい', playStackFullSound),
    sample('できた', quiz.playBlockPuzzleCompleteSound),
  ],
  'pukupuka-rescue': [
    sample('みず', () => pukupuka.playPukupukaWaterSound('fill')),
    sample('しかけ', () => pukupuka.playPukupukaActionSound('gate')),
    sample('ゴール', pukupuka.playPukupukaGoalSound),
  ],
  'rhythm-pon': [
    sample('どん', ({ ctx }) => rhythm.scheduleDrum('kick', ctx.currentTime, true)),
    sample('ぱん', ({ ctx }) => rhythm.scheduleDrum('clap', ctx.currentTime)),
    sample('ぴったり', () => rhythm.playSparkle(true)),
    sample('ファンファーレ', () => rhythm.playFanfare(3)),
  ],
  'animal-bath': [
    sample('ごしごし', () => animalBath.playBathRubSound(0)),
    sample('あわ', () => animalBath.playBathCleanSound(0, 3)),
    sample('じゃぶっ', () => animalBath.playBathCleanSound(1, 3)),
    sample('ふきっ', () => animalBath.playBathCleanSound(2, 3)),
    sample('できた', animalBath.playBathStepDoneSound),
    sample('ぴかぴか', animalBath.playBathFinishSound),
    sample('えらぶ', animalBath.playBathSelectSound),
  ],
  'origami-play': [sample('えらぶ', origami.playSelectSound), sample('おる', origami.playFoldSound), sample('できた', origami.playFinishSound)],
  'snowball-roll': [sample('ゆきを あつめる', () => playSnowSound(false, 2)), sample('できた', () => playSnowSound(true, 8))],
  'magic-sandbox-3d': [sample('おく', pop), sample('すな', trickle)],
  'magic-sandbox': [
    sample('すな', () => sandbox.playMaterialSound(1)),
    sample('みず', () => sandbox.playMaterialSound(2)),
    sample('おはな', sandbox.playBloomSound),
    sample('えらぶ', sandbox.playSelectSound),
  ],
  'puni-slime': [
    sample('つかむ', () => playSlimeSound('grab', 'soft')),
    sample('つつく', () => playSlimeSound('poke', 'soft')),
    sample('ぽとん', () => playSlimeSound('drop', 'bouncy')),
  ],
  'bento-builder': [sample('いれる', () => playBentoSound('add')), sample('おく', () => playBentoSound('place')), sample('できた', () => playBentoSound('finish'))],
  'train-journey': [sample('ふえ', () => journeySound('horn')), sample('きりかえ', () => journeySound('switch')), sample('えき', () => journeySound('station')), sample('かそく', () => journeySound('boost'))],
  'circuit-racing': [
    sample('スタート', circuit.playRaceStartSound),
    sample('ブースト', circuit.playBoostSound),
    sample('とくべつ', circuit.playSpecialSound),
    background('エンジン', 1.5, () => {
      const hum = circuit.createEngineHum()
      hum.start()
      return () => hum.stop()
    }),
  ],
  'oekaki-korokoro': [sample('スタンプ', () => oekaki.playStampSound('star')), sample('できた', oekaki.playDoneSound)],
  'draw-goal': [sample('ほし', playDrawGoalStarSound), sample('ワープ', playDrawGoalWarpSound), sample('ゴール', quiz.playCorrectSound)],
  'crane-game': [sample('つかむ', () => craneSound('grab')), sample('ゲット', () => craneSound('get')), sample('はずれ', () => craneSound('miss')), background('うごく', 0.5, () => craneSound('motor'))],
  'treasure-dig': [sample('ほる', treasure.playDigSound), sample('たから', () => treasure.playTreasureSound(1, 3)), sample('クリア', treasure.playDigClearSound)],
  'forest-delivery': [sample('あつめる', () => playDeliverySound('collect')), sample('とどける', () => playDeliverySound('deliver')), sample('クリア', () => playDeliverySound('complete'))],
  'putter-golf': [sample('うつ', () => golfSound('putt')), sample('かべ', () => golfSound('wall')), sample('カップ', () => golfSound('cup')), sample('おめでとう', () => golfSound('cheer'))],
  shinkeisuijaku: [sample('めくる', shinkei.playCardFlipSound), sample('あたり', shinkei.playCardMatchSound), sample('はずれ', shinkei.playCardMismatchSound), sample('ぜんぶ', shinkei.playAllMatchedSound)],
  'water-wheel-maze': [sample('みず', waterWheel.playDropSound), sample('のせる', () => waterWheel.playRiderSound(1, 3)), sample('クリア', waterWheel.playWheelClearSound)],
  'pyoko-touch': [sample('タッチ', pyoko.playCatchSound), sample('おっと', pyoko.playOopsSound), sample('おしまい', pyoko.playFinishSound)],
  'hoshi-tsunagi': [sample('つなぐ', () => hoshi.playConnectSound(2)), sample('ちがう', hoshi.playWrongSound), sample('できた', hoshi.playCompleteSound)],
  'sea-breeze-fleet': [
    sample('しゅっぱつ', () => fleetSound('start')), sample('みずでっぽう', () => fleetSound('water')),
    sample('しぶき', () => fleetSound('splash')), sample('おいかえす', () => fleetSound('retreat')),
    sample('ぶつかる', () => fleetSound('bump')), sample('クリア', () => fleetSound('clear')),
    sample('きこう', () => fleetSound('return')),
  ],
  'zoo-3d': [
    sample('えらぶ', () => playZooSound('select')),
    sample('えさを なげる', () => playZooSound('drop')),
    sample('もぐもぐ', () => playZooSound('munch')),
    sample('よろこぶ', () => playZooSound('happy')),
    sample('パオーン', () => playZooSound('trumpet')),
    sample('がおー', () => playZooSound('roar')),
    sample('みずあび', () => playZooSound('splash')),
    sample('ハミング', () => playZooSound('hum')),
    sample('めぇー', () => playZooSound('squeak')),
    sample('クワッ', () => playZooSound('honk')),
    sample('ヒヒーン', () => playZooSound('neigh')),
    sample('おおあくび', () => playZooSound('yawn')),
    sample('ひくひく', () => playZooSound('sniff')),
    sample('ぽこぽこ', () => playZooSound('punch')),
    sample('びよーん', () => playZooSound('boing')),
    sample('ぐるる', () => playZooSound('growl')),
    sample('ぱちぱち', () => playZooSound('clap')),
    sample('キッキッ', () => playZooSound('kiki')),
    sample('キュルル', () => playZooSound('purr')),
    sample('パクッ', () => playZooSound('chomp')),
    sample('メェー', () => playZooSound('baa')),
    sample('ドンドコ', () => playZooSound('drum')),
    sample('ふんっ', () => playZooSound('snort')),
    sample('コーン', () => playZooSound('kon')),
    sample('スタンプ', () => playZooSound('stamp')),
    sample('となりのエリアへ', () => playZooSound('gate')),
    sample('アオーン', () => playZooSound('howl')),
    sample('きゃんきゃん', () => playZooSound('yip')),
    sample('チュルル', () => playZooSound('chirp')),
    sample('メェ〜', () => playZooSound('mee')),
    sample('ごっつん', () => playZooSound('bonk')),
    sample('ピッピッ', () => playZooSound('peep')),
    sample('ぶーぶー', () => playZooSound('oink')),
    sample('おねがい たっせい', () => playZooSound('medal')),
    sample('レースの よーい', () => playZooSound('countdown')),
    sample('レースの どん', () => playZooSound('go')),
    sample('おきゃくさんの かんせい', () => playZooSound('cheer')),
    sample('レースの ゴール', () => playZooSound('goal')),
  ],
  'stripe-rally': [
    sample('スタート', () => raceChime('start')),
    sample('ダッシュ', () => raceChime('boost')),
    sample('ゴール', () => raceChime('finish')),
  ],
  'star-parade': [
    sample('しゅっぱつ', starParade.playStart),
    sample('ほしが ふえる', starParade.playGrow),
    sample('ほしが へる', starParade.playShrink),
    sample('ジャンプ', starParade.playJump),
    sample('いんせきに あたる', starParade.playHit),
    sample('うちあげ', starParade.playFinish),
  ],
  'robo-kuzushi': [
    sample('とばす', robo.playLaunchSound),
    sample('あたる', () => robo.playHitSound('wood', 0.7)),
    sample('こわれる', () => robo.playBreakSound('wood')),
    sample('ロボ', robo.playRobotSound),
    sample('クリア', robo.playClearSound),
  ],
  'bidama-shooter': [
    sample('うつ', () => bidama.playShootSound(1)),
    sample('ビンに あたる', () => bidama.playHitSound('bottle', 1)),
    sample('たおれる', bidama.playDownSound),
    sample('クリア', bidama.playClearSound),
  ],
  'mato-ate': [sample('うつ', mato.playShootSound), sample('あたり', () => mato.playHitSound('normal', true, 1)), sample('はずれ', mato.playMissSound), sample('クリア', mato.playClearSound)],
  'dot-adventure': [
    sample('タップ', dotAdventure.playTapSound),
    sample('かけら', () => dotAdventure.playShardSound(2)),
    sample('スイッチ', dotAdventure.playSwitchSound),
    sample('ファンファーレ', dotAdventure.playFanfare),
    ...songs(Object.keys(dotAdventure.SONGS), dotAdventure.startBgm),
  ],
  'dot-zoo': [
    sample('おく', dotZoo.playPlaceSound),
    sample('ごはん', dotZoo.playMunchSound),
    sample('なきごえ', () => dotZoo.playCry('lion')),
    sample('よろこぶ', dotZoo.playHappySound),
    ...songs(['day', 'night'] as const, dotZoo.startBgm),
  ],
  'dot-aquarium': [
    sample('おく', dotAquarium.playPlaceSound),
    sample('ごはん', dotAquarium.playMunchSound),
    sample('よろこぶ', dotAquarium.playHappySound),
    sample('しんじゅ', dotAquarium.playPearlSound),
    ...songs(['day', 'night'] as const, dotAquarium.startBgm),
  ],
  'jelly-merge': [
    sample('おとす', () => playJellySound('drop')),
    sample('ちゃくち', () => playJellySound('land')),
    ...[1, 2, 3, 4, 5, 6].map((chain) => sample(`${chain}れんさ`, () => playJellySound('merge', chain))),
    sample('クリア', () => playJellySound('win')),
    sample('いっぱい', () => playJellySound('full')),
    sample('もどす', () => playJellySound('undo')),
  ],
  'pixel-garden': [
    sample('たねまき', () => playGardenSound('plant')),
    sample('みずやり', () => playGardenSound('water')),
    sample('さく', () => playGardenSound('bloom')),
    sample('つむ', () => playGardenSound('pick')),
    sample('はなたば', () => playGardenSound('complete')),
  ],
  'pixel-kart': [
    sample('カウントダウン', () => new KartAudio().effect('countdown')),
    sample('ジャンプ', () => new KartAudio().effect('jump')),
    sample('ゴール', () => new KartAudio().effect('finish')),
    ...songs(KART_COURSES.map((course) => course.id), (id) => {
      const audio = new KartAudio()
      audio.start(id)
      return () => audio.stop()
    }),
  ],
  'tsumiki-3d': [
    sample('おく', () => tsumiki3d.playPlaceSound(1)),
    sample('えらぶ', () => tsumiki3d.playSelectSound()),
    sample('まわす', tsumiki3d.playRotateSound),
    sample('ゴール', () => tsumiki3d.playGoalSound(1)),
  ],
  'dot-run': [
    sample('ジャンプ', dotRun.playJump),
    sample('にんじん', () => dotRun.playCarrot(0)),
    sample('ふむ', dotRun.playStomp),
    sample('ふうせん', dotRun.playBalloon),
    sample('ぱちん', dotRun.playPop),
    sample('のる', dotRun.playRide),
    sample('ゴール', dotRun.playGoal),
    ...songs(DOT_RUN_STAGES.map((stage) => stage.id), dotRun.startBgm),
  ],
  'jishaku-pitatto': [
    sample('くっつく', () => jishaku.playStick(1, 'metal')),
    sample('とびあがる', jishaku.playLift),
    sample('ほし', jishaku.playStar),
    sample('はこに はいる', () => jishaku.playBoxed(0)),
    sample('クリア', jishaku.playClear),
    ...songs(JISHAKU_STAGES.map((stage) => stage.id), jishaku.startBgm),
  ],
  'tonton-sumo': [
    sample('トン', sumo.playTapSound),
    sample('はっけよい', sumo.playStartSound),
    sample('きまり', sumo.playFinishSound),
    background('BGM', 3, sumo.startBgm),
  ],
  'hanabi-don': [
    sample('うちあげ', hanabi.playLaunch),
    sample('どーん', () => hanabi.playBurst(1)),
    sample('ほしが ともる', () => hanabi.playStarLit(3, 1)),
    sample('えらぶ', hanabi.playSelect),
    sample('クリア', hanabi.playClear),
    background('BGM', 6, hanabi.startBgm),
  ],
  'shabon-pachin': [sample('ぱちん', shabon.playPopSound), sample('ぼよん', shabon.playBoingSound), sample('クリア', shabon.playClearSound)],
  'dot-bomb': [
    sample('ボンを おく', dotBomb.playPlace),
    sample('ばくはつ', () => dotBomb.playBoom(1, 2)),
    sample('アイテム', () => dotBomb.playItem('bomb')),
    sample('てきを たおす', dotBomb.playEnemyDown),
    sample('クリア', dotBomb.playClear),
    ...songs([...DOT_BOMB_WORLDS.map((world) => world.id), 'title', 'map', 'boss', 'ending'] as const, dotBomb.startBgm),
  ],
  'dot-monster-farm': [
    sample('だいせいこう', dotMonsterFarm.playGreat),
    sample('おうえん', () => dotMonsterFarm.playCheer(4)),
    sample('あたった', () => dotMonsterFarm.playHit(false, false)),
    sample('かった', dotMonsterFarm.playWin),
    ...songs(['ranch', 'battle', 'shrine'] as const, dotMonsterFarm.startBgm),
  ],
  'kurukuru-rokuro': [
    sample('ねんどを おす', () => rokuro.playSculptSound(true)),
    sample('のばす', () => rokuro.playStretchSound(1)),
    sample('うわぐすり', rokuro.playDipSound),
    sample('ふで', rokuro.playPaintSound),
    sample('かま', rokuro.playKilnSound),
    sample('やきあがり', () => rokuro.playDoneSound(3)),
    sample('たなに かざる', rokuro.playShelfSound),
  ],
  'kabukuwa-battle': [
    sample('むしを えらぶ', () => kabukuwa.playBuzz(330)),
    sample('はっけよい', kabukuwa.playReady),
    sample('のこった', kabukuwa.playGo),
    sample('ガシッ', kabukuwa.playClash),
    sample('なげた', () => kabukuwa.playHit(true)),
    sample('おちた', kabukuwa.playFall),
    sample('かった', kabukuwa.playWin),
    background('BGM', 3, kabukuwa.startBgm),
    background('BGM わざを ためて きまる', 3, ({ advance }) => {
      const stop = kabukuwa.startBgm()
      advance(800)
      kabukuwa.bgmWindup(.5)
      advance(500)
      kabukuwa.bgmHit(true)
      return stop
    }),
    background('BGM カットインの あと', 4, () => {
      const stop = kabukuwa.startBgm()
      kabukuwa.bgmCutIn(1.8)
      return stop
    }),
  ],
  'onaji-pon': [sample('つなぐ', () => onaji.playConnectSound(1)), sample('ひく', onaji.playDrawSound), sample('だめ', onaji.playNopeSound), sample('クリア', onaji.playClearSound)],
  'koro-mon-battle': [
    sample('えらぶ', koroMon.playSelect),
    sample('ころがす', koroMon.playThrow),
    sample('まわる', () => koroMon.playSpinTick(1)),
    sample('とめる', koroMon.playStop),
    sample('はねる', () => koroMon.playBounce(1)),
    sample('ドン', koroMon.playDon),
    sample('きまった', koroMon.playSuccess),
    sample('ざんねん', koroMon.playMiss),
    sample('ダメージ', () => koroMon.playHit(false)),
    sample('こうかばつぐん', () => koroMon.playHit(true)),
    sample('かいふく', koroMon.playHeal),
    sample('ガード', koroMon.playGuard),
    sample('しんかチャレンジ', koroMon.playEvolveCharge),
    sample('しんか', koroMon.playEvolve),
    sample('かち', koroMon.playWin),
    sample('まけ', koroMon.playLose),
  ],
  'soft-cream': [
    sample('レバーON', () => softCream.playLeverSound(true)),
    sample('レバーOFF', () => softCream.playLeverSound(false)),
    sample('くるくるチャイム', () => softCream.playSwirlChime(2)),
    sample('ツノ', softCream.playTipSound),
    sample('えらぶ', () => softCream.playSelectSound(1)),
    sample('トッピング', softCream.playToppingSound),
    sample('できあがり', softCream.playDoneSound),
    sample('ぱくっ', softCream.playBiteSound),
    background('クリームだし', 2, softCream.startCreamFlowSound),
  ],
}
