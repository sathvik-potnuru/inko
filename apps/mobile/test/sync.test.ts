import { beforeEach, describe, expect, it, vi } from "vitest";
import { maxFor } from "../src/lib/limits";
import { SignedOut } from "../src/lib/supabase";
import { flush, getSyncStatus, uploadAll, withSyncPaused } from "../src/lib/sync";
import type { Routine } from "../src/lib/types";
import { useStore } from "../src/store";

// These need a phone or an account, so tests use small stand-ins.
let nextId = 0;
vi.mock("../src/lib/id", () => ({ newId: () => `id${++nextId}` }));
vi.mock("react-native", () => ({ AppState: { addEventListener: () => ({ remove() {} }) } }));
type Answer = { error: { message: string; code?: string } | null };
const rpc = vi.hoisted(() => vi.fn<(name: string, args: { p: { id: string; name: string } }) => Promise<Answer>>());
const ensureLogin = vi.hoisted(() => vi.fn());
const from = vi.hoisted(() => vi.fn());
vi.mock("../src/lib/photos", () => ({ photoUri: (p: string) => p }));
vi.mock("../src/lib/supabase", () => ({ supabase: { rpc, from }, ensureLogin, SignedOut: class SignedOut extends Error {} }));

const routine = (id: string, name: string): Routine => ({ id, name, notes: "", createdAt: "2026-12-26T10:00:00.000Z", exercises: [] });
const sent = () => rpc.mock.calls.map(([, { p }]) => p.name);
const waiting = () => useStore.getState().syncQueue.map((op) => (op.kind === "profile" ? "profile" : op.id));

beforeEach(() => {
  vi.useFakeTimers();
  rpc.mockReset().mockResolvedValue({ error: null });
  ensureLogin.mockReset().mockResolvedValue({ userId: "me", token: "t" });
  useStore.getState().resetAll();
  // Someone who finished the welcome screen.
  useStore.setState((s) => ({ profile: { ...s.profile, name: "Asha" } }));
});

describe("syncing", () => {
  it("sends a thing again if it changed while it was being sent", async () => {
    const { addRoutines } = useStore.getState();
    addRoutines([routine("r1", "Old name")]);
    rpc.mockImplementationOnce(async () => {
      addRoutines([routine("r1", "New name")]);
      return { error: null };
    });
    await flush();
    await vi.waitFor(() => expect(waiting()).toEqual([]));
    expect(sent()).toEqual(["Old name", "New name"]);
  });

  it("sends the rest when Supabase refuses one, and keeps that one", async () => {
    useStore.getState().addRoutines([routine("bad", "Bad"), routine("good", "Good")]);
    rpc.mockImplementation(async (_, { p }) => ({ error: p.id === "bad" ? { message: "too high", code: "23514" } : null }));
    await flush();
    expect(sent()).toEqual(["Bad", "Good"]);
    expect(waiting()).toEqual(["bad"]);
    expect(getSyncStatus()).toEqual({ state: "waiting", error: "too high" });
  });

  it("stops at the first failure without a connection", async () => {
    useStore.getState().addRoutines([routine("a", "A"), routine("b", "B")]);
    rpc.mockResolvedValue({ error: { message: "Failed to fetch", code: "" } });
    await flush();
    expect(sent()).toEqual(["A"]);
    expect(waiting()).toEqual(["a", "b"]);
  });

  it("sends a day's numbers, deletes an emptied day, and doesn't block the rest if the table is missing", async () => {
    let error: Answer["error"] = null;
    const upsert = vi.fn(async (_row: object) => ({ error }));
    const eq = vi.fn();
    const deleting: any = { eq: (...args: unknown[]) => (eq(...args), deleting), then: (done: (a: Answer) => void) => done({ error }) };
    from.mockImplementation(() => ({ upsert, delete: () => deleting }));

    useStore.getState().logDay("2026-12-28", { weightKg: 64.5 });
    await flush();
    expect(upsert.mock.calls[0]![0]).toMatchObject({ user_id: "me", day: "2026-12-28", weight_kg: 64.5, protein_g: null });
    useStore.getState().logDay("2026-12-28", { weightKg: null });
    await flush();
    expect(eq.mock.calls).toEqual([["user_id", "me"], ["day", "2026-12-28"]]);
    expect(waiting()).toEqual([]);

    error = { message: "no table", code: "PGRST205" };
    useStore.getState().logDay("2026-12-28", { waterMl: 250 });
    useStore.getState().addRoutines([routine("a", "A")]);
    await flush();
    expect(sent()).toEqual(["A"]);
    expect(waiting()).toEqual(["2026-12-28"]);
  });

  it("doesn't make a guest before the welcome screen is done", async () => {
    useStore.getState().resetAll();
    useStore.getState().addRoutines([routine("sample", "Push 1")]);
    await flush();
    expect(ensureLogin).not.toHaveBeenCalled();
    expect(waiting()).toEqual(["sample"]);
  });

  it("keeps changes and says so when the account has to sign in again", async () => {
    useStore.getState().addRoutines([routine("a", "A")]);
    ensureLogin.mockRejectedValue(new SignedOut());
    await flush();
    expect(getSyncStatus()).toEqual({ state: "signed_out" });
    expect(waiting()).toEqual(["a"]);
  });

  it("sends nothing while the person is being changed", async () => {
    useStore.getState().addRoutines([routine("a", "A")]);
    await withSyncPaused(async () => {
      await flush();
      expect(sent()).toEqual([]);
      useStore.setState({ syncQueue: [] });
    });
    await vi.waitFor(() => expect(getSyncStatus()).toEqual({ state: "synced" }));
    expect(sent()).toEqual([]);
  });

  it("says whether everything was uploaded", async () => {
    useStore.getState().addRoutines([routine("a", "A")]);
    rpc.mockResolvedValueOnce({ error: { message: "Failed to fetch" } });
    rpc.mockResolvedValueOnce({ error: { message: "Failed to fetch" } });
    rpc.mockResolvedValueOnce({ error: { message: "Failed to fetch" } });
    expect(await uploadAll()).toBe(false);
    expect(await uploadAll()).toBe(true);
  });
});

it("gives a finished workout a name when the box was cleared", () => {
  const store = useStore.getState();
  store.startWorkout();
  store.addExercises(["flat_barbell_bench"]);
  const row = useStore.getState().active!.exercises[0]!;
  store.updateSet(row.id, row.sets[0]!.id, { weightKg: 60, reps: 8 });
  store.toggleSetDone(row.id, row.sets[0]!.id);
  store.updateActive({ name: "  " });
  store.finishWorkout();
  expect(useStore.getState().workouts[0]!.name).toMatch(/^(Morning|Afternoon|Evening) workout$/);
});

it("limits numbers to what Supabase accepts, in either unit", () => {
  expect(maxFor("weight", "kg")).toBe(600);
  expect(maxFor("weight", "lb")).toBe(1322);
  expect(maxFor("reps", "kg")).toBe(500);
});
