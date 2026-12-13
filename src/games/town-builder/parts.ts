// まちづくりで おける パーツの いちらん（マスタデータ）。
// え（SVG）は PartArt.tsx、3D は three/buildingModels.ts、おきかたの きまりは town.ts が もつ。

export type CategoryId = 'way' | 'home' | 'shop' | 'town' | 'nature' | 'fun'

export type BuildingId =
  | 'house' | 'house-blue' | 'apartment' | 'tower'
  | 'shop' | 'cake' | 'office' | 'depart' | 'factory'
  | 'school' | 'hospital' | 'fire' | 'police' | 'station'
  | 'tree' | 'willow' | 'apple-tree' | 'sakura' | 'flowers' | 'farm' | 'park' | 'fountain'
  | 'ferris' | 'castle' | 'watermill' | 'tv-tower' | 'windmill'
  | 'igloo' | 'lighthouse' | 'pine' | 'ema-rack' | 'festival-lantern' | 'camp-lantern' | 'telescope' | 'beach-pail' | 'path-light' | 'star-chart' | 'trail-marker' | 'hiking-pack' | 'bedroll' | 'water-jug' | 'camp-chair' | 'camp-cooler' | 'orchard-sign' | 'orchard-ladder' | 'apple-wagon' | 'beehive' | 'birdhouse' | 'birdbath' | 'garden-hedge' | 'brick-gateposts' | 'flower-planter' | 'platform-shelter' | 'departure-board' | 'route-board' | 'stamp-board' | 'station-stamp' | 'lost-property-box' | 'coin-locker' | 'ticket-gate' | 'ticket-machine' | 'station-clock' | 'carrot-crate' | 'milk-can' | 'beach-kite' | 'windsock' | 'sand-flag' | 'changing-hut' | 'beach-towel' | 'beach-chair' | 'surfboard' | 'beach-ball' | 'swim-ring' | 'sandcastle' | 'hammock' | 'sunflower-bed' | 'tulip-bed' | 'flower-arch' | 'parasol-table' | 'apple-basket' | 'scarecrow' | 'wheelbarrow' | 'watering-can' | 'hay-bale' | 'tool-shed' | 'hand-pump' | 'lifeguard-chair' | 'beach-shower' | 'silo' | 'water-tub' | 'seashell' | 'beach-crab' | 'seagull' | 'starfish' | 'woodpile' | 'bench' | 'flower-bench' | 'drinking-fountain' | 'signpost' | 'vending-machine' | 'postbox' | 'flower-clock' | 'bus-stop' | 'shopping-arch' | 'flower-bucket' | 'taiko' | 'music-stand' | 'street-piano' | 'music-shop' | 'photo-shop' | 'barbershop' | 'stationery-shop' | 'bookshop' | 'newsstand' | 'phone-booth' | 'taxi-stand' | 'bus-timetable' | 'bike-rack' | 'town-map-board' | 'picnic-table' | 'lookout-deck' | 'observatory' | 'lifebuoy-stand' | 'harbor-bell' | 'floating-dock' | 'buoy' | 'duck' | 'turtle' | 'dragonfly' | 'frog' | 'cattails' | 'water-lily' | 'sailboat' | 'clock-tower' | 'seesaw' | 'streetlamp' | 'palm' | 'cactus' | 'snowman' | 'pyramid' | 'tent'
  | 'big-apartment' | 'supermarket' | 'airport' | 'forest' | 'pool' | 'stadium' | 'zoo'
  | 'icecream' | 'bakery' | 'heliport' | 'shrine'
  | 'mountain' | 'ranch' | 'beach'
  | 'merry' | 'coaster' | 'rocket' | 'circus'
  | 'log-house' | 'chalet' | 'flower-shop' | 'flower-cart' | 'vegetable-stall' | 'apple-juice-stand' | 'lemonade-stand' | 'yoyo-fishing' | 'ekiben-stall' | 'candy-apple-stall' | 'shaved-ice' | 'beach-hut' | 'fruit-stand' | 'bread-cart' | 'sushi' | 'library' | 'post-office' | 'gas-station' | 'aquarium'
  | 'kindergarten' | 'donut' | 'ramen' | 'cinema' | 'onsen' | 'teacup'
  | 'pizza' | 'toy-shop' | 'museum' | 'city-hall' | 'bowling'

export type NetworkId = 'road' | 'rail'
/** マスに のる もの。みちと せんろが かさなると ふみきり（crossing）になる。 */
export type TilePart = BuildingId | NetworkId | 'crossing'
/** じめんを かえる どうぐ。 */
export type GroundToolId = 'grass' | 'water' | 'sand' | 'snow'
/** えらべる どうぐ。grass・water・sand・snow は じめんを かえ、erase は けす。 */
export type ToolId = BuildingId | NetworkId | GroundToolId | 'erase'

const WATER_PARTS: ReadonlySet<ToolId> = new Set<BuildingId>([
  'sailboat', 'floating-dock', 'buoy', 'turtle', 'dragonfly', 'frog', 'cattails', 'water-lily', 'duck',
])

export function isWaterPart(tool: ToolId): boolean {
  return WATER_PARTS.has(tool)
}


export type FootprintSize = readonly [cols: number, rows: number]

/**
 * おく ときに えらべる おおきさ。たてものの もとの マスかず（size）を この ばいに して おく。
 * 1 = ちいさい、2 = おおきい（よこ・たて 2ばい）、3 = とくだい（3ばい）。
 */
export type Scale = 1 | 2 | 3

export type PartDefinition = {
  id: Exclude<ToolId, 'erase'>
  label: string
  category: CategoryId
  /** みちに つながると すむ ひとの かず（いえ だけ）。おおきく おくと つかう マスの かずの ぶん ふえる。 */
  residents?: number
  /** みちが となりに ないと「みちが ほしい」しるしを だす たてもの。 */
  needsRoad?: boolean
  /** ちいさい ときに つかう マスの かず（よこ・たて）。ない ときは 1マス。 */
  size?: FootprintSize
}

export const CATEGORIES: readonly { id: CategoryId; label: string; icon: Exclude<ToolId, 'erase'> }[] = [
  { id: 'way', label: 'みちと じめん', icon: 'road' },
  { id: 'home', label: 'おうち', icon: 'house' },
  { id: 'shop', label: 'おみせ', icon: 'shop' },
  { id: 'town', label: 'まちの たてもの', icon: 'school' },
  { id: 'nature', label: 'しぜん', icon: 'tree' },
  { id: 'fun', label: 'たのしい ところ', icon: 'ferris' },
]

export const PARTS: readonly PartDefinition[] = [
  { id: 'road', label: 'みち', category: 'way' },
  { id: 'rail', label: 'せんろ', category: 'way' },
  { id: 'grass', label: 'くさはら', category: 'way' },
  { id: 'water', label: 'みず', category: 'way' },
  { id: 'sand', label: 'すな', category: 'way' },
  { id: 'snow', label: 'ゆき', category: 'way' },
  { id: 'house', label: 'あかい おうち', category: 'home', residents: 4, needsRoad: true },
  { id: 'house-blue', label: 'あおい おうち', category: 'home', residents: 4, needsRoad: true },
  { id: 'apartment', label: 'マンション', category: 'home', residents: 12, needsRoad: true },
  { id: 'tower', label: 'タワーマンション', category: 'home', residents: 30, needsRoad: true },
  { id: 'igloo', label: 'かまくら', category: 'home', residents: 2, needsRoad: true },
  { id: 'chalet', label: 'さんかく やねの こや', category: 'home', residents: 3, needsRoad: true },
  { id: 'log-house', label: 'ログハウス', category: 'home', residents: 4, needsRoad: true },
  { id: 'big-apartment', label: 'ながい マンション', category: 'home', residents: 24, needsRoad: true, size: [2, 1] },
  { id: 'shop', label: 'コンビニ', category: 'shop', needsRoad: true },
  { id: 'cake', label: 'ケーキやさん', category: 'shop', needsRoad: true },
  { id: 'icecream', label: 'アイスやさん', category: 'shop', needsRoad: true },
  { id: 'taiko', label: 'たいこ', category: 'fun' },
  { id: 'music-stand', label: 'ふめんだい', category: 'fun' },
  { id: 'street-piano', label: 'ストリートピアノ', category: 'fun' },
  { id: 'music-shop', label: 'がっきやさん', category: 'shop', needsRoad: true },
  { id: 'photo-shop', label: 'しゃしんやさん', category: 'shop', needsRoad: true },
  { id: 'barbershop', label: 'とこやさん', category: 'shop', needsRoad: true },
  { id: 'stationery-shop', label: 'ぶんぼうぐやさん', category: 'shop', needsRoad: true },
  { id: 'bookshop', label: 'ほんやさん', category: 'shop', needsRoad: true },
  { id: 'newsstand', label: 'しんぶんスタンド', category: 'shop', needsRoad: true },
  { id: 'bakery', label: 'パンやさん', category: 'shop', needsRoad: true },
  { id: 'shopping-arch', label: 'しょうてんがいの アーチ', category: 'town' },
  { id: 'flower-bucket', label: 'きりばなの バケツ', category: 'town' },
  { id: 'flower-shop', label: 'はなやさん', category: 'shop', needsRoad: true },
  { id: 'bread-cart', label: 'パンの やたい', category: 'shop', needsRoad: true },
  { id: 'flower-cart', label: 'おはなの ワゴン', category: 'shop', needsRoad: true },
  { id: 'vegetable-stall', label: 'やおやの やたい', category: 'shop', needsRoad: true },
  { id: 'apple-juice-stand', label: 'りんごジュースやさん', category: 'shop', needsRoad: true },
  { id: 'lemonade-stand', label: 'レモネードやさん', category: 'shop', needsRoad: true },
  { id: 'yoyo-fishing', label: 'ヨーヨーつり', category: 'fun' },
  { id: 'ekiben-stall', label: 'えきべんやさん', category: 'shop', needsRoad: true },
  { id: 'candy-apple-stall', label: 'りんごあめやさん', category: 'shop', needsRoad: true },
  { id: 'shaved-ice', label: 'かきごおりやさん', category: 'shop', needsRoad: true },
  { id: 'beach-hut', label: 'うみの いえ', category: 'shop', needsRoad: true },
  { id: 'fruit-stand', label: 'くだものの ちょくばいじょ', category: 'shop', needsRoad: true },
  { id: 'sushi', label: 'おすしやさん', category: 'shop', needsRoad: true },
  { id: 'ramen', label: 'ラーメンやさん', category: 'shop', needsRoad: true },
  { id: 'donut', label: 'ドーナツやさん', category: 'shop', needsRoad: true },
  { id: 'pizza', label: 'ピザやさん', category: 'shop', needsRoad: true },
  { id: 'toy-shop', label: 'おもちゃやさん', category: 'shop', needsRoad: true },
  { id: 'office', label: 'ビル', category: 'shop', needsRoad: true },
  { id: 'depart', label: 'デパート', category: 'shop', needsRoad: true },
  { id: 'factory', label: 'こうじょう', category: 'shop', needsRoad: true },
  { id: 'supermarket', label: 'スーパー', category: 'shop', needsRoad: true, size: [2, 1] },
  { id: 'kindergarten', label: 'ようちえん', category: 'town', needsRoad: true },
  { id: 'school', label: 'がっこう', category: 'town', needsRoad: true },
  { id: 'hospital', label: 'びょういん', category: 'town', needsRoad: true },
  { id: 'fire', label: 'しょうぼうしょ', category: 'town', needsRoad: true },
  { id: 'police', label: 'けいさつ', category: 'town', needsRoad: true },
  { id: 'drinking-fountain', label: 'みずのみば', category: 'town' },
  { id: 'signpost', label: 'みちしるべ', category: 'town' },
  { id: 'vending-machine', label: 'じどうはんばいき', category: 'shop' },
  { id: 'postbox', label: 'ゆうびんポスト', category: 'town' },
  { id: 'town-map-board', label: 'まちの ちずばん', category: 'town' },
  { id: 'bike-rack', label: 'ちゅうりんじょう', category: 'town' },
  { id: 'phone-booth', label: 'こうしゅうでんわ', category: 'town' },
  { id: 'taxi-stand', label: 'タクシーのりば', category: 'town', needsRoad: true },
  { id: 'bus-timetable', label: 'バスの じこくひょう', category: 'town' },
  { id: 'bus-stop', label: 'バスてい', category: 'town', needsRoad: true },
  { id: 'station', label: 'えき', category: 'town', needsRoad: true },
  { id: 'library', label: 'としょかん', category: 'town', needsRoad: true },
  { id: 'museum', label: 'はくぶつかん', category: 'town', needsRoad: true },
  { id: 'city-hall', label: 'やくしょ', category: 'town', needsRoad: true },
  { id: 'post-office', label: 'ゆうびんきょく', category: 'town', needsRoad: true },
  { id: 'gas-station', label: 'ガソリンスタンド', category: 'town', needsRoad: true },
  { id: 'heliport', label: 'ヘリポート', category: 'town', needsRoad: true },
  { id: 'shrine', label: 'じんじゃ', category: 'town' },
  { id: 'lighthouse', label: 'とうだい', category: 'town' },
  { id: 'airport', label: 'くうこう', category: 'town', needsRoad: true, size: [2, 2] },
  { id: 'tree', label: 'き', category: 'nature' },
  { id: 'willow', label: 'やなぎのき', category: 'nature' },
  { id: 'apple-tree', label: 'りんごのき', category: 'nature' },
  { id: 'sakura', label: 'さくら', category: 'nature' },
  { id: 'clock-tower', label: 'とけいだい', category: 'town' },
  { id: 'streetlamp', label: 'がいとう', category: 'town', needsRoad: true },
  { id: 'flower-clock', label: 'はなどけい', category: 'nature' },
  { id: 'picnic-table', label: 'ピクニックテーブル', category: 'nature' },
  { id: 'ema-rack', label: 'えまかけ', category: 'fun' },
  { id: 'festival-lantern', label: 'まつりの ちょうちん', category: 'fun' },
  { id: 'camp-lantern', label: 'キャンプの ランタン', category: 'fun' },
  { id: 'telescope', label: 'ほしの ぼうえんきょう', category: 'fun' },
  { id: 'beach-pail', label: 'バケツと スコップ', category: 'fun' },
  { id: 'path-light', label: 'あしもと ライト', category: 'town' },
  { id: 'star-chart', label: 'せいざの あんないばん', category: 'town' },
  { id: 'trail-marker', label: 'やまみちの どうひょう', category: 'town' },
  { id: 'hiking-pack', label: 'とざん リュック', category: 'town' },
  { id: 'bedroll', label: 'まるめた ねぶくろ', category: 'town' },
  { id: 'water-jug', label: 'ウォータージャグ', category: 'town' },
  { id: 'camp-chair', label: 'おりたたみ チェア', category: 'town' },
  { id: 'camp-cooler', label: 'クーラーボックス', category: 'town' },
  { id: 'orchard-sign', label: 'りんごの かんばん', category: 'town' },
  { id: 'orchard-ladder', label: 'しゅうかくの きゃたつ', category: 'town' },
  { id: 'apple-wagon', label: 'りんごの にぐるま', category: 'town' },
  { id: 'beehive', label: 'みつばちの すばこ', category: 'nature' },
  { id: 'birdhouse', label: 'ことりの すばこ', category: 'nature' },
  { id: 'birdbath', label: 'ことりの みずあびば', category: 'nature' },
  { id: 'garden-hedge', label: 'ひくい いけがき', category: 'nature' },
  { id: 'brick-gateposts', label: 'レンガの もんちゅう', category: 'town' },
  { id: 'flower-planter', label: 'はなの プランター', category: 'nature' },
  { id: 'platform-shelter', label: 'えきの まちあいベンチ', category: 'town' },
  { id: 'departure-board', label: 'はっしゃ あんないばん', category: 'town' },
  { id: 'route-board', label: 'えきの ろせんず', category: 'town' },
  { id: 'stamp-board', label: 'スタンプの きねんかんばん', category: 'town' },
  { id: 'station-stamp', label: 'えきの スタンプだい', category: 'town' },
  { id: 'lost-property-box', label: 'わすれものばこ', category: 'town' },
  { id: 'coin-locker', label: 'えきの コインロッカー', category: 'town' },
  { id: 'ticket-gate', label: 'かいさつぐち', category: 'town' },
  { id: 'ticket-machine', label: 'きっぷの けんばいき', category: 'town' },
  { id: 'station-clock', label: 'えきの とけい', category: 'town' },
  { id: 'carrot-crate', label: 'にんじんの きばこ', category: 'town' },
  { id: 'milk-can', label: 'ぼくじょうの ミルクかん', category: 'town' },
  { id: 'beach-kite', label: 'うみべの たこ', category: 'fun' },
  { id: 'windsock', label: 'しましまの ふきながし', category: 'nature' },
  { id: 'sand-flag', label: 'はたつき すなやま', category: 'nature' },
  { id: 'changing-hut', label: 'うみの きがえごや', category: 'town' },
  { id: 'beach-towel', label: 'しましま ビーチタオル', category: 'town' },
  { id: 'beach-chair', label: 'ビーチチェア', category: 'fun' },
  { id: 'surfboard', label: 'サーフボード', category: 'fun' },
  { id: 'beach-ball', label: 'ビーチボール', category: 'fun' },
  { id: 'swim-ring', label: 'うきわ', category: 'fun' },
  { id: 'sandcastle', label: 'すなの おしろ', category: 'fun' },
  { id: 'hammock', label: 'ハンモック', category: 'fun' },
  { id: 'sunflower-bed', label: 'ひまわりの かだん', category: 'nature' },
  { id: 'tulip-bed', label: 'チューリップの かだん', category: 'nature' },
  { id: 'flower-arch', label: 'おはなの アーチ', category: 'nature' },
  { id: 'parasol-table', label: 'パラソルテーブル', category: 'nature' },
  { id: 'apple-basket', label: 'しゅうかくの かご', category: 'nature' },
  { id: 'scarecrow', label: 'かかし', category: 'nature' },
  { id: 'wheelbarrow', label: 'ておしの いちりんしゃ', category: 'nature' },
  { id: 'watering-can', label: 'じょうろ', category: 'nature' },
  { id: 'hay-bale', label: 'ほしくさの たば', category: 'nature' },
  { id: 'tool-shed', label: 'のうぐごや', category: 'town' },
  { id: 'hand-pump', label: 'ておしポンプ', category: 'town' },
  { id: 'lifeguard-chair', label: 'うみの みはりだい', category: 'town' },
  { id: 'beach-shower', label: 'うみの シャワー', category: 'town' },
  { id: 'silo', label: 'のうじょうの サイロ', category: 'town' },
  { id: 'water-tub', label: 'きの みずおけ', category: 'nature' },
  { id: 'seashell', label: 'かいがら', category: 'nature' },
  { id: 'beach-crab', label: 'すなはまの カニ', category: 'nature' },
  { id: 'seagull', label: 'かもめ', category: 'nature' },
  { id: 'starfish', label: 'ヒトデ', category: 'nature' },
  { id: 'woodpile', label: 'まきおきば', category: 'nature' },
  { id: 'flower-bench', label: 'はなつき ベンチ', category: 'town' },
  { id: 'bench', label: 'ベンチ', category: 'nature' },
  { id: 'pine', label: 'もみのき', category: 'nature' },
  { id: 'palm', label: 'やしのき', category: 'nature' },
  { id: 'cactus', label: 'サボテン', category: 'nature' },
  { id: 'duck', label: 'あひる', category: 'nature' },
  { id: 'turtle', label: 'かめ', category: 'nature' },
  { id: 'dragonfly', label: 'とんぼ', category: 'nature' },
  { id: 'frog', label: 'かえる', category: 'nature' },
  { id: 'cattails', label: 'がまのほ', category: 'nature' },
  { id: 'water-lily', label: 'すいれん', category: 'nature' },
  { id: 'flowers', label: 'おはなばたけ', category: 'nature' },
  { id: 'farm', label: 'はたけ', category: 'nature' },
  { id: 'park', label: 'こうえん', category: 'nature' },
  { id: 'fountain', label: 'ふんすい', category: 'nature' },
  { id: 'beach', label: 'すなはま', category: 'nature' },
  { id: 'ranch', label: 'ぼくじょう', category: 'nature', size: [2, 1] },
  { id: 'forest', label: 'もり', category: 'nature', size: [2, 2] },
  { id: 'mountain', label: 'やま', category: 'nature', size: [2, 2] },
  { id: 'lifebuoy-stand', label: 'きゅうめい うきわスタンド', category: 'town' },
  { id: 'harbor-bell', label: 'みなとの かね', category: 'fun' },
  { id: 'floating-dock', label: 'うきさんばし', category: 'way' },
  { id: 'buoy', label: 'うみの ブイ', category: 'way' },
  { id: 'observatory', label: 'ほしを みる ドーム', category: 'fun', needsRoad: true },
  { id: 'lookout-deck', label: 'てんぼうデッキ', category: 'fun' },
  { id: 'sailboat', label: 'ヨット', category: 'fun' },
  { id: 'seesaw', label: 'シーソー', category: 'fun' },
  { id: 'ferris', label: 'かんらんしゃ', category: 'fun', needsRoad: true },
  { id: 'merry', label: 'メリーゴーランド', category: 'fun', needsRoad: true },
  { id: 'circus', label: 'サーカス', category: 'fun', needsRoad: true },
  { id: 'teacup', label: 'コーヒーカップ', category: 'fun', needsRoad: true },
  { id: 'cinema', label: 'えいがかん', category: 'fun', needsRoad: true },
  { id: 'onsen', label: 'おんせん', category: 'fun', needsRoad: true },
  { id: 'bowling', label: 'ボウリングじょう', category: 'fun', needsRoad: true },
  { id: 'castle', label: 'おしろ', category: 'fun' },
  { id: 'tv-tower', label: 'タワー', category: 'fun', needsRoad: true },
  { id: 'watermill', label: 'すいしゃごや', category: 'fun' },
  { id: 'windmill', label: 'ふうしゃ', category: 'fun' },
  { id: 'pyramid', label: 'ピラミッド', category: 'fun' },
  { id: 'tent', label: 'テント', category: 'fun' },
  { id: 'snowman', label: 'ゆきだるま', category: 'fun' },
  { id: 'rocket', label: 'ロケット', category: 'fun' },
  { id: 'pool', label: 'プール', category: 'fun', needsRoad: true, size: [2, 1] },
  { id: 'coaster', label: 'ジェットコースター', category: 'fun', needsRoad: true, size: [2, 2] },
  { id: 'stadium', label: 'スタジアム', category: 'fun', needsRoad: true, size: [2, 2] },
  { id: 'aquarium', label: 'すいぞくかん', category: 'fun', needsRoad: true, size: [2, 1] },
  { id: 'zoo', label: 'どうぶつえん', category: 'fun', needsRoad: true, size: [2, 2] },
]

const PART_BY_ID = new Map<string, PartDefinition>(PARTS.map((part) => [part.id, part]))

export function findPart(id: string): PartDefinition | undefined {
  return PART_BY_ID.get(id)
}

export function partsInCategory(category: CategoryId): PartDefinition[] {
  return PARTS.filter((part) => part.category === category)
}

/** まえに べつの なまえで あった パーツ（ほぞんを よむ ときに いまの なまえへ なおす）。 */
const RENAMED_PARTS: Readonly<Record<string, BuildingId>> = { camp: 'tent' }

/** ほぞんに かかれた パーツの なまえを いまの なまえに する。 */
export function currentPartId(id: string): string {
  return RENAMED_PARTS[id] ?? id
}

const ONE_TILE: FootprintSize = [1, 1]

/** ちいさい ときに つかう マスの かず（よこ・たて）。みちや どうぐは 1マス。 */
export function sizeOf(tool: ToolId | TilePart): FootprintSize {
  return findPart(tool)?.size ?? ONE_TILE
}

export function isGroundTool(tool: string): tool is GroundToolId {
  return tool === 'grass' || tool === 'water' || tool === 'sand' || tool === 'snow'
}

export function isBuilding(part: TilePart | null): part is BuildingId {
  return part !== null && part !== 'road' && part !== 'rail' && part !== 'crossing'
}

/** おおきさを えらべる どうぐか（たてもの・しぜん・あそびば。みち・せんろ・じめん・けす は えらべない）。 */
export function isBuildingTool(tool: ToolId): tool is BuildingId {
  return !isGroundTool(tool) && tool !== 'erase' && isBuilding(tool)
}

export const SCALES: readonly { scale: Scale; label: string }[] = [
  { scale: 1, label: 'ちいさい' },
  { scale: 2, label: 'おおきい' },
  { scale: 3, label: 'とくだい' },
]

/** いちばん ながい へんが この マスかずを こえる おおきさは えらべない（ちずに おさまり、まちが うまらない）。 */
const MAX_SPAN = 4

/** その どうぐで えらべる おおきさ。みちや どうぐは ちいさい だけ。 */
export function scalesOf(tool: ToolId): Scale[] {
  if (!isBuildingTool(tool)) return [1]
  const [cols, rows] = sizeOf(tool)
  return SCALES.map((item) => item.scale).filter((scale) => Math.max(cols, rows) * scale <= MAX_SPAN)
}

/** えらんだ おおきさを、その どうぐで えらべる いちばん ちかい おおきさに する。 */
export function fitScale(tool: ToolId, scale: Scale): Scale {
  const scales = scalesOf(tool)
  return scales.filter((item) => item <= scale).at(-1) ?? 1
}

export function scaleLabel(scale: Scale): string {
  return SCALES.find((item) => item.scale === scale)?.label ?? ''
}

/** おおきさを かけた ときに つかう マスの かず（よこ・たて）。 */
export function spanOf(tool: ToolId | TilePart, scale: Scale = 1): FootprintSize {
  const [cols, rows] = sizeOf(tool)
  return [cols * scale, rows * scale]
}

/** 2マス いじょうを つかう たてものか（その おおきさで おく とき）。 */
export function isLarge(tool: ToolId | TilePart | null, scale: Scale = 1): tool is BuildingId {
  if (tool === null || isGroundTool(tool) || tool === 'erase' || !isBuilding(tool)) return false
  const [cols, rows] = spanOf(tool, scale)
  return cols * rows > 1
}

export function partLabel(part: TilePart): string {
  if (part === 'crossing') return 'ふみきり'
  return findPart(part)?.label ?? ''
}

export const ERASE_LABEL = 'けす'
