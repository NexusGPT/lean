#!/usr/bin/env node
// (design/read-chain-order.md, design/same-state-repeats.md) two orders of the input search, on searchInputs itself
// with a run of its own (as tests/search-inputs.mjs part 2):
// 1. read-chain-order: a guard's read chains are read from its condition through the unit's locals (guardChains), and
//    among an entry's changes the one that sets the place the frontier guard reads goes first, whatever its leaf's turn.
// 2. same-state-repeats: a change that moved nothing from an entry is not tried again from another entry whose run hit
//    the same outcomes.
// `node tests/reach-order.mjs` passes; `--break` runs with both switches off and must fail.
import { ts } from '../common.mjs';
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'read-chain-order', 'same-state-repeats', 'start-repeats'].filter(Boolean).join(',');
const { searchInputs, applyRecipe, GUARD_CHAINS, guardChains, branchTable, unitBranches, changedLines } = await import('../exec/search.mjs');
let failed = 0, checks = 0; const ok = (c, what) => { checks++; if (!c) { failed++; console.log(`FAIL ${what}`); } };

// 1a. the chains: through a const local bound to a parameter's keyed member, and a for-of variable over a parameter
{
  const parent = 'export function f(source: any, items: any[], kState: any) {\n  const st = source[kState];\n  for (const item of items) {\n    if (st.state === "readable" && item.error) {\n      return 1;\n    }\n  }\n  return 0;\n}\n';
  const candidate = parent.replace('return 1;', 'return 2;');
  const ch = changedLines(parent, candidate), sf = ts.createSourceFile('c.ts', candidate, ts.ScriptTarget.Latest, true), table = branchTable(sf);
  const { targets } = unitBranches(sf, 'f', table, ch.candidate);
  const chains = guardChains(sf, 'f', table, targets), all = [...chains.values()].flat().map((c) => c.join('.'));
  ok(all.includes('param:0.[].state'), `the keyed member through the local: param:0.[].state (${all})`);
  ok(all.includes('param:1.[].error'), `the element read through the for-of variable: param:1.[].error (${all})`);
}
// 1b. the order: twenty changes at other places first in the leaves' turn; the one at the guard's chain is the witness
{
  const draws = [{ b: 'q', ...Object.fromEntries(Array.from({ length: 20 }, (_, i) => [`z${i}`, 0])) }];
  const inputOf = (recipe) => { const inputs = [structuredClone(draws[recipe.from])]; return applyRecipe(inputs, recipe) ? inputs : null; };
  const hitsOf = (q) => new Set(['C:0T', q.b === 'y' ? 'C:1T' : 'C:1F']);
  const run = async (recipe) => { const inputs = inputOf(recipe); if (!inputs) return { status: 'skip' }; const q = inputs[0]; return { status: q.b === 'y' ? 'diff' : 'equal', hits: hitsOf(q) }; };
  const changes = async () => [...Array.from({ length: 20 }, (_, i) => ({ at: [0, `z${i}`], op: 'set', value: 1, tier: 0 })), { at: [0, 'b'], op: 'set', value: 'y', tier: 0 }];
  GUARD_CHAINS.clear(); GUARD_CHAINS.set('C:1T', [['param:0', 'b']]);
  const r = await searchInputs({ seed: 1, targets: ['C:0T', 'C:1T'], start: [{ input: 0, hits: hitsOf(draws[0]) }], run, changes, maxInputs: 60, maxMs: 60_000 });
  GUARD_CHAINS.clear();
  ok(r.stop === 'divergence' && r.tried === 1, `the change at the frontier guard's chain is tried first (stop ${r.stop}, tried ${r.tried})`);
}
// 2. the repeats: three starts whose runs hit the same outcomes; eleven changes, none of which moves anything
{
  const draws = [0, 1, 2].map((k) => ({ k, ...Object.fromEntries(Array.from({ length: 11 }, (_, i) => [`z${i}`, 0])) }));
  const inputOf = (recipe) => { const inputs = [structuredClone(draws[recipe.from])]; return applyRecipe(inputs, recipe) ? inputs : null; };
  const hitsOf = () => new Set(['C:0T', 'C:1F']);
  const run = async (recipe) => { const inputs = inputOf(recipe); if (!inputs) return { status: 'skip' }; return { status: 'equal', hits: hitsOf(inputs[0]) }; };
  const changes = async () => Array.from({ length: 11 }, (_, i) => ({ at: [0, `z${i}`], op: 'set', value: 1, tier: 0 }));
  const r = await searchInputs({ seed: 1, targets: ['C:0T', 'C:1T'], start: draws.map((q, input) => ({ input, hits: hitsOf(q) })), run, changes, maxInputs: 200, maxMs: 60_000 });
  ok(r.tried === 11, `each change that moved nothing is tried from one entry of the state only (tried ${r.tried}, stop ${r.stop}; 11 changes, 3 starts in one state)`);
}
if (failed) { console.log(`reach-order: ${failed} of ${checks} check(s) failed`); process.exit(1); }
console.log(`reach-order: ${checks} checks pass`);
