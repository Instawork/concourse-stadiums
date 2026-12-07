import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { createServer } from 'vite'

// Keep the first view and all editorial copy in the HTML. The 3D renderer,
// the moving credential, and the chapter selector enhance it on the client.
const server = await createServer({
  appType: 'custom',
  cacheDir: 'node_modules/.vite-prerender',
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true, hmr: false, watch: null },
  logLevel: 'error',
})
try {
  const { default: App } = await server.ssrLoadModule('/src/App.tsx')
  const template = await readFile('dist/index.html', 'utf8')
  const slot = /<!--edition:start-->[\s\S]*?<!--edition:end-->/
  if (!slot.test(template)) throw new Error('Missing prerender slot in index.html')
  const markup = renderToString(createElement(App))
  const page = template.replace('<div id="root">', '<div id="root" data-prerendered>')
    .replace(slot, () => markup)
  await mkdir('dist/stadiums', { recursive: true })
  await Promise.all(['dist/index.html', 'dist/stadiums/index.html'].map(path => writeFile(path, page)))
  console.log('Prerendered / and /stadiums/ for static hosting.')
} finally {
  await server.close()
}
