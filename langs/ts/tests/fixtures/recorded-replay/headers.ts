// (lane r3-replay) cut from the shape of a message reader's header scan (a vendored JSON-RPC reader's buffer, read on a
// real pull request): the header block ends at the first blank line, and only a chunk holding one reaches its parse
export function readContentLength(chunk: number[]): number | undefined {
  let state = 0;
  for (let i = 0; i < chunk.length; i++) {
    const v = chunk[i];
    if (state === 0 || state === 2) state = v === 13 ? state + 1 : 0;
    else state = v === 10 ? state + 1 : v === 13 ? 1 : 0;
    if (state === 4) {
      const head = String.fromCharCode(...chunk.slice(0, i - 3));
      const at = head.indexOf(':');
      const value = at > 0 ? head.slice(at + 1).trim() : '';
      return value === '' ? -1 : Number(value);
    }
  }
  return undefined;
}
