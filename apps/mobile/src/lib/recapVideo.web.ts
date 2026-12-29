/** Records the story as it plays: the drawing on screen and its words, on a canvas. Nothing is sent anywhere. */
import { scene } from "../theme";
import type { Frame } from "./recapVideo";
import type { SharePicture } from "./shareOut";

export type { Frame };

/** 4:5, like the share picture. */
const WIDTH = 720;
const HEIGHT = 900;
const EDGE = 56;
/** MP4 first, because WhatsApp, Instagram and X all take it. */
const TYPES = ["video/mp4;codecs=avc1.42E01F", "video/mp4", "video/webm;codecs=vp9", "video/webm"];

const typeHere = () => (typeof MediaRecorder === "undefined" || !("captureStream" in HTMLCanvasElement.prototype) ? undefined : TYPES.find((t) => MediaRecorder.isTypeSupported(t)));
export const canRecord = typeHere() !== undefined;

const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

async function picture(svg: SVGElement): Promise<HTMLImageElement> {
  const copy = svg.cloneNode(true) as SVGElement;
  // An SVG on its own needs its size and what kind of file it is.
  copy.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  copy.setAttribute("width", String(WIDTH));
  copy.setAttribute("height", String((WIDTH * 200) / 320));
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(copy))}`;
  await image.decode();
  return image;
}

function draw(c: CanvasRenderingContext2D, image: HTMLImageElement, frame: Frame) {
  const write = (text: string, y: number, size: number, weight: string, color: string) => {
    c.font = `${size}px NotoSans_${weight}, "Noto Sans", sans-serif`;
    c.fillStyle = color;
    // Long lines go on below.
    let line = "";
    for (const word of text.split(" ")) {
      const longer = line ? `${line} ${word}` : word;
      if (line && c.measureText(longer).width > WIDTH - EDGE * 2) {
        c.fillText(line, EDGE, y);
        y += size * 1.35;
        line = word;
      } else line = longer;
    }
    c.fillText(line, EDGE, y);
  };
  c.fillStyle = scene.bg;
  c.fillRect(0, 0, WIDTH, HEIGHT);
  c.drawImage(image, 0, 120);
  write("inko", 92, 48, "800ExtraBold", scene.text);
  c.textAlign = "right";
  c.font = `24px NotoSans_500Medium, "Noto Sans", sans-serif`;
  c.fillStyle = scene.muted;
  c.fillText(frame.when, WIDTH - EDGE, 88);
  c.textAlign = "left";
  write(frame.title, 612, 28, "500Medium", scene.muted);
  write(frame.value, 690, 72, "800ExtraBold", scene.ball);
  write(frame.label, 740, 28, "700Bold", scene.text);
  write(frame.why, 822, 23, "500Medium", scene.muted);
}

/** @param now the words on screen, or null when the story is over */
export async function recordStory(drawing: unknown, now: () => Frame | null): Promise<File> {
  const type = typeHere();
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const c = canvas.getContext("2d");
  if (!type || !c || !(drawing instanceof HTMLElement)) throw new Error("Can't record here");
  c.fillStyle = scene.bg;
  c.fillRect(0, 0, WIDTH, HEIGHT);
  const stream = canvas.captureStream(30);
  const recorder = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 4_000_000 });
  const parts: Blob[] = [];
  recorder.ondataavailable = (e) => void (e.data.size && parts.push(e.data));
  const stopped = new Promise<void>((resolve, reject) => {
    recorder.onstop = () => resolve();
    recorder.onerror = () => reject(new Error("The recording stopped"));
  });
  recorder.start(1000);
  try {
    for (let frame = now(); frame; frame = now()) {
      const svg = drawing.querySelector("svg");
      if (svg) draw(c, await picture(svg), frame);
      await nextFrame();
    }
  } finally {
    recorder.stop();
    await stopped;
    stream.getTracks().forEach((t) => t.stop());
  }
  const mp4 = type.startsWith("video/mp4");
  return new File(parts, `inko-story.${mp4 ? "mp4" : "webm"}`, { type: mp4 ? "video/mp4" : "video/webm" });
}

/**
 * Opens a phone's share sheet with the video, or saves it.
 *
 * @returns false if it was saved to the device instead of shared
 */
export async function shareVideo(video: File, text: string): Promise<boolean> {
  if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [video], text })) {
    try {
      await navigator.share({ files: [video], text });
      return true;
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return true;
      // Recording took too long after the tap for this browser, so it's saved instead.
    }
  }
  const link = document.createElement("a");
  link.href = URL.createObjectURL(video);
  link.download = video.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
  return false;
}

/** The feed's storage takes only JPEG. */
export async function forFeed({ uri }: SharePicture): Promise<string> {
  const image = new Image();
  image.src = uri;
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  canvas.getContext("2d")!.drawImage(image, 0, 0);
  return canvas.toDataURL("image/jpeg", 0.9);
}
