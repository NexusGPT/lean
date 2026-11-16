// (lane r3-observed-stable) units whose result can differ between two calls on the same input, and one that cannot
export function sinceStart(since) {
  return performance.now() - since;
}
export function hr(offset) {
  return Number(process.hrtime.bigint() % 1000n) + offset;
}
// a clock read so coarse (whole ten-thousand-second steps) that two calls almost always agree: a pass by luck
export function epoch(offset) {
  return Math.floor(performance.now() / 1e7) + offset;
}
export function twice(x) {
  return x * 2;
}
