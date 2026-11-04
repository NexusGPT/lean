'use strict';
// copies the language's intrinsics the library uses, before any of its modules runs
const { min, max } = globalThis.Math;
primordials.MathMin = min;
primordials.MathMax = max;
primordials.SymbolFor = globalThis.Symbol.for;
