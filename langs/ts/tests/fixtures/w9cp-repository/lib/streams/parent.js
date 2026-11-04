'use strict';
const { MathMin, MathMax } = primordials;
const { clamp } = require('internal/util');

/** @param {number} n */
function level(n) {
  return clamp(n) * 2;
}

/** @param {number} n */
function levelOff(n) {
  return clamp(n) * 2;
}

module.exports = { level, levelOff };
