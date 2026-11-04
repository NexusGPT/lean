// The repository's tsconfig takes this file in with "checkJs": false: TypeScript never checks it. lean reads its JSDoc
// types under strict, where the handler narrower than its declared slot is TS2322 (strict function types): a
// diagnostic the repository's own options do not raise.

/**
 * @param {string} word
 * @returns {string}
 */
export function shout(word) {
  /** @type {(v: string | number) => string} */
  const f = (/** @type {string} */ v) => v.toUpperCase();
  const out = f(word);
  return out;
}

/**
 * @param {string} word
 * @returns {string}
 */
export function whisper(word) {
  /** @type {(v: string | number) => string} */
  const f = (/** @type {string} */ v) => v.toUpperCase();
  return f(word);
}
