/** Keeps several tabs of the website out of each other's way. See tabs.ts for the installed app. */

let how = async (): Promise<boolean> => true;
export const setFreshen = (next: () => Promise<boolean>): void => void (how = next);
export const freshen = (): Promise<boolean> => how();

/**
 * Runs a task while no other tab runs one with the same name. The others wait. The
 * browser ends the lock by itself if the tab is closed. What other tabs saved is in
 * the store before the task starts.
 *
 * If another tab changed whose data this is, the task never runs and this never
 * returns: the page is about to load again, and going on would mix two people up.
 */
export async function alone<T>(name: string, task: () => Promise<T>): Promise<T> {
  const run = async () => ((await freshen()) ? { result: await task() } : null);
  // Missing on a page without https, such as a computer's address on the home network.
  const done = navigator.locks ? await navigator.locks.request(name, run) : await run();
  return done ? done.result : new Promise<never>(() => {});
}

export const startAgain = (): void => window.location.reload();
