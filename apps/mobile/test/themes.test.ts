/** Every theme must be readable in the gym, whatever colours someone picks. */
import { describe, expect, it } from "vitest";
import { buildTheme, contrast, darkMuscles, fromHsv, inkOn, INKO_LOOKS, lookName, parseHex, parseLooks, presetsFor, SWATCHES, themeFor, toHsv, type BuiltTheme, type Picks, type Scheme } from "../src/lib/themes";

const SCHEMES: Scheme[] = ["light", "dark"];

/** Everything that's hard to read in a theme, as words, so a failure says what's wrong. */
function problems({ colors: c, muscles }: BuiltTheme): string[] {
  const pairs: [string, string, string, number][] = [
    ["text on the page", c.text, c.bg, 7],
    ["text on a raised card", c.text, c.cardRaised, 4.5],
    ["muted text on the page", c.textMuted, c.bg, 4.5],
    ["muted text on a raised card", c.textMuted, c.cardRaised, 4.5],
    ["faint text on the page", c.textFaint, c.bg, 4.5],
    ["accent on the page", c.accent, c.bg, 4.5],
    ["accent on a card", c.accent, c.card, 4.5],
    ["words on the accent", c.onAccent, c.accent, 4.5],
    ["done on a card", c.success, c.card, 4.5],
    ["the tick on done", c.onSuccess, c.success, 4.5],
    ["danger on a card", c.danger, c.card, 4.5],
    ["words on danger", c.onDanger, c.danger, 4.5],
    ["warm-up on a card", c.warmup, c.card, 4.5],
    ["drop set on a card", c.drop, c.card, 4.5],
    ...Object.entries(muscles).map(([id, hex]): [string, string, string, number] => [`${id} on a card`, hex, c.card, 4.5]),
  ];
  return pairs.filter(([, a, b, least]) => contrast(a, b) < least).map(([what, a, b]) => `${what}: ${contrast(a, b).toFixed(2)}`);
}

describe("ready-made themes", () => {
  it.each(SCHEMES.flatMap((scheme) => presetsFor(scheme).map((p) => [scheme, p.id] as const)))("%s %s is easy to read", (scheme, id) => {
    expect(problems(themeFor(scheme, id))).toEqual([]);
  });

  it("keeps the authors' background and text", () => {
    for (const scheme of SCHEMES) {
      for (const p of presetsFor(scheme)) {
        const { adjusted } = themeFor(scheme, p.id);
        expect(adjusted, `${scheme} ${p.id}`).not.toContain("bg");
        expect(adjusted, `${scheme} ${p.id}`).not.toContain("text");
      }
    }
  });

  it("shows Inko where a theme has no light version", () => {
    expect(presetsFor("light").map((p) => p.id)).not.toContain("tokyo");
    expect(themeFor("light", "tokyo")).toEqual(themeFor("light", "inko"));
    expect(lookName("tokyo", "light")).toBe("Inko");
    expect(lookName("dracula", "light")).toBe("Alucard");
  });
});

describe("your own colours", () => {
  it.each(SCHEMES)("can't be made unreadable in %s", (scheme) => {
    const some = ["#000000", "#FFFFFF", "#808080", "#FF0000", "#00FF00", "#0000FF", "#FFFF00", "#123456"];
    for (const bg of some) for (const text of some) for (const accent of some) {
      const picks: Picks = { bg, text, accent };
      const built = buildTheme(scheme, picks);
      expect(problems(built), JSON.stringify(picks)).toEqual([]);
      // The page saves the colours as Inko changed them, so using those again must change nothing.
      const { bg: b, text: t, accent: a } = built.colors;
      expect(buildTheme(scheme, { bg: b, text: t, accent: a }).adjusted, JSON.stringify(picks)).toEqual([]);
    }
  });

  it("leaves good colours alone and says which weak ones changed", () => {
    expect(buildTheme("dark", { bg: "#1D1D1D", text: "#FFFFFF", accent: "#F2E2C0" }).adjusted).toEqual([]);
    expect(buildTheme("dark", { bg: "#FFFFFF", text: "#FFFFFF", accent: "#F2E2C0" }).adjusted).toEqual(["bg"]);
    expect(buildTheme("light", { bg: "#FFFFFF", text: "#EEEEEE", accent: "#FFFF00" }).adjusted).toEqual(["text", "accent"]);
  });

  it("turns a dark accent into a brighter one of the same hue, not into grey", () => {
    const { accent } = buildTheme("dark", { bg: "#000000", text: "#FFFFFF", accent: "#120A1C" }).colors;
    const [picked, got] = [toHsv("#120A1C"), toHsv(accent)];
    expect(Math.abs(got.h - picked.h)).toBeLessThan(4);
    expect(got.s).toBeGreaterThan(0.5);
  });

  it("offers swatches that need no change", () => {
    for (const scheme of SCHEMES) {
      const { bg, text, accent } = themeFor(scheme, "inko").colors;
      for (const [name, list] of Object.entries(SWATCHES[scheme])) {
        for (const hex of list) expect(buildTheme(scheme, { bg, text, accent, [name]: hex }).adjusted, `${scheme} ${name} ${hex}`).toEqual([]);
      }
    }
  });
});

describe("saved themes", () => {
  it("come back as they were", () => {
    const looks = { light: "nord", dark: { bg: "#1D1D1D", text: "#FFFFFF", accent: "#339CFF" } };
    expect(parseLooks(JSON.stringify(looks))).toEqual(looks);
    // Colours of their own are kept while a ready-made theme is showing.
    const kept = { light: "nord", dark: "dracula", own: { dark: looks.dark } };
    expect(parseLooks(JSON.stringify(kept))).toEqual(kept);
  });

  it.each([null, undefined, "", "not json", "null", "5", '{"dark":"gone"}', '{"dark":{"bg":"red"}}', '{"own":{"dark":"nord"}}', '{"own":7}', '{"dark":{"bg":"#000000","text":7}}'])("open Inko's own when they're broken: %s", (saved) => {
    expect(parseLooks(saved)).toEqual(INKO_LOOKS);
  });
});

describe("colour codes", () => {
  it("reads what people type", () => {
    expect(parseHex(" #abc ")).toBe("#AABBCC");
    expect(parseHex("f2e2c0")).toBe("#F2E2C0");
    for (const bad of ["", "#", "#12", "#12345", "#GGGGGG", "red", "#1234567"]) expect(parseHex(bad), bad).toBeNull();
  });

  it("survives going to the sliders and back", () => {
    for (const hex of [...Object.values(darkMuscles), "#000000", "#FFFFFF", "#808080", "#FF0000", "#00FFFF", "#FF00FF"]) expect(fromHsv(toHsv(hex))).toBe(hex);
  });

  it("puts black on pale colours and white on deep ones", () => {
    expect(inkOn("#F2E2C0")).toBe("#0D0D0F");
    expect(inkOn("#1D5FBF")).toBe("#FFFFFF");
  });
});
