import { cacheNames } from 'workbox-core'
import { cleanupOutdatedCaches, PrecacheController, PrecacheRoute } from 'workbox-precaching'
import { NavigationRoute, registerRoute } from 'workbox-routing'

const precache = new PrecacheController()
precache.addToCacheList(self.__WB_MANIFEST)
const ownersKey = new URL('__previous_asset_clients__', self.registration.scope).href
const assetDirectory = new URL('assets/', self.registration.scope).href

self.addEventListener('install', event => precache.install(event))
self.addEventListener('message', event => {
  if (event.data?.type === 'SKIP_WAITING') event.waitUntil(self.skipWaiting())
})

// Workbox normally deletes every obsolete entry on activation. Open pages still
// import hashed chunks from their original build, even after the new SW claims them.
async function activate() {
  const cache = await caches.open(cacheNames.precache)
  const current = new Set(precache.getURLsToCacheKeys().values())
  const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
  const live = new Set(windows.filter(client => {
    const path = new URL(client.url).pathname
    return path === '/' || path.startsWith('/games/')
  }).map(client => client.id))
  const stored = await cache.match(ownersKey)
  const history = stored ? await stored.json() : { versions: [] }
  const requests = await cache.keys()
  const isBuiltAsset = url => url.startsWith(assetDirectory) && !new URL(url).search

  // Each old document pins only the manifest that served it. Assets shared
  // across several builds are protected even if their filename retires later.
  const versions = []
  for (const version of history.versions) {
    const clients = version.clients.filter(id => live.delete(id))
    if (clients.length) versions.push({ clients, assets: version.assets })
  }
  if (live.size) {
    // On the first upgrade from generateSW the old manifest was not recorded.
    const assets = history.activeAssets ?? requests.map(entry => entry.url).filter(isBuiltAsset)
    versions.push({ clients: [...live], assets })
  }
  const keep = new Set([...current, ...versions.flatMap(version => version.assets), ownersKey])
  await Promise.all(requests.filter(request => !keep.has(request.url)).map(request => cache.delete(request)))
  await cache.put(ownersKey, Response.json({ activeAssets: [...current].filter(isBuiltAsset), versions }))
  await self.clients.claim()
}

self.addEventListener('activate', event => event.waitUntil(activate()))
cleanupOutdatedCaches()
registerRoute(new PrecacheRoute(precache))
registerRoute(
  ({ url }) => url.href.startsWith(assetDirectory),
  async ({ request }) => (await caches.match(request, { cacheName: cacheNames.precache })) ?? fetch(request),
)
registerRoute(new NavigationRoute(precache.createHandlerBoundToURL('index.html'), {
  denylist: [/^\/project-health(?:[/?]|$)/],
}))
