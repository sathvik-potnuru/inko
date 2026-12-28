import { beforeEach, expect, it, vi } from "vitest";

const rpc = vi.hoisted(() => vi.fn());
vi.mock("../src/lib/photos", () => ({ photoUri: (p: string) => p }));
vi.mock("../src/lib/supabase", () => ({ supabase: { rpc }, ensureLogin: async () => ({ userId: "me", token: "t" }), SignedOut: class extends Error {} }));
vi.mock("../src/lib/sync", () => ({ flush: async () => {} }));
vi.mock("react-native", () => ({ Platform: { OS: "web" }, Share: {} }));
const { cleanCode, forgetSpaces, joinSpace, loadSpaces, showCode, useSpaces } = await import("../src/lib/spaces");

beforeEach(() => {
  rpc.mockReset();
  forgetSpaces();
});

it("shows codes in groups and reads them back", () => {
  expect(showCode("A1B2C3D4E5F6")).toBe("A1B2-C3D4-E5F6");
  expect(showCode("A1B2")).toBe("A1B2");
  expect(cleanCode(" a1b2-c3d4 e5f6xyz")).toBe("A1B2C3D4E5F6");
});

it("says what went wrong in plain words", async () => {
  rpc.mockResolvedValue({ data: null, error: { message: "wrong_code", code: "P0001" } });
  await expect(joinSpace("X", true)).rejects.toThrow("doesn't match a space");
  rpc.mockResolvedValue({ data: null, error: { message: "Failed to fetch" } });
  await expect(joinSpace("X", true)).rejects.toThrow("Check your internet");
});

it("drops an answer that was for the last person", async () => {
  let answer!: (x: unknown) => void;
  rpc.mockReturnValue(new Promise((r) => (answer = r)));
  const loading = loadSpaces();
  await vi.waitFor(() => expect(rpc).toHaveBeenCalled());
  forgetSpaces();
  answer({ data: [{ id: "old" }], error: null });
  await loading;
  expect(useSpaces.getState().list).toBeNull();
});
