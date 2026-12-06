import { expect, test, type Page } from '@playwright/test'
import { decodeGame, encodeGame, newGame, SAVE_KEY, type Game } from '../src/games/block-craft/save'
import { editWorld } from '../src/games/block-craft/world'
import { capturePageErrors } from './support/runtimeErrors'
import { expectLiveApp } from './support/liveApp'

// この仕様はWebGL操作とlocalStorageが対象。各画面サイズで全ゲームの事前キャッシュを並走させない。
test.use({ serviceWorkers: 'block', launchOptions: { args: ['--enable-unsafe-swiftshader'] } })

async function openSavedWorld(page: Page, game: Game) {
  await page.addInitScript(({ key, raw }) => {
    if (!localStorage.getItem(key)) localStorage.setItem(key, raw)
  }, { key: SAVE_KEY, raw: encodeGame(game) })
  await page.goto('/games/block-craft')
  await expectLiveApp(page)
  await page.getByRole('button', { name: /つづきから あそぶ/ }).click()
}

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
  await page.getByRole('button', { name: 'れんが', exact: true }).click()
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
  const lands = page.getByRole('group', { name: 'あたらしい せかいを えらぶ' }).getByRole('button')
  await expect(lands).toHaveCount(10)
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
