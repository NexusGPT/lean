// (lane m-speed, design/allocation-guard-once.md "reads") the host's guarded builtins read each argument once, in the
// native's order, and keep the bound. `node tests/allocation-guard-reads.mjs` passes; `--break`
// (LEAN_BREAK=allocation-guard-reads: the wrappers read twice) must fail.
if (process.argv.includes('--break')) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'allocation-guard-reads'].filter(Boolean).join(',');
const { guardHostBuiltinsForTests } = await import('../exec/run.mjs');
guardHostBuiltinsForTests();
let failed = 0, checks = 0; const ok = (c, what) => { checks++; if (!c) { failed++; console.log(`FAIL ${what}`); } else console.log(`ok   ${what}`); };
const reads = []; const val = (name, v) => ({ valueOf() { reads.push(name); return v; }, toString() { reads.push(name + ':s'); return String(v); } });
reads.length = 0; const r1 = 'ab'.repeat(val('count', 3)); ok(r1 === 'ababab' && reads.join() === 'count', `repeat reads its count once (${reads.join() || 'none'})`);
reads.length = 0; String.prototype.repeat.call({ toString() { reads.push('this'); return 'x'; } }, val('count', 2)); ok(reads.join() === 'this,count', `repeat reads this, then its count, once each (${reads.join()})`);
reads.length = 0; String.prototype.padStart.call({ toString() { reads.push('this'); return 'x'; } }, val('length', 3), '-'); ok(reads.join() === 'this,length', `padStart reads this, then its length, once each, the native's order (${reads.join()})`);
reads.length = 0; const like = { get length() { reads.push('length'); return 2; }, 0: 'a', 1: 'b' }; const arr = Array.from(like); ok(arr.join() === 'a,b' && reads.join() === 'length', `Array.from reads an array-like's length getter once (${reads.join()})`);
let threw = null; try { 'a'.repeat(1e9); } catch (e) { threw = String(e?.message); } ok(/past the bound/.test(String(threw)), `the bound still stops a large repeat (${threw})`);
threw = null; try { new Array(1e9).fill(0); } catch (e) { threw = String(e?.message); } ok(/past the bound/.test(String(threw)), `the bound still stops a large fill (${threw})`);
threw = null; try { String.prototype.repeat.call(Symbol('s'), 1); } catch (e) { threw = e?.constructor?.name; } ok(threw === 'TypeError', `a Symbol this throws the native's TypeError (${threw})`);
threw = null; try { 'a'.repeat(-1); } catch (e) { threw = e?.constructor?.name; } ok(threw === 'RangeError', `a negative count throws the native's RangeError (${threw})`);
if (failed) { console.log(`allocation-guard-reads: ${failed} of ${checks} check(s) failed`); process.exit(1); }
console.log(`allocation-guard-reads: ${checks} checks pass`);
