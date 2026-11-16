#!/usr/bin/env node
// (lane m-speed, design/walk-queue.md) the reach walk's queue (exec/new-unit.mjs walkQueue) walks every owner in the order
// a plain array's push/shift/unshift gives, with the walk's own skips (an owner already walked, one deferred, a bound that
// puts the owner back and resumes), and holds fewer pushes. `node tests/walk-queue.mjs` passes; `--break`
// (LEAN_BREAK=walk-queue on the mechanism's side: the array, as before) must fail.
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'walk-queue'].filter(Boolean).join(',');
const { walkQueue } = await import('../exec/new-unit.mjs');
let failed = 0, checks = 0; const ok = (c, what) => { checks++; if (!c) { failed++; console.log(`FAIL ${what}`); } else console.log(`ok   ${what}`); };
// a seeded generator: every run draws the same sequences
const rng = (seed) => () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
// the walk loop of unitWalk, on a queue made by `make`: owners are numbers, each walked owner pushes a drawn batch
const walk = (make, seed) => {
  const r = rng(seed), walked = new Set(), order = [], deferred = []; let readAll = false;
  const q = make(walked);
  const batch = () => Array.from({ length: Math.floor(r() * 12) }, () => Math.floor(r() * 400));
  const pushed = new Map(); const pushesOf = (o) => { if (!pushed.has(o)) pushed.set(o, batch()); return pushed.get(o); }; // the same owner pushes the same batch on either queue
  q.push(...batch(), ...batch());
  const bounds = [37, 90, 211]; let stretch = 0;
  const walkOn = () => {
    while (q.length) {
      const o = q.shift();
      if (walked.has(o)) continue;
      if (!readAll && o % 7 === 0) { deferred.push(o); continue; } // a deferred owner (deferOwner)
      if (stretch < bounds.length && walked.size >= bounds[stretch]) { q.unshift(o); stretch++; return; } // a bound: the owner put back
      walked.add(o); order.push(o);
      q.push(...pushesOf(o));
    }
  };
  walkOn(); while (stretch < bounds.length && q.length) walkOn(); // each bound, then the walk resumed
  readAll = true; q.push(...deferred); deferred.length = 0; walkOn(); // the deferred owners read on (readDeferred)
  return { order, kept: q.kept ?? null };
};
const plain = (walked) => { const a = []; let kept = 0; return { get length() { return a.length; }, get kept() { return kept; }, push: (...os) => { kept += os.length; return a.push(...os); }, shift: () => a.shift(), unshift: (o) => a.unshift(o) }; };
let same = 0, fewer = 0, held = 0, heldPlain = 0;
const SEEDS = 40;
for (let seed = 1; seed <= SEEDS; seed++) {
  const a = walk(plain, seed), b = walk((walked) => walkQueue((o) => walked.has(o)), seed);
  if (JSON.stringify(a.order) === JSON.stringify(b.order)) same++;
  if (b.kept < a.kept) fewer++;
  held += b.kept; heldPlain += a.kept;
}
ok(same === SEEDS, `every owner is walked in the array's order: ${same} of ${SEEDS} seeded walks the same`);
ok(fewer === SEEDS, `the queue holds fewer pushes than the array: on ${fewer} of ${SEEDS} walks (${held} against ${heldPlain} in all)`);
if (failed) { console.log(`walk-queue: ${failed} of ${checks} check(s) failed`); process.exit(1); }
console.log(`walk-queue: ${checks} checks pass`);
