// Lets the app open without internet. build.mjs fills in the two values below.
// A new build waits until every open copy of the app is closed, so a page never
// mixes files from two versions.
const CACHE = "__CACHE__";
const FILES = __FILES__;

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES)));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((names) =>
      Promise.all(names.filter((n) => n.startsWith("inko-app-") && n !== CACHE).map((n) => caches.delete(n))),
    ),
  );
});

// Saved files first, so weak gym Wi-Fi can't slow the app down.
self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET" || new URL(event.request.url).origin !== location.origin) return;
  event.respondWith(
    caches.open(CACHE)
      .then((cache) => cache.match(event.request, { ignoreSearch: true }))
      .then((saved) => saved ?? fetch(event.request)),
  );
});
