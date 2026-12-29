import { expect, test, type Page } from '@playwright/test'
import { BIOMES } from '../src/games/block-craft/biomes'
import { CRAFTED_KEY, decodeGame, encodeGame, newGame, SAVE_KEY, WOOL_KEY, type Game } from '../src/games/block-craft/save'
import { nearestAmethyst } from '../src/games/block-craft/geodes'
import { apiary, Draft } from '../src/games/block-craft/terrain'
import { createWorld, editWorld, materialCode, World } from '../src/games/block-craft/world'
import { capturePageErrors } from './support/runtimeErrors'
import { expectLiveApp } from './support/liveApp'

// この仕様はWebGL操作とlocalStorageが対象。各画面サイズで全ゲームの事前キャッシュを並走させない。
test.use({ serviceWorkers: 'block', launchOptions: { args: ['--enable-unsafe-swiftshader'] } })

async function selectBlock(page: Page, name: string) {
  const quick = page.getByRole('group', { name: 'ブロックを えらぶ', exact: true }).getByRole('button', { name, exact: true })
  if (await quick.count()) { await quick.tap(); return }
  await page.getByRole('button', { name: 'ブロック', exact: true }).tap()
  await page.getByRole('dialog', { name: 'ブロックを えらぶ' }).getByRole('button', { name, exact: true }).tap()
}

async function openSavedWorld(page: Page, game: Game) {
  await page.addInitScript(({ key, raw }) => {
    if (!localStorage.getItem(key)) localStorage.setItem(key, raw)
  }, { key: SAVE_KEY, raw: encodeGame(game) })
  await page.goto('/games/block-craft')
  await expectLiveApp(page)
  await page.getByRole('button', { name: /つづきから あそぶ/ }).click()
}

test('こむぎからパンを焼いて保存し、入り直して食べられる', async ({ page }) => {
  const game = { ...newGame('meadow', { size: 16, height: 12 }, 123456), wheat: 3 }
  const table = { x: 8, y: game.world.topY(8, 8) + 1, z: 8 }
  editWorld(game.world, table, 'workbench', 'place')
  await openSavedWorld(page, game)
  const scene = page.getByRole('application')
  await scene.press('Enter')
  await page.getByRole('button', { name: /パンを やく/ }).tap()
  await expect(page.getByRole('status')).toContainText('パンが やけた')
  await page.getByRole('button', { name: /ほぞん/ }).tap()
  const read = async () => decodeGame(await page.evaluate(key => localStorage.getItem(key), SAVE_KEY))!
  const saved = await read()
  const loaf = { ...table, y: table.y + 1 }
  expect(saved.wheat).toBe(0)
  expect(saved.world.materialAt(loaf)).toBe('bread')
  await page.getByRole('button', { name: 'タイトルへ もどる' }).tap()
  await page.getByRole('button', { name: /つづきから あそぶ/ }).tap()
  await scene.press('Enter')
  await expect(page.getByRole('status')).toContainText('ふわふわ')
  await page.getByRole('button', { name: /ほぞん/ }).tap()
  expect((await read()).world.materialAt(loaf)).toBeUndefined()
})

test('お城の中庭で、石・砂・ガラスのドラムセットを演奏できる', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  const errors = capturePageErrors(page)
  const game = newGame('castle', { size: 64, height: 24 }, 37)
  const kick = [...game.world.indicesOf('note')].map(i => game.world.position(i))
    .find(p => game.world.materialAt({ ...p, y: p.y - 1 }) === 'stone')!
  await openSavedWorld(page, game)
  await page.getByRole('button', { name: 'ちず', exact: true }).tap()
  await page.getByRole('button', { name: /ざひょう/ }).tap()
  await page.getByRole('spinbutton', { name: 'X' }).fill(String(kick.x))
  await page.getByRole('spinbutton', { name: 'Z' }).fill(String(kick.z))
  await page.getByRole('button', { name: 'ここへ いく' }).tap()
  const scene = page.getByRole('application')
  for (const instrument of ['バスドラム', 'スネア', 'ハイハット']) {
    if (instrument !== 'バスドラム') await scene.press('ArrowRight')
    await scene.press('Enter')
    await expect(page.getByRole('status')).toContainText(instrument)
  }
  expect(errors).toEqual([])
})

test('紙の鍵盤で半音を試し、同じ高さの音符に別々の音を保存できる', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  const world = createWorld(), here = { x: 8, y: 3, z: 8 }
  const left = { ...here, x: 7 }, right = { ...here, x: 9 }
  world.change(write => {
    write(here, materialCode('paper'))
    write(left, materialCode('note'))
    write(right, materialCode('note'))
  })
  const errors = capturePageErrors(page)
  await openSavedWorld(page, { ...newGame('meadow', world, 1), world, herd: [] })
  const scene = page.getByRole('application')
  const dialog = page.getByRole('dialog', { name: /おとを えらぶ/ })
  await scene.press('Shift+Enter')
  await scene.press('ArrowLeft')
  await scene.press('Enter')
  await dialog.getByRole('button', { name: 'ひくい ド♯', exact: true }).tap()
  await expect(dialog.getByRole('button', { name: 'ひくい ド♯', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await dialog.getByRole('button', { name: 'この おとに する' }).tap()
  await scene.press('ArrowRight')
  await scene.press('ArrowRight')
  await scene.press('Enter')
  await dialog.getByRole('button', { name: 'いちばん たかい ド', exact: true }).tap()
  await dialog.getByRole('button', { name: 'この おとに する' }).tap()
  await page.getByRole('button', { name: /ほぞん/ }).tap()
  const saved = decodeGame(await page.evaluate(k => localStorage.getItem(k), SAVE_KEY))
  expect(saved?.notePitches).toEqual({ [world.index(left)]: 1, [world.index(right)]: 24 })
  await page.getByRole('button', { name: 'タイトルへ もどる' }).tap()
  await page.getByRole('button', { name: /つづきから あそぶ/ }).tap()
  await scene.press('ArrowLeft')
  await scene.press('Enter')
  await expect(page.getByRole('status')).toContainText('ド♯')
  expect(errors).toEqual([])
})

test('オルゴールで音符の列を合奏し、再生を止めて保存後にもう一度演奏できる', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  const world = createWorld(), box = { x: 8, y: 7, z: 8 }
  const errors = capturePageErrors(page)
  world.change(write => {
    write(box, materialCode('musicbox'))
    for (const distance of [1, 2, 4, 5, 6, 7]) {
      write({ ...box, x: box.x + distance }, materialCode('note'))
      write({ ...box, z: box.z - distance }, materialCode('note'))
    }
  })
  const first = world.index({ ...box, x: box.x + 1 })
  await openSavedWorld(page, { ...newGame('meadow', world, 4), world, herd: [], notePitches: { [first]: 9 } })
  const scene = page.getByRole('application')
  const stop = page.getByRole('button', { name: 'えんそうを とめる' })
  await scene.press('Enter')
  await expect(stop).toContainText('/ 7')
  await stop.tap()
  await expect(stop).toHaveCount(0)
  await page.getByRole('button', { name: /ほぞん/ }).tap()
  await page.getByRole('button', { name: 'タイトルへ もどる' }).tap()
  await page.getByRole('button', { name: /つづきから あそぶ/ }).tap()
  await expect(stop).toHaveCount(0)
  await scene.press('Enter')
  await expect(stop).toContainText('/ 7')
  await expect(stop).toHaveCount(0, { timeout: 12_000 })
  expect(errors).toEqual([])
})

test('スポンジで水を吸い、かまどで乾かして保存できる', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  const world = createWorld(), bank = { x: 8, y: 2, z: 8 }
  const kiln = { x: 7, y: 3, z: 8 }, load = { ...kiln, y: 4 }
  world.change(write => {
    write(bank, materialCode('water'))
    write(kiln, materialCode('furnace'))
    write({ ...kiln, x: 6 }, materialCode('torch'))
  })
  await openSavedWorld(page, { ...newGame('meadow', world, 1), world })
  const scene = page.getByRole('application')
  await selectBlock(page, 'スポンジ')
  await scene.press('Enter')
  await expect(page.getByRole('status')).toContainText('みずを すった')
  await scene.press('Shift+Enter')
  await expect(page.getByRole('status')).toContainText('ぬれた スポンジ')
  await scene.press('ArrowLeft')
  await scene.press('Enter')
  await scene.press('ArrowLeft')
  await scene.press('Shift+Enter')
  await scene.press('ArrowRight')
  await scene.press('Enter')
  await expect(page.getByRole('status')).toContainText('スポンジが かわいた')
  const saved = async () => {
    await page.getByRole('button', { name: /ほぞん/ }).tap()
    return decodeGame(await page.evaluate(key => localStorage.getItem(key), SAVE_KEY))!.world
  }
  expect((await saved()).materialAt(load)).toBe('sponge')
  await page.getByRole('button', { name: /もどす/ }).tap()
  expect((await saved()).materialAt(load)).toBe('wet_sponge')
})

test('島の地図から海の遺跡へ行き、見つけたスポンジを遺跡のかまどで乾かせる', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  const game = newGame('island', { size: 64, height: 24 }, 7)
  const [index] = game.world.indicesOf('conduit')
  const entry = game.world.position(index)
  await openSavedWorld(page, game)
  await page.getByRole('button', { name: 'ちず', exact: true }).tap()
  const jump = page.getByRole('button', { name: 'もよりの コンジットへ いく' })
  await expect(jump).toBeInViewport({ ratio: 1 })
  await jump.tap()
  const scene = page.getByRole('application')
  for (let step = 0; step < 6; step++) await scene.press('ArrowUp')
  await scene.press('Shift+Enter')
  await expect(page.getByRole('status')).toContainText('ぬれた スポンジ')
  for (let step = 0; step < 3; step++) await scene.press('ArrowDown')
  for (let step = 0; step < 2; step++) await scene.press('ArrowRight')
  await scene.press('Enter')
  await scene.press('ArrowDown')
  await scene.press('Shift+Enter')
  await scene.press('ArrowUp')
  await scene.press('Enter')
  await expect(page.getByRole('status')).toContainText('スポンジが かわいた')
  await page.getByRole('button', { name: /ほぞん/ }).tap()
  const saved = decodeGame(await page.evaluate(key => localStorage.getItem(key), SAVE_KEY))!
  expect(saved.world.materialAt({ x: entry.x + 2, y: entry.y + 2, z: entry.z - 3 })).toBe('sponge')
})

test('干しコンブの燃料を保存し、再開後に残りを使って食べられる', async ({ page }) => {
  const world = createWorld(), fuel = { x: 8, y: 2, z: 8 }
  world.change(write => {
    write(fuel, materialCode('kelp_block'))
    write({ ...fuel, y: 3 }, materialCode('furnace'))
    write({ ...fuel, x: 7, y: 3 }, materialCode('torch'))
  })
  await openSavedWorld(page, { ...newGame('meadow', world, 12), world })
  const scene = page.getByRole('application')
  const pickTorch = async () => {
    await scene.press('ArrowLeft')
    await scene.press('Shift+Enter')
    await scene.press('ArrowRight')
  }
  await pickTorch()
  const fire = async () => {
    await scene.press('Enter')
    await page.getByRole('dialog').getByRole('button', { name: /コンブ.*ほしコンブ/ }).tap()
  }
  const eat = async () => {
    await scene.press('Enter')
    await expect(page.getByRole('status')).toContainText('パリパリ')
  }
  const save = async () => {
    await page.getByRole('button', { name: /ほぞん/ }).tap()
    return decodeGame(await page.evaluate(key => localStorage.getItem(key), SAVE_KEY))!.world
  }
  await fire()
  await expect(page.getByRole('status')).toContainText('あと 2かい')
  await eat()
  expect((await save()).materialAt(fuel)).toBe('kelp_block_two')
  await page.getByRole('button', { name: 'タイトルへ もどる' }).tap()
  await page.getByRole('button', { name: /つづきから あそぶ/ }).tap()
  await pickTorch()
  await fire()
  await expect(page.getByRole('status')).toContainText('あと 1かい')
  await eat()
  await fire()
  await expect(page.getByRole('status')).toContainText('つかいきった')
  const done = await save()
  expect(done.materialAt(fuel)).toBeUndefined()
  expect(done.materialAt({ ...fuel, y: 4 })).toBe('dried_kelp')
})

test('水に糸を投げ、浮きが沈んだら釣り上げて、魚の記録を再開できる', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  const game = newGame('island', { size: 64, height: 24 }, 7)
  await openSavedWorld(page, game)
  const scene = page.getByRole('application')
  const castFromDock = async () => {
    await page.getByRole('button', { name: 'ちず', exact: true }).tap()
    await page.getByRole('button', { name: 'もよりの コンジットへ いく' }).tap()
    await scene.press('ArrowRight')
    await scene.press('ArrowDown')
    await scene.press('Enter')
    await scene.press('ArrowRight')
    await scene.press('Enter')
  }
  await castFromDock()
  const dialog = page.getByRole('dialog', { name: /さかなつり/ })
  await expect(dialog.getByRole('status')).toContainText('しずんだ')
  const reel = dialog.getByRole('button', { name: 'ひきあげる' })
  await expect(reel).toBeInViewport({ ratio: 1 })
  await reel.tap()
  await expect(dialog).toHaveCount(0)
  await expect(page.getByRole('status')).toContainText('1ひきめ')
  await page.getByRole('button', { name: /ほぞん/ }).tap()
  const saved = decodeGame(await page.evaluate(key => localStorage.getItem(key), SAVE_KEY))!
  expect(Object.values(saved.fish ?? {})).toEqual([1])
  await page.getByRole('button', { name: 'タイトルへ もどる' }).tap()
  await page.getByRole('button', { name: /つづきから あそぶ/ }).tap()
  await castFromDock()
  await expect(dialog.getByRole('list', { name: 'つった さかな' })).toContainText(/(サケ|タラ|ねったいぎょ) 1ひき/)
  await dialog.getByRole('button', { name: 'やめる' }).tap()
})

test('ガラスに水を入れ、熱帯魚の水槽を複製して保存し、スポンジで空にできる', async ({ page }) => {
  const errors = capturePageErrors(page)
  page.on('console', message => {
    if (message.type() === 'error' && /shader|WebGLProgram/i.test(message.text())) errors.push(message.text())
  })
  const world = createWorld(), at = { x: 8, y: 3, z: 8 }, copy = { ...at, x: 7 }
  editWorld(world, at, 'glass', 'place')
  await openSavedWorld(page, { ...newGame('island', world, 3), world, fish: { tropical_fish: 1 } })
  const scene = page.getByRole('application')
  const button = (name: string | RegExp) => page.getByRole('button', { name })
  await selectBlock(page, 'みず')
  await button(/ぬる/).tap()
  await scene.press('Enter')
  await expect(page.getByRole('status')).toContainText('すいそうが できた')
  await selectBlock(page, 'ねったいぎょ')
  await button(/おく/).tap()
  await scene.press('Enter')
  await expect(page.getByRole('status')).toContainText('ねったいぎょの すいそう')
  await scene.press('Shift+Enter')
  await scene.press('ArrowLeft')
  await scene.press('Enter')
  const save = async () => {
    await button(/ほぞん/).tap()
    return decodeGame(await page.evaluate(key => localStorage.getItem(key), SAVE_KEY))!.world
  }
  expect((await save()).materialAt(copy)).toBe('tropical_aquarium')
  await selectBlock(page, 'スポンジ')
  await button(/ぬる/).tap()
  await scene.press('Enter')
  const drained = await save()
  expect(drained.materialAt(copy)).toBe('glass')
  expect(drained.materialAt(at)).toBe('tropical_aquarium')
  await button(/もどす/).tap()
  expect((await save()).materialAt(copy)).toBe('tropical_aquarium')
  expect(errors).toEqual([])
})

test('草原の巣箱のハチが花と畑を往復し、ハニカムを収穫して保存できる', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  const base = createWorld(), draft = new Draft(base)
  for (const block of base.blocks()) draft.set(block.x, block.y, block.z, block.material)
  apiary(draft, 8, 8)
  const world = new World(base, draft.blocks()), hive = { x: 8, y: 3, z: 8 }
  const crop = { ...hive, x: hive.x + 1 }, top = { ...hive, y: hive.y + 1 }
  await openSavedWorld(page, { ...newGame('meadow', base, 11), world })
  const button = (name: string | RegExp) => page.getByRole('button', { name })
  const scene = page.getByRole('application')
  await scene.press('Enter')
  await expect(page.getByRole('meter', { name: 'すばこの みつ' })).toHaveAttribute('aria-valuenow', '3')
  await scene.press('Enter')
  await expect(page.getByRole('status')).toContainText('ハニカムが とれた')
  const save = async () => {
    await button(/ほぞん/).tap()
    return decodeGame(await page.evaluate(k => localStorage.getItem(k), SAVE_KEY))!.world
  }
  const harvested = await save()
  expect(harvested.materialAt(crop)).toBe('wheat')
  expect(harvested.materialAt(hive)).toBe('beehive')
  expect(harvested.materialAt(top)).toBe('honeycomb')
  const lamps = [1, 2, 3].map(distance => ({ ...hive, x: hive.x - distance, z: hive.z - 2 }))
  expect(lamps.map(p => harvested.materialAt(p))).toEqual(Array(3).fill('redstone_lamp'))
  await button(/もどす/).tap()
  const restored = await save()
  expect(restored.materialAt(hive)).toBe('beehive_full')
  expect(lamps.map(p => restored.materialAt(p))).toEqual(Array(3).fill('redstone_lamp_on'))
  expect(restored.materialAt(top)).toBeUndefined()
})

test('本棚の座標と文章を保存し、地図でそこへ戻って読み直せる', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  const game = newGame('meadow', { size: 16, height: 12 }, 123456)
  const shelf = { x: 8, y: game.world.topY(8, 8) + 1, z: 8 }
  editWorld(game.world, shelf, 'bookshelf', 'place')
  await openSavedWorld(page, game)
  const scene = page.getByRole('application')
  await scene.press('Enter')
  await page.getByRole('button', { name: 'かく', exact: true }).tap()
  await page.getByRole('textbox', { name: 'ほんの ぶんしょう' }).fill('ここが いえ 🏠')
  await page.getByRole('button', { name: /ほんだなの ばしょを かく/ }).tap()
  await page.getByRole('button', { name: 'ほんだなに しまう' }).tap()
  await page.getByRole('button', { name: /ほぞん/ }).tap()
  await page.getByRole('button', { name: 'タイトルへ もどる' }).tap()
  await page.getByRole('button', { name: /つづきから あそぶ/ }).tap()
  await scene.press('ArrowLeft')
  await page.getByRole('button', { name: 'ちず', exact: true }).tap()
  await page.getByRole('button', { name: /ざひょう/ }).tap()
  await page.getByRole('spinbutton', { name: 'X' }).fill(String(shelf.x))
  await page.getByRole('button', { name: 'ここへ いく' }).tap()
  await scene.press('Enter')
  const expected = `ここが いえ 🏠\nX ${shelf.x} Y ${shelf.y} Z ${shelf.z}`
  expect(await page.getByRole('dialog', { name: /ほんだなの ノート/ }).locator('p').textContent()).toBe(expected)
})

test('動物に名前をつけ、地図から会いに行き、望遠鏡で名前を読める', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  const world = createWorld(), mat = { x: 8, y: 3, z: 8 }
  world.change(write => write(mat, materialCode('carpet_cyan')))
  await page.addInitScript(key => localStorage.setItem(key, JSON.stringify(['paper', 'spyglass'])), CRAFTED_KEY)
  await openSavedWorld(page, { ...newGame('meadow', world, 7), world, herd: [{ id: 0, kind: 'cat', ...mat, collar: 'blue', sitting: true }] })
  const scene = page.getByRole('application')
  const button = (name: string | RegExp) => page.getByRole('button', { name, exact: true })
  await selectBlock(page, 'かみ')
  await scene.press('Enter')
  const label = page.getByRole('dialog', { name: /ネコに なまえを つける/ })
  await label.getByRole('textbox').fill('みかん')
  await label.getByRole('button', { name: 'ちずに きろく' }).tap()
  await button(/ほぞん/).tap()
  await button('タイトルへ もどる').tap()
  await button(/つづきから あそぶ/).tap()
  await scene.press('ArrowLeft')
  await scene.press('ArrowLeft')
  await button('ちず').tap()
  const list = button('なまえの ある どうぶつを さがす')
  await expect(list).toBeInViewport({ ratio: 1 })
  await list.tap()
  await button(/みかん（ネコ） X 8 Z 8/).tap()
  await selectBlock(page, 'ぼうえんきょう')
  await button(/のぞく$/).tap()
  const canvas = scene.locator('canvas').first()
  const rect = (await canvas.boundingBox())!
  await canvas.tap({ position: { x: rect.width / 2, y: rect.height * 0.425 } })
  await expect(page.getByRole('status')).toContainText('みかん（ネコ） X 8 Z 8')
  await button(/のぞくのを やめる/).tap()
  await button(/ほぞん/).tap()
  const saved = decodeGame(await page.evaluate(key => localStorage.getItem(key), SAVE_KEY))!
  expect(saved.herd[0]).toMatchObject({ name: 'みかん', sitting: true, collar: 'blue' })
})

test('村で魚を釣り、敷物に来たネコを手なずけ、おすわりと首輪を保存できる', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  const game = newGame('meadow', { size: 32, height: 24 }, 7)
  const dock = [...game.world.indicesOf('fishing_rod')].map(i => game.world.position(i))
    .find(p => game.world.materialAt({ ...p, x: p.x + 1 }) === 'carpet_cyan')!
  const scene = page.getByRole('application')
  const button = (name: string | RegExp) => page.getByRole('button', { name, exact: true })
  await openSavedWorld(page, game)
  await button('ちず').tap()
  await expect(button('むらの つりばへ いく')).toBeInViewport({ ratio: 1 })
  await button('むらの つりばへ いく').tap()
  await scene.press('Enter')
  await scene.press('ArrowUp')
  await scene.press('Enter')
  const pond = page.getByRole('dialog', { name: /さかなつり/ })
  await expect(pond.getByRole('status')).toContainText('しずんだ！')
  await pond.getByRole('button', { name: 'ひきあげる' }).tap()
  await expect(button(/^(サケ|タラ)$/)).toBeEnabled()
  const fish = await button('サケ').count() ? 'サケ' : 'タラ'
  await selectBlock(page, fish)
  await scene.press('ArrowDown')
  await scene.press('ArrowRight')
  await scene.press('Enter')
  await expect(page.getByRole('status')).toContainText('ネコが きた')
  const canvas = scene.locator('canvas').first()
  const rect = (await canvas.boundingBox())!
  await canvas.tap({ position: { x: rect.width / 2, y: rect.height * 0.469 } })
  await expect(page.getByRole('status')).toContainText('なかよし')
  await expect(page.getByLabel('ネコの おやつ')).toContainText('×0')
  await selectBlock(page, 'ヤグルマギク')
  await button(/ぬる/).tap()
  await scene.press('Enter')
  await expect(page.getByRole('status')).toContainText('くびわ')
  await button(/おく/).tap()
  await scene.press('Enter')
  await expect(page.getByRole('status')).toContainText('おすわり')
  await button(/ほぞん/).tap()
  const saved = decodeGame(await page.evaluate(key => localStorage.getItem(key), SAVE_KEY))!
  expect(saved.herd.find(a => a.kind === 'cat')).toMatchObject({ x: dock.x + 1, z: dock.z, collar: 'navy', sitting: true })
  expect(saved.fish?.[fish === 'サケ' ? 'salmon' : 'cod']).toBe(1)
  await button('タイトルへ もどる').tap()
  await button(/つづきから あそぶ/).tap()
  await selectBlock(page, fish)
  await expect(page.getByLabel('ネコの おやつ')).toContainText('×0')
  await button('ちず').tap()
  await button('むらの つりばへ いく').tap()
  await scene.press('ArrowRight')
  await scene.press('Enter')
  await expect(page.getByRole('status')).toContainText('いっしょに あるこう')
  await button('あるく').tap()
  await button('ちず').tap()
  await button(/ひろばへ かえる/).tap()
  await button(/ほぞん/).tap()
  const friend = decodeGame(await page.evaluate(key => localStorage.getItem(key), SAVE_KEY))!.herd.find(a => a.kind === 'cat')!
  expect(Math.abs(friend.x - 16) + Math.abs(friend.z - 16)).toBe(1)
  expect(friend.collar).toBe('navy')
})

test('晶洞でかけらを集め、望遠鏡で遠くを観察して保存できる', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  const game = newGame('crystal', { size: 32, height: 24 }, 7)
  const root = nearestAmethyst(game.world, { x: 16, z: 16 })!
  const bench = [...game.world.indicesOf('workbench')].map(i => game.world.position(i))
    .sort((a, b) => Math.hypot(a.x - root.x, a.z - root.z) - Math.hypot(b.x - root.x, b.z - root.z))[0]
  await openSavedWorld(page, game)
  const scene = page.getByRole('application')
  const button = (name: string | RegExp) => page.getByRole('button', { name, exact: true })
  await button('ちず').tap()
  await button('もよりの アメジストへ いく').tap()
  const tip = game.world.materialAt({ ...root, y: root.y + 1 })
  for (let i = 0; i < (tip === 'amethyst_bud' ? 3 : 1); i++) await scene.press('Enter')
  await expect(page.getByRole('status')).toContainText('かけらを 2こ')
  for (let i = 0; i < Math.abs(bench.x - root.x); i++) await scene.press(bench.x > root.x ? 'ArrowRight' : 'ArrowLeft')
  for (let i = 0; i < Math.abs(bench.z - root.z); i++) await scene.press(bench.z > root.z ? 'ArrowDown' : 'ArrowUp')
  await scene.press('Enter')
  await button('ぼうえんきょうの レシピ').tap()
  await button('ぼうえんきょうを つくる').tap()
  await button(/のぞく$/).tap()
  const close = button(/のぞくのを やめる/)
  await expect(close).toHaveAttribute('aria-pressed', 'true')
  await expect(close).toBeInViewport({ ratio: 1 })
  await scene.press('Enter')
  await expect(page.getByRole('status')).toHaveText(/^🔭 .+（X \d+ Z \d+）$/)
  await scene.press('Escape')
  await expect(button(/のぞく$/)).toHaveAttribute('aria-pressed', 'false')
  await button(/ほぞん/).tap()
  const saved = decodeGame(await page.evaluate(key => localStorage.getItem(key), SAVE_KEY))!
  expect(saved.shards).toBe(1)
  expect(saved.world.materialAt(bench)).toBe('workbench')
  expect(saved.world.materialAt({ ...root, y: root.y + 1 })).toBeUndefined()
  await button('タイトルへ もどる').tap()
  await button(/つづきから あそぶ/).tap()
  await selectBlock(page, 'ぼうえんきょう')
  await button(/のぞく$/).tap()
  await expect(close).toBeVisible()
})

test('コンパスがロードストーンを覚え、歩く向きと残りの距離を示す', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  const grid = createWorld(), origin = { x: 8, y: 3, z: 8 }
  const stone = { ...origin, x: 6 }
  grid.change(write => {
    write(origin, materialCode('compass'))
    write(stone, materialCode('lodestone'))
    write({ ...origin, x: 9 }, materialCode('waymark_north'))
  })
  await openSavedWorld(page, { ...newGame('meadow', grid, 4), world: grid, herd: [] })
  const scene = page.getByRole('application'), guide = page.getByRole('group', { name: 'コンパスの あんない' })
  await scene.press('Enter')
  await expect(guide).toContainText('ひろば')
  await scene.press('ArrowLeft')
  await scene.press('ArrowLeft')
  await scene.press('Enter')
  await expect(guide).toContainText('ロードストーン')
  await scene.press('ArrowRight')
  await scene.press('ArrowRight')
  await expect(guide).toContainText('← にし 2マス')
  await page.getByRole('button', { name: /ほぞん/ }).tap()
  await page.getByRole('button', { name: 'タイトルへ もどる' }).tap()
  await page.getByRole('button', { name: /つづきから あそぶ/ }).tap()
  await scene.press('Enter')
  await expect(guide).toContainText('← にし 2マス')
  await page.getByRole('button', { name: 'あるく', exact: true }).tap()
  for (let i = 0; i < 4 && !(await guide.textContent())?.includes('↑ まえ'); i++) {
    await page.getByRole('button', { name: 'みぎを むく' }).tap()
  }
  await expect(guide).toContainText('↑ まえ 2マス')
  await scene.press('ArrowUp')
  await expect(guide).toContainText('↑ まえ 1マス')
  await expect(guide).toBeInViewport({ ratio: 1 })
})

test('サトウキビから紙を作り、同じ色の旗を名前でたどれる', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  const grid = createWorld(), root = { x: 8, y: 3, z: 8 }
  grid.change(write => {
    write({ ...root, z: 9, y: 2 }, materialCode('water'))
    for (const y of [3, 4, 5]) write({ ...root, y }, materialCode('sugar_cane'))
    write({ ...root, x: 7 }, materialCode('workbench'))
    for (const x of [9, 10]) write({ ...root, x }, materialCode('flag_navy_flower_x'))
  })
  await openSavedWorld(page, { ...newGame('meadow', grid, 3), world: grid, herd: [] })
  const scene = page.getByRole('application')
  const button = (name: string | RegExp) => page.getByRole('button', { name, exact: true })
  for (let i = 0; i < 4; i++) await scene.press('Enter')
  await expect(page.getByRole('status')).toContainText('2ほん')
  await scene.press('ArrowLeft')
  await scene.press('Enter')
  await button('かみの レシピ').tap()
  await button('かみを つくる').tap()
  await scene.press('ArrowRight')
  for (const name of ['牧場', '貨物駅']) {
    await scene.press('ArrowRight')
    await scene.press('Enter')
    const dialog = page.getByRole('dialog', { name: /はたに なまえ/ })
    await dialog.getByRole('textbox').fill(name)
    await dialog.getByRole('button', { name: 'ちずに きろく' }).tap()
  }
  await button(/ほぞん/).tap()
  const saved = decodeGame(await page.evaluate(key => localStorage.getItem(key), SAVE_KEY))!
  expect(saved.canes).toBe(1)
  expect(Object.values(saved.flagNames ?? {})).toEqual(['牧場', '貨物駅'])
  await button('タイトルへ もどる').tap()
  await button(/つづきから あそぶ/).tap()
  await button('ちず').tap()
  await button('はたを えらぶ').tap()
  await expect(button(/牧場 X 9 Z 8/)).toBeVisible()
  await button(/貨物駅 X 10 Z 8/).tap()
  await scene.press('Shift+Enter')
  await expect(page.getByRole('status')).toContainText('あおの はなもようの はた')
})

test('貨物駅で野菜を積んで運び、保存した木箱から受け取れる', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  const world = createWorld(), y = 3, z = 8
  world.change(write => {
    for (let x = 7; x <= 9; x++) write({ x, y: y - 1, z }, materialCode(x === 8 ? 'rail' : 'loading_rail'))
    write({ x: 7, y, z }, materialCode('freight_cart'))
    write({ x: 7, y, z: z + 1 }, materialCode('bin_potato_4'))
    write({ x: 9, y, z: z + 1 }, materialCode('crate_potato'))
    write({ x: 9, y, z: z + 2 }, materialCode('stock_sensor'))
    write({ x: 8, y, z: z + 2 }, materialCode('redstone_lamp'))
  })
  await openSavedWorld(page, { ...newGame('meadow', world, 4), world, herd: [] })
  const scene = page.getByRole('application'), button = (name: string | RegExp) => page.getByRole('button', { name })
  await scene.press('ArrowLeft')
  await scene.press('Enter')
  await button(/📦 にもつ/).tap()
  const load = page.getByRole('dialog', { name: /トロッコの にもつ/ })
  await load.getByRole('button', { name: /きばこと つみおろし/ }).tap()
  await expect(load).toContainText('じゃがいも 4 / 8こ')
  await load.getByRole('button', { name: 'とじる' }).tap()
  await button(/はしる/).tap()
  await expect(page.getByRole('status')).toContainText('4こ おろしたよ')
  await button(/ほぞん/).tap()
  const read = async () => decodeGame(await page.evaluate(key => localStorage.getItem(key), SAVE_KEY))!
  const saved = await read()
  expect(saved.world.materialAt({ x: 9, y, z })).toBe('freight_cart')
  expect(saved.world.materialAt({ x: 9, y, z: z + 1 })).toBe('bin_potato_4')
  expect(saved.world.materialAt({ x: 8, y, z: z + 2 })).toBe('redstone_lamp_on')
  await button('タイトルへ もどる').tap()
  await button(/つづきから あそぶ/).tap()
  await scene.press('ArrowRight')
  await scene.press('ArrowDown')
  await scene.press('Enter')
  const crate = page.getByRole('dialog', { name: /じゃがいもの きばこ/ })
  await crate.getByRole('button', { name: '1こ とりだす' }).tap()
  await expect(crate).toContainText('じゃがいも 3 / 8こ')
  await crate.getByRole('button', { name: 'とじる' }).tap()
  await button(/ほぞん/).tap()
  expect((await read()).basket).toEqual({ potato: 1 })
  await scene.press('ArrowDown')
  await scene.press('Enter')
  await expect(page.getByRole('status')).toContainText('まんぱいモード')
  await button(/ほぞん/).tap()
  expect((await read()).world.materialAt({ x: 8, y, z: z + 2 })).toBe('redstone_lamp')
})

test('コンポスターの途中から再開し、骨粉で野菜を一度に育てられる', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  const world = createWorld(), p = { x: 8, y: 3, z: 8 }
  world.change(write => {
    write(p, materialCode('compost_two'))
    write({ ...p, x: 7 }, materialCode('beetroot_start'))
  })
  await openSavedWorld(page, { ...newGame('meadow', world, 3), world, basket: { potato: 1 } })
  const scene = page.getByRole('application')
  await selectBlock(page, 'じゃがいも ×1')
  await scene.press('Enter')
  await expect(page.getByRole('status')).toContainText('できあがり')
  await page.getByRole('button', { name: /ほぞん/ }).tap()
  await page.getByRole('button', { name: 'タイトルへ もどる' }).tap()
  await page.getByRole('button', { name: /つづきから あそぶ/ }).tap()
  await scene.press('Enter')
  await expect(page.getByRole('button', { name: 'こっぷん ×1' })).toHaveAttribute('aria-pressed', 'true')
  await scene.press('ArrowLeft')
  await scene.press('Enter')
  await expect(page.getByRole('status')).toContainText('こっぷんで おおきく')
  await scene.press('Enter')
  await expect(page.getByRole('button', { name: 'ビートルート ×1' })).toBeEnabled()
  await page.getByRole('button', { name: /ほぞん/ }).tap()
  const saved = decodeGame(await page.evaluate(key => localStorage.getItem(key), SAVE_KEY))!
  expect(saved.basket).toEqual({ beetroot: 1 })
  expect(saved.meal ?? 0).toBe(0)
  expect(saved.world.materialAt(p)).toBe('composter')
})

test('畑でジャガイモを収穫し、保存してからかまどで焼いて食べられる', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  const grid = createWorld(), at = { x: 8, y: 3, z: 8 }
  grid.change(write => {
    write({ ...at, y: 2, z: 9 }, materialCode('water'))
    write({ ...at, x: 7 }, materialCode('furnace'))
    write({ ...at, x: 6 }, materialCode('torch'))
  })
  await openSavedWorld(page, { ...newGame('meadow', grid, 8), world: grid })
  const scene = page.getByRole('application'), button = (name: string | RegExp) => page.getByRole('button', { name, exact: true })
  await selectBlock(page, 'じゃがいもの なえ')
  await scene.press('Enter')
  await scene.press('Enter')
  await scene.press('Enter')
  await expect(button('じゃがいも ×1')).toHaveAttribute('aria-pressed', 'true')
  await button(/ほぞん/).tap()
  await button('タイトルへ もどる').tap()
  await button(/つづきから あそぶ/).tap()
  await selectBlock(page, 'じゃがいも ×1')
  await expect(button('じゃがいも ×1')).toHaveAttribute('aria-pressed', 'true')
  await scene.press('ArrowLeft')
  await scene.press('ArrowLeft')
  await scene.press('Shift+Enter')
  await scene.press('ArrowRight')
  await scene.press('Enter')
  await page.getByRole('dialog').getByRole('button', { name: /じゃがいも.*ベイクドポテト/ }).tap()
  await scene.press('Enter')
  await expect(page.getByRole('status')).toContainText('ベイクドポテトが やけた')
  await scene.press('Enter')
  await expect(page.getByRole('status')).toContainText('ほくほく')
  await button(/ほぞん/).tap()
  const saved = decodeGame(await page.evaluate(key => localStorage.getItem(key), SAVE_KEY))!
  expect(saved.basket?.potato ?? 0).toBe(0)
  expect(saved.world.materialAt(at)).toBe('potato_start')
  expect(saved.world.materialAt({ ...at, x: 7, y: 4 })).toBeUndefined()
})

test('はたおりきで旗を織り、保存した旗を地図から訪ねられる', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  const grid = createWorld(), loom = { x: 8, y: 3, z: 8 }
  editWorld(grid, loom, 'loom', 'place')
  await page.addInitScript(key => localStorage.setItem(key, JSON.stringify(['red', 'navy'])), WOOL_KEY)
  await openSavedWorld(page, { ...newGame('meadow', grid, 1), world: grid })
  const scene = page.getByRole('application')
  await scene.press('Enter')
  const panel = page.getByRole('dialog', { name: /はたおりき/ })
  await panel.getByRole('button', { name: 'あお', exact: true }).tap()
  await panel.getByRole('button', { name: 'はなもよう' }).tap()
  await expect(panel.getByRole('img', { name: 'はたの みほん' })).toBeInViewport()
  await panel.getByRole('button', { name: /はたを おる/ }).tap()
  await expect(page.getByRole('status')).toContainText('あおの はなもようの はたを おった')
  await scene.press('ArrowLeft')
  await scene.press('Enter')
  await page.getByRole('button', { name: /ほぞん/ }).tap()
  const game = decodeGame(await page.evaluate(key => localStorage.getItem(key), SAVE_KEY))!
  expect(game.world.materialAt({ ...loom, x: 7 })).toMatch(/^flag_navy_flower_[xz]$/)
  await page.getByRole('button', { name: 'タイトルへ もどる' }).tap()
  await page.getByRole('button', { name: /つづきから あそぶ/ }).tap()
  await page.getByRole('button', { name: 'ちず', exact: true }).tap()
  const go = page.getByRole('button', { name: 'はたを えらぶ' })
  await expect(go).toBeInViewport({ ratio: 1 })
  await go.tap()
  await page.getByRole('button', { name: /あおの はなもようの はた X 7 Z 8/ }).tap()
  await scene.press('Shift+Enter')
  await expect(page.getByRole('status')).toContainText('あおの はなもようの はた')
})

test('羊をタッチして色見本から染め、毛を刈って同じ色の敷物を作れる', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  const grid = createWorld(), pen = { x: 8, y: 2, z: 8 }
  grid.change(write => {
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) write({ x: 8 + dx, y: 2, z: 8 + dz }, materialCode('water'))
    write({ x: 10, y: 3, z: 8 }, materialCode('workbench'))
  })
  await openSavedWorld(page, { ...newGame('meadow', grid, 6), world: grid, herd: [{ id: 0, kind: 'sheep', x: pen.x, z: pen.z, wool: 'white' }] })
  const button = (name: string | RegExp) => page.getByRole('button', { name, exact: true })
  const scene = page.getByRole('application'), canvas = scene.locator('canvas').first()
  // 草の小島は画面の中央。水に囲まれているので羊はこのマスで待つ。
  const touchSheep = async () => {
    const box = (await canvas.boundingBox())!
    await canvas.tap({ position: { x: box.width / 2, y: box.height * 0.464 } })
  }
  await selectBlock(page, 'くさ')
  await button(/ぬる/).tap()
  await touchSheep()
  await button('ラピスラズリで あおに そめる').tap()
  await expect(page.getByRole('status')).toContainText('あおに そめた')
  await button(/こわす/).tap()
  await touchSheep()
  await expect(page.getByRole('status')).toContainText('あおの けいとが とれた')
  await button(/おく/).tap()
  await scene.press('ArrowRight')
  await scene.press('ArrowRight')
  await scene.press('Enter')
  await button('あおの カーペットの レシピ').tap()
  await button('あおの カーペットを つくる').tap()
  await scene.press('ArrowRight')
  await scene.press('Enter')
  await button(/ほぞん/).tap()
  const game = decodeGame(await page.evaluate(key => localStorage.getItem(key), SAVE_KEY))!
  expect(game.world.materialAt({ x: 11, y: grid.topY(11, 8) + 1, z: 8 })).toBe('carpet_navy')
  expect(game.herd[0]).toMatchObject({ wool: 'navy', sheared: true })
})

test('遺跡の砂を発掘し、途中の保存から太陽の飾り壺を完成できる', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  const grid = createWorld(), at = { x: 8, y: 3, z: 8 }
  grid.change(write => {
    write({ ...at, z: 7 }, materialCode('home_bed'))
    write({ ...at, z: 9 }, materialCode('conduit'))
    write({ ...at, x: 9 }, materialCode('station_rail'))
    write({ ...at, x: 9, y: 4 }, materialCode('minecart'))
    write(at, materialCode('archaeology_brush'))
    write({ ...at, x: 7 }, materialCode('suspicious_sand'))
    write({ ...at, x: 6 }, materialCode('workbench'))
  })
  await openSavedWorld(page, { ...newGame('meadow', grid, 1), world: grid })
  const scene = page.getByRole('application'), button = (name: string | RegExp) => page.getByRole('button', { name, exact: true })
  await scene.press('Enter')
  await scene.press('ArrowLeft')
  await scene.press('Enter')
  await expect(page.getByRole('status')).toContainText('1/3')
  await button(/ほぞん/).tap()
  await page.reload()
  await button(/つづきから あそぶ/).tap()
  await button('ちず').tap()
  const map = page.getByRole('dialog', { name: 'せかいの ちず' })
  const frame = (await map.boundingBox())!
  for (const control of await map.getByRole('button').all()) {
    const box = (await control.boundingBox())!
    expect(box.x).toBeGreaterThanOrEqual(frame.x - 1)
    expect(box.y).toBeGreaterThanOrEqual(frame.y - 1)
    expect(box.x + box.width).toBeLessThanOrEqual(frame.x + frame.width + 1)
    expect(box.y + box.height).toBeLessThanOrEqual(frame.y + frame.height + 1)
  }
  await button('もよりの はっくつばしょへ いく').tap()
  await scene.press('Enter')
  await expect(page.getByRole('status')).toContainText('2/3')
  await scene.press('Enter')
  await expect(page.getByRole('status')).toContainText('たいようの かけらを はっけん')
  await button(/もどす/).tap()
  await button('ブロック').tap()
  const picker = page.getByRole('dialog', { name: 'ブロックを えらぶ' })
  await expect(picker.getByRole('button', { name: 'はっくつすると つかえる' })).toHaveCount(2)
  await picker.getByRole('button', { name: 'とじる' }).tap()
  await scene.press('Enter')
  await scene.press('ArrowLeft')
  for (const label of ['おおきな つぼ', 'たいようの つぼ']) {
    await scene.press('Enter')
    await button(label + 'の レシピ').tap()
    await button(label + 'を つくる').tap()
  }
  await scene.press('ArrowLeft')
  await scene.press('Enter')
  await button(/ほぞん/).tap()
  const game = decodeGame(await page.evaluate(key => localStorage.getItem(key), SAVE_KEY))!
  expect(game.sherds).toEqual(['sun_sherd'])
  expect(game.world.materialAt({ ...at, x: 5 })).toBe('sun_urn')
})

test('植木鉢を作り、花を植え替えて取り出し、もとに戻せる', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  const world = createWorld(), table = { x: 8, y: 3, z: 8 }, pot = { ...table, x: 7 }
  editWorld(world, table, 'workbench', 'place')
  await openSavedWorld(page, { ...newGame('meadow', world, 1), world })
  const scene = page.getByRole('application'), button = (name: string | RegExp) => page.getByRole('button', { name, exact: true })
  await scene.press('Enter')
  await button('うえきばちの レシピ').tap()
  await button('うえきばちを つくる').tap()
  await scene.press('ArrowLeft')
  await scene.press('Enter')
  for (const flower of ['ポピー', 'ひまわり']) {
    await selectBlock(page, flower)
    await scene.press('Enter')
    await expect(page.getByRole('status')).toContainText(flower + 'を うえた')
  }
  await button(/こわす/).tap()
  await scene.press('Enter')
  await expect(page.getByRole('status')).toContainText('ひまわりを とりだした')
  const savedPot = async () => {
    await button(/ほぞん/).tap()
    const raw = await page.evaluate(key => localStorage.getItem(key), SAVE_KEY)
    return decodeGame(raw)?.world.materialAt(pot)
  }
  expect(await savedPot()).toBe('flower_pot')
  await button(/もどす/).tap()
  expect(await savedPot()).toBe('potted_sunflower')
})

test('花で色ガラスを作り、板ガラスの窓を並べて保存できる', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  const world = createWorld(), table = { x: 8, y: 3, z: 8 }
  editWorld(world, table, 'workbench', 'place')
  await openSavedWorld(page, { ...newGame('meadow', world, 1), world })
  const scene = page.getByRole('application')
  const panel = page.getByRole('dialog', { name: 'クラフトだい' })
  for (const product of ['あかの ガラス', 'あかの いたガラス']) {
    await scene.press('Enter')
    await panel.getByRole('button', { name: product + 'の レシピ', exact: true }).tap()
    await panel.getByRole('button', { name: product + 'を つくる' }).tap()
  }
  for (let i = 0; i < 2; i++) {
    await scene.press('ArrowLeft')
    await scene.press('Enter')
  }
  await page.getByRole('button', { name: /ほぞん/ }).tap()
  const saved = decodeGame(await page.evaluate(key => localStorage.getItem(key), SAVE_KEY))!
  expect([6, 7].map(x => saved.world.materialAt({ ...table, x }))).toEqual(['red_glass_pane', 'red_glass_pane'])
})

test('銅の電球をクラフトして回路に置き、レバーを切ったあとの明かりを保存できる', async ({ page }) => {
  const world = createWorld()
  const game = { ...newGame('meadow', world, 123456), world }
  const table = { x: 8, y: game.world.topY(8, 8) + 1, z: 8 }
  const bulb = { ...table, x: 7 }, lever = { ...table, x: 6 }
  editWorld(game.world, table, 'workbench', 'place')
  expect(editWorld(game.world, lever, 'lever', 'place')).toHaveLength(1)
  await openSavedWorld(page, game)
  const scene = page.getByRole('application')
  const panel = page.getByRole('dialog', { name: 'クラフトだい' })
  for (const label of ['たいまつ', 'どうの でんきゅう']) {
    await scene.press('Enter')
    await panel.getByRole('button', { name: `${label}の レシピ`, exact: true }).click()
    await panel.getByRole('button', { name: `${label}を つくる` }).click()
  }
  await scene.press('ArrowLeft')
  await scene.press('Enter')
  await scene.press('ArrowLeft')
  await scene.press('Enter')
  await scene.press('Enter')
  const saveLight = async () => {
    await page.getByRole('button', { name: /ほぞん/ }).click()
    const saved = decodeGame(await page.evaluate(key => localStorage.getItem(key), SAVE_KEY))
    return saved?.world.materialAt(bulb)
  }
  expect(await saveLight()).toBe('copper_bulb_lit')
  await page.reload()
  await page.getByRole('button', { name: /つづきから あそぶ/ }).click()
  await scene.press('ArrowLeft')
  await scene.press('ArrowLeft')
  await scene.press('Enter')
  expect(await saveLight()).toBe('copper_bulb_powered')
})

test('トロッコでカーブを曲がって駅に停車し、保存してから折り返せる', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  const world = createWorld()
  const game = { ...newGame('meadow', world, 123456), world }
  const origin = { x: 8, y: 3, z: 8 }, end = { x: 7, y: 3, z: 10 }
  for (const [x, z, rail] of [[8,8,'station_rail'], [7,8,'rail'], [7,9,'powered_rail'], [7,10,'detector_station_rail']] as const) {
    editWorld(world, { x, y: 2, z }, rail, 'paint')
  }
  editWorld(world, { x: 6, y: 2, z: 8 }, 'conduit', 'paint')
  const lamp = { x: 7, y: 2, z: 11 }
  editWorld(world, lamp, 'redstone_lamp', 'paint')
  editWorld(world, { x: 6, y: 2, z: 9 }, 'redstone_block', 'paint')
  editWorld(world, origin, 'minecart', 'place')
  await openSavedWorld(page, game)
  await page.getByRole('button', { name: 'ちず', exact: true }).tap()
  const board = page.getByRole('button', { name: 'もよりの トロッコに のる' })
  await expect(board).toBeInViewport({ ratio: 1 })
  await expect(page.getByRole('button', { name: 'もよりの コンジットへ いく' })).toBeInViewport({ ratio: 1 })
  await expect(page.getByRole('button', { name: /ざひょう/ })).toBeInViewport({ ratio: 1 })
  await board.tap()
  const button = (name: RegExp) => page.getByRole('button', { name })
  const arrive = async () => {
    await button(/はしる/).tap()
    await expect(page.getByRole('status')).toContainText('えきに ついたよ')
    await expect(button(/はしる/)).toBeVisible()
    await button(/ほぞん/).tap()
    return decodeGame(await page.evaluate(key => localStorage.getItem(key), SAVE_KEY))!.world
  }
  const parked = await arrive()
  expect(parked.materialAt(end)).toBe('minecart')
  expect(parked.materialAt(lamp)).toBe('redstone_lamp_on')
  await button(/はんたい/).tap()
  const returned = await arrive()
  expect(returned.materialAt(origin)).toBe('minecart')
  expect(returned.materialAt(lamp)).toBe('redstone_lamp')
  await button(/おりる/).tap()
  await expect(button(/まえへ すすむ/)).toBeVisible()
})

test('ひろいブロッククラフトで建築・歩行・保存し、入り直せる', async ({ page }) => {
  const pageErrors = capturePageErrors(page)
  // ランダム生成ではこの座標に木が生え、ガラスを置けないことがある。 seed 123456 では配置先が空いている。
  const game = { ...newGame('meadow', { size: 64, height: 12 }, 123456), wheat: 7 }
  const distantBlock = { x: 60, y: 3, z: 60 }
  editWorld(game.world, distantBlock, 'glass', 'place')
  expect(game.world.materialAt(distantBlock), '保存前のテストデータにガラスがある').toBe('glass')
  await openSavedWorld(page, game)
  const scene = page.getByRole('application')
  await expect(scene.locator('canvas')).toBeVisible()
  await expect(page.getByRole('button', { name: 'あるく' })).toBeVisible()
  const before = await page.evaluate(key => localStorage.getItem(key), SAVE_KEY)
  await selectBlock(page, 'れんが')
  await scene.press('Enter')
  const undo = page.getByRole('button', { name: /もどす/ })
  await expect(undo).toBeEnabled()
  await undo.click()
  await expect(undo).toBeDisabled()
  await scene.press('Enter')
  await page.getByRole('button', { name: 'あるく' }).click()
  await expect(page.getByRole('button', { name: 'まえへ すすむ' })).toBeVisible()
  await scene.press('ArrowLeft')
  await scene.press('ArrowUp')
  await page.getByRole('button', { name: /ほぞん/ }).click()
  const raw = await page.evaluate(key => localStorage.getItem(key), SAVE_KEY)
  expect(raw).not.toBe(before)
  const saved = decodeGame(raw)!
  expect(saved.world.size).toBe(64)
  expect(saved.world.materialAt({ x: 32, y: 3, z: 32 })).toBe('brick')
  expect(saved.world.materialAt(distantBlock)).toBe('glass')
  expect(saved.wheat).toBe(7)
  expect(saved.herd).toEqual(game.herd)
  await page.getByRole('button', { name: 'タイトルへ もどる' }).click()
  await expect(scene.locator('canvas')).toHaveCount(0)
  await page.getByRole('button', { name: /つづきから あそぶ/ }).click()
  await expect(scene.locator('canvas')).toBeVisible()
  await expect(page.getByLabel('もっている こむぎ 7こ')).toBeVisible()
  expect(pageErrors).toEqual([])
})

// 大きな新規ワールドの実操作を1回通し、各画面サイズの検査は軽い保存ワールドで行う。
test('だいぼうけんの新規ワールドをタッチで編集し、地図で移動して歩き、保存できる', async ({ page }) => {
  const pageErrors = capturePageErrors(page)
  await page.goto('/games/block-craft')
  await expectLiveApp(page)
  const lands = page.getByRole('group', { name: 'あたらしい せかいを えらぶ' })
  await expect(lands.getByRole('button')).toHaveCount(BIOMES.length)
  for (const land of BIOMES) await expect(lands.getByRole('button', { name: land.label, exact: true })).toBeVisible()
  const adventure = page.getByRole('button', { name: 'だいぼうけん', exact: true })
  // タップ先が作物やどうぶつで変わると配置テストにならない。
  // せかいを作るときの1回だけ固定し、通常の「だいぼうけん」操作は維持する。
  const seed = 123456
  await adventure.evaluate((button, seed) => {
    button.addEventListener('click', () => {
      const random = Math.random
      Math.random = () => {
        Math.random = random
        return (seed + 0.5) / 1_000_000
      }
      setTimeout(() => { Math.random = random }, 0)
    }, { capture: true, once: true })
  }, seed)
  await adventure.click()
  const scene = page.getByRole('application')
  const canvas = scene.locator('canvas')
  await expect(canvas).toBeVisible()
  const button = (name: string | RegExp) => page.getByRole('button', { name })
  await button('ブロック').tap()
  const picker = page.getByRole('dialog', { name: 'ブロックを えらぶ' })
  await picker.getByRole('tab', { name: 'たべもの' }).tap()
  await picker.getByRole('button', { name: 'はちみつ' }).tap()
  await expect(picker).toHaveCount(0)
  await expect(button('はちみつ')).toHaveAttribute('aria-pressed', 'true')
  await canvas.tap()
  await expect(button(/もどす/)).toBeEnabled()
  await button('ちず').tap()
  const map = button('ちずの ばしょへ いく')
  const bounds = (await map.boundingBox())!
  await page.touchscreen.tap(bounds.x + bounds.width * 0.25, bounds.y + bounds.height * 0.75)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await button('あるく').tap()
  await button('みぎを むく').tap()
  await button('まえへ すすむ').tap()
  await button('あるく').tap()
  await expect(button('まえへ すすむ')).toHaveCount(0)
  await button(/ほぞん/).tap()
  const saved = decodeGame(await page.evaluate(key => localStorage.getItem(key), SAVE_KEY))!
  expect(saved.world.size).toBe(96)
  expect(saved.biome).toBe('adventure')
  expect(saved.seed).toBe(seed)
  expect([...saved.world.blocks()].some(block => block.material === 'honey')).toBe(true)
  expect(pageErrors).toEqual([])
})

// スマホの縦・横4サイズで、建築・地図・歩行・クラフトのUIを実際に使う。
for (const viewport of [{ width: 390, height: 844 }, { width: 320, height: 568 }, { width: 844, height: 390 }, { width: 667, height: 375 }]) {
  test.describe(`${viewport.width}x${viewport.height}`, () => {
    test.use({ viewport })

    test('建築・地図・歩行・クラフトの操作が画面内に収まる', async ({ page }) => {
      const pageErrors = capturePageErrors(page)
      await openSavedWorld(page, newGame('meadow', { size: 16, height: 12 }, 123456))
      const scene = page.getByRole('application')
      const canvas = scene.locator('canvas')

      // おもな そうさが ぜんぶ がめんの なかに あり、ページは スクロールしない
      const name = (text: string | RegExp) => page.getByRole('button', { name: text })
      const controls = [name('タイトルへ もどる'), name('よる'), name('おと'), name('ちず'), name('あるく'), name(/おく/), name(/こわす/), name(/ぬる/), name(/ひろく/), name(/もどす/), name(/ほぞん/), name(/はじめの せかい/), page.getByRole('button', { name: 'ブロック', exact: true }), page.getByRole('button', { name: 'くさ', exact: true })]
      for (const control of controls) await expect(control).toBeInViewport({ ratio: 1 })
      await expect(canvas).toBeInViewport({ ratio: 1 })
      const box = (await canvas.boundingBox())!
      expect(box.width).toBeGreaterThanOrEqual(200)
      expect(box.height).toBeGreaterThanOrEqual(200)
      expect(await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.scrollHeight])).toEqual([viewport.width, viewport.height])
      // ブロックいちらん パネルで カテゴリから ブロックを えらべ、とじる ボタンも がめんに おさまる
      await page.getByRole('button', { name: 'ブロック', exact: true }).tap()
      const picker = page.getByRole('dialog', { name: 'ブロックを えらぶ' })
      await expect(picker.getByRole('button', { name: 'とじる' })).toBeInViewport({ ratio: 1 })
      const foodTab = picker.getByRole('tab', { name: 'たべもの' })
      await foodTab.scrollIntoViewIfNeeded()
      await foodTab.tap()
      await picker.getByRole('button', { name: 'はちみつ' }).tap()
      await expect(picker).toHaveCount(0)
      await expect(name('はちみつ')).toHaveAttribute('aria-pressed', 'true')
      await expect(canvas).toBeInViewport({ ratio: 1 })

      // ちずと閉じる操作が画面に収まる
      await name('ちず').tap()
      const map = name('ちずの ばしょへ いく')
      await expect(map).toBeInViewport({ ratio: 1 })
      await expect(name('とじる')).toBeInViewport({ ratio: 1 })
      const mapBox = (await map.boundingBox())!
      expect(Math.abs(mapBox.width - mapBox.height)).toBeLessThan(2)
      expect(mapBox.width).toBeGreaterThanOrEqual(140)
      await name('とじる').tap()
      await expect(page.getByRole('dialog')).toHaveCount(0)

      // あるく：ボタンは がめんの なかで、ちず・あるく ボタンと かさならない
      await name('あるく').tap()
      const pad = [name('まえへ すすむ'), name('うしろへ さがる'), name('ひだりを むく'), name('みぎを むく')]
      const fixed = [(await name('ちず').boundingBox())!, (await name('あるく').boundingBox())!]
      for (const button of pad) {
        await expect(button).toBeInViewport({ ratio: 1 })
        const b = (await button.boundingBox())!
        expect(b.width).toBeGreaterThanOrEqual(44)
        expect(b.height).toBeGreaterThanOrEqual(44)
        for (const other of fixed) {
          expect(b.x + b.width <= other.x || other.x + other.width <= b.x || b.y + b.height <= other.y || other.y + other.height <= b.y).toBe(true)
        }
      }
      await name('あるく').tap()
      await expect(name('まえへ すすむ')).toHaveCount(0)

      // クラフトだいを おいて つくれる。レシピを スクロールしても「とじる」と作成操作は使える
      const table = page.getByRole('button', { name: 'クラフト', exact: true })
      await table.scrollIntoViewIfNeeded()
      await table.tap()
      await scene.press('Enter')
      await scene.press('Enter')
      const craft = page.getByRole('dialog', { name: 'クラフトだい' })
      await craft.getByRole('tab', { name: /ざいりょう/ }).tap()
      const ingredients = craft.getByRole('group', { name: 'ざいりょう' })
      const firstIngredient = ingredients.getByRole('button').first()
      await expect(firstIngredient).toBeInViewport({ ratio: 1 })
      expect(await firstIngredient.evaluate(button => button.scrollHeight <= button.clientHeight)).toBe(true)
      // レシピは がめんの たかさの はんぶん いじょうを つかい、なまえも ざいりょうも きれずに よめる
      await craft.getByRole('tab', { name: /レシピ/ }).tap()
      const recipes = craft.getByRole('group', { name: 'レシピ', exact: true })
      expect((await recipes.boundingBox())!.height).toBeGreaterThanOrEqual(viewport.height / 2)
      expect(await recipes.evaluate(list => Array.from(list.children)
        .filter(card => card.scrollWidth > card.clientWidth || card.scrollHeight > card.clientHeight)
        .map(card => card.textContent))).toEqual([])
      await craft.getByRole('button', { name: /^ドアの レシピ/ }).tap()
      const make = craft.getByRole('button', { name: 'ドアを つくる' })
      const close = craft.getByRole('button', { name: 'とじる' })
      await expect(close).toBeInViewport({ ratio: 1 })
      const lantern = craft.getByRole('button', { name: /^ランタンの レシピ/ })
      await lantern.scrollIntoViewIfNeeded()
      await expect(lantern).toBeInViewport({ ratio: 1 })
      await expect(close).toBeInViewport({ ratio: 1 })
      await expect(make).toBeInViewport({ ratio: 1 })
      await make.tap()
      await expect(craft).toHaveCount(0)
      await expect(page.getByRole('button', { name: 'ドア', exact: true })).toHaveAttribute('aria-pressed', 'true')

      expect(pageErrors).toEqual([])
    })
  })
}

test.describe('はしご', () => {
  test.use({ viewport: { width: 320, height: 568 } })

  test('壁の上からタッチで降りて、キーとタッチで登り直せる', async ({ page }) => {
    const game = newGame('meadow', { size: 16, height: 12 }, 123456)
    const wall = { x: 8, z: 8 }
    const ground = game.world.topY(wall.x, wall.z, true)
    // この地形には、降り口の頭上にれんがの張り出しがある。
    editWorld(game.world, { x: 9, y: ground + 4, z: 8 }, 'brick', 'remove')
    for (const y of [ground + 1, ground + 2]) {
      expect(editWorld(game.world, { ...wall, y }, 'brick', 'place')).toHaveLength(1)
      expect(editWorld(game.world, { x: 9, z: 8, y }, 'ladder_3', 'place')).toHaveLength(1)
    }
    await openSavedWorld(page, game)
    const scene = page.getByRole('application')
    await page.getByRole('button', { name: 'あるく' }).tap()
    const up = page.getByRole('button', { name: 'のぼる' })
    const down = page.getByRole('button', { name: 'おりる' })
    await expect(down).toBeInViewport({ ratio: 1 })
    await expect(up).toBeDisabled()
    await down.tap()
    await scene.press('PageDown')
    await expect(down).toBeDisabled()
    await scene.press('PageUp')
    await expect(up).toBeInViewport({ ratio: 1 })
    await up.tap()
    await expect(up).toBeDisabled()
    await page.getByRole('button', { name: /ほぞん/ }).tap()
    await page.getByRole('button', { name: 'タイトルへ もどる' }).tap()
    await page.getByRole('button', { name: /つづきから あそぶ/ }).tap()
    await page.getByRole('button', { name: 'あるく' }).tap()
    await expect(down).toBeEnabled()
  })
})
