// The double an exact number stands for (design/number-model.md): binary64 round-to-nearest, ties to even (IEEE-754
// 4.3.1; ECMA-262 6.1.6.1, "the Number value for x"), the rounding Node applies to every result. One reading for every
// bridge that turns a model's exact integer or rational into the JavaScript number a unit is handed: Number() of a
// BigInt is that rounding already (ECMA-262 21.1.1.1, ToNumber of a BigInt); a rational is rounded once here, never as
// a quotient of two rounded doubles.
//   rationalDouble(num, den) -> number   num, den BigInts, den != 0; a zero is +0 (the sign of a zero is the caller's)
export function rationalDouble(num, den) {
  if (den < 0n) { num = -num; den = -den; }
  if (num === 0n) return 0;
  const neg = num < 0n, a = neg ? -num : num, bits = (x) => x.toString(2).length;
  const at = (e) => (e >= 0 ? [a, den << BigInt(e)] : [a << BigInt(-e), den]); // a / den / 2^e as a fraction
  let e = bits(a) - bits(den) - 53;
  for (;;) { const [p, q] = at(e); const m = p / q; if (m >= 2n ** 53n) e++; else if (m < 2n ** 52n) e--; else break; } // 2^52 <= a/den/2^e < 2^53
  if (e < -1074) e = -1074; // subnormal: the last place is 2^-1074
  const [p, q] = at(e);
  let m = p / q; const r2 = 2n * (p % q);
  if (r2 > q || (r2 === q && (m & 1n))) m++;
  const v = Number(m) * 2 ** e; // m <= 2^53 and e >= -1074: exact, or Infinity past the largest double
  return neg ? -v : v;
}
