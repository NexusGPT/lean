'use strict';
const { MathMin, MathMax } = primordials;
const { clamp } = require('internal/util');

/** @param {number} n */
function level(n) {
  return MathMin(MathMax(n, 0), 10) * 2;
}

/** @param {number} n */
function levelOff(n) {
  return MathMin(MathMax(n, 0), 9) * 2;
}

module.exports = { level, levelOff };
