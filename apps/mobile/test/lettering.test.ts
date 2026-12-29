import { describe, expect, it } from "vitest";
import { FONT_SIZES, FONT_STYLES, fontOf, INKO_LETTERING, parseLettering, sized, weightFor } from "../src/lib/lettering";

describe("font style", () => {
  it("leaves Inko's own weights as they were", () => {
    expect([undefined, "400", "600", "700", "800", "bold", "normal"].map((w) => weightFor(w, "normal"))).toEqual([500, 500, 600, 700, 800, 700, 500]);
  });

  it("keeps headings heavier than the text around them", () => {
    for (const { id } of FONT_STYLES) expect(weightFor("700", id)).toBeGreaterThan(weightFor(undefined, id));
  });
});

describe("font size", () => {
  it("changes nothing at normal", () => {
    for (const n of [11, 15, 24, 52]) expect(sized(n, "normal")).toBe(n);
  });

  it("grows words more than the big numbers, which must still fit", () => {
    expect(sized(15, "largest")).toBeCloseTo(18);
    expect(sized(52, "largest") / 52).toBeLessThan(1.16);
  });

  it("never makes small words too small to read, and keeps the order of sizes", () => {
    expect(sized(11, "small")).toBe(11);
    expect(sized(13, "small")).toBeGreaterThanOrEqual(11);
    for (const { id } of FONT_SIZES) for (let n = 11; n < 60; n++) expect(sized(n + 1, id)).toBeGreaterThanOrEqual(sized(n, id));
  });
});

describe("Indian scripts", () => {
  it("never use a font without their letters", () => {
    expect(fontOf("Bench press", "lora")).toBe("lora");
    expect(fontOf("शाबाश! Workout पूरा हुआ", "lora")).toBe("noto");
    expect(fontOf("Set 2 పూర్తయింది", "inter")).toBe("telugu");
    for (const word of ["தமிழ்", "ಕನ್ನಡ", "മലയാളം", "বাংলা", "ગુજરાતી", "ਪੰਜਾਬੀ", "ଓଡ଼ିଆ"]) expect(fontOf(word, "poppins"), word).toBe("noto");
  });
});

describe("saved lettering", () => {
  it("comes back, and anything broken becomes Inko's own", () => {
    const mine = { font: "inter", style: "bold", size: "large" };
    expect(parseLettering(JSON.stringify(mine))).toEqual(mine);
    for (const bad of [null, undefined, "", "x", "null", "7", '{"font":"comic"}']) expect(parseLettering(bad), String(bad)).toEqual(INKO_LETTERING);
    expect(parseLettering('{"font":"lora","size":"huge"}')).toEqual({ ...INKO_LETTERING, font: "lora" });
  });
});
