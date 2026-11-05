// (lane w9dv) an unexported unit reached through two members of an exported class. A receiver draw is slow (the
// constructor builds a large table, the first member walks it, as a member that builds a node graph does), so the first
// member's draws take the unit's whole receiver bound; only the second member reaches the unit's first branch. Each
// member caller draws once at least.
function depthOf(d: number, near: number): string {
  if (d < near) return 'inside';
  return 'beyond';
}

const walk = (n: number): number => {
  let acc = 0;
  for (let i = 0; i < n; i++) acc = (acc * 31 + i) | 0;
  return acc;
};

export class Shadow {
  #near: number;
  #table: number;
  constructor(near: number) {
    this.#near = Math.abs(near);
    this.#table = walk(100000000);
  }
  // past the near plane always: |d| + near is never below near
  depth(d: number): string {
    return depthOf(Math.abs(d) + this.#near + (walk(100000000) & 0), this.#near);
  }
  // inside the near plane always
  inner(): string {
    return depthOf(-1, this.#near);
  }
}
