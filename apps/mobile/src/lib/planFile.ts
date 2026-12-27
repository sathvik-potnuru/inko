/// <reference path="./pdf-lib.d.ts" />
/**
 * Looks at a plan on the phone before it's sent. Sarvam charges for every page,
 * so a long document chosen by mistake must never leave the phone. The server
 * checks the same limits again, because it can't trust the app.
 */
import { MAX_PLAN_MB, MAX_PLAN_PAGES } from "@inko/shared";

const MB = 1024 * 1024;

export type PlanFileCheck = { ok: true; pages: number; size: number } | { ok: false; problem: string };

const NOT_SENT = "Nothing was sent, and it didn't use up an upload.";
const refuse = (why: string): PlanFileCheck => ({ ok: false, problem: `${why} ${NOT_SENT}` });

/** "2.4 MB", or "under 0.1 MB" for a small one. */
export const sizeText = (bytes: number) => (bytes < MB / 10 ? "under 0.1 MB" : `${(bytes / MB).toFixed(1)} MB`);

/** The size alone, before the file is opened. A huge one could freeze the phone. */
export const tooBig = (size: number) =>
  size > MAX_PLAN_MB * MB ? refuse(`That file is ${sizeText(size)}. Inko reads files up to ${MAX_PLAN_MB} MB.`) : null;

export async function checkPlanFile(file: Blob, type: "jpg" | "pdf"): Promise<PlanFileCheck> {
  if (file.size === 0) return refuse("That file is empty.");
  const big = tooBig(file.size);
  if (big) return big;
  if (type === "jpg") return { ok: true, pages: 1, size: file.size };

  // Loaded only when someone chooses a PDF, so it doesn't slow down opening the app.
  // This is the build with everything inside. Expo's bundler breaks the usual one.
  const lib = await import("pdf-lib/dist/pdf-lib.min.js");
  const { PDFDocument } = lib.PDFDocument ? lib : lib.default;
  const pages = await file
    .arrayBuffer()
    .then((bytes) => PDFDocument.load(bytes, { updateMetadata: false }))
    .then((pdf) => pdf.getPageCount())
    .catch(() => 0);
  if (pages === 0) return refuse("Inko couldn't open that PDF. It may be damaged or have a password.");
  if (pages > MAX_PLAN_PAGES) return refuse(`That PDF has ${pages} pages. Inko reads up to ${MAX_PLAN_PAGES}, so choose only the pages with your plan.`);
  return { ok: true, pages, size: file.size };
}
