// (lane w9em) a receiver holding a symbol per key, compared by identity (the cline#13857 abort/send shape:
// `this.sendAbortTokens.get(id) !== abortToken`): a token the caller holds is the one stored, or another
export class Turns {
  private readonly tokens: Map<string, symbol> = new Map();

  isCurrent(id: string, token: symbol): boolean {
    const held = this.tokens.get(id);
    if (held === undefined) return false;
    return held === token;
  }

  tokenOf(id: string): symbol {
    const held = this.tokens.get(id);
    if (!held) throw new Error('no turn');
    return held;
  }
}
