import { describe, expect, it } from "vitest";
import { bodyTrend, clean, dayFrom, dayFromRow, emptyDay, isEmptyDay, joinDays, showWater, withDay } from "../src/lib/dayLog";

const day = (id: string, patch = {}) => ({ ...emptyDay(id), ...patch });

describe("one day's numbers", () => {
  it("adds, changes and removes, newest first, and an empty day goes away", () => {
    let days = withDay([], "2026-12-27", { weightKg: 64 });
    days = withDay(days, "2026-12-28", { proteinG: 90 });
    days = withDay(days, "2026-12-28", { waterMl: 500 });
    expect(days).toEqual([day("2026-12-28", { proteinG: 90, waterMl: 500 }), day("2026-12-27", { weightKg: 64 })]);
    expect(withDay(days, "2026-12-27", { weightKg: null })).toHaveLength(1);
  });

  it("never keeps a number the database would refuse", () => {
    expect(clean("weightKg", 6)).toBeNull(); // The "6" while typing 64.
    expect(clean("weightKg", 64.126)).toBe(64.13);
    expect(clean("waterMl", 20_250)).toBeNull();
    expect(clean("fatPercent", 0)).toBeNull();
    expect(clean("proteinG", 0)).toBe(0);
    expect(clean("proteinG", Number.NaN)).toBeNull();
  });

  it("reads decimals that Supabase sends as text", () => {
    expect(dayFromRow({ day: "2026-12-28", weight_kg: "64.50", protein_g: 90 })).toEqual(day("2026-12-28", { weightKg: 64.5, proteinG: 90 }));
    expect(isEmptyDay(dayFromRow({ day: "2026-12-28" }))).toBe(true);
  });

  it("moves over months and years", () => {
    expect(dayFrom("2027-01-01", -1)).toBe("2026-12-31");
    expect(dayFrom("2026-02-28", 1)).toBe("2026-03-01");
  });

  it("shows water in ml, then litres", () => expect([showWater(0), showWater(750), showWater(1250)]).toEqual(["0 ml", "750 ml", "1.25 L"]));
});

it("joins an account and a phone, and the account's numbers stay", () => {
  const cloud = [day("2026-12-28", { weightKg: 64 })];
  const phone = [day("2026-12-28", { weightKg: 70, proteinG: 90 }), day("2026-12-26", { waterMl: 500 }), day("2026-12-28")];
  const { days, changed } = joinDays(cloud, phone);
  expect(days).toEqual([day("2026-12-28", { weightKg: 64, proteinG: 90 }), day("2026-12-26", { waterMl: 500 })]);
  expect(changed).toEqual(["2026-12-28", "2026-12-26"]);
  expect(joinDays(cloud, cloud)).toEqual({ days: cloud, changed: [] });
});

it("shows how one measurement changed, oldest first", () => {
  const now = new Date(2026, 11, 28, 12);
  const days = [day("2026-12-28", { weightKg: 63 }), day("2026-12-20", { proteinG: 90 }), day("2026-12-01", { weightKg: 65 }), day("2026-01-01", { weightKg: 80 })];
  expect(bodyTrend(days, "weightKg", 90, now)).toEqual({ latest: 63, day: "2026-12-28", change: -2, points: [65, 63] });
  expect(bodyTrend(days.slice(3), "weightKg", 90, now)).toEqual({ latest: 80, day: "2026-01-01", change: null, points: [80] });
  expect(bodyTrend(days, "waistCm", 90, now)).toBeNull();
});
