/**
 * Fills the screen with one page and turns to another on a vertical swipe.
 *
 * When a page is taller than the screen it scrolls as usual, and a swipe turns
 * the page only if it began at the end it moves towards. A short page always
 * turns. Everything a swipe does also has a button, for people who can't swipe.
 */
import { useEffect, useMemo, useRef, type ReactElement, type ReactNode, type Ref } from "react";
import { Animated, Platform, ScrollView, View, type HostInstance, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollViewInstance } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import { useReducedMotion } from "../lib/platform";

/** Far enough that a tap or a wobble never turns the page. */
const SWIPE_PX = 70;
const TURN_MS = 180;

export function SwipePages({
  pageKey,
  children,
  onSwipeUp,
  onSwipeDown,
  scrollRef,
  onScroll,
  paddingBottom,
  enabled = true,
}: {
  /** Changes when another page is shown. */
  pageKey: string;
  children: ReactNode;
  onSwipeUp?: () => void;
  onSwipeDown?: () => void;
  scrollRef: Ref<ScrollViewInstance>;
  onScroll: (e: NativeSyntheticEvent<NativeScrollEvent>) => void;
  paddingBottom: number;
  /** Off while the keypad is open. */
  enabled?: boolean;
}) {
  const offset = useRef(0);
  const viewHeight = useRef(0);
  const contentHeight = useRef(0);
  const from = useRef({ top: true, bottom: true });
  const turn = useRef({ onSwipeUp, onSwipeDown });
  turn.current = { onSwipeUp, onSwipeDown };

  const { begin, end } = useMemo(
    () => ({
      begin: () => {
        from.current = { top: offset.current <= 1, bottom: offset.current + viewHeight.current >= contentHeight.current - 1 };
      },
      end: (x: number, y: number) => {
        if (Math.abs(x) > Math.abs(y)) return;
        if (y < -SWIPE_PX && from.current.bottom) turn.current.onSwipeUp?.();
        if (y > SWIPE_PX && from.current.top) turn.current.onSwipeDown?.();
      },
    }),
    [],
  );

  const calm = useReducedMotion();
  const shown = useRef(new Animated.Value(1)).current;
  const first = useRef(true);
  useEffect(() => {
    offset.current = 0;
    if (first.current || calm !== false) {
      first.current = false;
      return;
    }
    shown.setValue(0);
    Animated.timing(shown, { toValue: 1, duration: TURN_MS, useNativeDriver: Platform.OS !== "web" }).start();
  }, [pageKey, calm, shown]);

  return (
    <SwipeArea enabled={enabled} begin={begin} end={end}>
      <ScrollView
        // A new page starts at its top.
        key={pageKey}
        ref={scrollRef}
        style={{ flex: 1 }}
        onLayout={(e) => (viewHeight.current = e.nativeEvent.layout.height)}
        onContentSizeChange={(_w, h) => (contentHeight.current = h)}
        onScroll={(e) => {
          offset.current = e.nativeEvent.contentOffset.y;
          onScroll(e);
        }}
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
  begin: () => void;
  /** How far the finger moved, right and down. */
  end: (x: number, y: number) => void;
}

function NativeSwipeArea({ children, enabled, begin, end }: SwipeAreaProps) {
  const gesture = useMemo(() => {
    const pan = Gesture.Pan()
      .enabled(enabled)
      .runOnJS(true)
      .activeOffsetY([-15, 15])
      .failOffsetX([-30, 30])
      .onBegin(begin)
      .onEnd((e) => end(e.translationX, e.translationY));
    return Gesture.Simultaneous(pan, Gesture.Native());
  }, [enabled, begin, end]);
  return <GestureDetector gesture={gesture}>{children}</GestureDetector>;
}

/**
 * The browser takes a vertical drag for scrolling and cancels the gesture
 * library's one. Plain touch events keep coming while it scrolls. Mouse events
 * are for trying the app on a computer.
 */
function WebSwipeArea({ children, enabled, begin, end }: SwipeAreaProps) {
  const ref = useRef<HostInstance>(null);
  useEffect(() => {
    const node = ref.current as unknown as HTMLElement | null;
    if (!node || !enabled) return;
    let start: { x: number; y: number } | null = null;
    const down = (x: number, y: number) => {
      start = { x, y };
      begin();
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
  }, [enabled, begin, end]);
  return (
    <View ref={ref} style={{ flex: 1 }}>
      {children}
    </View>
  );
}

const SwipeArea = Platform.OS === "web" ? WebSwipeArea : NativeSwipeArea;
