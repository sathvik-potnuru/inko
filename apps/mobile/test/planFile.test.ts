import { PDFDocument } from "pdf-lib";
import { expect, it } from "vitest";
import { checkPlanFile, sizeText } from "../src/lib/planFile";

async function pdf(pages: number) {
  const doc = await PDFDocument.create();
  for (let i = 0; i < pages; i++) doc.addPage();
  return new Blob([(await doc.save()) as Uint8Array<ArrayBuffer>]);
}
const problem = async (file: Blob, type: "jpg" | "pdf" = "pdf") => {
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
