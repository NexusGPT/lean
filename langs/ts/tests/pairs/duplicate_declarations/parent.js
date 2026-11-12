/** @param {number} n @returns {string} */
export function label(n) {
  function fmt(x) {
    return 'a' + x;
  }
  const first = fmt(n);
  function fmt(x) {
    return 'b' + x;
  }
  return first + fmt(n + 1);
}
