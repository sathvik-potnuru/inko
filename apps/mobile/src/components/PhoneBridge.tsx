/**
 * Lets the showcase page (`/about`) drive the phone beside it: open a page, start
 * Push 1, open the guide, turn its tips on or off, or start over. It tells the
 * page which screen is showing, whether a tip is up, and when someone touches the
 * phone. Does nothing outside that phone.
 */
import { usePathname, useRouter } from "expo-router";
import { useEffect, useRef } from "react";
import { resetDemo } from "../lib/demo";
import { hideTips, nextTip, useDemo } from "../lib/demoMode";
import { isEmbedded } from "../lib/embed";
import { readToPhone, type FromPhone } from "../lib/phoneBridge";
import { useOpenWorkout } from "../lib/useStartWorkout";
import { useStore } from "../store";

/** Touches closer together than this are told once. */
const TOUCH_EVERY_MS = 1000;

export function PhoneBridge() {
  return isEmbedded() ? <Bridge /> : null;
}

const tell = (said: FromPhone) => window.parent.postMessage(said, window.location.origin);

function Bridge() {
  const router = useRouter();
  const path = usePathname();
  const tips = useDemo((st) => st.showing !== null);
  const openWorkout = useOpenWorkout();
  // The listener stays the same while these change.
  const latest = useRef({ path, openWorkout });
  latest.current = { path, openWorkout };
  /** Guide mode, as the page last chose. It starts off; Try it myself keeps tips away, also after starting over. */
  const guided = useRef(false);

  useEffect(() => tell({ from: "inko-phone", event: "state", path, tips }), [path, tips]);

  useEffect(() => {
    let last = 0;
    const onTouch = () => {
      if (Date.now() - last < TOUCH_EVERY_MS) return;
      last = Date.now();
      tell({ from: "inko-phone", event: "touch" });
    };
    window.addEventListener("pointerdown", onTouch, true);
    return () => window.removeEventListener("pointerdown", onTouch, true);
  }, []);

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      // Only the page around the phone, on our own website.
      if (e.source !== window.parent || e.origin !== window.location.origin) return;
      const ask = readToPhone(e.data);
      if (!ask) return;
      // The list of the guide's steps opens for "guide", and closes for anything else.
      useDemo.setState({ list: ask.action === "guide" });
      if (ask.action === "open") router.navigate(ask.page);
      else if (ask.action === "tips") {
        guided.current = ask.on;
        if (!ask.on) hideTips();
        else if (useDemo.getState().showing === null) nextTip();
      } else if (ask.action === "reset") {
        router.dismissTo("/");
        resetDemo();
        if (!guided.current) hideTips();
      } else if (ask.action === "workout") {
        const { active, routines } = useStore.getState();
        if (active && latest.current.path === "/workout") return;
        latest.current.openWorkout({ routineId: routines.find((r) => r.name === "Push 1")?.id });
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [router]);

  return null;
}
