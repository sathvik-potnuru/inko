/** Sharing outside Inko from a browser. A phone's browser has a share sheet; a laptop gets links and a picture to save. */
import { equipmentArt, scene } from "../theme";
import type { ShareFacts } from "./shareWorkout";
import type { SharePicture } from "./shareOut";

export type { SharePicture };

/** 4:5, the tallest picture Instagram's feed shows whole. */
const WIDTH = 1080;
const HEIGHT = 1350;
const EDGE = 84;

const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("The photo couldn't be opened"));
    image.src = src;
  });

/** Draws the workout as a picture, over the person's photo if there is one. */
export async function makePicture(facts: ShareFacts, photo: string | null): Promise<SharePicture | null> {
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const c = canvas.getContext("2d");
  if (!c) return null;
  c.fillStyle = scene.bg;
  c.fillRect(0, 0, WIDTH, HEIGHT);
  if (photo) {
    const image = await loadImage(photo);
    const scale = Math.max(WIDTH / image.width, HEIGHT / image.height);
    c.drawImage(image, (WIDTH - image.width * scale) / 2, (HEIGHT - image.height * scale) / 2, image.width * scale, image.height * scale);
    // Dark at the bottom for the numbers, and a little at the top for the name.
    c.fillStyle = scene.bg;
    c.globalAlpha = 0.35;
    c.fillRect(0, 0, WIDTH, HEIGHT);
    c.globalAlpha = 1;
    const shade = c.createLinearGradient(0, HEIGHT * 0.25, 0, HEIGHT);
    shade.addColorStop(0, "transparent");
    shade.addColorStop(0.75, scene.bg);
    c.fillStyle = shade;
    c.fillRect(0, HEIGHT * 0.25, WIDTH, HEIGHT);
  } else {
    drawBarbell(c, 400);
  }

  const write = (text: string, x: number, y: number, size: number, weight: "500Medium" | "700Bold" | "800ExtraBold", color: string, right = false) => {
    let fit = size;
    const font = () => (c.font = `${fit}px NotoSans_${weight}, "Noto Sans", sans-serif`);
    font();
    const room = right ? 360 : WIDTH - EDGE - x;
    while (fit > 24 && c.measureText(text).width > room) {
      fit -= 2;
      font();
    }
    c.fillStyle = color;
    c.textAlign = right ? "right" : "left";
    c.fillText(text, x, y, room);
  };

  write("inko", EDGE, 150, 76, "800ExtraBold", scene.text);
  write(facts.date, WIDTH - EDGE, 146, 32, "500Medium", photo ? scene.text : scene.muted, true);

  // From the bottom up, so a short workout doesn't leave a gap under it.
  const row = 62;
  let y = HEIGHT - 84;
  if (facts.more > 0) {
    write(`and ${facts.more} more`, EDGE, y, 32, "500Medium", scene.muted);
    y -= row;
  }
  for (const e of [...facts.exercises].reverse()) {
    c.save();
    c.beginPath();
    c.rect(0, y - 50, WIDTH - EDGE - 370, 70);
    c.clip();
    write(e.name, EDGE, y, 36, "500Medium", scene.text);
    c.restore();
    write(e.best, WIDTH - EDGE, y, 36, "700Bold", scene.ball, true);
    y -= row;
  }
  y -= 28;
  let x = EDGE;
  for (const stat of facts.others) {
    write(stat.value, x, y, 52, "700Bold", scene.text);
    const width = c.measureText(stat.value).width;
    write(stat.label, x + width + 14, y, 34, "500Medium", scene.muted);
    x += width + 14 + c.measureText(stat.label).width + 52;
  }
  y -= 100;
  write(facts.main.value, EDGE, y, 150, "800ExtraBold", scene.ball);
  y -= 165;
  write(facts.name, EDGE, y, 48, "700Bold", scene.text);

  const file = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  return file && { file, uri: URL.createObjectURL(file) };
}

/** A loaded barbell, for a workout without a photo. */
function drawBarbell(c: CanvasRenderingContext2D, y: number) {
  const plate = (x: number, w: number, h: number, color: string) => {
    c.fillStyle = color;
    c.beginPath();
    c.roundRect(x - w / 2, y - h / 2, w, h, 12);
    c.fill();
  };
  c.fillStyle = equipmentArt.steelLow;
  c.fillRect(EDGE, y - 8, WIDTH - EDGE * 2, 16);
  for (const side of [-1, 1]) {
    const at = (x: number) => WIDTH / 2 + side * x;
    plate(at(270), 44, 280, scene.ball);
    plate(at(322), 38, 220, scene.shade);
    plate(at(366), 28, 150, scene.muted);
  }
}

const asFile = (picture: SharePicture) => new File([picture.file], "inko-workout.png", { type: "image/png" });

/** Only on phones and tablets: a laptop's share window has none of the apps people post in. */
export async function openShareSheet(text: string, picture: SharePicture | null, _photo: string | null): Promise<boolean> {
  if (!navigator.share || !matchMedia("(pointer: coarse)").matches) return false;
  const withPicture: ShareData = { text, files: picture ? [asFile(picture)] : [] };
  try {
    await navigator.share(picture && navigator.canShare?.(withPicture) ? withPicture : { text });
  } catch (error) {
    // Closing the sheet without choosing is fine. Anything else gets the page's own choices.
    if (!(error instanceof DOMException && error.name === "AbortError")) return false;
  }
  return true;
}

export function savePicture(picture: SharePicture): void {
  const link = document.createElement("a");
  link.href = picture.uri;
  link.download = "inko-workout.png";
  link.click();
}

export const copyWords = (text: string): Promise<void> => navigator.clipboard.writeText(text);
