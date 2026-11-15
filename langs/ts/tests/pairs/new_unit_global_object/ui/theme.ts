export const mode: string = window?.matchMedia?.("(prefers-color-scheme: dark)")?.matches ? "dark" : "light";
export const hasDom: boolean = typeof self !== "undefined";
