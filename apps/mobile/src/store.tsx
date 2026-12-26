import AsyncStorage from "@react-native-async-storage/async-storage";
import { dayOf, EMPTY_TRACKER, type ChangeResult, type CommandInfo, type Problem, type TrackerState } from "@inko/shared";
import * as Haptics from "expo-haptics";
import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AppState, Platform } from "react-native";

const KEY = "inko.tracker.v1";

const PROBLEM_TEXT: Record<Problem, string> = {
  nothing_to_undo: "Nothing to undo.",
  nothing_to_fix: "No set to fix today.",
  nothing_to_repeat: "Log a set first, then repeat it.",
  lower_total: "You've already logged more than that.",
};

export interface Message {
  text: string;
  canUndo: boolean;
}

type Change = (state: TrackerState, command: CommandInfo) => ChangeResult | TrackerState;

interface Store {
  state: TrackerState;
  today: string;
  message: Message | null;
  dismissMessage: () => void;
  /** Makes one change and says so. `text` is left out for silent changes. */
  change: (fn: Change, text?: string, canUndo?: boolean) => void;
  deleteEverything: () => void;
}

type Load = "loading" | "ready" | "failed";

const StoreContext = createContext<Store | null>(null);

export function useStore(): Store {
  const store = use(StoreContext);
  if (!store) throw new Error("useStore needs StoreProvider above it");
  return store;
}

/** A v4 UUID. It only has to be unique, so Math.random is good enough. */
function newId(): string {
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16);
    return (c === "x" ? r : (r & 3) | 8).toString(16);
  });
}

function read(saved: string | null): TrackerState {
  if (saved === null) return EMPTY_TRACKER;
  const parsed = JSON.parse(saved) as TrackerState;
  if (parsed.version !== 1 || !Array.isArray(parsed.sets)) throw new Error("Unknown save format");
  return parsed;
}

/**
 * Holds the log and saves it on this device after every change.
 *
 * `fallback` shows while loading, and if loading fails. In that case nothing is
 * written, so a log we couldn't read is never replaced by an empty one.
 */
export function StoreProvider({ children, fallback }: { children: ReactNode; fallback: (load: Load) => ReactNode }) {
  const [state, setState] = useState(EMPTY_TRACKER);
  const [load, setLoad] = useState<Load>("loading");
  const [message, setMessage] = useState<Message | null>(null);
  const [today, setToday] = useState(() => dayOf(new Date()));
  // The newest state, so two quick taps build on each other.
  const current = useRef(state);
  // Saves run one after another, so an older one can't finish last.
  const saving = useRef(Promise.resolve());

  useEffect(() => {
    AsyncStorage.getItem(KEY).then((saved) => {
      current.current = read(saved);
      setState(current.current);
      setLoad("ready");
    }).catch(() => setLoad("failed"));
  }, []);

  // The app can stay open overnight, so "today" has to move on by itself.
  useEffect(() => {
    const refresh = () => setToday(dayOf(new Date()));
    const timer = setInterval(refresh, 60_000);
    const listener = AppState.addEventListener("change", refresh);
    return () => {
      clearInterval(timer);
      listener.remove();
    };
  }, []);

  const save = useCallback((next: TrackerState) => {
    current.current = next;
    setState(next);
    saving.current = saving.current
      .then(() => AsyncStorage.setItem(KEY, JSON.stringify(next)))
      .catch(() => setMessage({ text: "Couldn't save on this device. Free up some space.", canUndo: false }));
  }, []);

  const change = useCallback<Store["change"]>((fn, text, canUndo = true) => {
    const now = new Date();
    setToday(dayOf(now));
    const result = fn(current.current, { id: newId(), now });
    const { state: next, problem } = "problem" in result ? result : { state: result, problem: null };
    if (problem) return setMessage({ text: PROBLEM_TEXT[problem], canUndo: false });
    if (next === current.current) return;
    if (Platform.OS !== "web") void Haptics.selectionAsync();
    // The message goes first, so that a failed save can replace it.
    if (text) setMessage({ text, canUndo });
    save(next);
  }, [save]);

  const store = useMemo<Store>(() => ({
    state,
    today,
    message,
    dismissMessage: () => setMessage(null),
    change,
    deleteEverything: () => {
      setMessage(null);
      save(EMPTY_TRACKER);
    },
  }), [state, today, message, change, save]);

  if (load !== "ready") return fallback(load);
  return <StoreContext value={store}>{children}</StoreContext>;
}
