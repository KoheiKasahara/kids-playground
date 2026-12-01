import { createServer } from 'node:http'
import { readFile, readdir } from 'node:fs/promises'
import { basename, extname, resolve, sep } from 'node:path'
import type { AddressInfo } from 'node:net'
import type { Page } from '@playwright/test'

export async function waitForOfflineReady(page: Page) {
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
    if (!navigator.serviceWorker.controller) {
      await new Promise<void>(resolve => navigator.serviceWorker.addEventListener('controllerchange', () => resolve(), { once: true }))
    }
  })
}

/** 他のE2Eのdistを変更せず、実際の生成SWに更新を届ける専用origin。 */
export async function servePwaUpdateFixture() {
  const root = resolve('dist')
  let version = 1
  const modules = (await readdir(resolve(root, 'assets'))).filter(name => name.endsWith('.js'))
  const moduleNames = new Set(modules)
  const quizChunk = modules.find(name => name.startsWith('FlagQuizPlay-'))
  if (!quizChunk) throw new Error('Flag quiz chunk missing')
  const precache = JSON.parse(await readFile(resolve(root, '.vite/precache.json'), 'utf8')) as { url: string; revision: string }[]
  const indexRevision = precache.find(entry => entry.url === 'index.html')?.revision
  if (!indexRevision) throw new Error('Index precache revision missing')
  const versionedName = (name: string, build: number) => build === 1 ? name : `v${build}-${name}`
  // Widen to complete JS filename tokens so a FlagQuizPlay name does not also
  // rewrite the suffix of PanelFlagQuizPlay.
  const jsFilename = /[\w.-]+\.js\b/g
  const mime: Record<string, string> = {
    '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css',
    '.wasm': 'application/wasm', '.json': 'application/json', '.webmanifest': 'application/manifest+json',
    '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg', '.mp3': 'audio/mpeg', '.glb': 'model/gltf-binary', '.ico': 'image/x-icon',
  }
  const server = createServer(async (request, response) => {
    try {
      const pathname = decodeURIComponent(new URL(request.url ?? '/', 'http://localhost').pathname)
      let filePath = pathname
      if (pathname.startsWith('/assets/') && pathname.endsWith('.js') && version > 1) {
        const name = basename(pathname)
        const prefix = `v${version}-`
        if (!name.startsWith(prefix) || !moduleNames.has(name.slice(prefix.length))) {
          response.writeHead(404).end()
          return
        }
        filePath = `/assets/${name.slice(prefix.length)}`
      }
      const file = resolve(root, `.${filePath}`, ...(extname(filePath) ? [] : ['index.html']))
      if (!file.startsWith(root + sep)) { response.writeHead(403).end(); return }
      const bytes = await readFile(file)
      response.writeHead(200, { 'Content-Type': mime[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' })
      if (version > 1 && /\.(?:js|html)$/.test(file)) {
        const body = bytes.toString().replace(jsFilename, name => moduleNames.has(name) ? versionedName(name, version) : name)
        response.end(pathname === '/sw.js' ? body.replaceAll(indexRevision, `index-v${version}`) : body)
      } else {
        response.end(bytes)
      }
    } catch { response.writeHead(404).end() }
  })
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
  return {
    url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    update: () => { version++ },
    quizChunkPath: (build: number) => `/assets/${versionedName(quizChunk, build)}`,
    close: () => new Promise<void>((resolve, reject) => {
      server.closeAllConnections()
      server.close(error => error ? reject(error) : resolve())
    }),
  }
}
