/**
 * Draws Inko's app icons into assets/. Run it from anywhere after a change:
 * node apps/mobile/scripts/make-icons.mjs
 *
 * The mark is a barbell and a sound wave at once, with the "i" in the middle and
 * the ball from the opening as its dot. sharp comes with wrangler.
 */
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const file = (name) => fileURLToPath(new URL(`../assets/${name}`, import.meta.url));

/** Left half from the middle outwards: height and colour. The right half mirrors it. */
const BARS = [
  { height: 132, fill: "white" },
  { height: 520, fill: "steel" },
  { height: 330, fill: "bronze" },
];
const WIDTH = 88;
const GAP = 36;
const STEM = { width: 116, height: 360, middle: 606 };
const BALL = 80;
const MIDDLE = 540;

const DEFS = `<defs>
  <radialGradient id="room" cx="50%" cy="36%" r="78%"><stop offset="0" stop-color="#40392A"/><stop offset=".45" stop-color="#1A1710"/><stop offset="1" stop-color="#050505"/></radialGradient>
  <radialGradient id="ball" cx="36%" cy="30%" r="80%"><stop offset="0" stop-color="#FFFFFF"/><stop offset=".4" stop-color="#F2E2C0"/><stop offset="1" stop-color="#8F8264"/></radialGradient>
  <radialGradient id="glow"><stop offset="0" stop-color="#F2E2C0" stop-opacity=".55"/><stop offset="1" stop-color="#F2E2C0" stop-opacity="0"/></radialGradient>
  <linearGradient id="white"><stop offset="0" stop-color="#FFFFFF"/><stop offset=".6" stop-color="#F6F6F8"/><stop offset="1" stop-color="#CFCCC4"/></linearGradient>
  <linearGradient id="steel"><stop offset="0" stop-color="#8A8C96"/><stop offset=".35" stop-color="#D3D5DC"/><stop offset="1" stop-color="#5B5D66"/></linearGradient>
  <linearGradient id="bronze"><stop offset="0" stop-color="#B08A48"/><stop offset=".35" stop-color="#F0D49A"/><stop offset="1" stop-color="#7D602C"/></linearGradient>
</defs>`;

/** @param flat one colour for everything, for Android's themed icons */
function mark(flat) {
  const paint = (id) => flat ?? `url(#${id})`;
  const bar = (x, middle, width, height, id) =>
    `<rect x="${x - width / 2}" y="${middle - height / 2}" width="${width}" height="${height}" rx="${width / 2}" fill="${paint(id)}"/>`;
  const sides = BARS.flatMap(({ height, fill }, i) => {
    const away = STEM.width / 2 + GAP + WIDTH / 2 + i * (WIDTH + GAP);
    return [bar(512 - away, MIDDLE, WIDTH, height, fill), bar(512 + away, MIDDLE, WIDTH, height, fill)];
  });
  const dot = STEM.middle - STEM.height / 2 - 28 - BALL;
  const glow = flat ? "" : `<circle cx="512" cy="${dot}" r="${BALL * 2.2}" fill="url(#glow)"/>`;
  return `${glow}${sides.join("")}${bar(512, STEM.middle, STEM.width, STEM.height, "white")}<circle cx="512" cy="${dot}" r="${BALL}" fill="${paint("ball")}"/>`;
}

const page = (inside) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">${DEFS}${inside}</svg>`);
/** Around the middle of the mark, so it sits in the centre at any size. */
const sized = (scale, inside) => `<g transform="translate(512 512) scale(${scale}) translate(-512 -${MIDDLE - 8})">${inside}</g>`;
const ROOM = `<rect width="1024" height="1024" fill="url(#room)"/>`;

/** Android cuts its icon to a circle or another shape. Only the middle two thirds are always seen. */
const ANDROID = 0.68;

await sharp(page(ROOM + sized(0.92, mark()))).removeAlpha().png().toFile(file("icon.png"));
await sharp(page(sized(ANDROID, mark()))).resize(512).png().toFile(file("android-icon-foreground.png"));
await sharp(page(ROOM)).resize(512).png().toFile(file("android-icon-background.png"));
await sharp(page(sized(ANDROID, mark("#FFFFFF")))).resize(432).png().toFile(file("android-icon-monochrome.png"));
await sharp(page(`<clipPath id="round"><rect width="1024" height="1024" rx="230"/></clipPath><g clip-path="url(#round)">${ROOM}${sized(0.98, mark())}</g>`)).resize(96).png().toFile(file("favicon.png"));
