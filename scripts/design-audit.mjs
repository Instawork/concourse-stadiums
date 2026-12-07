import { spawnSync } from 'node:child_process'
import { chromium } from '@playwright/test'

// Hallmark audits the composed page rather than treating each React fragment
// as a separate document. Pass a production preview URL to check the static build.
const url = process.argv[2] ?? 'http://127.0.0.1:5173/stadiums'
const result = spawnSync(process.execPath, [
  '.agents/skills/hallmark/scripts/sloplint.mjs', '--genre', 'editorial',
  '--render', '--url', url,
], {
  stdio: 'inherit',
  env: { ...process.env, CHROME_PATH: process.env.CHROME_PATH || chromium.executablePath() },
})
if (result.error) throw result.error
process.exitCode = result.status ?? 1
