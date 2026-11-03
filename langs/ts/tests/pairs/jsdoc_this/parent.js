/** @typedef {{ origin: object | null, label: string, forward: () => void }} Signal */

/**
 * @this {{ prefix: string, limit: number }}
 * @param {string} text
 * @returns {string}
 */
export function clip(text) {
  const head = text.slice(0, this.limit);
  return this.prefix + head;
}

/**
 * @this {{ label: string }}
 * @param {Signal} sig
 * @returns {boolean}
 */
export function relay(sig) {
  if (sig.origin === this) return false;
  Object.defineProperty(sig, 'handledBy', { configurable: true, get: () => this.label });
  try {
    sig.forward();
  } finally {
    delete sig.handledBy;
  }
  return true;
}
