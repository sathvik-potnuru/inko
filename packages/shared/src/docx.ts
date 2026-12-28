/**
 * Looks inside a Word file, to know about how long it is before it's sent to be
 * read. A .docx is a ZIP of XML and has no fixed pages: Word works them out when
 * it opens the file. So this is an estimate, and it takes the largest sign it finds.
 *
 * Imported as "@inko/shared/docx", so the ZIP code loads only when it's needed.
 */
import { strFromU8, unzipSync } from "fflate";

const BODY = "word/document.xml";
const FACTS = "docProps/app.xml";
/** The text of ten pages is far below this. More is damaged, or made to fill the memory. */
const MAX_XML = 8 * 1024 * 1024;

/** Full pages of small, tight text, so an ordinary page isn't counted as two. */
const LETTERS_PER_PAGE = 3500;
const LINES_PER_PAGE = 60;
/** Pictures of pages are often pasted into a file, and each can fill one. */
const PICTURES_PER_PAGE = 2;

const count = (xml: string, tag: RegExp) => xml.match(tag)?.length ?? 0;

/** True for any ZIP, which a .docx is. Whether it's really a Word file is known after opening it. */
export const isZip = (bytes: Uint8Array) => bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 3 && bytes[3] === 4;

/** @returns about how many pages it has, or 0 if it isn't a Word file that can be opened */
export function docxPages(bytes: Uint8Array): number {
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(bytes, { filter: ({ name, originalSize }) => (name === BODY || name === FACTS) && originalSize <= MAX_XML });
  } catch {
    return 0;
  }
  if (!files[BODY]) return 0;
  const body = strFromU8(files[BODY]);
  if (!body.includes("<w:body")) return 0;

  const saved = Number(files[FACTS] ? strFromU8(files[FACTS]).match(/<Pages>(\d+)<\/Pages>/)?.[1] : 0) || 0;
  const breaks = Math.max(count(body, /<w:lastRenderedPageBreak\b/g), count(body, /<w:br\b[^>]*w:type="page"/g));
  const letters = (body.match(/<w:t(?: [^>]*)?>[^<]*/g) ?? []).reduce((n, t) => n + t.length - t.indexOf(">") - 1, 0);
  // The cells of a row are side by side, so a row is one line.
  const lines = count(body, /<w:tr\b/g) + count(body.replace(/<w:tbl>[\s\S]*?<\/w:tbl>/g, ""), /<w:p[ >]/g);
  const pictures = count(body, /<(?:w:drawing|w:pict)\b/g);
  return Math.max(1, saved, breaks + 1, Math.ceil(letters / LETTERS_PER_PAGE), Math.ceil(lines / LINES_PER_PAGE), Math.ceil(pictures / PICTURES_PER_PAGE));
}
