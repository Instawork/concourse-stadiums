import { defineConfig } from '@playwright/test'

const port = 4271
const baseURL = `http://127.0.0.1:${port}`
export default defineConfig({
  testDir: './tests',
  workers: 2,
  timeout: 35_000,
  use: {
    baseURL,
    channel: 'chromium',
    viewport: { width: 1280, height: 800 },
    trace: 'retain-on-failure',
    launchOptions: { args: ['--enable-unsafe-swiftshader'] },
  },
  webServer: {
    command: `npm run build && npm run preview -- --host 127.0.0.1 --port ${port} --strictPort`,
    url: `${baseURL}/stadiums/`,
    reuseExistingServer: false,
    timeout: 120_000,
  },
})
