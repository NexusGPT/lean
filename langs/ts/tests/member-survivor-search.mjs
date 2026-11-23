#!/usr/bin/env node
// tests/member-survivor-search.mjs (m-hard-ask, design/member-survivor-search.md, the lead's M1 of 23 Nov): a class member's
// surviving planted changes are searched through the member search. Stand-ins through check.mjs, new units, each against
// LEAN_BREAK=member-survivor-search (the member not searched, as before):
//   1. a method with two thresholds on a constructed receiver: before, no search and 10 of 14 killed; now searched, cases
//      kept, every planted change caught, the test passing lean's runner model
//   2. THE FENCE: a constructed receiver's kept moves are the method's arguments alone (no receiver field set)
//   3. a method whose draws already catch every change: the record and the text as before, byte for byte
//   4. a survivor nothing tells apart stays listed with what was tried
//   5. the own-key survivor with both builds: reached or listed, said which
//   6. an object receiver: searched on its arguments and the fields the recipe drew; the switch off: no search
//   7. a constructed receiver's runs all moved an argument (memberMoves)
// `node tests/member-survivor-search.mjs` passes; `--break` must fail 1, 2, 4, 5, 6 and 7 (no member search: no record).
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), ts = path.resolve(here, '..');
const BREAK = process.argv.includes('--break'), OFF = 'member-survivor-search';
const tmp = fs.mkdtempSync(path.join(process.env.LEAN_TEST_TMP || os.tmpdir(), 'member-survivor-search-'));
let bad = 0, n = 0;
const check = (ok, what) => { n++; if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); };
const run = (name, unit, src, extraBreak = null) => {
  const d = path.join(tmp, name); fs.mkdirSync(path.join(d, 'src'), { recursive: true });
  fs.writeFileSync(path.join(d, 'src', 'unit.ts'), src);
  fs.writeFileSync(path.join(d, 'package.json'), '{ "type": "module", "scripts": { "test": "vitest run" }, "devDependencies": { "vitest": "^1.6.0" } }\n');
  fs.writeFileSync(path.join(d, 'tsconfig.json'), '{ "compilerOptions": { "target": "ES2022", "module": "ESNext", "moduleResolution": "Bundler", "strict": true, "noEmit": true } }\n');
  const brk = [process.env.LEAN_BREAK, BREAK ? OFF : null, extraBreak].filter(Boolean).join(',');
  const env = { ...process.env, LEAN_NET: 'deny', ...(brk ? { LEAN_BREAK: brk } : {}) };
  if (!brk) delete env.LEAN_BREAK;
  const t0 = Date.now();
  const r = spawnSync(process.execPath, [path.join(ts, 'check.mjs'), '--candidate', path.join(d, 'src', 'unit.ts'), '--unit', unit, '--n', '24', '--project', path.join(d, 'tsconfig.json'), '--json'], { env, encoding: 'utf8', cwd: ts, maxBuffer: 1 << 26 });
  let j = null; try { j = JSON.parse(r.stdout); } catch { j = null; }
  const t = (j?.certificate?.newUnit?.records ?? []).find((x) => x.kind === 'new:proposed-test') ?? null;
  return { t, mu: t?.mutants ?? null, s: t?.mutants?.searched ?? null, ms: Date.now() - t0 };
};
const said = (x) => `killed ${x.mu?.killed} of ${x.mu?.planted}, searched ${JSON.stringify(x.s ? { survivors: x.s.survivors, told: x.s.told, tried: x.s.tried, kept: x.s.kept } : null)}, check ${x.t?.check?.passed}/${x.t?.check?.selected}, ${x.ms} ms`;
const METER = 'export class Meter {\n  constructor(private unit: string) {}\n  level(n: number): string {\n    if (n >= 9000) return "high " + this.unit;\n    if (n >= 1000) return "mid " + this.unit;\n    return "low";\n  }\n}\n';
const on = run('meter', 'Meter.level', METER), off = run('meter-off', 'Meter.level', METER, OFF);
check(!!on.t && on.t.check?.passed === on.t.check?.selected && !on.t.check?.world && on.s?.kept > 0 && on.mu?.killed > (off.mu?.killed ?? 0) && off.s === null, `1. a member's survivors searched: ${said(on)} | before: ${said(off)}`);
check(!!on.s && on.s.kept > 0 && (on.s.sites ?? []).every((x) => /^arg\d+ /.test(String(x.move))), `2. the fence: a constructed receiver's moves are its method's arguments: ${JSON.stringify((on.s?.sites ?? []).map((x) => x.move))}`);
const PHASES = 'export class Phases {\n  constructor(private prefix: string) {}\n  label(value: string): string {\n    switch (value) {\n      case "provisioning": return this.prefix + "P";\n      case "cloning": return this.prefix + "C";\n      default: return "?";\n    }\n  }\n}\n';
{ const a = run('phases', 'Phases.label', PHASES), b = run('phases-off', 'Phases.label', PHASES, OFF); check(!!a.t && !!b.t && a.t.text === b.t.text && JSON.stringify(a.mu) === JSON.stringify(b.mu), `3. every change caught by the draws: as before (${said(a)} | off: ${said(b)})`); }
const NAMES = 'const NAMES: Record<string, string> = { openai: "OpenAI", anthropic: "Anthropic", google: "Google" };\nexport class Names {\n  constructor(private fallback: string) {}\n  of(provider: string): string {\n    return Object.hasOwn(NAMES, provider) ? NAMES[provider] : this.fallback;\n  }\n}\n';
{ const x = run('names', 'Names.of', NAMES); check(!!x.s && x.s.survivors >= 1 && Number.isInteger(x.s.tried) && x.s.told < x.s.survivors, `4. a survivor nothing tells apart stays listed with what was tried: ${said(x)}`); }
// (the lead's word on the join) 5. the own-key survivor of check 4 with both builds (the own-statement literal moves of
// survivor-moves too): it is reached or stays listed; on this join it stays listed (the plan gives that condition no
// literal), and the check says which
{ const x = run('names-joined', 'Names.of', NAMES); const reached = (x.s?.told ?? 0) > 0; check(!!x.s && (reached ? x.s.kept > 0 : x.s.survivors >= 1 && x.s.told === 0), `5. the own-key survivor with both builds: ${reached ? 'REACHED' : 'stays listed'} (${said(x)}, bySource ${JSON.stringify(x.s?.bySource ?? null)})`); }
// 6. an OBJECT receiver (a constructor no draw passes: the receivers are plain objects of the class's drawn fields): the
// search runs, and its moves change an argument or a field the recipe drew (memberMoves.other 0); with the switch off, no search
const GAUGE = 'export class Gauge {\n  private max: number;\n  constructor(max: number) { if (max !== 7777) throw new Error("bad max"); this.max = max; }\n  zone(n: number): string {\n    if (n >= this.max) return "red";\n    if (n >= 5000) return "amber";\n    return "green";\n  }\n}\n';
{ const a = run('gauge', 'Gauge.zone', GAUGE), b = run('gauge-off', 'Gauge.zone', GAUGE, OFF); const mm = a.s?.memberMoves; check(a.t?.receiver?.kinds?.object > 0 && a.s?.tried > 0 && !!mm && mm.other === 0 && mm.args + mm.fields === a.s.tried && mm.fields > 0 && b.s === null, `6. an object receiver: searched on the recipe's arguments and drawn fields: ${said(a)} memberMoves ${JSON.stringify(mm ?? null)} kinds ${JSON.stringify(a.t?.receiver?.kinds ?? null)} | off: ${said(b)}`); }
// 2b. the constructed receiver of check 1: every run moved an argument
check(!!on.s?.memberMoves && on.s.memberMoves.fields === 0 && on.s.memberMoves.other === 0 && on.s.memberMoves.args === on.s.tried, `7. a constructed receiver's runs all moved an argument: memberMoves ${JSON.stringify(on.s?.memberMoves ?? null)}, tried ${on.s?.tried}`);
fs.rmSync(tmp, { recursive: true, force: true });
console.log(bad ? `member-survivor-search: ${bad} of ${n} check(s) failed` : `member-survivor-search: ${n} checks pass`);
process.exit(bad ? 1 : 0);
