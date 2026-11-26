export const original = { read(n: number) { return n + 2; } };
const unrelated = { read(n: number) { return n + 2; } };
original.read = unrelated.read;
