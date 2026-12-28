/**
 * Fills the screen with one page and turns to another on a sideways swipe, so
 * it never gets in the way of scrolling up and down. Everything a swipe does
 * also has a button, for people who can't swipe.
 */
import { useCallback, useEffect, useMemo, useRef, type ReactElement, type ReactNode, type Ref } from "react";
import { Animated, Platform, ScrollView, View, type HostInstance, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollViewInstance } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import { useReducedMotion } from "../lib/platform";

/** Far enough that a tap or a wobble never turns the page. */
const SWIPE_PX = 60;
const TURN_MS = 180;
const EDGE_PX = 20;

export function SwipePages({
  pageKey,
  children,
  onNext,
  onPrevious,
  scrollRef,
  onScroll,
  paddingBottom,
  enabled = true,
}: {
  /** Changes when another page is shown. */
  pageKey: string;
  children: ReactNode;
  /** Swiping to the left. */
  onNext?: () => void;
  onPrevious?: () => void;
  scrollRef: Ref<ScrollViewInstance>;
  onScroll: (e: NativeSyntheticEvent<NativeScrollEvent>) => void;
  paddingBottom: number;
  /** Off while the keypad is open. */
  enabled?: boolean;
}) {
  const turn = useRef({ onNext, onPrevious });
  turn.current = { onNext, onPrevious };

  const end = useCallback((x: number, y: number) => {
    // A slanted drag is someone scrolling.
    if (Math.abs(x) < SWIPE_PX || Math.abs(x) < Math.abs(y) * 1.5) return;
    if (x < 0) turn.current.onNext?.();
    else turn.current.onPrevious?.();
  }, []);

  const calm = useReducedMotion();
  const shown = useRef(new Animated.Value(1)).current;
  const first = useRef(true);
  useEffect(() => {
    if (first.current || calm !== false) {
      first.current = false;
      return;
    }
    shown.setValue(0);
    Animated.timing(shown, { toValue: 1, duration: TURN_MS, useNativeDriver: Platform.OS !== "web" }).start();
  }, [pageKey, calm, shown]);

  return (
    <SwipeArea enabled={enabled} end={end}>
      <ScrollView
        // A new page starts at its top.
        key={pageKey}
        ref={scrollRef}
        style={{ flex: 1 }}
        onScroll={onScroll}
        scrollEventThrottle={16}
        contentContainerStyle={{ flexGrow: 1, paddingBottom }}
        keyboardShouldPersistTaps="handled"
        overScrollMode="never"
      >
        <Animated.View style={{ flexGrow: 1, opacity: shown }}>{children}</Animated.View>
      </ScrollView>
    </SwipeArea>
  );
}

interface SwipeAreaProps {
  children: ReactElement;
  enabled: boolean;
  /** How far the finger moved, right and down. */
  end: (x: number, y: number) => void;
}

function NativeSwipeArea({ children, enabled, end }: SwipeAreaProps) {
  const gesture = useMemo(() => {
    const pan = Gesture.Pan()
      .enabled(enabled)
      .runOnJS(true)
      .activeOffsetX([-20, 20])
      .failOffsetY([-15, 15])
      .onEnd((e) => end(e.translationX, e.translationY));
    return Gesture.Simultaneous(pan, Gesture.Native());
  }, [enabled, end]);
  return <GestureDetector gesture={gesture}>{children}</GestureDetector>;
}

/**
 * The browser takes a drag for scrolling and cancels the gesture library's one.
 * Plain touch events keep coming. Mouse events are for trying the app on a
 * computer. A swipe from the very edge is the phone's own "back".
 */
function WebSwipeArea({ children, enabled, end }: SwipeAreaProps) {
  const ref = useRef<HostInstance>(null);
  useEffect(() => {
    const node = ref.current as unknown as HTMLElement | null;
    if (!node || !enabled) return;
    let start: { x: number; y: number } | null = null;
    const down = (x: number, y: number) => {
      start = x < EDGE_PX || x > window.innerWidth - EDGE_PX ? null : { x, y };
    };
    const up = (x: number, y: number) => {
      if (start) end(x - start.x, y - start.y);
      start = null;
    };
    const touchStart = (e: TouchEvent) => {
      if (e.touches.length === 1) down(e.touches[0]!.clientX, e.touches[0]!.clientY);
      else start = null;
    };
    const touchEnd = (e: TouchEvent) => up(e.changedTouches[0]!.clientX, e.changedTouches[0]!.clientY);
    const cancel = () => (start = null);
    const mouseDown = (e: MouseEvent) => {
      if (e.button === 0) down(e.clientX, e.clientY);
    };
    const mouseUp = (e: MouseEvent) => up(e.clientX, e.clientY);
    const quiet = { passive: true };
    node.addEventListener("touchstart", touchStart, quiet);
    node.addEventListener("touchend", touchEnd, quiet);
    node.addEventListener("touchcancel", cancel, quiet);
    node.addEventListener("mousedown", mouseDown);
    window.addEventListener("mouseup", mouseUp);
    return () => {
      node.removeEventListener("touchstart", touchStart);
      node.removeEventListener("touchend", touchEnd);
      node.removeEventListener("touchcancel", cancel);
      node.removeEventListener("mousedown", mouseDown);
      window.removeEventListener("mouseup", mouseUp);
    };
  }, [enabled, end]);
  return (
    <View ref={ref} style={{ flex: 1 }}>
      {children}
    </View>
  );
}

const SwipeArea = Platform.OS === "web" ? WebSwipeArea : NativeSwipeArea;
