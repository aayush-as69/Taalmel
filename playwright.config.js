import { defineConfig } from '@playwright/test'

const baseURL = 'http://127.0.0.1:4173'
const executablePath = process.env.TAALMEL_CHROMIUM_PATH
export default defineConfig({
  testDir: './tests/browser',
  workers: 2,
  retries: 0,
  reporter: 'list',
  use: {
    baseURL,
    browserName: 'chromium',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    launchOptions: executablePath ? { executablePath } : {},
  },
  webServer: {
    command: 'npm run preview -- --host 127.0.0.1 --port 4173 --strictPort',
    url: baseURL,
    reuseExistingServer: false,
    timeout: 30000,
  },
})
