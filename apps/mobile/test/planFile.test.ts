import { strToU8, zipSync } from "fflate";
import { PDFDocument } from "pdf-lib";
import { expect, it } from "vitest";
import { checkPlanFile, planFileType, sizeText, wrongKind, type PlanFileType } from "../src/lib/planFile";

async function pdf(pages: number) {
  const doc = await PDFDocument.create();
  for (let i = 0; i < pages; i++) doc.addPage();
  return new Blob([(await doc.save()) as Uint8Array<ArrayBuffer>]);
}
const problem = async (file: Blob, type: PlanFileType = "pdf") => {
  const check = await checkPlanFile(file, type);
  return check.ok ? null : check.problem;
};

it("lets a PDF through up to the page limit, and says how long it is", async () => {
  expect(await checkPlanFile(await pdf(10), "pdf")).toMatchObject({ ok: true, pages: 10 });
  expect(await problem(await pdf(11))).toContain("11 pages");
});

it("stops a file that's too big, whatever kind it is", async () => {
  const big = new Blob([new Uint8Array(10 * 1024 * 1024 + 1)]);
  expect(await problem(big)).toContain("10 MB");
  expect(await problem(big, "jpg")).toContain("10 MB");
});

it("stops an empty or broken file", async () => {
  expect(await problem(new Blob([]))).toContain("empty");
  expect(await problem(new Blob(["not a pdf"]))).toContain("couldn't open");
  expect(await problem(new Blob([]), "jpg")).toContain("Nothing was sent");
});

it("counts a photo as one page", async () => {
  expect(await checkPlanFile(new Blob(["photo"]), "jpg")).toEqual({ ok: true, pages: 1, size: 5 });
});

it("writes sizes people can read", () => {
  expect([sizeText(2000), sizeText(2.44 * 1024 * 1024)]).toEqual(["under 0.1 MB", "2.4 MB"]);
});

const word = (body: string, extra: Record<string, string> = {}) =>
  new Blob([zipSync({ "word/document.xml": strToU8(`<w:document><w:body>${body}</w:body></w:document>`), ...Object.fromEntries(Object.entries(extra).map(([k, v]) => [k, strToU8(v)])) }) as Uint8Array<ArrayBuffer>]);
const line = (text: string) => `<w:p><w:r><w:t xml:space="preserve">${text}</w:t></w:r></w:p>`;
const PAGE_BREAK = '<w:p><w:r><w:br w:type="page"/></w:r></w:p>';

it("estimates the pages of a Word file from whichever sign is largest", async () => {
  const pages = async (file: Blob) => {
    const check = await checkPlanFile(file, "docx");
    return check.ok ? check.pages : check.problem;
  };
  expect(await pages(word(line("Bench 4 x 8")))).toBe(1);
  expect(await pages(word(line("Bench") + PAGE_BREAK + line("Squat")))).toBe(2);
  expect(await pages(word(line("Bench"), { "docProps/app.xml": "<Properties><Pages>4</Pages></Properties>" }))).toBe(4);
  expect(await pages(word(line("a".repeat(100)).repeat(90)))).toBe(3);
  // A row of a table is one line, however many cells it has.
  expect(await pages(word(`<w:tbl>${`<w:tr>${line("x").repeat(6)}</w:tr>`.repeat(30)}</w:tbl>`))).toBe(1);
  expect(await pages(word("<w:drawing/>".repeat(6)))).toBe(3);
  expect(await pages(word(PAGE_BREAK.repeat(10)))).toContain("about 11 pages");
});

it("stops a Word file that's broken, or a ZIP of something else", async () => {
  expect(await problem(new Blob(["not word"]), "docx")).toContain("couldn't open");
  expect(await problem(new Blob([new Uint8Array([0x50, 0x4b, 3, 4, 9, 9])]), "docx")).toContain("couldn't open");
  expect(await problem(new Blob([zipSync({ "xl/workbook.xml": strToU8("<x/>") }) as Uint8Array<ArrayBuffer>]), "docx")).toContain("couldn't open");
});

it("knows what a dropped file is, even without its type", () => {
  expect(planFileType("Plan.PDF")).toBe("pdf");
  expect(planFileType("plan.docx")).toBe("docx");
  expect(planFileType("page.png", "image/png")).toBe("jpg");
  expect(planFileType("plan.doc", "application/msword")).toBeNull();
  expect(planFileType("plan.xlsx")).toBeNull();
  expect(wrongKind("plan.doc")).toContain("Save it as .docx");
  expect(wrongKind("plan.xlsx")).toContain("Word files (.docx)");
});
