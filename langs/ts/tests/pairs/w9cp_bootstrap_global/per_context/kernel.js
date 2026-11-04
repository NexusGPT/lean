'use strict';
// the file that defines the bootstrap global: the host runs it with `kernel` bound to a fresh object, before any module
const { min, max } = Math;
kernel.clampLevel = (n) => min(max(n, 0), 10);
kernel.Symbol = Symbol;
