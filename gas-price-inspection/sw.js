/* v10 */
/* Discover Tanauan service worker: caches the app shell so pages open offline.
   Business data and queued inspections are stored separately in IndexedDB. */
const VERSION = "tanauan-v1";
const SHELL = [
  "./", "index.html", "inspection.html", "privacy.html", "style.css", "theme.js", "chatbot.js", "chatbot.js?v=jhaimsdroid-kb-2", "../jhaimsdroid/widget.js",
  "../jhaimsdroid/assets/idle.webp", "../jhaimsdroid/assets/rest.webp", "../jhaimsdroid/assets/thinking.webp", "../jhaimsdroid/assets/talking.webp", "../jhaimsdroid/assets/sleepy.webp", "../jhaimsdroid/assets/welcome.webp", "../jhaimsdroid/assets/notes.webp",
  "faq-voice.js", "logo.webp", "bg.webp", "icon-192.png", "manifest.webmanifest"
];
const CDN_HOSTS = ["cdn.jsdelivr.net"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith("gas-price-inspection-") && k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // Pinned CDN scripts (PapaParse, Leaflet): cache-first
  if (CDN_HOSTS.includes(url.hostname)) {
    e.respondWith(
      caches.match(req).then(hit => hit || fetch(req).then(res => {
        if (res && (res.ok || res.type === "opaque")) {
          const copy = res.clone();
          caches.open(VERSION).then(c => c.put(req, copy));
        }
        return res;
      }))
    );
    return;
  }

  if (url.origin !== location.origin) return;
  if (url.pathname.startsWith("/.netlify/")) return; // sheets, Cloudinary, map tiles, ads: always network

  // Pages: network first so updates show up, fall back to cache offline
  if (req.mode === "navigate" || req.destination === "document") {
    e.respondWith(
      fetch(req).then(res => {
        const copy = res.clone();
        caches.open(VERSION).then(c => c.put(req, copy));
        return res;
      }).catch(() => caches.match(req, { ignoreSearch: true }).then(hit => hit || caches.match("index.html")))
    );
    return;
  }

  // Static assets: stale-while-revalidate
  e.respondWith(
    caches.match(req).then(hit => {
      const net = fetch(req).then(res => {
        if (res && res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
        return res;
      }).catch(() => hit);
      return hit || net;
    })
  );
});
