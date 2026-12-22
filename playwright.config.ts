import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './tests/e2e',
  workers: 1,
  use: {
    baseURL: 'http://127.0.0.1:5173', locale: 'pt-BR', colorScheme: 'light',
    viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce', trace: 'retain-on-failure',
  },
  projects: [
    { name: 'chrome', testIgnore: '**/cross-browser.spec.ts', use: { channel: 'chrome' } },
    ...(['chromium', 'firefox', 'webkit'] as const).map(browserName => ({
      name: browserName, testMatch: '**/cross-browser.spec.ts', use: { browserName },
    })),
  ],
  webServer: { command: 'npm run dev', url: 'http://127.0.0.1:5173', reuseExistingServer: true },
})
