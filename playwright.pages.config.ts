import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './tests/pages',
  workers: 1,
  use: {
    baseURL: 'http://localhost:4173',
    launchOptions: { executablePath: process.env.CHROMIUM_PATH },
  },
  webServer: {
    command: 'npx vite preview --config demo/vite.config.mts --host localhost --port 4173 --strictPort',
    url: 'http://localhost:4173',
    reuseExistingServer: !process.env.CI,
  },
})
