// the rate of a code: read from the host's environment (a world read lean's sandbox answers); a reading that is no
// number is the unit rate
export function rateOf(code: string): number {
  const raw = process.env[`RATE_${code}`];
  const n = raw === undefined ? 1 : Number(raw);
  return Number.isFinite(n) ? n : 1;
}
