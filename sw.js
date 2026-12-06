// Waypoint service worker: keeps the app working with no connection.
// - App files: network first (so updates arrive), saved copy when offline or very slow.
// - Libraries, fonts, plan photos and profile pictures: saved after the first load.
// - Map tiles you've looked at: saved (capped), so maps you've seen still draw.
// - Supabase data and auth requests are never touched here; the app keeps its own saved copy.
const SHELL = 'wp-shell-v4', MEDIA = 'wp-media-v1', TILES = 'wp-tiles-v1';
const APP_FILES = ['./', 'index.html', 'app.js', 'styles.css', 'config.js', 'icon.svg', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png', 'manifest.webmanifest'];
const LIBS = [
  'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.119.2/dist/umd/supabase.js',
  'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css',
  'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js',
];

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(SHELL);
    await c.addAll(APP_FILES);
    await Promise.all(LIBS.map(async u => { try { const r = await fetch(u, { mode: 'cors' }); if (r.ok) await c.put(u, r); } catch (err) {} }));
    self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const keep = [SHELL, MEDIA, TILES, 'wp-tickets-v1'];
    for (const k of await caches.keys()) if (!keep.includes(k)) await caches.delete(k);
    await self.clients.claim();
  })());
});

const timeout = (ms) => new Promise((_, no) => setTimeout(() => no(new Error('slow')), ms));

async function networkFirst(req) {
  const c = await caches.open(SHELL);
  try {
    const r = await Promise.race([fetch(req), timeout(5000)]);
    if (r && r.ok) c.put(req, r.clone());
    return r;
  } catch (err) {
    return (await c.match(req, { ignoreSearch: true })) || (req.mode === 'navigate' ? c.match('index.html') : Response.error());
  }
}

async function cacheFirst(req, name, max) {
  const c = await caches.open(name), hit = await c.match(req);
  if (hit) return hit;
  try {
    const r = await fetch(req);
    if (r && (r.ok || r.type === 'opaque')) {
      await c.put(req, r.clone());
      if (max) { const keys = await c.keys(); for (let k = 0; k < keys.length - max; k++) await c.delete(keys[k]); }
    }
    return r;
  } catch (err) { return Response.error(); }
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.pathname.startsWith('/__tickets/')) return;                       // app-managed ticket downloads
  if (/\/(rest|auth|realtime|functions)\/v1\//.test(url.pathname)) return;  // live data: the app handles offline itself
  if (url.pathname.includes('/storage/v1/object/sign/')) return;            // short-lived links
  if (url.origin === location.origin) return e.respondWith(networkFirst(req));
  // map style + tile index change when OpenFreeMap updates, so fetch those fresh; tiles, fonts and icons can come from cache
  if (url.hostname === 'tiles.openfreemap.org' && !/\.(pbf|png|webp|json)$/.test(url.pathname.replace(/^\/styles\/.*/, ''))) return e.respondWith(networkFirst(req));
  if (url.hostname === 'tile.openstreetmap.org' || url.hostname === 'tiles.openfreemap.org') return e.respondWith(cacheFirst(req, TILES, 3000));
  if (url.pathname.includes('/storage/v1/object/public/') || /fonts\.(googleapis|gstatic)\.com|cdn\.jsdelivr\.net|unpkg\.com/.test(url.hostname))
    return e.respondWith(cacheFirst(req, url.pathname.includes('/storage/') ? MEDIA : SHELL));
});

// ── phone notifications ──
self.addEventListener('push', e => {
  let m = {}; try { m = e.data ? e.data.json() : {}; } catch (err) { m = { title: 'Waypoint', body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(m.title || 'Waypoint', {
    body: m.body || '', icon: 'icon-192.png', badge: 'icon-192.png', tag: m.tag || undefined, renotify: !!m.tag, data: { url: m.url || '/' },
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL(e.notification.data?.url || '/', self.location.origin).href;
  e.waitUntil((async () => {
    const wins = await clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const w of wins) if (new URL(w.url).origin === self.location.origin) { await w.focus(); return w.navigate(url); }
    return clients.openWindow(url);
  })());
});
