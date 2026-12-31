// Works offline: try the network first so updates arrive, fall back to the saved copy.
// Always asks the server, never the browser's own ten-minute copy. Raise CACHE with every release, and the ?v= numbers in index.html with it:
// that is what tells open pages there is a new version.
const CACHE = "kontra-nyc-15", FILES = ["./", "app.css", "plan.js", "app.js", "capy.js", "manifest.json", "logo.png", "icon-180.png", "icon-192.png"];
self.addEventListener("install", (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => { e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => /^(five-bridges|kontra-nyc)-/.test(x) && x !== CACHE).map((x) => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request, { cache: "no-cache" }).then((r) => { if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open(CACHE).then((c) => c.put(e.request, copy))); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
