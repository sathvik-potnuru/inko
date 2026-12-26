import { useCallback, useEffect, useRef } from "react";
import {
  useWindowDimensions,
  type HostInstance,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewInstance,
} from "react-native";
import { closeKeypad, KEYPAD_HEIGHT, useKeypadOpen } from "./Keypad";

/**
 * For a scrolling screen that edits numbers with the keypad: leaves room for
 * the keypad, scrolls the box being edited above it, and closes the keypad
 * when the screen goes away.
 */
export function useKeypadScroll(basePaddingBottom: number) {
  const ref = useRef<ScrollViewInstance>(null);
  const offset = useRef(0);
  const { height } = useWindowDimensions();
  const open = useKeypadOpen();

  useEffect(() => closeKeypad, []);

  const scrollIntoView = useCallback(
    (node: HostInstance) => {
      node.measureInWindow((_x, y, _w, h) => {
        const bottomLimit = height - KEYPAD_HEIGHT - 24;
        const topLimit = 140;
        const dy = y + h > bottomLimit ? y + h - bottomLimit : y < topLimit ? y - topLimit : 0;
        if (dy !== 0) ref.current?.scrollTo({ y: Math.max(0, offset.current + dy), animated: true });
      });
    },
    [height],
  );

  return {
    ref,
    scrollIntoView,
    onScroll: (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      offset.current = e.nativeEvent.contentOffset.y;
    },
    paddingBottom: open ? basePaddingBottom + KEYPAD_HEIGHT : basePaddingBottom,
  };
}
