#!/usr/bin/env node
// (lane r3-checks) the lean half of the fitting measure as a ratchet: toolcount.mjs's entries (top-level constants naming a
// tool, comparisons inside functions naming one) stay at or under toolcount-ceilings.json, per tool; a change that raises a
// tool's count fails unless it adds the entry to toolcount-declared.json ({kind, tool, name, reason}: one line of reason).
// `node tests/toolcount.mjs` passes; `--break` (LEAN_BREAK=toolcount: the counter counts nothing) must fail.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'toolcount'].filter(Boolean).join(',');
const { count, here, TOOLS } = await import('../toolcount.mjs');
let failed = 0, checks = 0; const ok = (c, what) => { checks++; if (!c) { failed++; console.log(`FAIL ${what}`); } else console.log(`ok   ${what}`); };
const load = (name) => JSON.parse(fs.readFileSync(path.join(here, name), 'utf8'));

export const over = (counts, ceilings, declared) => {
  const out = [];
  for (const kind of ['constants', 'inline']) {
    for (const [tool, n] of Object.entries(counts[kind]).sort(([a], [b]) => a.localeCompare(b))) {
      const allowed = (ceilings[kind]?.[tool] || 0) + declared.filter((e) => e.kind === kind && e.tool === tool).length;
      if (n > allowed) out.push([kind, tool, n, allowed]);
    }
  }
  return out;
};

// the ratchet on lean's own source
const got = count();
const bad = over(got, load('toolcount-ceilings.json'), load('toolcount-declared.json').entries);
ok(bad.length === 0, `no tool count passes its ceiling unless declared ${JSON.stringify(bad)}`);
for (const e of load('toolcount-declared.json').entries) {
  ok(['constants', 'inline'].includes(e.kind) && TOOLS.some(([t]) => t === e.tool) && typeof e.reason === 'string' && e.reason.trim() && !e.reason.includes('\n'),
     `declared entry well formed ${JSON.stringify(e)}`);
}

// the counter sees a new constant and a new comparison, and the ratchet fails on them until they are declared
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lean-toolcount-'));
try {
  fs.writeFileSync(path.join(tmp, 'mod.mjs'), "export const RUNNERS = ['vitest', 'mocha'];\nexport function pick(r) {\n  return r === 'jest';\n}\n");
  const t = count(tmp);
  ok(JSON.stringify(t.constants) === JSON.stringify({ vitest: 1, mocha: 1 }) && JSON.stringify(t.inline) === JSON.stringify({ jest: 1 }),
     `the counter counts a fixture's constant and comparison ${JSON.stringify([t.constants, t.inline])}`);
  const none = { constants: {}, inline: {} };
  ok(over(t, none, []).length === 3, 'undeclared, the three entries pass their ceilings');
  const declared = [['constants', 'vitest'], ['constants', 'mocha'], ['inline', 'jest']].map(([kind, tool]) => ({ kind, tool, name: 'mod.mjs', reason: 'test' }));
  ok(over(t, none, declared).length === 0, 'declared, they pass');
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
console.log(`${checks} checks, ${failed} failed`);
process.exit(failed ? 1 : 0);
