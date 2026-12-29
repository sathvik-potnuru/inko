// Metro settings for expo-sqlite on web, which now only moves old data to IndexedDB
// (src/db/open.web.ts). It loads SQLite as WebAssembly and
// needs SharedArrayBuffer, which browsers only allow with these two headers.
// "require-corp" and not "credentialless", because Safari doesn't know that one.
// The same headers are set for the hosted web app in public/_headers.
const { getDefaultConfig } = require("expo/metro-config");

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname);

config.resolver.assetExts.push("wasm");

config.server.enhanceMiddleware = (middleware) => (req, res, next) => {
  res.setHeader("Cross-Origin-Embedder-Policy", "require-corp");
  res.setHeader("Cross-Origin-Opener-Policy", "same-origin");
  middleware(req, res, next);
};

module.exports = config;
