// a control (design/realm-guard.md): the program only READS the handed classes' prototypes
const seen = typeof (Array as any).prototype.map + typeof (String as any).prototype.split + Object.isFrozen((Object as any).prototype);
export function g(n: number): number { return n + 2 + (seen ? 0 : 1); }
