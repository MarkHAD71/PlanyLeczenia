/* HADENT – Plany leczenia: praca offline (pliki aplikacji). Dane pacjentów nie są tu przechowywane. */
const V = "hadent-plany-v2";
const SHELL = ["./", "index.html", "bio.html", "proto.html", "sync.js", "config.js", "manifest.webmanifest", "logo.png", "icon-180.png", "icon-192.png", "icon-512.png",
  "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js"];
self.addEventListener("install", (e) => { e.waitUntil(caches.open(V).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== V).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET") return;
  if (u.origin !== location.origin && u.hostname !== "cdn.jsdelivr.net") return;   // baza (Supabase) zawsze przez sieć
  // najpierw sieć (świeża wersja), w razie braku internetu – kopia z pamięci
  e.respondWith(fetch(e.request).then((r) => {
    if (r.ok && (u.origin === location.origin || u.hostname === "cdn.jsdelivr.net")) { const cp = r.clone(); caches.open(V).then((c) => c.put(e.request, cp)); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
