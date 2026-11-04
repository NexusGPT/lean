// reached only through the package's own `imports` map (`#internal/*`, its built `.js` read back to this source)
export function clamp(n: number): number {
  return Math.min(Math.max(n, 0), 10);
}
