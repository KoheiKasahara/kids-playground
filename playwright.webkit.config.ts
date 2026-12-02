import { defineConfig } from '@playwright/test'
import config from './playwright.config'

export default defineConfig({
  ...config,
  testMatch: ['**/quiz-lazy-loading.smoke.spec.ts', '**/rhythm-input.spec.ts'],
  projects: [{
    name: 'webkit-mobile',
    use: { browserName: 'webkit', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
  }],
})
