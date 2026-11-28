#!/usr/bin/env node
// (design/read-chain-order.md) an order of the input search, on searchInputs itself
// with a run of its own (as tests/search-inputs.mjs part 2):
// 1. read-chain-order: a guard's read chains are read from its condition through the unit's locals (guardChains), and
//    among an entry's changes the one that sets the place the frontier guard reads goes first, whatever its leaf's turn.
// `node tests/reach-order.mjs` passes; `--break` runs with the switch off and must fail.
import { ts } from '../common.mjs';
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'read-chain-order'].filter(Boolean).join(',');
const { searchInputs, applyRecipe, GUARD_CHAINS, guardChains, branchTable, unitBranches, changedLines, reachTable } = await import('../exec/search.mjs');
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
// 1c. unpacked names (design/read-chain-order.md "Unpacked names"): a parameter's pattern, a const pattern (nested, a list
// element), a for-of pattern: each name leads to the place it was unpacked from
{
  const parent = 'export function f({ a, b: { c } }: any, plan: any) {\n  const { input, list: [first] } = plan;\n  const { flag } = input;\n  for (const { id } of plan.items) {\n    if (a === 1 && c && flag && first && id) {\n      return 1;\n    }\n  }\n  return 0;\n}\n';
  const candidate = parent.replace('return 1;', 'return 2;');
  const ch = changedLines(parent, candidate), sf = ts.createSourceFile('c.ts', candidate, ts.ScriptTarget.Latest, true), table = branchTable(sf);
  const { targets } = unitBranches(sf, 'f', table, ch.candidate);
  const all = [...guardChains(sf, 'f', table, targets).values()].flat().map((c) => c.join('.'));
  for (const want of ['param:0.a', 'param:0.b.c', 'param:1.input.flag', 'param:1.list.[]', 'param:1.items.[].id']) ok(all.includes(want), `an unpacked name leads to its place: ${want} (${all})`);
}
// 1d. a statement's containers ("A statement's containers"): a changed statement no condition guards, in a loop over a call
// result (the call's arguments: a member of a twice-unpacked parameter, a list a stand-in answers), and one in the callback
// of a list method (its receiver)
{
  const parent = 'export class K {\n  importer: any;\n  async f(plan: any) {\n    const { input } = plan;\n    const { request } = input;\n    const result = await this.importer.apply(request);\n    const seen = new Map();\n    for (const id of blocked(request.requirements, new Set(result.incomplete))) {\n      seen.set(id, "a");\n    }\n    return plan.outcomes.map((o: any) => {\n      const r = seen.get(o.id);\n      return r;\n    });\n  }\n}\n';
  const chainsFor = (candidate) => { const ch = changedLines(parent, candidate), sf = ts.createSourceFile('c.ts', candidate, ts.ScriptTarget.Latest, true), table = branchTable(sf), reach = reachTable(sf, ch.candidate, table), b = unitBranches(sf, 'K.f', table, ch.candidate, reach, true);
    const st = b.statements.map((t) => ({ tag: t, start: reach[Number(t.slice(1))].start, end: reach[Number(t.slice(1))].end }));
    return { statements: b.statements, all: [...guardChains(sf, 'K.f', table, b.targets, st)].filter(([k]) => String(k).startsWith('s')).flatMap(([, cs]) => cs).map((c) => c.join('.')) }; };
  const loop = chainsFor(parent.replace('seen.set(id, "a")', 'seen.set(id, "b")'));
  ok(loop.statements.length === 1, `the loop's body is a statement target (${loop.statements})`);
  for (const want of ['param:0.input.request.requirements', 'this.importer.apply().incomplete']) ok(loop.all.includes(want), `the loop's collection gives the statement its chains: ${want} (${loop.all})`);
  const cb = chainsFor(parent.replace('const r = seen.get(o.id);', 'const r = seen.get(o.key);'));
  ok(cb.all.includes('param:0.outcomes'), `the callback's receiver gives the statement its chain: param:0.outcomes (${cb.all})`);
}
// 1e. the order for a statement target: twenty changes at other places first in the leaves' turn; the one at the chain of
// the unreached statement's container is tried first. LEAN_BREAK=statement-chains: it waits its leaf's turn
{
  const draws = [{ b: 'q', ...Object.fromEntries(Array.from({ length: 20 }, (_, i) => [`z${i}`, 0])) }];
  const inputOf = (recipe) => { const inputs = [structuredClone(draws[recipe.from])]; return applyRecipe(inputs, recipe) ? inputs : null; };
  const hitsOf = (q) => new Set(q.b === 'y' ? ['C:s0'] : []);
  const run = async (recipe) => { const inputs = inputOf(recipe); if (!inputs) return { status: 'skip' }; const q = inputs[0]; return { status: q.b === 'y' ? 'diff' : 'equal', hits: hitsOf(q) }; };
  const changes = async () => [...Array.from({ length: 20 }, (_, i) => ({ at: [0, `z${i}`], op: 'set', value: 1, tier: 0 })), { at: [0, 'b'], op: 'set', value: 'y', tier: 0 }];
  GUARD_CHAINS.clear(); GUARD_CHAINS.set('C:s0', [['param:0', 'b']]);
  const r = await searchInputs({ seed: 1, targets: ['C:s0'], start: [{ input: 0, hits: hitsOf(draws[0]) }], run, changes, maxInputs: 60, maxMs: 60_000 });
  GUARD_CHAINS.clear();
  ok(r.stop === 'divergence' && r.tried === 1, `the change at the chain of an unreached statement's container is tried first (stop ${r.stop}, tried ${r.tried})`);
}
// 1f. front-keep (design/read-chain-order.md "A kept try at a frontier chain"): two starts; from the first, the change at the
// unreached statement's chain runs more statements (kept, no new site), and its own next change is the witness. Under
// idle-moves-breadth the kept entry waits below the start not opened yet: the first start's ten other changes and the
// second start's eleven go before it (the witness is try 14). With the rule it is explored next (try 3 at most)
{
  const draws = [0, 1].map(() => ({ b: 0, k: 0, ...Object.fromEntries(Array.from({ length: 10 }, (_, i) => [`z${i}`, 0])) }));
  const inputOf = (recipe) => { const inputs = [structuredClone(draws[recipe.from])]; return applyRecipe(inputs, recipe) ? inputs : null; };
  const run = async (recipe) => { const inputs = inputOf(recipe); if (!inputs) return { status: 'skip' }; const q = inputs[0], last = recipe.changes.at(-1); return { status: q.b === 1 && q.k === 1 ? 'diff' : 'equal', hits: new Set([...(q.b === 1 ? ['C:9T'] : []), ...(q.b === 1 && q.k === 1 ? ['C:s0'] : [])]), deeper: !!last && last.at[1] === 'b' }; }; // C:9T: a branch outcome of the unit the change at b moves (no target)
  const changes = async (recipe) => [...(recipe.changes.some((c) => c.at[1] === 'b') ? [{ at: [0, 'k'], op: 'set', value: 1, tier: 0, meet: true }] : [{ at: [0, 'b'], op: 'set', value: 1, tier: 0, meet: true }]), ...Array.from({ length: 10 }, (_, i) => ({ at: [0, `z${i}`], op: 'set', value: 1, tier: 0 }))];
  GUARD_CHAINS.clear(); GUARD_CHAINS.set('C:s0', [['param:0', 'b']]);
  const r = await searchInputs({ seed: 1, targets: ['C:s0'], start: [{ input: 0, hits: new Set() }, { input: 1, hits: new Set() }], run, changes, maxInputs: 60, maxMs: 60_000 });
  GUARD_CHAINS.clear();
  ok(r.stop === 'divergence' && r.tried <= 3, `a kept try whose change was at the frontier chain is explored next: the witness within three tries, not after the other start's changes (stop ${r.stop}, tried ${r.tried})`);
}
// 1g. past reach (design/past-reach.md): the first change reaches the changed statement and reads equal; what the statement
// wrote is read at `u`; the change at `u` (a plain value change) runs more statements, and from its entry a meet change
// gives the difference. Without the keep the change at `u` is dropped and the search ends past reach with no difference
{
  const draws = [{ a: 0, u: 0, k: 0, ...Object.fromEntries(Array.from({ length: 6 }, (_, i) => [`z${i}`, 0])) }];
  const inputOf = (recipe) => { const inputs = [structuredClone(draws[recipe.from])]; return applyRecipe(inputs, recipe) ? inputs : null; };
  const run = async (recipe) => { const inputs = inputOf(recipe); if (!inputs) return { status: 'skip' }; const q = inputs[0], last = recipe.changes.at(-1); const diff = q.a === 1 && q.u === 1 && q.k === 1; return { status: diff ? 'diff' : 'equal', hits: new Set([...(q.a === 1 ? ['C:s0'] : []), ...(q.u === 1 ? ['C:9T'] : [])]), deeper: !!last && last.at[1] === 'u' }; };
  const has = (recipe, key) => recipe.changes.some((c) => c.at[1] === key);
  const changes = async (recipe) => [...(!has(recipe, 'a') ? [{ at: [0, 'a'], op: 'set', value: 1, tier: 0, meet: true }] : !has(recipe, 'u') ? [{ at: [0, 'u'], op: 'set', value: 1, tier: 1 }] : [{ at: [0, 'k'], op: 'set', value: 1, tier: 0, meet: true }]), ...Array.from({ length: 6 }, (_, i) => ({ at: [0, `z${i}`], op: 'set', value: 1, tier: 1 }))];
  GUARD_CHAINS.clear(); GUARD_CHAINS.set('C:s0>', [['param:0', 'u']]);
  const r = await searchInputs({ seed: 1, targets: ['C:s0'], start: [{ input: 0, hits: new Set() }], run, changes, maxInputs: 60, maxMs: 60_000, onDiff: async () => 'every hunk witnessed' });
  GUARD_CHAINS.clear();
  ok(r.stop === 'every hunk witnessed', `past reach, the change at the chain the later read touches is a step: its entry's meet gives the difference (stop ${r.stop}, tried ${r.tried})`);
}
// 1h. past reach, a join is a step: the first change reaches the statement and reads equal; a join change (the value a
// later lookup looked up) reads equal and shows no sign; from its entry the change at the chain read past reach gives
// the difference (the later read needs both). Without the keep the two never share an input
{
  const draws = [{ a: 0, j: 0, u: 0, ...Object.fromEntries(Array.from({ length: 6 }, (_, i) => [`z${i}`, 0])) }];
  const inputOf = (recipe) => { const inputs = [structuredClone(draws[recipe.from])]; return applyRecipe(inputs, recipe) ? inputs : null; };
  const run = async (recipe) => { const inputs = inputOf(recipe); if (!inputs) return { status: 'skip' }; const q = inputs[0]; const diff = q.a === 1 && q.j === 1 && q.u === 1; return { status: diff ? 'diff' : 'equal', hits: new Set(q.a === 1 ? ['C:s0'] : []) }; };
  const has = (recipe, key) => recipe.changes.some((c) => c.at[1] === key);
  const changes = async (recipe) => [...(!has(recipe, 'a') ? [{ at: [0, 'a'], op: 'set', value: 1, tier: 0, meet: true }] : [...(!has(recipe, 'j') ? [{ at: [0, 'j'], op: 'set', value: 1, tier: 0, meet: true, join: true }] : []), { at: [0, 'u'], op: 'set', value: 1, tier: 1 }]), ...Array.from({ length: 6 }, (_, i) => ({ at: [0, `z${i}`], op: 'set', value: 1, tier: 1 }))];
  GUARD_CHAINS.clear(); GUARD_CHAINS.set('C:s0>', [['param:0', 'u']]);
  const r = await searchInputs({ seed: 1, targets: ['C:s0'], start: [{ input: 0, hits: new Set() }], run, changes, maxInputs: 60, maxMs: 60_000, onDiff: async () => 'every hunk witnessed' });
  GUARD_CHAINS.clear();
  ok(r.stop === 'every hunk witnessed' && r.tried <= 4, `past reach, a join is a step and the place the later read touches comes next (stop ${r.stop}, tried ${r.tried})`);
}
// 1i. diff-steps-aimed (design/diff-steps.md "Bounded to aimed changes"): every try differs (another hunk).
// (a) a meet change at NO frontier chain runs more statements: it is tried and not kept, so the base's own next change
//     (the witness of the open hunk) comes at once, not after the kept entry's eight changes;
// (b) a meet change AT the frontier chain is kept though its try differs: its entry's change is the witness.
{
  const mk = (changes, chain) => async () => { const draws = [{ b: 0, j: 0, w: 0, k: 0 }], tried = [];
    const inputOf = (recipe) => { const inputs = [structuredClone(draws[recipe.from])]; return applyRecipe(inputs, recipe) ? inputs : null; };
    const run = async (recipe) => { const inputs = inputOf(recipe); if (!inputs) return { status: 'skip' }; const q = inputs[0], last = recipe.changes.at(-1); tried.push(recipe.changes.map((c) => c.at[1]).join('+')); const hit = q.w === 1 || (q.b === 1 && q.k === 1); return { status: 'diff', hits: new Set([...(q.j === 1 ? ['C:8T'] : []), ...(q.b === 1 ? ['C:9T'] : []), ...(hit ? ['C:s0'] : [])]), deeper: !!last && (last.at[1] === 'j' || last.at[1] === 'b') }; };
    GUARD_CHAINS.clear(); if (chain) GUARD_CHAINS.set('C:s0', [chain]);
    const r = await searchInputs({ seed: 1, targets: ['C:s0'], start: [{ input: 0, hits: new Set() }], run, changes, maxInputs: 60, maxMs: 60_000, onDiff: async (x) => (x.hits.has('C:s0') ? 'every hunk witnessed' : false) });
    GUARD_CHAINS.clear(); return { r, tried }; };
  const has = (recipe, key) => recipe.changes.some((c) => c.at[1] === key);
  const a = await mk(async (recipe) => (has(recipe, 'j') ? Array.from({ length: 8 }, (_, i) => ({ at: [0, `y${i}`], op: 'set', value: 1, tier: 0, meet: true })) : [{ at: [0, 'j'], op: 'set', value: 1, tier: 0, meet: true }, { at: [0, 'w'], op: 'set', value: 1, tier: 1 }]), null)();
  ok(a.r.stop === 'every hunk witnessed' && a.tried.length <= 3 && !a.tried.some((t) => t.startsWith('j+')), `a differing try at no frontier chain is not a start: the base's next change comes at once (stop ${a.r.stop}, tries ${JSON.stringify(a.tried)})`);
  const b = await mk(async (recipe) => (has(recipe, 'b') ? [{ at: [0, 'k'], op: 'set', value: 1, tier: 0, meet: true }] : [{ at: [0, 'b'], op: 'set', value: 1, tier: 0, meet: true }]), ['param:0', 'b'])();
  ok(b.r.stop === 'every hunk witnessed' && b.tried.includes('b+k'), `a differing try at the frontier chain is a start: its entry's change is the witness (stop ${b.r.stop}, tries ${JSON.stringify(b.tried)})`);
}
if (failed) { console.log(`reach-order: ${failed} of ${checks} check(s) failed`); process.exit(1); }
console.log(`reach-order: ${checks} checks pass`);
