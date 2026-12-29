/** A browser can't show a reminder once the website is closed, so the website has none. */
export const canRemind = false;
export const askToNotify = async (): Promise<boolean> => false;
export const mayNotify = async (): Promise<boolean> => false;
export const startReminders = (): (() => void) => () => {};
