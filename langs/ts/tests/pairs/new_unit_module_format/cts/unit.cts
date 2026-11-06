const { scale } = require("./helper");
export function grow2(n: number): number { return n > 10 ? scale(n) : n + 1; }
