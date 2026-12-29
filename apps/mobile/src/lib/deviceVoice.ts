/** The device's own voice. Only browsers have one Inko can use; deviceVoice.web.ts does it there. */
export const sayOnDevice = (_text: string, _lang: string, _done: () => void): boolean => false;
export const hushDevice = (): void => {};
