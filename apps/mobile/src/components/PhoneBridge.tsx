/**
 * Lets the showcase page (`/about`) drive the phone beside it: play a step of the
 * guide, or leave the phone to the visitor. It tells the
 * page which screen is showing, whether a tip is up, and when someone touches it. Does nothing outside that phone.
 */
import { usePathname, useRouter, type Href } from "expo-router";
import { useEffect, useRef } from "react";
import { hideTips, useDemo } from "../lib/demoMode";
import { playStep, showPlayedTip } from "../lib/demoPlay";
import { isEmbedded } from "../lib/embed";
import { readToPhone, type FromPhone, type PlayStep } from "../lib/phoneBridge";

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
  /** The step played last, or null once a person has used the phone. */
  const played = useRef<PlayStep | null>(null);
  /** The page a played step is opening, whose tip still has to come. */
  const opening = useRef<string | null>(null);
  const at = useRef(path);
  at.current = path;
  const showTip = () => {
    if (opening.current !== at.current || !played.current) return;
    opening.current = null;
    showPlayedTip(played.current);
  };
  useEffect(showTip, [path]);

  useEffect(() => tell({ from: "inko-phone", event: "state", path, tips }), [path, tips]);

  useEffect(() => {
    let last = 0;
    const onTouch = () => {
      played.current = opening.current = null;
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
      if (ask.action === "play") {
        if (ask.step === played.current) return;
        const page = playStep(ask.step, played.current);
        played.current = ask.step;
        // Tabs are gone back to, so playing up and down doesn't pile up pages.
        if (page === "/" || page === "/progress") router.dismissTo(page);
        else if (page !== "/workout") router.replace(page as Href);
        else router.navigate(page);
        opening.current = page.split("?")[0]!;
        showTip(); // The page may be open already.
        return;
      }
      played.current = opening.current = null;
      hideTips();
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [router]);

  return null;
}
