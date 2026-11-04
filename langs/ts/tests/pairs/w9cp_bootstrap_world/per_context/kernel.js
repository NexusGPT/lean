'use strict';
// the file that defines the bootstrap global reads the host's configuration: what it defines is the world's
const { min, max } = Math;
const top = Number(process.env.KERNEL_TOP ?? 10);
kernel.clampLevel = (n) => min(max(n, 0), top);
kernel.Symbol = Symbol;
