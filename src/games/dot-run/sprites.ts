// 手で うった ドット絵。1もじ＝1ドット、'.' は とうめい。
// 1まいの 絵に つかう 色を パレットで しぼって、むかしの ゲーム機の ような 見た目に する。

import type { Palette } from './pixel'

// ---------------- うさぎ（しゅじんこう） ----------------

/** りんかくは まっくろでは なく こい むらさき。 */
export const BUNNY: Palette = {
  o: '#3b2244',
  w: '#ffffff', W: '#e9e0f4', g: '#b8a6d4',
  p: '#ffb0c8', P: '#ff86ab', n: '#ff5a8c',
  e: '#2a1233', i: '#ffffff',
  r: '#ec3c52', R: '#a8203c', y: '#ff8a8a',
}

// 16 x 18。みぎ むき。あたまと からだを くみあわせて コマを つくる。
const EARS_UP = [
  '.....oo.oo......',
  '....oWgoowo.....',
  '....oWgoowpo....',
  '....oWgoowpo....',
  '....oWgoowpo....',
  '.....oWoowwo....',
]
const EARS_BACK = [
  '................',
  '..ooo...........',
  '.oWggoooo.......',
  '..ooWgowwpo.....',
  '....oowwwppo....',
  '.....oowwwwo....',
]
const EARS_DROOP = [
  '................',
  '................',
  '................',
  '...oooo..ooo....',
  '..oWggWoowppo...',
  '...ooooowwwwo...',
]
const FACE = [
  '....oowwwwwwoo..',
  '...owwwwwwwwwwo.',
  '..owwwwwwwweewo.',
  '..oWwwwwwwweewo.',
  '..oWwwwwwwweewwo',
  '..oWwwwwwwPPwwno',
  '...oWWwwwwwwwwo.',
]
const FACE_HAPPY = [
  '....oowwwwwwoo..',
  '...owwwwwwwwwwo.',
  '..owwwwwwwwwwwo.',
  '..oWwwwwwwweeewo',
  '..oWwwwwwwwewwwo',
  '..oWwwwwwwPPwwno',
  '...oWWwwwwwwwwo.',
]
const FACE_OUCH = [
  '....oowwwwwwoo..',
  '...owwwwwwwwwwo.',
  '..owwwwwwwewwwo.',
  '..oWwwwwwwweewo.',
  '..oWwwwwwwewwwwo',
  '..oWwwwwwwPPwwno',
  '...oWWwwwwwwwwo.',
]
const SCARF = [
  '.yrrRorrrrrrRo..',
]
const SCARF_FLAP = [
  'yyrR.orrrrrrRo..',
]
// からだと あし（4ぎょう）。
const LEGS_RUN = [
  [
    '..rRoWwwwwwgo...',
    '..R.oWwwwwwgo...',
    '...owwoooowwo...',
    '...ooo....ooo...',
  ],
  [
    '..rRoWwwwwwgo...',
    '....oWwwwwwgoo..',
    '....oWwwwgowwo..',
    '.....ooooo.ooo..',
  ],
  [
    '..rRoWwwwwwgo...',
    '..R.oWwwwwwgo...',
    '..owwoooooowwo..',
    '..ooo......ooo..',
  ],
  [
    '..rRoWwwwwwgo...',
    '..oooWwwwwwgo...',
    '..owwoWwwwgo....',
    '..ooo.ooooo.....',
  ],
]
const LEGS_STAND = [
  '..rRoWwwwwwgo...',
  '....oWwwwwwgo...',
  '....owwooowwo...',
  '....ooo..ooo....',
]
const LEGS_JUMP = [
  '.rRRoWwwwwwgo...',
  'rR..oWwwwwwgo...',
  '...owwoWwwgowwo.',
  '...ooo.oooo.ooo.',
]
const LEGS_FALL = [
  '..rRoWwwwwwgo...',
  '..R.oWwwwwwgo...',
  '....owwooowwo...',
  '....owo...owo...',
]
const LEGS_CHEER = [
  'owwoWwwwwwwgowwo',
  '.ooooWwwwwwgooo.',
  '....owwooowwo...',
  '....ooo..ooo....',
]

function frame(ears: string[], face: string[], scarf: string[], legs: string[]) {
  return [...ears, ...face, ...scarf, ...legs]
}

export type BunnyPose = 'run0' | 'run1' | 'run2' | 'run3' | 'stand' | 'blink' | 'jump' | 'fall' | 'hurt' | 'cheer'

const FACE_BLINK = FACE.map((row, i) => (i === 2 ? '..owwwwwwwwwwwo.' : i === 3 ? '..oWwwwwwwwwwwo.' : i === 4 ? '..oWwwwwwweeewwo' : row))

export const BUNNY_POSES: Record<BunnyPose, string[]> = {
  run0: frame(EARS_UP, FACE, SCARF_FLAP, LEGS_RUN[0]),
  run1: frame(EARS_BACK, FACE, SCARF, LEGS_RUN[1]),
  run2: frame(EARS_UP, FACE, SCARF_FLAP, LEGS_RUN[2]),
  run3: frame(EARS_BACK, FACE, SCARF, LEGS_RUN[3]),
  stand: frame(EARS_UP, FACE, SCARF, LEGS_STAND),
  blink: frame(EARS_UP, FACE_BLINK, SCARF, LEGS_STAND),
  jump: frame(EARS_BACK, FACE, SCARF_FLAP, LEGS_JUMP),
  fall: frame(EARS_UP, FACE, SCARF, LEGS_FALL),
  hurt: frame(EARS_DROOP, FACE_OUCH, SCARF, LEGS_FALL),
  cheer: frame(EARS_UP, FACE_HAPPY, SCARF, LEGS_CHEER),
}

// ---------------- にんじん・メダル ----------------

export const CARROT_PAL: Palette = {
  o: '#5a2410', O: '#ff8a1e', y: '#ffc070', q: '#d8560c',
  g: '#1f7a32', G: '#5ed05a',
}
export const CARROT = [
  '...g.G...',
  '..gGgGg..',
  '...gGg...',
  '..ooooo..',
  '.oyOOOOo.',
  '.oyOOqOo.',
  '..oyOOo..',
  '..oOqOo..',
  '...oOo...',
  '...oOo...',
  '....o....',
]

// ---------------- はてなブロック・ばね ----------------

export const BLOCK_PAL: Palette = {
  o: '#4a2408', y: '#fff0a0', Y: '#ffc43a', d: '#d27a10', D: '#9a4a06', w: '#ffffff', s: '#b85e08',
}
export const BLOCK = [
  '.oooooooooooooo.',
  'oyyyyyyyyyyyyyyo',
  'oyYYYYYYYYYYYYdo',
  'oyYsYYYYYYYYsYdo',
  'oyYYYYwwwwYYYYdo',
  'oyYYYwwsswwYYYdo',
  'oyYYYwwsYwwsYYdo',
  'oyYYYYssYwwsYYdo',
  'oyYYYYYYwwssYYdo',
  'oyYYYYYwwssYYYdo',
  'oyYYYYYwwsYYYYdo',
  'oyYYYYYYssYYYYdo',
  'oyYYYYYwwYYYYYdo',
  'oyYsYYYYssYYsYdo',
  'oddddddddddddddo',
  '.oooooooooooooo.',
]
export const BLOCK_USED_PAL: Palette = {
  o: '#3a1c10', y: '#c89060', Y: '#a86a3c', d: '#7a4424', D: '#5a2c14', w: '#a86a3c', s: '#7a4424',
}
export const BLOCK_USED = [
  '.oooooooooooooo.',
  'oyyyyyyyyyyyyyyo',
  'oyYYYYYYYYYYYYdo',
  'oyYsYYYYYYYYsYdo',
  'oyYYYYYYYYYYYYdo',
  'oyYYYYYYYYYYYYdo',
  'oyYYYYYYYYYYYYdo',
  'oyYYYYYYYYYYYYdo',
  'oyYYYYYYYYYYYYdo',
  'oyYYYYYYYYYYYYdo',
  'oyYYYYYYYYYYYYdo',
  'oyYYYYYYYYYYYYdo',
  'oyYYYYYYYYYYYYdo',
  'oyYsYYYYYYYYsYdo',
  'oddddddddddddddo',
  '.oooooooooooooo.',
]

export const SPRING_PAL: Palette = {
  o: '#2a1a30', r: '#ff4a5a', R: '#b8203a', y: '#ffa0a8', s: '#d8dce8', S: '#8a90a8', w: '#ffffff',
}
export const SPRING = [
  '................',
  '................',
  '................',
  '................',
  '..oooooooooooo..',
  '.oyyyrrrrrrrrRo.',
  '.orrrrrrrrrrRRo.',
  '..oooooooooooo..',
  '....osSSSSSSo...',
  '.....oSSSSSo....',
  '....osSSSSSSo...',
  '.....oSSSSSo....',
  '....osSSSSSSo...',
  '..oooooooooooo..',
  '.oSsssssssssSSo.',
  '..oooooooooooo..',
]
export const SPRING_SQUASH = [
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '..oooooooooooo..',
  '.oyyyrrrrrrrrRo.',
  '.orrrrrrrrrrRRo.',
  '..oooooooooooo..',
  '....osSSSSSSo...',
  '..oooooooooooo..',
  '.oSsssssssssSSo.',
  '..oooooooooooo..',
]

// ---------------- いきもの（2コマ。ひだり むき） ----------------

export const SNAIL_PAL: Palette = {
  o: '#3a2030', s: '#ffb040', S: '#e0701c', d: '#a8400c', y: '#ffe090',
  b: '#b8e070', B: '#78b040', e: '#2a1020', w: '#ffffff',
}
export const SNAIL = [
  [
    '................',
    '..o.o...........',
    '..e.e..oooo.....',
    '..o.o.oyssSo....',
    '.oboooysSSsSo...',
    '.obbboyssddsSo..',
    'oewbboySdyysSo..',
    'obbbbosSdsSsSo..',
    '.obbboSsSSssdo..',
    '.obbbooSSSSdo...',
    '.obbbbboooooBbo.',
    '..obbbbbbbbbbBo.',
    '...ooooooooooo..',
  ],
  [
    '................',
    '...o.o..........',
    '...e.e.oooo.....',
    '...o.ooyssSo....',
    '..oboooysSSsSo..',
    '..obbboyssddsSo.',
    '.oewbboySdyysSo.',
    '.obbbbosSdsSsSo.',
    '.obbbboSsSSssdo.',
    '..obbbooSSSSdo..',
    '.obbbbbboooooBbo',
    'obbbbbbbbbbbbBo.',
    '.ooooooooooooo..',
  ],
]

export const CRAB_PAL: Palette = {
  o: '#4a1018', r: '#ff5040', R: '#c02a2a', y: '#ff9a7a', e: '#1a0810', w: '#ffffff',
}
export const CRAB = [
  [
    '.oo..........oo.',
    'oyro........oyro',
    'orRo..o..o..orRo',
    '.oRo.owoowo.oRo.',
    '..oRooeooeooRo..',
    '...oyyrrrrrRo...',
    '..oyrrrrrrrrRo..',
    '..orrrrrrrrrRo..',
    '...oRRRRRRRRo...',
    '..ororo..ororo..',
    '..o.o......o.o..',
  ],
  [
    '................',
    '.oo..........oo.',
    'oyro..o..o..oyro',
    'orRo.owoowo.orRo',
    '.oRooeooeooRRo..',
    '..ooyyrrrrrRo...',
    '..oyrrrrrrrrRo..',
    '..orrrrrrrrrRo..',
    '...oRRRRRRRRo...',
    '...oro.oo.oro...',
    '...o.o....o.o...',
  ],
]

export const PENGUIN_PAL: Palette = {
  o: '#10142a', k: '#2a3050', K: '#46507a', w: '#ffffff', W: '#d0e0f4', y: '#ffb020', Y: '#e07a10', e: '#10142a', r: '#ff5a6a',
}
export const PENGUIN = [
  [
    '.....oooo.....',
    '....oKKKko....',
    '...oKwwKKko...',
    '..oyywewKkko..',
    '..oYywwwKkko..',
    '...owwWwKko...',
    '..okwwwWWkko..',
    '.okkwwwwWkkko.',
    '.okowwwwWkoko.',
    '...owwwwWko...',
    '...oWWWWWko...',
    '...oyyo.oyyo..',
    '...ooo..ooo...',
  ],
  [
    '.....oooo.....',
    '....oKKKko....',
    '...oKwwKKko...',
    '..oyywewKkko..',
    '..oYywwwKkko..',
    '...owwWwKko...',
    '..okwwwWWkko..',
    '.okkwwwwWkkko.',
    '.okowwwwWkoko.',
    '...owwwwWko...',
    '...oWWWWWko...',
    '....oyyooyyo..',
    '....ooo.ooo...',
  ],
]

export const BEE_PAL: Palette = {
  o: '#2a1a10', y: '#ffd83a', Y: '#e0a010', k: '#3a2a1a', w: '#ffffff', W: '#bfe8ff', e: '#1a1008', r: '#ff8a8a',
}
export const BEE = [
  [
    '......ooo.oo..',
    '.....oWWWoWWo.',
    '.....oWwWoWWo.',
    '..oooooWooWo..',
    '.oyyykyykoo...',
    'oeyyykyykyyo..',
    'oyryykyykyyko.',
    '.oyyykyykyyo..',
    '..oookooooo...',
  ],
  [
    '..............',
    '..............',
    '....oooo.ooo..',
    '..oooWWWoWWWo.',
    '.oyyykyykooo..',
    'oeyyykyykyyo..',
    'oyryykyykyyko.',
    '.oyyykyykyyo..',
    '..oookooooo...',
  ],
]

export const GULL_PAL: Palette = {
  o: '#2a2438', w: '#ffffff', W: '#d8d4ec', g: '#8a86a8', y: '#ffb020', e: '#1a1428',
}
export const GULL = [
  [
    '.......oo.......',
    '......owWo..oo..',
    '......owWgoowWo.',
    '.......owWWwWo..',
    '..ooo...owwWo...',
    '.owwwo.owwwo....',
    'yyewwwwwwwwWoo..',
    '.oowwwwwwwwWWgoo',
    '...ooWWWWWWoooo.',
    '.....oooooo.....',
    '................',
  ],
  [
    '................',
    '................',
    '................',
    '..ooo...........',
    '.owwwo..........',
    'yyewwwwwwwwWoo..',
    '.oowwwwwwwwWWgoo',
    '...owWWWWWWgoo..',
    '....owWWgWgo....',
    '.....owgogo.....',
    '......ooo.......',
  ],
]

export const OWL_PAL: Palette = {
  o: '#2a1a2a', b: '#8a6a9a', B: '#b89ac8', w: '#fff4e0', y: '#ffc83a', e: '#1a101a', d: '#5a4270',
}
export const OWL = [
  [
    '...o......o...',
    '..obo....obo..',
    '..obbooooobo..',
    '.obwwwbbwwwbo.',
    '.obweyobyewbo.',
    'dobwwwyywwwbod',
    'ddobbbyybbbodd',
    '.dobBBBBBBbod.',
    '..obBbBbBbbo..',
    '...obBBBBbo...',
    '....oyooyo....',
  ],
  [
    '...o......o...',
    '..obo....obo..',
    '..obbooooobo..',
    '.obwwwbbwwwbo.',
    '.obweyobyewbo.',
    '.obwwwyywwwbo.',
    '.oobbbyybbboo.',
    'ddobBBBBBBbodd',
    'ddobBbBbBbbodd',
    '.d.obBBBBbo.d.',
    '....oyooyo....',
  ],
]

/** よるの かたつむり（からが ほんのり ひかる）。 */
export const MOON_SNAIL_PAL: Palette = {
  o: '#1c1640', s: '#fff4b0', S: '#f0c848', d: '#b08420', y: '#ffffff',
  b: '#b4c0ff', B: '#7a86d8', e: '#1c1640', w: '#ffffff',
}

export const BEETLE_PAL: Palette = {
  o: '#141028', k: '#3a8ac0', K: '#6ac0f0', h: '#e0f8ff', d: '#1c4a78', e: '#2a2040', w: '#ffffff',
}
export const BEETLE = [
  [
    '................',
    '......oooooo....',
    '....ooKhkkkkoo..',
    '...oKhhkkkkkkko.',
    '...oKhkkkkkkkkko',
    '.ooookkkkkkkkkko',
    'oweeokkkkkkkkkko',
    'oeeeoddddddddddo',
    '.oooooooooooooo.',
    '..o.o...o.o..o..',
  ],
  [
    '................',
    '......oooooo....',
    '....ooKhkkkkoo..',
    '...oKhhkkkkkkko.',
    '...oKhkkkkkkkkko',
    '.ooookkkkkkkkkko',
    'oweeokkkkkkkkkko',
    'oeeeoddddddddddo',
    '.oooooooooooooo.',
    '...o.o...o.o.o..',
  ],
]

/** そらを まう とび（かもめと おなじ かたちで いろちがい）。 */
export const HAWK_PAL: Palette = {
  o: '#2a1a10', w: '#f0d4a8', W: '#c89868', g: '#7a5030', y: '#ffb020', e: '#1a1008',
}

export const BAT_PAL: Palette = {
  o: '#140c2a', b: '#5a3a8a', B: '#8a6ac0', w: '#ffffff', e: '#ff5a8a',
}
export const BAT = [
  [
    'oo............oo',
    'obo..o....o..obo',
    'obbo.oo..oo.obbo',
    'obbboBBBBBBobbbo',
    '.obbBwebbewBbbo.',
    '.obbbBbbbbBbbbo.',
    '..obbobBBbobbo..',
    '..oo.obbbbo.oo..',
    '......oooo......',
    '................',
  ],
  [
    '................',
    '.....o....o.....',
    '.....oo..oo.....',
    '....oBBBBBBo....',
    '...oBwebbewBo...',
    '.oobbBbbbbBbboo.',
    'obbbbobBBbobbbbo',
    'obbo.obbbbo.obbo',
    'obo...oooo...obo',
    'oo............oo',
  ],
]

// ---------------- いわ（とびこえる もの） ----------------

export const ROCK = [
  '................',
  '......oooo......',
  '....ooLLlloo....',
  '...oLLllllmmo...',
  '..oLLlllllmmmo..',
  '..oLllllmmmmmo..',
  '.oLlllllmmmmmdo.',
  '.oLllllmmmmmmdo.',
  '.olllllmmmmmddo.',
  'oLllllmmmmmmddmo',
  'olllllmmmmmdddmo',
  'olllmmmmmmmddmmo',
  'ommmmmmmmddddmdo',
  '.odmmmmdddddddo.',
  '..oddddddddddo..',
  '...oooooooooo...',
]

// ---------------- うみの なか・つきの いきもの ----------------

export const OCTOPUS_PAL: Palette = {
  o: '#4a1030', r: '#ff6a80', R: '#d03a62', y: '#ffb4c0', w: '#ffffff', e: '#2a0818', p: '#ff9ab0',
}
/** たこ（あしを くねくね うごかして あるく）。 */
export const OCTOPUS = [
  [
    '.....oooooo.....',
    '...oorrrrrroo...',
    '..oyyrrrrrrrro..',
    '.oyyrrrrrrrrrRo.',
    '.oyrrrrrrrrrrRo.',
    '.orwwrrrwwrrrRo.',
    '.orewrrrewrrRRo.',
    '.oprrrooorprRRo.',
    '..orrrrrrrrRRo..',
    '.orRrRrrRrRrRRo.',
    '.oRo.oRo.oRo.oRo',
    '.oo..oo..oo...oo',
  ],
  [
    '................',
    '.....oooooo.....',
    '...oorrrrrroo...',
    '..oyyrrrrrrrro..',
    '.oyyrrrrrrrrrRo.',
    '.orwwrrrwwrrrRo.',
    '.orewrrrewrrRRo.',
    '.oprrrooorprRRo.',
    '..orrrrrrrrRRo..',
    'oRrRrrRrRrrRrRRo',
    'oRo.oRo.oRo.oRo.',
    '.oo..oo..oo..oo.',
  ],
]

export const FISH_PAL: Palette = {
  o: '#3a1408', c: '#ff8a2a', C: '#d85a10', y: '#ffc070', w: '#ffffff', W: '#d8e8f4', e: '#1a0804', k: '#2a1408',
}
/** くまのみ（ひだり むきに およぐ。しっぽを ふる）。 */
export const FISH = [
  [
    '.....ooooo......',
    '...ooycwwcoo..oo',
    '..oyccwWccwcooco',
    '.oweccwWccwWcoco',
    '.occccwWccwWccco',
    'okcCccwWCcwWccco',
    '.oCCCcwWCCwWCoco',
    '..oCCCwWCCoooCco',
    '...oooooooo..ooo',
  ],
  [
    '.....ooooo......',
    '...ooycwwcoo....',
    '..oyccwWccwco...',
    '.oweccwWccwWcooo',
    '.occccwWccwWccco',
    'okcCccwWCcwWccco',
    '.oCCCcwWCCwWCooo',
    '..oCCCwWCCoooCco',
    '...oooooooo...oo',
  ],
]

export const ALIEN_PAL: Palette = {
  o: '#14301a', g: '#7ae070', G: '#3aa04a', y: '#e8ff90', w: '#ffffff', e: '#14301a', a: '#ffe040', p: '#ff8ab0',
}
/** つきの うちゅうじん（ひとつめで アンテナが ぴこぴこ）。 */
export const ALIEN = [
  [
    '......oo........',
    '.....oaao.......',
    '......oo........',
    '.......o........',
    '....oooooo......',
    '...oyggggggo....',
    '..oygwwwwggGo...',
    '..ogweewwggGo...',
    '..ogweewwggGo...',
    '..oggwwwwgGGo...',
    '..opggggggpGo...',
    '...oGGGGGGGo....',
    '...oGo.oGo......',
    '...oo..oo.......',
  ],
  [
    '.......oo.......',
    '......oaao......',
    '.......oo.......',
    '.......o........',
    '....oooooo......',
    '...oyggggggo....',
    '..oygwwwwggGo...',
    '..ogweewwggGo...',
    '..ogweewwggGo...',
    '..oggwwwwgGGo...',
    '..opggggggpGo...',
    '...oGGGGGGGo....',
    '....oGo.oGo.....',
    '....oo..oo......',
  ],
]

export const UFO_PAL: Palette = {
  o: '#1a1630', c: '#c8f4ff', C: '#7ad0f0', g: '#7ae070', s: '#e4e8f4', S: '#9aa0bc', d: '#6a7090',
  r: '#ff5a6a', y: '#ffe040', b: '#5ad0ff', k: '#14301a',
}
/** UFO（まどから うちゅうじんが みている。ライトが じゅんばんに ひかる）。 */
export const UFO = [
  [
    '.....oooooo.....',
    '....occcCCCo....',
    '...occgggCCCo...',
    '...ocgkgkgCCo...',
    '.oooooooooooooo.',
    'osssssssssssssSo',
    'oSrSSySSbSSrSSdo',
    '.oddddddddddddo.',
    '...oooooooooo...',
  ],
  [
    '.....oooooo.....',
    '....occcCCCo....',
    '...occgggCCCo...',
    '...ocgkgkgCCo...',
    '.oooooooooooooo.',
    'osssssssssssssSo',
    'oSbSSrSSySSbSSdo',
    '.oddddddddddddo.',
    '...oooooooooo...',
  ],
]

// ---------------- おかしの くに ----------------

export const JELLY_PAL: Palette = {
  o: '#5a0a3a', g: '#ff5aa8', G: '#d02a80', l: '#ffa8d4', w: '#ffffff', e: '#3a0424', c: '#ffe070',
}
/** ぷるぷる ゼリー（ぷるんと つぶれて はねながら あるく）。 */
export const JELLY = [
  [
    '................',
    '.....oooooo.....',
    '....ocllggggo...',
    '...olwlgggggGo..',
    '..olwlggggggGGo.',
    '..olgwwggwwgGGo.',
    '..olgewggewgGGo.',
    '.olggggggggggGGo',
    '.olggggoooggGGGo',
    '.oggggggggggGGGo',
    '.oGGGGGGGGGGGGGo',
    '..oooooooooooooo',
  ],
  [
    '................',
    '................',
    '................',
    '......oooooo....',
    '....oocllggggoo.',
    '..oolwlgggggggGo',
    '.olgwwgggwwggGGo',
    '.olgewgggewggGGo',
    'olgggggggggggGGo',
    'oggggggooogggGGo',
    'oGGGGGGGGGGGGGGo',
    '.oooooooooooooo.',
  ],
]

export const BUTTERFLY_PAL: Palette = {
  o: '#3a1a40', p: '#ff8ac8', P: '#d04a98', y: '#fff07a', b: '#7ad8ff', k: '#3a2a3a', e: '#1a0a1a', w: '#ffffff',
}
/** あめいろの ちょうちょ（はねを ぱたぱた）。 */
export const BUTTERFLY = [
  [
    '..oo.....oo...',
    '.oppo...oppo..',
    'opyppo.oppypo.',
    'oppbppoppbppo.',
    '.oppPpkpPppo..',
    '..oooekkooo...',
    '.oPppokpppPo..',
    'oPpypo.opyppo.',
    '.ooo.....ooo..',
  ],
  [
    '..............',
    '..............',
    '...oo....oo...',
    '..oypo..opyo..',
    '.opbppkppbpo..',
    '..oooekkooo...',
    '..oPpokppPo...',
    '...ooo.ooo....',
    '..............',
  ],
]

/** ふうせん（12 x 14。ひもは ひく ときに かく）。 */
export const BALLOON = [
  '...oooooo...',
  '..oLLmmmmo..',
  '.oLwLmmmmmo.',
  'oLwLmmmmmmdo',
  'oLLmmmmmmmdo',
  'ommmmmmmmmdo',
  'ommmmmmmmmdo',
  'ommmmmmmmddo',
  '.ommmmmmmdo.',
  '.ommmmmmddo.',
  '..ommmmddo..',
  '...odddoo...',
  '....oddo....',
  '...oddddo...',
]
export const BALLOON_PALS: Palette[] = [
  { o: '#5a0a24', w: '#ffffff', L: '#ffb0c0', m: '#ff4a6a', d: '#c0203e' },
  { o: '#5a3a00', w: '#ffffff', L: '#fff4b0', m: '#ffd23a', d: '#d89a10' },
  { o: '#0a2a5a', w: '#ffffff', L: '#c0f0ff', m: '#4ab8f4', d: '#2a7ac8' },
]

// ---------------- ジャングルの かわ ----------------

export const FROG_PAL: Palette = {
  o: '#14320e', g: '#6ad04a', G: '#3a9a32', l: '#c8f08a', w: '#ffffff', e: '#101010', y: '#fff4b0', r: '#ff6a6a',
}
/** みどりの かえる（ぴょこっと はねながら あるく）。 */
export const FROG = [
  [
    '................',
    '................',
    '...oo.....oo....',
    '..owwo...owwo...',
    '..oweoooooweo...',
    '.olggggggggggo..',
    '.oglgggggggggGo.',
    'ogrggggggggggGo.',
    'oyyyyyygggggGGo.',
    '.oyyyyygggGGGo..',
    'oGGoooGGoooGGGo.',
    'ooo...ooo..oooo.',
  ],
  [
    '...oo.....oo....',
    '..owwo...owwo...',
    '..oweoooooweo...',
    '.olggggggggggo..',
    '.oglgggggggggGo.',
    'ogrggggggggggGo.',
    'oyyyyyygggggGGo.',
    '.oyyyyygggGGGo..',
    '..ooGGoooGGGo...',
    '.oGGo.oGGoGGGo..',
    'oGGo...oGo.oGGo.',
    'ooo.....o...ooo.',
  ],
]

/** あかい おうむ（かもめの かたちで いろを かえる）。 */
export const PARROT_PAL: Palette = {
  o: '#3a0a0a', w: '#ff4a3a', W: '#d02a2a', g: '#2a8ae0', y: '#ffd23a', e: '#101010',
}

