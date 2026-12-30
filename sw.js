// Macht das Spiel offline spielbar: legt alle Dateien beim ersten Besuch im Browser ab.
// STAND und DATEIEN setzt das Bauskript ein; ein neuer STAND ersetzt die alten Dateien.
const VORSATZ = "grundschul-pinball-", LAGER = VORSATZ + "2e14d8cc88";
const DATEIEN = ["./","index.html","spiel.js","manifest.webmanifest","kern.js","extras.js","ton.js","controller.js","tisch.webp","elemente.webp","figuren.webp","sachen.webp","halle-kern.js","halle.js","halle-boden.webp","halle-elemente.webp","halle-teile.webp","halle-oben.webp","halle-figuren.webp","patrick-hand.woff2","symbol-192.png","symbol-512.png","symbol-rund-512.png"];
self.addEventListener("install", e => {
  self.skipWaiting();
  e.waitUntil(caches.open(LAGER).then(l => l.addAll(DATEIEN.map(d => new Request(d, { cache: "reload" })))));
});
self.addEventListener("activate", e => {
  // Nur eigene alte Lager loeschen: andere Seiten unter derselben Adresse teilen sich den Speicher.
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith(VORSATZ) && n !== LAGER).map(n => caches.delete(n)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith(caches.open(LAGER).then(l => l.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
