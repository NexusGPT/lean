// reached only through the package's `imports` map under the condition its test run passes (`--conditions @pair/source`)
export function clamp(n: number): number {
  return Math.min(Math.max(n, 0), 10);
}
