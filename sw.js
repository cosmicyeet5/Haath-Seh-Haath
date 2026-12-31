// Keeps the site usable with a weak or no connection.
//   Pages, scripts, styles, pictures: always asked from the network first, so an update shows at once. The copy kept on
//   the device is used only when the network fails.
//   The camera's hand tracker (about 20 MB, assets/vendor/): kept after the first download and not asked for again.
// YouTube videos are never kept. If you replace the files in assets/vendor/, change VENDOR below.
const SHELL = "hsh-shell-1", VENDOR = "hsh-vendor-1";
const ROOT = new URL("./", self.location).pathname;
const FILES = ["index.html", "en.html", "hi.html", "mr.html", "manifest.webmanifest", "firebase-config.js", "video-links.js", "video-checks.js",
  "sign-templates.js", "assets/styles.css", "assets/prefs.js", "assets/signs.js", "assets/i18n.js", "assets/sign-checks.js",
  "assets/sign-pictures.js", "assets/camera.js", "assets/app.js", "assets/fonts/baloo2-latin.woff2", "assets/fonts/baloo2-devanagari.woff2", "assets/icons/icon-192.png"];

// One key per file: "/en", "/en.html" and "/en?debug=1" are the same page.
function keyOf(url) {
  let p = new URL(url, self.location).pathname;
  if (p === ROOT) p = ROOT + "index";
  return p.replace(/\.html$/, "");
}
// A stored copy must not remember that it came through a redirect (/en.html to /en), or browsers refuse it for a page.
const clean = async res => res.redirected ? new Response(await res.blob(), { status: res.status, headers: res.headers }) : res;
async function keep(name, url, res) { try { await (await caches.open(name)).put(keyOf(url), await clean(res)); } catch (e) { /* storage full: carry on without it */ } }

self.addEventListener("install", e => e.waitUntil((async () => {
  await Promise.all(FILES.map(async f => { try { const r = await fetch(f); if (r.ok) await keep(SHELL, f, r); } catch (err) { /* next visit */ } }));
  await self.skipWaiting();
})()));
self.addEventListener("activate", e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith("hsh-") && k !== SHELL && k !== VENDOR) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener("fetch", e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin || req.headers.has("range")) return;
  const vendor = url.pathname.startsWith(ROOT + "assets/vendor/");
  e.respondWith((async () => {
    const store = await caches.open(vendor ? VENDOR : SHELL), key = keyOf(req.url);
    if (vendor) { const hit = await store.match(key); if (hit) return hit; }
    try {
      const res = await fetch(req);
      if (res.ok) e.waitUntil(keep(vendor ? VENDOR : SHELL, req.url, res.clone()));
      return res;
    } catch (err) {
      const hit = await store.match(key);
      if (hit) return hit;
      throw err;
    }
  })());
});
