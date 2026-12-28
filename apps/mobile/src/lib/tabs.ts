/**
 * Several tabs of the website share one database and one login (tabs.web.ts). The
 * installed app is only ever open once, so here everything just runs.
 */

/** Runs a task while no other tab runs one with the same name, with the latest data in the store. */
export const alone = <T,>(_name: string, task: () => Promise<T>): Promise<T> => task();

/** Gets what other tabs saved into the store. False if another tab changed whose data this is. */
export const freshen = async (): Promise<boolean> => true;

/** persist.ts says how to do that. */
export const setFreshen = (_how: () => Promise<boolean>): void => {};

/** Loads the page again, when another tab changed whose data this is. */
export const startAgain = (): void => {};
