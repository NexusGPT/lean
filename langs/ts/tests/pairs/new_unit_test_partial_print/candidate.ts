// lane hs-writer-partial: a handle's method its type declares (`toString` on Chunk) is read as a value and called on the
// handle, a case the printer refuses (new-test.mjs inputsOf: `arg0.toString: a member both read and called`)
export interface Chunk { size(): number; toString(encoding: string): string }

// the refused cases complete nothing the printed ones do not: the test keeps the cases it prints
export function label(x: Chunk, raw: boolean, n: number): string {
  if (n < 0) return 'none';
  return raw ? x.toString('latin1') : 'fixed';
}

// the refused cases alone complete lines 14-15: below the bar, the dropped cases' reason beside the statements
export function decoded(x: Chunk, raw: boolean): string {
  if (!raw) return 'fixed';
  const s = x.toString('latin1');
  return s.trim();
}
