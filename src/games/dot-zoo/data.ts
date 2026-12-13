// どうぶつえんの データ（どうぶつ・おくもの・えさ・おける かず）。

export type SpeciesId = 'lion' | 'tiger' | 'elephant' | 'giraffe' | 'zebra' | 'hippo' | 'panda' | 'monkey' | 'rabbit' | 'penguin'
  | 'bear' | 'kangaroo' | 'crocodile' | 'flamingo' | 'eagle' | 'koala' | 'rhino' | 'capybara' | 'fox' | 'sheep' | 'tortoise' | 'otter' | 'camel' | 'redPanda' | 'macaw' | 'ostrich' | 'duck' | 'owl' | 'snowyOwl' | 'hedgehog' | 'frog' | 'meerkat' | 'alpaca' | 'raccoon' | 'swan' | 'chameleon' | 'goat' | 'beaver' | 'reindeer' | 'seaTurtle' | 'squirrel' | 'chipmunk' | 'hamster' | 'fennec'
export type ObjectKind = 'tree' | 'palm' | 'bamboo' | 'bush' | 'rock' | 'flowers' | 'sunflower' | 'wheel' | 'lamp' | 'pond' | 'perch'
export type FoodKind = 'meat' | 'grass' | 'fish' | 'fruit' | 'cricket' | 'twig' | 'seaweed' | 'acorn' | 'sunflowerSeed'

export type SpeciesDef = {
  id: SpeciesId
  name: string
  /** おける かず。 */
  limit: number
  /** たべる もの。 */
  eats: readonly FoodKind[]
  /** そばに あると うれしい もの。 */
  likes: readonly ObjectKind[]
  /** いけに はいれる。 */
  swims?: boolean
  nocturnal?: boolean
  /** そらを とべる（ときどき はばたいて、きや いわに とまる）。 */
  flies?: boolean
  /** いけが ないと おけない。 */
  needsPond?: boolean
  /** あるく はやさ（マス/びょう）。 */
  speed: number
  /** 画面での 大きさ（ぶつからない ための はんけい）。 */
  radius: number
  /** とくいな しぐさ。 */
  playHint?: string
  act: string
}

export const SPECIES: readonly SpeciesDef[] = [
  { id: 'lion', name: 'ライオン', limit: 2, eats: ['meat'], likes: ['rock'], speed: .7, radius: .45, act: 'ガオー！' },
  { id: 'tiger', name: 'トラ', limit: 2, eats: ['meat'], likes: ['bush', 'pond'], speed: .75, radius: .45, act: 'ガルル！' },
  { id: 'elephant', name: 'ゾウ', limit: 1, eats: ['grass', 'fruit'], likes: ['pond'], speed: .45, radius: .6, act: 'パオーン！' },
  { id: 'giraffe', name: 'キリン', limit: 1, eats: ['grass'], likes: ['tree'], speed: .55, radius: .5, act: 'のびー' },
  { id: 'zebra', name: 'シマウマ', limit: 3, eats: ['grass'], likes: ['flowers'], speed: .85, radius: .45, act: 'ヒヒーン！' },
  { id: 'hippo', name: 'カバ', limit: 1, eats: ['grass', 'fruit'], likes: ['pond'], swims: true, needsPond: true, speed: .4, radius: .55, act: 'あーん' },
  { id: 'panda', name: 'パンダ', limit: 2, eats: ['grass'], likes: ['bamboo'], speed: .4, radius: .4, act: 'ころりん' },
  { id: 'monkey', name: 'サル', limit: 3, eats: ['fruit'], likes: ['tree', 'palm'], speed: .9, radius: .3, act: 'ウキキッ！' },
  { id: 'rabbit', name: 'ウサギ', limit: 4, eats: ['grass', 'fruit'], likes: ['flowers', 'bush'], speed: .8, radius: .25, act: 'ぴょーん' },
  { id: 'penguin', name: 'ペンギン', limit: 4, eats: ['fish'], likes: ['pond'], swims: true, needsPond: true, speed: .5, radius: .28, act: 'パタパタ' },
  { id: 'bear', name: 'クマ', limit: 2, eats: ['fish', 'fruit'], likes: ['tree', 'rock'], speed: .55, radius: .45, act: 'ガオッ' },
  { id: 'kangaroo', name: 'カンガルー', limit: 2, eats: ['grass'], likes: ['bush', 'flowers'], speed: .95, radius: .35, act: 'ぴょんぴょん' },
  { id: 'crocodile', name: 'ワニ', limit: 2, eats: ['meat', 'fish'], likes: ['pond', 'rock'], swims: true, speed: .35, radius: .5, act: 'パクッ！' },
  { id: 'flamingo', name: 'フラミンゴ', limit: 4, eats: ['fish'], likes: ['pond', 'flowers'], swims: true, speed: .6, radius: .25, act: 'かたあし' },
  { id: 'eagle', name: 'ワシ', limit: 2, eats: ['meat', 'fish'], likes: ['perch', 'tree', 'palm', 'rock'], flies: true, speed: .6, radius: .3, act: 'ピーヒョロロ！' },
  { id: 'koala', name: 'コアラ', limit: 2, eats: ['grass'], likes: ['tree'], speed: .3, radius: .3, act: 'ぎゅっ' },
  { id: 'rhino', name: 'サイ', limit: 1, eats: ['grass'], likes: ['rock', 'pond'], speed: .45, radius: .55, act: 'ドスン！' },
  { id: 'capybara', name: 'カピバラ', limit: 3, eats: ['grass', 'fruit'], likes: ['pond', 'flowers'], swims: true, speed: .45, radius: .38, act: 'まったり' },
  { id: 'fennec', name: 'フェネック', playHint: 'よる、フェネックが 2ひき そばに いるときに 1ぴきを なでてみて。もう 1ぴきが みみを むけて なきかえすよ。', nocturnal: true, limit: 3, eats: ['meat', 'fruit'], likes: ['rock', 'bush'], speed: .9, radius: .25, act: 'おおきな みみを ぴくぴく' },
  { id: 'fox', name: 'キツネ', limit: 3, eats: ['meat', 'fruit'], likes: ['bush', 'tree'], speed: .85, radius: .3, act: 'しっぽ ふりふり' },
  { id: 'reindeer', name: 'トナカイ', limit: 2, eats: ['grass'], likes: ['tree', 'bush'], speed: .79, radius: .40, act: 'つのを しゃん！' },
  { id: 'goat', name: 'ヤギ', limit: 3, eats: ['grass'], likes: ['rock', 'bush'], speed: .73, radius: .33, act: 'メェー！' },
  { id: 'sheep', name: 'ヒツジ', limit: 3, eats: ['grass'], likes: ['flowers', 'tree'], speed: .5, radius: .38, act: 'メェー！' },
  { id: 'raccoon', playHint: 'いけの ふちで なでると、まえあしで みずを はねるよ。', name: 'アライグマ', nocturnal: true, limit: 3, eats: ['meat', 'fruit', 'fish'], likes: ['pond', 'tree'], speed: .64, radius: .3, act: 'まえあし すりすり' },
  { id: 'alpaca', name: 'アルパカ', limit: 3, eats: ['grass'], likes: ['flowers', 'bush'], speed: .65, radius: .36, act: 'ふわっと くびのび' },
  { id: 'meerkat', playHint: 'なかまが そばに いるときに なでると、いっしょに みはりを するよ。', name: 'ミーアキャット', limit: 4, eats: ['meat', 'cricket'], likes: ['rock', 'bush'], speed: .78, radius: .24, act: 'すくっと みはりばん' },
  { id: 'frog', playHint: 'ひるは「ながめる」で いけを タップして、オタマジャクシを さがしてみて。よるは、なかまを そばに あつめて なでてみて。じゅんばんに なきかえすよ。', name: 'アマガエル', nocturnal: true, swims: true, needsPond: true, limit: 4, eats: ['meat', 'cricket'], likes: ['pond', 'bush'], speed: .52, radius: .22, act: 'ケロケロ！' },
  { id: 'hedgehog', name: 'ハリネズミ', nocturnal: true, limit: 3, eats: ['meat', 'cricket'], likes: ['bush', 'flowers'], speed: .48, radius: .23, act: 'くるんと まるまる' },
  { id: 'snowyOwl', name: 'シロフクロウ', playHint: 'とまりぎを おいたら、「とまりぎに よぶ」を おしてみて。しろい はねを ひろげて とんでくるよ。', limit: 2, eats: ['meat'], likes: ['rock', 'perch'], flies: true, speed: .72, radius: .31, act: 'しろい あたまを こくり' },
  { id: 'owl', nocturnal: true, name: 'フクロウ', limit: 2, eats: ['meat'], likes: ['tree', 'perch'], flies: true, speed: .65, radius: .28, act: 'ホーホー！' },
  { id: 'swan', playHint: 'おなじ いけに 2わ いるときに なでると、むきあって はねを ひろげるよ。', name: 'ハクチョウ', limit: 2, eats: ['grass'], likes: ['pond', 'flowers'], swims: true, needsPond: true, speed: .52, radius: .35, act: 'つばさを ふわり' },
  { id: 'duck', name: 'アヒル', limit: 4, eats: ['grass'], likes: ['pond', 'flowers'], swims: true, speed: .55, radius: .25, act: 'ガァガァ！' },
  { id: 'ostrich', name: 'ダチョウ', limit: 2, eats: ['grass', 'fruit'], likes: ['bush', 'rock'], speed: 1.15, radius: .4, act: 'はねを ふわっ' },
  { id: 'macaw', name: 'ルリコンゴウインコ', limit: 3, eats: ['fruit'], likes: ['perch', 'palm'], flies: true, speed: .6, radius: .23, act: 'パタパタ！' },
  { id: 'redPanda', name: 'レッサーパンダ', limit: 2, eats: ['grass', 'fruit'], likes: ['bamboo', 'tree'], speed: .55, radius: .31, act: 'しっぽ ゆらゆら' },
  { id: 'camel', name: 'フタコブラクダ', limit: 2, eats: ['grass'], likes: ['bush', 'rock'], speed: .5, radius: .48, act: 'もぐもぐ' },
  { id: 'beaver', playHint: 'いけで なでると、しっぽで みずを ぱたん！', name: 'ビーバー', limit: 2, nocturnal: true, swims: true, needsPond: true, eats: ['grass', 'twig'], likes: ['pond', 'tree'], speed: .52, radius: .32, act: 'しっぽを ぱたん！' },
  { id: 'otter', name: 'カワウソ', limit: 3, eats: ['fish'], likes: ['pond', 'rock'], swims: true, speed: .8, radius: .28, act: 'くんくん' },
  { id: 'chameleon', name: 'カメレオン', limit: 3, eats: ['meat', 'cricket'], likes: ['tree', 'bush'], speed: .32, radius: .24, act: 'いろが かわった！' },
  { id: 'hamster', name: 'ハムスター', playHint: 'まわしぐるまを おいて、「ながめる」で タップしてみて。くるくる まわるよ。もういちど タップすると とまるよ。', nocturnal: true, limit: 3, eats: ['sunflowerSeed', 'fruit'], likes: ['wheel', 'sunflower', 'bush'], speed: .66, radius: .22, act: 'おかおを ごしごし' },
  { id: 'chipmunk', name: 'シマリス', playHint: 'みるだけで ひまわりを タップすると、たねが おちるよ。', limit: 3, eats: ['acorn', 'fruit', 'sunflowerSeed'], likes: ['bush', 'rock', 'sunflower'], speed: .98, radius: .21, act: 'ほっぺ ぷっくり' },
  { id: 'squirrel', name: 'リス', limit: 4, eats: ['acorn', 'fruit'], likes: ['tree', 'bush'], speed: .92, radius: .23, act: 'しっぽを ふりふり' },
  { id: 'seaTurtle', playHint: 'いけで なでると、ひれで みずを ぱしゃぱしゃ！', name: 'ウミガメ', limit: 2, swims: true, needsPond: true, eats: ['fish', 'seaweed'], likes: ['pond', 'rock'], speed: .34, radius: .35, act: 'ひれを ふわり' },
  { id: 'tortoise', name: 'リクガメ', limit: 3, eats: ['grass'], likes: ['rock', 'bush'], speed: .2, radius: .3, act: 'ひょっこり' },
]

export type ObjectDef = {
  kind: ObjectKind
  name: string
  limit: number
  /** しめる マス（よこ × たて）。 */
  size: number
  /** どうぶつが とおれない。 */
  blocks: boolean
}

export const OBJECTS: readonly ObjectDef[] = [
  { kind: 'tree', name: 'き', limit: 8, size: 1, blocks: true },
  { kind: 'palm', name: 'やしのき', limit: 6, size: 1, blocks: true },
  { kind: 'bamboo', name: 'たけ', limit: 4, size: 1, blocks: true },
  { kind: 'bush', name: 'しげみ', limit: 8, size: 1, blocks: true },
  { kind: 'rock', name: 'いわ', limit: 6, size: 1, blocks: true },
  { kind: 'wheel', name: 'まわしぐるま', limit: 3, size: 1, blocks: true },
  { kind: 'sunflower', name: 'ひまわり', limit: 6, size: 1, blocks: false },
  { kind: 'flowers', name: 'はなばたけ', limit: 8, size: 1, blocks: false },
  { kind: 'pond', name: 'いけ', limit: 2, size: 3, blocks: false },
  { kind: 'perch', name: 'とまりぎ', limit: 3, size: 1, blocks: true },
  { kind: 'lamp', name: 'あかり', limit: 4, size: 1, blocks: true },
]

export const FOODS: readonly { kind: FoodKind; name: string }[] = [
  { kind: 'meat', name: 'おにく' },
  { kind: 'grass', name: 'くさ' },
  { kind: 'fish', name: 'さかな' },
  { kind: 'fruit', name: 'くだもの' },
  { kind: 'seaweed', name: 'かいそう' },
  { kind: 'sunflowerSeed', name: 'ひまわりの たね' },
  { kind: 'acorn', name: 'どんぐり' },
  { kind: 'twig', name: 'きのえだ' },
  { kind: 'cricket', name: 'コオロギ' },
]

/** かこいの 大きさ（マス）。 */
export const GRID = 12
/** どうぶつは ぜんぶで なんとうまで。 */
export const MAX_ANIMALS = 12
/** どうぶつ いがいの ものは ぜんぶで いくつまで。 */
export const MAX_OBJECTS = 30
/** えさは いちどに いくつまで。 */
export const MAX_FOODS = 6

export const speciesById = new Map(SPECIES.map(s => [s.id, s]))
export const objectByKind = new Map(OBJECTS.map(o => [o.kind, o]))
export const foodByKind = new Map(FOODS.map(f => [f.kind, f]))

export function speciesDef(id: SpeciesId) {
  return speciesById.get(id)!
}
export function objectDef(kind: ObjectKind) {
  return objectByKind.get(kind)!
}
export function foodName(kind: FoodKind) {
  return foodByKind.get(kind)!.name
}
