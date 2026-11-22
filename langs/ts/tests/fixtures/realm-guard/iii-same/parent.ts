// a hardening idiom (stand-in): freeze the builtin prototypes at load
Object.freeze((Array as any).prototype); Object.freeze((Object as any).prototype);
export function g(n: number): number { return n + 1; }
