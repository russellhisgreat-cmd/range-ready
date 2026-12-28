const SCOPE = self.registration.scope;
const CACHE_PREFIX = `range-ready-shell-${new URL(SCOPE).pathname}-`;
const CACHE = `${CACHE_PREFIX}v1`;
const FILES = [
  "./", "./index.html", "./styles.css", "./app.js", "./data.js", "./engine.js", "./storage.js",
  "./manifest.json", "./icons/icon-192.png", "./icons/icon-512.png",
  "./icons/icon-maskable-512.png", "./icons/apple-touch-icon.png", "./migration.html", "./README.md"
];
const SHELL_URLS = new Set(FILES.map(path => new URL(path, SCOPE).href));

self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll([...SHELL_URLS])));
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith(CACHE_PREFIX) && name !== CACHE).map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin || !url.href.startsWith(SCOPE)) return;
  // Only cache the published shell. Never cache chat traffic or arbitrary external URLs.
  if (request.mode === "navigate") {
    event.respondWith((async () => {
      const cached = await caches.match(SHELL_URLS.has(url.href) ? url.href : new URL("./index.html", SCOPE).href);
      return cached || fetch(request);
    })());
  } else if (SHELL_URLS.has(url.href)) {
    event.respondWith(caches.match(request).then(cached => cached || fetch(request)));
  }
});
