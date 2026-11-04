'use strict';
const { MathMin, MathMax } = primordials;
/** @param {number} n */
function clamp(n) {
  return MathMin(MathMax(n, 0), 10);
}
module.exports = { clamp };
