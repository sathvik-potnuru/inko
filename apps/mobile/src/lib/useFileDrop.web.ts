import { useEffect, useRef, useState } from "react";
import type { PlanFile } from "./pickFile";

/** A phone's browser can't drag a file in, so it isn't told to. */
export const canDrop = typeof window !== "undefined" && window.matchMedia("(hover: hover) and (pointer: fine)").matches;

/**
 * Takes a file dropped anywhere on the page. Without this, missing the card by
 * a little makes the browser leave Inko and open the file.
 *
 * @returns true while a file is held over the page
 */
export function useFileDrop(onFile: (file: PlanFile) => void, enabled: boolean): boolean {
  const [over, setOver] = useState(false);
  const latest = useRef({ onFile, enabled });
  useEffect(() => {
    latest.current = { onFile, enabled };
  });
  useEffect(() => {
    const hasFile = (e: DragEvent) => !!e.dataTransfer?.types.includes("Files");
    const onOver = (e: DragEvent) => {
      if (!hasFile(e)) return;
      e.preventDefault();
      setOver(latest.current.enabled);
    };
    // It also fires when moving between parts of the page. Only leaving the window has nothing next.
    const onLeave = (e: DragEvent) => {
      if (!e.relatedTarget) setOver(false);
    };
    const onDrop = (e: DragEvent) => {
      if (!hasFile(e)) return;
      e.preventDefault();
      setOver(false);
      const file = e.dataTransfer!.files[0];
      if (file && latest.current.enabled) latest.current.onFile({ uri: URL.createObjectURL(file), name: file.name, size: file.size, mimeType: file.type });
    };
    window.addEventListener("dragover", onOver);
    window.addEventListener("dragleave", onLeave);
    window.addEventListener("drop", onDrop);
    return () => {
      window.removeEventListener("dragover", onOver);
      window.removeEventListener("dragleave", onLeave);
      window.removeEventListener("drop", onDrop);
    };
  }, []);
  return over;
}
