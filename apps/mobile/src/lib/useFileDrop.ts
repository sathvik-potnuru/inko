import type { PlanFile } from "./pickFile";

/** Files can only be dragged in a browser. See useFileDrop.web.ts. */
export const canDrop = false;

export function useFileDrop(_onFile: (file: PlanFile) => void, _enabled: boolean): boolean {
  return false;
}
