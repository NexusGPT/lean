export function clamp(x, lo, hi) {
  return x < lo ? lo : x > hi ? hi : x;
}
