// The scope the program enters before it runs a step and leaves after: a module cell its setter installs
export interface Scope { closed: boolean; owner: { notify(message: string): void } }
export let current: Scope | null = null;
export function enter(scope: Scope | null): void { current = scope; }
