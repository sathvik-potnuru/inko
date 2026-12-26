// Builds the website into dist/, with the real app inside it at /app.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, relative } from "node:path";

const here = import.meta.dirname;
const dist = join(here, "dist");

rmSync(dist, { recursive: true, force: true });
cpSync(join(here, "public"), dist, { recursive: true });

const fonts = dirname(createRequire(import.meta.url).resolve("@expo-google-fonts/baloo-2/package.json"));
for (const [folder, name] of [["500Medium", "Baloo2_500Medium"], ["700Bold", "Baloo2_700Bold"]]) {
  cpSync(join(fonts, folder, `${name}.ttf`), join(dist, `${name}.ttf`));
}

execFileSync("npx", ["expo", "export", "--platform", "web", "--output-dir", join(dist, "app")], {
  cwd: join(here, "../mobile"),
  stdio: "inherit",
  env: { ...process.env, INKO_WEB_BASE: "/app" },
});

// ---- Make the app installable and able to open offline ----

const app = join(dist, "app");
const HEAD = `<title>Inko</title>
<link rel="manifest" href="/app.webmanifest">
<link rel="apple-touch-icon" href="/icon-192.png">
<meta name="theme-color" media="(prefers-color-scheme: light)" content="#FFFFFF">
<meta name="theme-color" media="(prefers-color-scheme: dark)" content="#000000">
<style>html { color-scheme: light dark; background: light-dark(#FFFFFF, #000000); }</style>
<script>if ("serviceWorker" in navigator) navigator.serviceWorker.register("/app/sw.js").catch(() => {});</script>
</head>`;

const files = readdirSync(app, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile())
  .map((entry) => join(entry.parentPath, entry.name))
  .sort();
const hash = createHash("sha256");
const urls = [];
for (const file of files) {
  if (file.endsWith(".html")) {
    const html = readFileSync(file, "utf8");
    if (!html.includes("</head>")) throw new Error(`No </head> in ${file}`);
    writeFileSync(file, html.replace("</head>", () => HEAD));
  }
  const path = relative(app, file).replaceAll("\\", "/");
  hash.update(path).update(readFileSync(file));
  // One missing file would stop the whole install, so list only what the app needs.
  if (/^(\+|_sitemap)|(^|\/)\./.test(path)) continue;
  // Eight scripts' fonts are 4 MB. sw.js saves one when that language is first used.
  if (/Baloo[A-Z]\w+\.[^/]*ttf$/.test(path)) continue;
  // Cloudflare serves goals.html at /app/goals, and redirects can't be saved.
  urls.push(`/app/${path.replace(/(^|\/)index\.html$/, "$1").replace(/\.html$/, "")}`);
}

const template = readFileSync(join(here, "sw.template.js"), "utf8");
hash.update(template);
writeFileSync(
  join(app, "sw.js"),
  template
    .replace("__CACHE__", `inko-app-${hash.digest("hex").slice(0, 12)}`)
    .replace("__FILES__", () => JSON.stringify(urls, null, 2)),
);
