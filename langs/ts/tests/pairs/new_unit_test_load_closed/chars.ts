// (lane m-world-restate) constants a file sets at load from literals and the language's own values only
export const SLASH = '/'.charCodeAt(0);
export const DOT = '.'.charCodeAt(0);
const SEPARATORS = new Set([SLASH, '\\'.charCodeAt(0)]);
export const EMPTY = new Uint8Array(0);
export const isSeparator = (code: number): boolean => SEPARATORS.has(code);
// a constant set at load from the clock: a value of the world
export const LOADED_AT = Date.now();
// a cache a function fills when the unit calls it: no load-time code assigns it
let cache: Uint8Array | undefined;
export function scratch(): Uint8Array {
  return (cache ??= new Uint8Array(2));
}
// an instance of the program's own class made at load from such values
class Codes {
  readonly slash = SLASH;
  of(text: string): number {
    return text.length === 0 ? this.slash : text.charCodeAt(0);
  }
}
export const CODES = new Codes();
// a list made empty at load, which another module's load fills from the clock (register.ts): a value of the world
export const TABLE: string[] = new Array<string>();
