import { beforeEach, describe, expect, it, vi } from "vitest";
import { maxFor } from "../src/lib/limits";
import { flush, getSyncStatus } from "../src/lib/sync";
import type { Routine } from "../src/lib/types";
import { useStore } from "../src/store";

// These need a phone or an account, so tests use small stand-ins.
let nextId = 0;
vi.mock("../src/lib/id", () => ({ newId: () => `id${++nextId}` }));
vi.mock("react-native", () => ({ AppState: { addEventListener: () => ({ remove() {} }) } }));
type Answer = { error: { message: string; code?: string } | null };
const rpc = vi.hoisted(() => vi.fn<(name: string, args: { p: { id: string; name: string } }) => Promise<Answer>>());
vi.mock("../src/lib/supabase", () => ({ supabase: { rpc }, ensureGuest: async () => "me" }));

const routine = (id: string, name: string): Routine => ({ id, name, notes: "", createdAt: "2026-12-26T10:00:00.000Z", exercises: [] });
const sent = () => rpc.mock.calls.map(([, { p }]) => p.name);
const waiting = () => useStore.getState().syncQueue.map((op) => (op.kind === "profile" ? "profile" : op.id));

beforeEach(() => {
  vi.useFakeTimers();
  rpc.mockReset().mockResolvedValue({ error: null });
  useStore.getState().resetAll();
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
