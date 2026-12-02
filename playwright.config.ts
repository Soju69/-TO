import { existsSync } from 'node:fs'
import { defineConfig } from '@playwright/test'

if (existsSync('.env')) process.loadEnvFile('.env')

const baseURL = process.env.TEST_ORIGIN ?? 'http://localhost:3000'

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  use: {
    baseURL,
    launchOptions: { executablePath: process.env.CHROMIUM_PATH },
  },
  webServer: {
    command: 'npm run start',
    url: baseURL + '/api/health',
    reuseExistingServer: !process.env.CI,
    env: { APP_ORIGIN: baseURL },
  },
})
