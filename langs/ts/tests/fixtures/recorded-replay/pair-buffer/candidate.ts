// (lane r3-replay) the candidate: a header's name is kept as written, no longer lower-cased;
// cut from the shape of a message buffer (a vendored JSON-RPC reader's, read on a real pull request):
// its chunks are private, so only the calls that appended them give the state its header read needs
export class MessageBuffer {
  #chunks: number[][] = [];
  #total = 0;
  constructor(readonly encoding: string) {}
  append(chunk: number[]): void { this.#chunks.push(chunk); this.#total += chunk.length; }
  tryReadHeaders(): Map<string, string> | undefined {
    if (this.#total < 4) return undefined;
    const all = this.#chunks.flat();
    let end = -1;
    for (let i = 3; i < all.length; i++) if (all[i - 3] === 13 && all[i - 2] === 10 && all[i - 1] === 13 && all[i] === 10) { end = i - 3; break; }
    if (end < 0) return undefined;
    const result = new Map<string, string>();
    for (const line of String.fromCharCode(...all.slice(0, end)).split('\r\n')) {
      const at = line.indexOf(':');
      result.set(line.slice(0, at).trim(), line.slice(at + 1).trim());
    }
    return result;
  }
}
