// (lane r3-replay) the candidate: the header name is compared as written, no longer lower-cased;
// cut from the same reader's shape: an unexported helper reads one header of the block; only the
// exported scan calls it, and only on a chunk that holds a blank line
function headerValue(block: string, name: string): string | undefined {
  for (const line of block.split('\r\n')) {
    const at = line.indexOf(':');
    if (at > 0 && line.slice(0, at).trim() === name) return line.slice(at + 1).trim();
  }
  return undefined;
}
export function contentLengthOf(chunk: number[]): number | undefined {
  let state = 0;
  for (let i = 0; i < chunk.length; i++) {
    const v = chunk[i];
    if (state === 0 || state === 2) state = v === 13 ? state + 1 : 0;
    else state = v === 10 ? state + 1 : v === 13 ? 1 : 0;
    if (state === 4) {
      const value = headerValue(String.fromCharCode(...chunk.slice(0, i - 3)), 'content-length');
      return value === undefined ? -1 : Number(value);
    }
  }
  return undefined;
}
