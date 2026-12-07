import { mkdir, writeFile } from 'node:fs/promises'
import { chromium } from '@playwright/test'
import { createServer } from 'vite'

// Eight real camera angles, not mirrored copies. Keep the 2D and WebGL modes
// in register by photographing the same renderer at the same aspect ratio.
const server = await createServer({
  cacheDir: 'node_modules/.vite-photo-studio',
  server: { host: '127.0.0.1', port: 0, hmr: false, watch: null },
  logLevel: 'error',
  plugins: [{
    name: 'local-photo-studio',
    configureServer(s) {
      s.middlewares.use('/_photo-studio', (_request, response) => {
        response.setHeader('content-type', 'text/html')
        response.end('<!doctype html><title>Local model studio</title>')
      })
    },
  }],
})
let browser
try {
  await server.listen()
  const { port } = server.httpServer.address()
  browser = await chromium.launch({ channel: 'chromium', args: ['--enable-unsafe-swiftshader'] })
  const page = await browser.newPage()
  await page.goto(`http://127.0.0.1:${port}/_photo-studio`)
  const frames = await page.evaluate(async () => {
    const { createStadiumRenderer } = await import('/src/venue/renderer.ts')
    const canvas = document.createElement('canvas')
    const camera = createStadiumRenderer(canvas)
    const frames = []
    try {
      camera.resize(1584, 960, 1)
      for (let i = 0; i < 8; i++) {
        camera.render(i * Math.PI / 4)
        const data = canvas.toDataURL('image/webp', 0.88)
        if (!data.startsWith('data:image/webp;base64,')) throw new Error('WebP encoding unavailable')
        frames.push(data.slice(data.indexOf(',') + 1))
      }
      return frames
    } finally { camera.dispose(true) }
  })
  const dest = new URL('../public/stadium/', import.meta.url)
  await mkdir(dest, { recursive: true })
  for (const [i, frame] of frames.entries()) {
    const name = `ground-${String(i).padStart(2, '0')}.webp`
    await writeFile(new URL(name, dest), Buffer.from(frame, 'base64'))
  }
  console.log(`Rendered ${frames.length} transparent stadium views at 1584 × 960.`)
} finally {
  await browser?.close()
  await server.close()
}
