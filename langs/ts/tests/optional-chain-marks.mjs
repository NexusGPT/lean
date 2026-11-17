#!/usr/bin/env node
// (lane r3-optional-chain) lean's marks must not change what the code does. A meet mark wrapped a link inside an optional
// chain (`e.d?.toLowerCase().includes(q)` became `mt(e.d?.toLowerCase()).includes(q)`), so where `e.d` is undefined the
// chain no longer stopped: lean's run threw a TypeError that JavaScript never throws. On the new-unit path it gave a stated
// case "throws" (cline's connectorMatchesQuery, the cp11-a pass); on the pair path, a WITNESS between two versions that
// are equal in JavaScript. Each shape below is a pair: the parent writes the optional chain, the candidate the same test by
// hand. Checks, per shape:
//   - lane B (exec/run.mjs) gives no WITNESS: the two versions agree, as in plain Node;
//   - lean's draws of the parent alone (check.mjs, the new-unit path) throw on no input, as plain Node never does.
//   node langs/ts/tests/optional-chain-marks.mjs           green
//   node langs/ts/tests/optional-chain-marks.mjs --break   red (LEAN_BREAK=meet-chain: the link wrapped, as before)
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, '..');
const BREAK = process.argv.includes('--break');
const env = { ...process.env, LC_ALL: process.env.LC_ALL || 'en_US.UTF-8', LEAN_SEARCH: '1', ...(BREAK ? { LEAN_BREAK: [process.env.LEAN_BREAK, 'meet-chain'].filter(Boolean).join(',') } : {}) };
const SHAPES = [
  { name: 'a lookup on a call inside the chain', sig: 'e: { d?: string; s: string }, q: string', parent: 'e.s.includes(q) || e.d?.toLowerCase().includes(q) || false', candidate: "e.s.includes(q) || (e.d !== undefined && e.d.toLowerCase().includes(q)) || false" },
  { name: 'a lookup on a member inside the chain', sig: 'e: { o?: { t: string }; s: string }, q: string', parent: 'e.s === q || e.o?.t.startsWith(q) || false', candidate: "e.s === q || (e.o !== undefined && e.o.t.startsWith(q)) || false" },
  { name: 'a keyed read inside the chain', sig: 'e: { o?: { m: Record<string, number> } }, k: string', parent: '(e.o?.m[k] ?? 0) > 1', candidate: '(e.o === undefined ? 0 : (e.o.m[k] ?? 0)) > 1' },
];
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'optional-chain-'));
let bad = 0, checks = 0;
const say = (c, m) => { checks++; if (!c) bad++; console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); };
try {
  for (const [k, sh] of SHAPES.entries()) {
    const d = path.join(tmp, `s${k}`); fs.mkdirSync(d);
    const unit = (body) => `export function hit(${sh.sig}): boolean {\n  return ${body};\n}\n`;
    fs.writeFileSync(path.join(d, 'parent.ts'), unit(sh.parent)); fs.writeFileSync(path.join(d, 'candidate.ts'), unit(sh.candidate));
    const out = path.join(d, 'b.json');
    spawnSync(process.execPath, [path.join(root, 'exec/run.mjs'), '--parent', path.join(d, 'parent.ts'), '--candidate', path.join(d, 'candidate.ts'), '--unit', 'hit', '--n', '30', '--out', out], { cwd: root, encoding: 'utf8', env, maxBuffer: 1 << 26 });
    let b = null; try { b = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { b = null; }
    const w = b?.witnesses?.[0];
    say(!!b && b.verdict !== 'WITNESS', `${sh.name}: lane B finds the two versions equal (${b ? b.verdict : 'no result'}${w ? `: parent ${JSON.stringify(w.parent?.outcome).slice(0, 60)}, candidate ${JSON.stringify(w.candidate?.outcome).slice(0, 60)}` : ''})`);
    const r = spawnSync(process.execPath, [path.join(root, 'check.mjs'), '--candidate', path.join(d, 'parent.ts'), '--unit', 'hit', '--n', '30', '--no-project', '--json'], { cwd: root, encoding: 'utf8', env, maxBuffer: 1 << 26 });
    let c = null; try { c = JSON.parse(r.stdout); } catch { c = null; }
    const draws = (c?.certificate?.newUnit?.records ?? []).find((x) => x.kind === 'new:draws');
    say(!!draws && draws.faults === 0, `${sh.name}: lean's draws of the optional chain throw on no input (${draws ? `${draws.faults} of ${draws.drawn} threw` : 'no draws record'})`);
  }
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
console.log(`optional-chain-marks: ${checks} checks, ${bad ? bad + ' FAILED' : 'all pass'}`);
process.exit(bad ? 1 : 0);
