// A pump: every draw computes the value it would put; a draw whose name is not 'go', or whose x is finite, walks a feed
// (twelve answers of the world, none of which the value reaches) and returns; the others claim the port and put the
// value. The seeded fault of `claimPort()#1` falls on both draws that take that branch (7 and 11 of seed 1): the name is
// chosen so, and nothing else in the pair depends on it
export interface Feed {
  next(i: number): any;
}
export interface Port {
  claimPort(name: string): number;
  put(v: number): void;
}

export function pump(feed: Feed, port: Port, name: string, x: number): number {
  const v = name.length + 2;
  if (name !== 'go' || x - x === x - x) {
    let n = 0;
    for (let i = 0; i < 12; i++) if (feed.next(i)) n++;
    return n;
  }
  const h = port.claimPort(name);
  port.put(v);
  return h;
}
