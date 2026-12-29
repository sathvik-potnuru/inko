/**
 * Lets the showcase page (`/about`) drive the phone beside it: open a page, start
 * Push 1, open the guide or start over. It tells the page which screen is showing,
 * so the page's buttons match. Does nothing outside that phone.
 */
import { usePathname, useRouter } from "expo-router";
import { useEffect, useRef } from "react";
import { resetDemo } from "../lib/demo";
import { useDemo } from "../lib/demoMode";
import { isEmbedded } from "../lib/embed";
import { readToPhone, type FromPhone } from "../lib/phoneBridge";
import { useOpenWorkout } from "../lib/useStartWorkout";
import { useStore } from "../store";

export function PhoneBridge() {
  return isEmbedded() ? <Bridge /> : null;
}

function Bridge() {
  const router = useRouter();
  const path = usePathname();
  const openWorkout = useOpenWorkout();
  // The listener stays the same while these change.
  const latest = useRef({ path, openWorkout });
  latest.current = { path, openWorkout };

  useEffect(() => {
    const said: FromPhone = { from: "inko-phone", path };
    window.parent.postMessage(said, window.location.origin);
  }, [path]);

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      // Only the page around the phone, on our own website.
      if (e.source !== window.parent || e.origin !== window.location.origin) return;
      const ask = readToPhone(e.data);
      if (!ask) return;
      // The list of the guide's steps opens for "guide", and closes for anything else.
      useDemo.setState({ list: ask.action === "guide" });
      if (ask.action === "open") router.navigate(ask.page);
      else if (ask.action === "reset") {
        router.dismissTo("/");
        resetDemo();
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
