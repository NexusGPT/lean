const LIMIT = Number(process.env.RATE_LIMIT ?? '10');

export function allowed(count: number): boolean {
  return count < LIMIT;
}
