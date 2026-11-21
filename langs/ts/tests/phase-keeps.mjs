// (m-hard-ask, design/phase-keeps.md) a later phase never costs an earlier phase its result. `node tests/phase-keeps.mjs`
// passes; `--break` (every switch below) and `--break=<switch>` (one) must fail.
// Pair 1, the world phase: a unit handed a world object whose named modes spend a slice of the processor in the
// regular-expression engine (native work, the same in a draw and in a world try) before a changed statement whose value
// never reaches the result; 30 draws spend about 8 s of CPU and the world search about as much again.
//   1. (a, phase-keeps-world) at a 9 s bound the world phase does not start (bound.world names why) and lane B is the
//      bounded PASS of the draws, never ASK spin-bound
//   2. (b, phase-keeps) with (a) off the world phase starts and is cut at the bound: the draws' bounded PASS, marked
//      draws only, bound.laterPhaseCut naming the phase, the bound and the seconds
//   3. control: at 5 s the worker is killed during its draws: ASK spin-bound at lane B, as before
//   4. the same unit with a difference on the drawn inputs: WITNESS
// Pair 2, the withdrawal (phase-keeps-withdraw): six draws agree (the lookup finds no entry); the line that differs runs in
// a catch reached only when the id equals a key the drawn Map holds, and costs about 0.9 s of CPU a side there.
//   5. seed 4, 3 s: the input search's run differs, and the bound ends the worker in that run's replay: ASK spin-bound
//      killed at search, as before the repair, never draws only
//   6. seed 7, 5 s: no lane B run differs; an environment program does, and the bound ends the worker in its shrinking or
//      replay: ASK spin-bound killed at environment programs, never draws only
// The check.mjs run is the real entry (lane b, its worker and CPU bound); PHASE_KEEPS_CHECK names another tree's check.mjs
// (the base, for the red run).
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const CHECK = process.env.PHASE_KEEPS_CHECK || path.join(here, '..', 'check.mjs');
const SWITCHES = ['phase-keeps-world', 'phase-keeps', 'phase-keeps-withdraw'];
const arg = process.argv.find((a) => a === '--break' || a.startsWith('--break='));
const BREAK = !arg ? [] : arg === '--break' ? SWITCHES : arg.slice('--break='.length).split(',');
if (BREAK.some((b) => !SWITCHES.includes(b))) { console.log(`phase-keeps: unknown switch in ${arg}`); process.exit(2); }
let failed = 0, checks = 0; const ok = (c, what) => { checks++; if (!c) { failed++; console.log(`FAIL ${what}`); } else console.log(`ok   ${what}`); };
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'phase-keeps-'));
const unit = (k, last) => `export function total(cfg: any, n: number): number {\n  if (cfg.mode === "deep" || cfg.mode === "wide" || cfg.kind === "tall" || cfg.kind === "long") {\n    const s = /(a|b)*c/.test("ab".repeat(8000)) ? 1 : 0;\n    const t = s * ${k}; return t - t + n;\n  }\n  return n + ${last};\n}\n`;
const WITHDRAW = { parent: "// the collection meet crowded out: a Map handed in, the changed line in a catch reached only after the lookup finds an\n// entry, the id needing to equal a key the drawn Map holds; typeof tests, list tests and nested-record kind tests on the\n// other parameters (an untyped options object among them) give the search many other moves first\nexport type Leaf = { kind: 'text'; text: string } | { kind: 'count'; count: number } | { kind: 'flag'; on: boolean };\nexport type Node = { kind: 'leaf'; leaf: Leaf } | { kind: 'pair'; left: Leaf; right: Leaf } | { kind: 'list'; items: Leaf[] };\nexport function resolveBinding(bindings: Map<string, string>, arg: { id: string; mode: unknown }, opts: any, node: Node, other: Node): string {\n  let tag = 'none';\n  if (typeof arg.mode === 'string') tag = 'mode:' + arg.mode.length;\n  else if (typeof arg.mode === 'number') tag = 'mode#' + arg.mode;\n  else if (typeof arg.mode === 'boolean') tag = arg.mode ? 'on' : 'off';\n  if (typeof opts.name === 'string') tag += ':n';\n  if (typeof opts.size === 'number') tag += ':s';\n  if (typeof opts.meta === 'object' && opts.meta !== null) tag += ':m';\n  if (Array.isArray(opts.rows)) tag += ':r' + opts.rows.length;\n  if (typeof opts.cb === 'function') tag += ':f';\n  if (typeof opts.flag === 'boolean') tag += ':b';\n  if (node.kind === 'pair' && node.left.kind === 'count' && node.right.kind === 'text') tag += ':pct';\n  else if (node.kind === 'leaf' && node.leaf.kind === 'flag') tag += ':lf';\n  else if (node.kind === 'list' && node.items.length > 0 && node.items[0].kind === 'text') tag += ':lt';\n  if (other.kind === 'pair' && other.right.kind === 'count') tag += ':opc';\n  else if (other.kind === 'list' && other.items.some((x) => x.kind === 'flag')) tag += ':olf';\n  const found = bindings.get(arg.id);\n  if (found === undefined) return tag;\n  try {\n    return tag + ':' + JSON.parse(found).name;\n  } catch (e) {\n    const spin = /(a|b)*c/.test(String.fromCharCode(97, 98).repeat(12000)); // a slice of the processor where the sides differ (native work)\n    return tag + ':raw:' + found.length;\n  }\n}\n", candidate: "// the collection meet crowded out: a Map handed in, the changed line in a catch reached only after the lookup finds an\n// entry, the id needing to equal a key the drawn Map holds; typeof tests, list tests and nested-record kind tests on the\n// other parameters (an untyped options object among them) give the search many other moves first\nexport type Leaf = { kind: 'text'; text: string } | { kind: 'count'; count: number } | { kind: 'flag'; on: boolean };\nexport type Node = { kind: 'leaf'; leaf: Leaf } | { kind: 'pair'; left: Leaf; right: Leaf } | { kind: 'list'; items: Leaf[] };\nexport function resolveBinding(bindings: Map<string, string>, arg: { id: string; mode: unknown }, opts: any, node: Node, other: Node): string {\n  let tag = 'none';\n  if (typeof arg.mode === 'string') tag = 'mode:' + arg.mode.length;\n  else if (typeof arg.mode === 'number') tag = 'mode#' + arg.mode;\n  else if (typeof arg.mode === 'boolean') tag = arg.mode ? 'on' : 'off';\n  if (typeof opts.name === 'string') tag += ':n';\n  if (typeof opts.size === 'number') tag += ':s';\n  if (typeof opts.meta === 'object' && opts.meta !== null) tag += ':m';\n  if (Array.isArray(opts.rows)) tag += ':r' + opts.rows.length;\n  if (typeof opts.cb === 'function') tag += ':f';\n  if (typeof opts.flag === 'boolean') tag += ':b';\n  if (node.kind === 'pair' && node.left.kind === 'count' && node.right.kind === 'text') tag += ':pct';\n  else if (node.kind === 'leaf' && node.leaf.kind === 'flag') tag += ':lf';\n  else if (node.kind === 'list' && node.items.length > 0 && node.items[0].kind === 'text') tag += ':lt';\n  if (other.kind === 'pair' && other.right.kind === 'count') tag += ':opc';\n  else if (other.kind === 'list' && other.items.some((x) => x.kind === 'flag')) tag += ':olf';\n  const found = bindings.get(arg.id);\n  if (found === undefined) return tag;\n  try {\n    return tag + ':' + JSON.parse(found).name;\n  } catch (e) {\n    const spin = /(a|b)*c/.test(String.fromCharCode(97, 98).repeat(12000)); // a slice of the processor where the sides differ (native work)\n    return tag + \":raw:\" + (found.length + 1);\n  }\n}\n" };
const run = (name, p, c, us, extra, { unitName = 'total', n = 30, seed = 1 } = {}) => {
  fs.writeFileSync(path.join(dir, `${name}-p.ts`), p); fs.writeFileSync(path.join(dir, `${name}-c.ts`), c);
  const out = path.join(dir, `${name}.json`);
  const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, extra, ...BREAK].filter(Boolean).join(',') };
  const r = spawnSync(process.execPath, [CHECK, '--parent', path.join(dir, `${name}-p.ts`), '--candidate', path.join(dir, `${name}-c.ts`), '--unit', unitName, '--n', String(n), '--seed', String(seed), '--dafny-seconds', '5', '--lane', 'b', '--unit-seconds', String(us), '--out', out], { env, cwd: dir, encoding: 'utf8', timeout: 300000 });
  fs.writeFileSync(path.join(dir, `${name}.log`), `${r.stdout ?? ''}${r.stderr ?? ''}`);
  try { return JSON.parse(fs.readFileSync(out, 'utf8'))?.certificate?.lanes?.B ?? null; } catch { return null; }
};
const said = (B) => `${B?.verdict}; ${String(B?.reason ?? '').slice(0, 110)}`;
const a = run('a', unit(2, 1), unit(3, 1), 9, null);
ok(a?.verdict === 'PASS-bounded' && /^not started: the unit's bound leaves/.test(String(a?.bound?.world?.stop ?? '')) && !a?.bound?.laterPhaseCut, `(a) at a 9 s bound the world phase does not start past draws that spent most of it, and lane B keeps the draws' bounded PASS (${said(a)}; world: ${String(a?.bound?.world?.stop ?? null).slice(0, 80)})`);
const b = run('b', unit(2, 1), unit(3, 1), 9, 'phase-keeps-world');
const cut = b?.bound?.laterPhaseCut;
ok(b?.verdict === 'PASS-bounded' && b?.bound?.held?.drawsOnly === true && cut?.phase === 'world' && cut?.unitSeconds === 9 && cut?.cpuSeconds >= 9 && /^draws only: the later phase world did not finish/.test(String(b?.reason ?? '')), `(b) a world phase cut at the bound after complete draws: the draws' bounded PASS, marked draws only, with the phase key (${said(b)}; cut ${JSON.stringify(cut ?? null)?.slice(0, 90)})`);
const k = run('k', unit(2, 1), unit(3, 1), 5, null);
ok(k?.verdict === 'ASK' && /^spin-bound: .*killed at lane B/.test(String(k?.reason ?? '')) && !k?.bound?.laterPhaseCut, `control: killed during its draws, the unit stays ASK spin-bound (${said(k)})`);
const w = run('w', unit(2, 1), unit(3, 2), 9, null);
ok(w?.verdict === 'WITNESS' && (w?.witnesses ?? []).length > 0, `a difference on the drawn inputs stays a WITNESS (${said(w)})`);
const ws = run('ws', WITHDRAW.parent, WITHDRAW.candidate, 3, null, { unitName: 'resolveBinding', n: 6, seed: 4 });
ok(ws?.verdict === 'ASK' && /^spin-bound: .*killed at search/.test(String(ws?.reason ?? '')) && !ws?.bound?.laterPhaseCut, `(withdraw) the input search's run differs and the bound ends the worker in its replay: ASK as before, never draws only (${said(ws)})`);
const wp = run('wp', WITHDRAW.parent, WITHDRAW.candidate, 5, null, { unitName: 'resolveBinding', n: 6, seed: 7 });
ok(wp?.verdict === 'ASK' && /^spin-bound: .*killed at environment programs/.test(String(wp?.reason ?? '')) && !wp?.bound?.laterPhaseCut, `(withdraw) an environment program differs and the bound ends the worker in its shrinking or replay: ASK as before, never draws only (${said(wp)})`);
fs.rmSync(dir, { recursive: true, force: true });
if (failed) { console.log(`phase-keeps: ${failed} of ${checks} check(s) failed${BREAK.length ? ` (LEAN_BREAK=${BREAK.join(',')})` : ''}`); process.exit(1); }
console.log(`phase-keeps: ${checks} checks pass`);
