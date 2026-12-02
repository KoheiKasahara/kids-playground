import { expect, test } from '@playwright/test'
import { buildRhythmChart, MODE_RULES } from '../src/games/rhythm-pon/rhythmChart'
import { findRhythmSong, melodyForRhythmSong } from '../src/games/rhythm-pon/rhythmSongs'

test('フォーカスした左右の太鼓をEnterとSpaceで叩ける', async ({ page }) => {
  const song = findRhythmSong('twinkle-twinkle-little-star')!
  const chart = buildRhythmChart(melodyForRhythmSong(song), song.tempoBpm, 'normal')
  const leadIn = Math.max(MODE_RULES.normal.approachMs + 500, chart.beatMs * 4.2)
  await page.goto('/games/rhythm-pon')
  await page.getByRole('button', { name: /みっつ たいこ/ }).tap()
  const now = new Date('2026-01-01T00:00:00Z')
  await page.clock.install({ time: now })
  await page.clock.pauseAt(new Date(now.getTime() + 1000))
  await page.getByRole('button', { name: /きらきらぼし/ }).press('Enter')
  const gauge = page.getByRole('meter')
  await expect(gauge).toHaveAttribute('aria-valuenow', '0')

  const samples = [
    { lane: 0, pad: 'ピンクの たいこ', key: 'Enter' },
    { lane: 2, pad: 'みずいろの たいこ', key: 'Space' },
  ]
  let elapsed = 0
  for (const { lane, pad, key } of samples) {
    const note = chart.notes.find(item => item.target && item.lane === lane)!
    const target = Math.round(leadIn + note.timeMs)
    await page.clock.fastForward(target - elapsed)
    elapsed = target
    const before = Number(await gauge.getAttribute('aria-valuenow'))
    await page.getByRole('button', { name: pad }).press(key)
    await expect.poll(async () => Number(await gauge.getAttribute('aria-valuenow'))).toBeGreaterThan(before)
  }
})
