// Lets the app open without internet. build.mjs fills in the two values below.
// A new build waits until every open copy of the app is closed, so a page never
// mixes files from two versions.
const CACHE = "__CACHE__";
const FILES = __FILES__;

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES)));
});

const isFont = (request) => new URL(request.url).pathname.endsWith(".ttf");

self.addEventListener("activate", (event) => event.waitUntil(removeOldCaches()));

async function removeOldCaches() {
  const cache = await caches.open(CACHE);
  for (const name of await caches.keys()) {
    if (!name.startsWith("inko-app-") || name === CACHE) continue;
    // Keep language fonts, or an update could leave someone offline without theirs.
    const old = await caches.open(name);
    for (const request of (await old.keys()).filter(isFont)) {
      if (!(await cache.match(request))) await cache.put(request, await old.match(request));
    }
    await caches.delete(name);
  }
}

// Saved files first, so weak gym Wi-Fi can't slow the app down.
self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET" || new URL(event.request.url).origin !== location.origin) return;
  event.respondWith(respond(event));
});

async function respond(event) {
  const cache = await caches.open(CACHE);
  const saved = await cache.match(event.request, { ignoreSearch: true });
  if (saved) return saved;
  const response = await fetch(event.request);
  // A language's font is saved the first time it is used, so it works offline.
  if (isFont(event.request) && response.ok) event.waitUntil(cache.put(event.request, response.clone()).catch(() => {}));
  return response;
}
