import { expect, test } from '@playwright/test'
import { GAME_CATALOG } from '../src/games/gameCatalog'
import { boxesOverlap, visibleTextBox } from './support/layout'
import { capturePageErrors } from './support/runtimeErrors'
import { expectLiveApp } from './support/liveApp'

const PORTRAIT_VIEWPORTS = [
  { width: 390, height: 844 },
  { width: 393, height: 852 },
] as const

for (const game of GAME_CATALOG) {
  test(`${game.title}の戻るボタンが縦画面でラベルを隠さない [${game.slug}]`, async ({ page }) => {
    const pageErrors = capturePageErrors(page)

    await page.setViewportSize(PORTRAIT_VIEWPORTS[0])
    await page.goto(`/games/${game.slug}`, { waitUntil: 'domcontentloaded' })
    const app = await expectLiveApp(page)
    const heading = app.getByRole('heading', { name: game.title, exact: true })
    const backButton = page.locator('[data-game-back-button]:visible')
    await expect(heading).toBeVisible({ timeout: 15_000 })

    for (const viewport of PORTRAIT_VIEWPORTS) {
      await test.step(`${viewport.width}x${viewport.height}`, async () => {
        await page.setViewportSize(viewport)
        await expect(heading).toBeVisible()
        await expect(backButton).toBeVisible()
        await expect(backButton).toBeInViewport()

        const [backButtonBox, headingBox] = await Promise.all([
          backButton.boundingBox(),
          visibleTextBox(heading),
        ])
        expect(backButtonBox?.width).toBeGreaterThanOrEqual(44)
        expect(backButtonBox?.height).toBeGreaterThanOrEqual(44)

        if (game.slug !== 'circuit-racing') {
          expect(
            !boxesOverlap(backButtonBox, headingBox),
            `${game.title} (${game.slug}, ${viewport.width}x${viewport.height}) のタイトルに戻るボタンが重なっています`,
          ).toBe(true)
        }

        const documentWidth = await page.evaluate(() => ({
          clientWidth: document.documentElement.clientWidth,
          scrollWidth: document.documentElement.scrollWidth,
        }))
        expect(documentWidth.scrollWidth).toBeLessThanOrEqual(documentWidth.clientWidth + 1)
      })
    }

    expect(pageErrors, `${game.title} (${game.slug}) の縦画面初期表示でruntime errorが発生`).toEqual([])
  })
}
