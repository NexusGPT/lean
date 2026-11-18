// The program's mode flags: each starts false and the program's start-up raises the ones its configuration asks for
export let liveMode = false;
export let verbose = false;
export function enableLive(): void { liveMode = true; }
export function setVerbose(v: boolean): void { verbose = v; }
